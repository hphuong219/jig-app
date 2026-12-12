#!/usr/bin/env python3
"""Server giả cho tests/e2e_api_midnight_wk.sh (FR-214, AC-307): đứng thay API thật của các env, chỉ nghe 127.0.0.1.

  python3 tests/e2e_api_midnight_srv.py <cổng> <tệp nhật ký>

Đường có dạng /<env>/<path>: base URL của env X trong API settings là http://127.0.0.1:<cổng>/<x>. Mỗi yêu cầu ghi một dòng JSON
{m, p, than, dau} vào tệp nhật ký (để kịch bản kiểm request ghi có tới hay không, thân đã thay biến chưa). Không giữ token hay value thật.
- UAT, /bff-workshop/v1/sessions/active: 401 (như prototype: phiên UAT hết hạn).
- PT: chờ 3 giây rồi mới trả (kịch bản bắt trạng thái đang gửi, M-P7).
- POST: 201; còn lại 200. Thân JSON theo dữ liệu mẫu của prototype/screens/api.js.
- AC-387: Keycloak giả ở /kc/realms/<realm>/protocol/openid-connect/token (server Keycloak trong API settings là http://127.0.0.1:<cổng>/kc).
  Lần grant đầu trả 401 invalid_grant, từ lần thứ hai trả 200 với JWT preferred_username=e2e-user (kịch bản: tắt, rồi Check again thì bật).
  Dòng nhật ký của grant có env "kc", KHÔNG có thân (thân là user, mật khẩu thử).
- AC-388: /identity/v1/forbidden trả 403 (Activity của request Keycloak ghi ở PROD: tu_choi kèm danh tính e2e-user).
"""
from __future__ import annotations

import base64
import json
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT, LOG = int(sys.argv[1]), sys.argv[2]
DATA = {
    "/bff-workshop/health": {"status": "ok", "version": "v1.12.2-7a3f1", "uptimeSec": 86213, "deps": {"postgres": "ok", "redis": "ok", "classroom-session": "ok"}},
    "/bff-workshop/v1/sessions/active?limit=2": {"items": [{"id": "ss_51", "title": "Prompting 101", "learners": 28}], "next": None},
    "/bff-workshop/v1/sessions": {"id": "ss_501", "status": "DRAFT"},
    "/lesson-authoring/v1/lessons/ls_204/publish": {"lessonId": "ls_204", "status": "PUBLISHED", "rev": 12},
}


GRANT = [0]


def jwt(who: str) -> str:
    b = lambda d: base64.urlsafe_b64encode(json.dumps(d).encode()).decode().rstrip("=")  # noqa: E731
    return b({"alg": "none"}) + "." + b({"preferred_username": who}) + ".e2e"


class H(BaseHTTPRequestHandler):
    def _go(self) -> None:
        n = int(self.headers.get("Content-Length") or 0)
        than = self.rfile.read(n).decode("utf-8", "replace") if n else ""
        env, _, rest = self.path.lstrip("/").partition("/")
        p = "/" + rest
        if env == "kc" and p.endswith("/protocol/openid-connect/token"):  # AC-387
            GRANT[0] += 1
            with open(LOG, "a", encoding="utf-8") as f:
                f.write(json.dumps({"m": self.command, "env": "kc", "p": p, "than": "", "dau": {}, "lan": GRANT[0]}) + "\n")
            code, d = (401, {"error": "invalid_grant", "error_description": "Invalid user credentials"}) if GRANT[0] == 1 else (200, {"access_token": jwt("e2e-user"), "expires_in": 300})
            b = json.dumps(d).encode()
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(b)))
            self.end_headers()
            self.wfile.write(b)
            return
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(json.dumps({"m": self.command, "env": env, "p": p, "than": than, "dau": {k: v for k, v in self.headers.items() if k.lower() in ("content-type", "user-agent")}}) + "\n")
        if env == "pt":
            time.sleep(3)
        if env == "uat" and p.startswith("/bff-workshop/v1/sessions/active"):
            code, d = 401, {"errors": [{"message": "Token expired", "extensions": {"code": "UNAUTHENTICATED"}}]}
        elif p == "/identity/v1/forbidden":  # AC-388: request Keycloak ghi ở PROD bị endpoint từ chối (Activity tu_choi kèm danh tính)
            code, d = 403, {"error": "forbidden"}
        else:
            code, d = (201 if self.command == "POST" else 200), DATA.get(p, {"ok": True})
        b = json.dumps(d).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("X-Request-Id", "rq-e2e")
        self.send_header("Content-Length", str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    do_GET = do_POST = do_PUT = do_DELETE = do_PATCH = _go

    def log_message(self, *a) -> None:
        pass


ThreadingHTTPServer(("127.0.0.1", PORT), H).serve_forever()
