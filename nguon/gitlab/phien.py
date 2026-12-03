"""nguon/gitlab/phien.py — giữ kết nối HTTP trong một lượt đọc GitLab (AC-346, FR-225). Chạy trong tiến trình con gl_cmd.py.

Skill jenkins (bo-skill/jenkins/scripts/jenkins.py, của jig-svc-jenkins) mở mỗi lời gọi một kết nối mới qua urllib (`_OPENER`, gửi
Connection: close), nên mỗi lời gọi GitLab là một lần bắt tay TLS. giu(J) thay J.http TRONG TIẾN TRÌNH NÀY bằng http() dưới đây, cùng chữ ký và
cùng kết quả, chỉ khác là mỗi luồng giữ một http.client.HTTPConnection/HTTPSConnection theo máy chủ và dùng lại:
- không theo 3xx: 301, 302, 303 trả (mã, headers, b""); 307, 308 và mọi mã ngoài 2xx là J.HttpError(mã, url, thân[:500]) như J.http;
- lỗi kết nối, gửi (OSError) là J.HttpError(0, url, str(lỗi)) như URLError của urllib; lỗi lúc chờ trả lời, đọc thân (quá giờ…) để nguyên như urllib;
- cookie: dùng chung CookieJar của J._OPENER (gửi và nhận như HTTPCookieProcessor), timeout theo từng lời gọi, User-Agent như urllib;
- kết nối dùng lại bị máy chủ đóng (hết keep-alive) thì mở lại và gửi lại một lần; kết nối mới thì không gửi lại;
- có proxy cho máy chủ (biến môi trường như urllib) thì dùng J.http gốc.
Skill không có `_OPENER` (skill khác, hay skill giả của test) thì giu() không đổi gì.
"""
from __future__ import annotations

import http.client
import http.cookiejar
import sys
import threading
import urllib.parse
import urllib.request

_UA = "Python-urllib/%d.%d" % sys.version_info[:2]
_RESET = (http.client.RemoteDisconnected, ConnectionResetError, BrokenPipeError, ConnectionAbortedError)


class Phien:
    """Một phiên HTTP: mỗi luồng một kết nối theo (scheme, máy, cổng). err là lớp lỗi của skill (J.HttpError); goc là J.http gốc (proxy)."""

    def __init__(self, err, goc=None, jar: http.cookiejar.CookieJar | None = None):
        self.err, self.goc = err, goc
        self.jar = jar if jar is not None else http.cookiejar.CookieJar()
        self._tl = threading.local()
        self._lock = threading.Lock()
        self.mo = 0  # số kết nối đã mở (test đếm lần bắt tay)

    def _conn(self, scheme: str, host: str, timeout: float):
        pool = self._tl.__dict__.setdefault("pool", {})
        c = pool.get((scheme, host))
        if c is None:
            c = (http.client.HTTPSConnection if scheme == "https" else http.client.HTTPConnection)(host, timeout=timeout)
            pool[(scheme, host)] = c
        return c

    def _proxy(self, u) -> bool:
        p = urllib.request.getproxies()
        return bool(p.get(u.scheme)) and not urllib.request.proxy_bypass(u.hostname or "")

    def http(self, method, url, headers, data=None, timeout=60):
        u = urllib.parse.urlsplit(url)
        if u.scheme not in ("http", "https") or (self.goc and self._proxy(u)):
            return self.goc(method, url, headers, data, timeout)
        sel = (u.path or "/") + ("?" + u.query if u.query else "")
        req = urllib.request.Request(url, data=data, method=method)
        self.jar.add_cookie_header(req)
        h = {"User-Agent": _UA, **{k: v for k, v in headers.items()}}
        if data is not None and not any(k.lower() == "content-type" for k in h):
            h["Content-Type"] = "application/x-www-form-urlencoded"
        if req.get_header("Cookie"):
            h["Cookie"] = req.get_header("Cookie")
        for lan in (0, 1):
            c = self._conn(u.scheme, u.netloc, timeout)
            reused = c.sock is not None
            try:
                if c.sock is None:
                    c.timeout = timeout
                    c.connect()
                    with self._lock:
                        self.mo += 1
                else:
                    c.sock.settimeout(timeout)
                c.request(method, sel, body=data, headers=h)
            except OSError as e:
                c.close()
                if reused and lan == 0 and isinstance(e, _RESET):
                    continue  # máy chủ đã đóng kết nối nghỉ: mở lại, gửi lại một lần
                raise self.err(0, url, str(e)) from None
            try:
                r = c.getresponse()
            except BaseException as e:
                c.close()
                if reused and lan == 0 and isinstance(e, _RESET):
                    continue
                raise
            break
        try:
            body = r.read()
        except BaseException:
            c.close()
            raise
        self.jar.extract_cookies(r, req)
        if 200 <= r.status < 300:
            return r.status, r.headers, body
        if r.status in (301, 302, 303):
            return r.status, r.headers, b""
        raise self.err(r.status, url, body.decode("utf-8", "replace")[:500])


def giu(J) -> Phien | None:
    """Thay J.http bằng phiên giữ kết nối khi J.http là bản urllib của skill (có _OPENER). Trả phiên, hay None khi không đổi."""
    opener = getattr(J, "_OPENER", None)
    if opener is None or getattr(J.http, "_phien", None):
        return None
    jar = next((h.cookiejar for h in opener.handlers if isinstance(h, urllib.request.HTTPCookieProcessor)), None)
    p = Phien(J.HttpError, J.http, jar)

    def http(method, url, headers, data=None, timeout=60):
        return p.http(method, url, headers, data, timeout)
    http._phien = p
    J.http = http
    return p
