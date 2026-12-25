"""api_gia.py — đích của màn API: /gia-api/<env>/… trên chính cổng mock. Cầu thật thay biến, gửi HTTP tới đây, chấm kết quả."""
from __future__ import annotations

import json
import re
import time
from urllib.parse import parse_qs, urlsplit

PHIEN = {"id": "ss_51", "title": "Prompting 101", "status": "LIVE", "startedAt": "2026-12-23T01:30:00Z", "learners": 28}


def dap(env: str, pp: str, p: str, q: dict, than: dict) -> tuple[int, object]:
    if p == "/bff-workshop/health":
        return 200, {"status": "ok", "env": env.upper(), "version": "v1.12.4-7b335", "uptimeSec": 86213, "deps": {"postgres": "ok", "redis": "ok", "classroom-session": "ok"}}
    if p == "/bff-workshop/v1/sessions/active":
        if env == "uat":
            return 401, {"errors": [{"message": "Token expired", "extensions": {"code": "UNAUTHENTICATED"}}]}
        ds = [PHIEN, {**PHIEN, "id": "ss_52", "title": "Lesson design with AI", "learners": 17}]
        return 200, {"items": ds[:int((q.get("limit") or ["2"])[0] or 2)], "next": None}
    if p == "/bff-workshop/v1/sessions" and pp == "POST":
        return 201, {"id": "ss_501", "status": "DRAFT", "title": than.get("title", ""), "lessonId": than.get("lessonId", "")}
    if p == "/bff-workshop/graphql":
        return 200, {"data": {"session": {**{k: PHIEN[k] for k in ("id", "title", "status")}, "learners": [{"id": "u_1", "name": "Learner 1"}, {"id": "u_2", "name": "Learner 2"}]}}}
    if m := re.fullmatch(r"/lesson-authoring/v1/lessons/([\w-]+)/drafts", p):
        return 200, {"lessonId": m[1], "drafts": [{"rev": 12, "by": "khoalv", "words": 840}, {"rev": 11, "by": "thutt", "words": 812}]}
    if m := re.fullmatch(r"/lesson-authoring/v1/lessons/([\w-]+)/publish", p):
        return 200, {"lessonId": m[1], "rev": than.get("rev", 12), "status": "PUBLISHED"}
    if p == "/identity/v1/me":
        return 200, {"id": "u_khoalv", "name": "Khoa Le Van", "roles": ["platform-admin"], "workspace": "eduai"}
    if pp == "DELETE":
        return 204, None
    return 404, {"error": "not_found", "path": p, "hint": "This path is not in the mock API"}


def tra(h) -> None:
    u = urlsplit(h.path)
    _, _, env, duoi = (u.path.split("/", 3) + ["", "", ""])[:4]
    raw = h.rfile.read(int(h.headers.get("Content-Length") or 0))
    try:
        than = json.loads(raw or b"{}")
    except ValueError:
        than = {}
    time.sleep(0.12)
    ma, x = dap(env, h.command, "/" + duoi, parse_qs(u.query), than if isinstance(than, dict) else {})
    b = b"" if x is None else json.dumps(x, ensure_ascii=False).encode()
    h.send_response(ma)
    for k, v in (("Content-Type", "application/json; charset=utf-8"), ("Content-Length", str(len(b))), ("X-Request-Id", f"mock-{int(time.time() * 1000) % 100000}"), ("Cache-Control", "no-store")):
        h.send_header(k, v)
    h.end_headers()
    if h.command != "HEAD":
        h.wfile.write(b)
