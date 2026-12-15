"""Handler HTTP: kiểm Host, Origin, CSP, phạm vi; chuyển yêu cầu tới hàm của đường. FR-215: tệp này không khai đường nào,
đường và phạm vi gom ở cau/routes.py từ cau/core.py và man/<màn>/cau/__init__.py."""

from __future__ import annotations

import json
import sys
from http.server import BaseHTTPRequestHandler
from urllib.parse import parse_qs, urlparse

import du_an

from cau import codes, config, confirm, pages, routes


HOST_WAIT = {f"127.0.0.1:{config.PORT}", f"localhost:{config.PORT}"}
ALLOWED_ORIGIN = {f"http://{h}" for h in HOST_WAIT}


class Handler(BaseHTTPRequestHandler):
    HOST_WAIT, ALLOWED_ORIGIN = HOST_WAIT, ALLOWED_ORIGIN
    route = ""  # đường 1.22 của yêu cầu đang chạy (sau routes.canonical, không có ?query): hàm của đường tiền tố (/viec/*) đọc phần sau

    def log_message(self, fmt, *args):
        sys.stderr.write("%s\n" % (fmt % args))

    def _send(self, body: bytes, kind_of: str = "application/json; charset=utf-8", code: int = 200):
        if kind_of.startswith("text/html") and code < 400:  # F-L2: theme đặt trước lần vẽ đầu ở mọi trang (shell, màn, 1.22, /ssh/tach); trang lỗi giữ không script (AC-202), ra Midnight
            body = pages.dau(body)
        self.send_response(code)
        self.send_header("Content-Type", kind_of)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        for extra in routes.EXTRA_HEADERS:  # vd ADR-1: cookie của WebSocket /ssh/pty cho shell và trang SSH (man/ssh/cau)
            for k, v in extra(urlparse(self.path).path):
                self.send_header(k, v)
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline' 'self'; connect-src 'self'; img-src data:; font-src data:; "
                         f"frame-src 'self' {' '.join(f'http://127.0.0.1:{c}' for c in config.SSH_PORTS)}; form-action 'none'; base-uri 'none'; frame-ancestors 'self'")
        self.end_headers()
        self.wfile.write(body)

    def _json(self, d: dict, code: int = 200):
        if code == 200 and isinstance(d, dict) and d.get("sai_du_an"):  # FR-134: kế hoạch, job, REQ của Project khác
            code = 409
        self._send(json.dumps(d, ensure_ascii=False).encode("utf-8"), code=code)
        if self.command == "POST":  # vd lệnh SSH có thể đổi trạng thái Phiên: luồng SSE tính lại ngay, ảnh không đổi thì không phát (AC-140)
            for prefix, after in routes.AFTER_POST:
                if self.path.startswith(prefix):
                    after()

    def _valid_host(self) -> bool:  # chặn DNS rebinding
        return self.headers.get("Host", "") in HOST_WAIT

    def _same_origin_read(self) -> bool:
        """GET cùng origin không mang Origin; có Origin (khung sandbox gửi null, trang lạ gửi origin của nó) thì phải là của cầu.
        Sec-Fetch-Site, nếu trình duyệt gửi, phải là same-origin hay none (gõ địa chỉ)."""
        origin, site = self.headers.get("Origin"), self.headers.get("Sec-Fetch-Site")
        return (origin is None or origin in ALLOWED_ORIGIN) and (site is None or site in ("same-origin", "none"))

    def _plan_env(self, d: dict):
        """Env của kế hoạch đã lập mà Đường ghi sắp chạy: confirm.refusal và needs_code đòi gõ env và mã đúng env của kế hoạch."""
        plan = routes.PLAN_ENV.get(self.path)
        return (plan().get(str(d.get("ma") or "")) or {}).get("env", "") if plan is not None else None

    def _foreign_plan(self, d: dict) -> dict | None:
        """AD-W5: kế hoạch của Project khác thì 409 trước mọi chốt khác, kể cả gõ env và mã."""
        plans = routes.PLANS.get(self.path)
        return plans().refusal(str(d.get("ma") or "")) if plans is not None else None

    def shared_js(self) -> str:
        """Phần chung chèn ở __CHUNG__: trang của một Project (và Setup) có thêm page_head (Project, workspace lúc nạp)."""
        return routes.page_head() + pages.JS_SHARED if self.route in routes.HEAD_PAGES else pages.JS_SHARED

    def _in_scope(self, path: str, run):
        """FR-133: cả yêu cầu chạy trong phạm vi Project của nó."""
        scope, refuse = routes.open_scope(self.command, path, self.headers, urlparse(self.path).query if self.command == "GET" else "")
        if refuse and isinstance(refuse[0], str):
            return self._send(routes.error_page(refuse[0], pages.CSS), "text/html; charset=utf-8", refuse[1])
        if refuse:
            return self._json(*refuse)
        try:
            with scope:
                return run()
        except du_an.ProjectError as e:  # Project bị xoá hay đổi định nghĩa giữa chừng: chưa gửi gì
            return self._json({"loi": str(e), "sai_du_an": True}, 409)

    def do_GET(self):
        if not self._valid_host():
            return self._json({"loi": "Invalid host"}, 403)
        self.path = routes.canonical(self.path)  # FR-215: tên mới có tiền tố của màn chạy như đường 1.22
        path = self.route = urlparse(self.path).path
        return self._in_scope(path, lambda: self._get(path))

    def _get(self, path: str):
        fn = routes.find("GET", path)
        if fn is None:
            return self._json({"loi": "Not found"}, 404)
        return fn(self, parse_qs(urlparse(self.path).query))

    def do_POST(self):
        if not self._valid_host() or self.headers.get("Origin") not in ALLOWED_ORIGIN or not self.headers.get("Content-Type", "").startswith("application/json"):
            return self._json({"loi": "Accepted only from the bridge pages"}, 403)
        self.path = self.route = routes.canonical(self.path)
        if self.path in routes.RAW_POST:  # thân thô (tệp tải lên, ảnh dán): không qua giới hạn và phân tích JSON
            return routes.RAW_POST[self.path](self)
        length_of = int(self.headers.get("Content-Length") or 0)
        limit = routes.BODY_MAX.get(self.path)
        if length_of > (limit() if limit else 65536):
            return self._json({"loi": "Too large"}, 413)
        raw = self.rfile.read(length_of)  # đọc hết thân trước khi có thể từ chối, kẻo trình duyệt mất câu trả lời
        return self._in_scope(self.path, lambda: self._post(raw))

    def _post(self, raw: bytes):
        try:
            d = json.loads(raw)
            if not isinstance(d, dict):
                d = {}
            plan_env = self._plan_env(d)
            # AD-W5 kế hoạch của Project khác; D-77: không còn chốt phiên PROD; quyền nằm ở token của nguồn; FR-171 gõ tên env ở đường biết env
            refuse = self._foreign_plan(d) or confirm.refusal(self.path, d, plan_env)
            if refuse:
                return self._json(refuse)
            fn = routes.find("POST", self.path)
            if fn is None:
                return self._json({"loi": "Not found"}, 404)
            need = confirm.needs_code(self.path, d, plan_env)  # FR-171: mã chỉ ở Jenkins, Waiting, API env thấp; kiểm ở đây dù trang gửi thẳng
            if need:
                wrong = codes.check_code(str(d.get("ma_xn") or ""))
                if wrong:
                    return self._json({"loi": wrong, "can_ma": True, "giu": True})  # kế hoạch chưa bị dùng: trang gõ lại mã
            codes.route_begin(need, need)
            try:
                return fn(self, d)
            finally:
                codes.route_end()
        except (KeyError, TypeError, ValueError) as e:
            return self._json({"loi": f"Bad request: {e}"}, 400)
