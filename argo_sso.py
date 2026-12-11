#!/usr/bin/env python3
"""argo_sso.py — chạy TRÊN MAC: đăng nhập Argo CD bằng chính Chrome của người dùng (giống `argocd login --sso`).

Playwright không gắn được vào hồ sơ Chrome đang dùng (Chrome khoá hồ sơ và chặn cổng debug trên hồ sơ mặc định),
nên ở đây không điều khiển Chrome: chỉ mở một tab tới trang Microsoft, Microsoft trả mã về 127.0.0.1:8085, đổi mã lấy
id_token (PKCE) rồi lưu vào Keychain (FR-100). Không nhập hộ tài khoản, không in token, không xin refresh token, không đụng devops.env.
Chỉ chạy được nếu app Azure của Argo đã đăng ký http://localhost:8085/auth/callback cho public client.
"""
from __future__ import annotations

import base64
import hashlib
import html
import json
import os
import re
import secrets
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import do_may
import keychain
import to_chuc

CLUSTER = "prod" if os.environ.get("JIG_ARGO_CUM") == "prod" else "nonprod"  # FR-122: Setup › Connections (Sign in to Argo PROD) chạy tệp này với JIG_ARGO_CUM=prod


def argo_url() -> str:
    """Argo theo Setup (FR-84), ARGO_URL vẫn thắng; cụm prod dùng Argo PROD URL. Đọc mỗi lần gọi."""
    return to_chuc.cluster_url("argo", CLUSTER)


FILE = Path(os.environ.get("CAU_ARGO_TOKEN", "~/.config/fa-cau/argo-nonprod.token")).expanduser()
TIMEOUT = int(os.environ.get("CAU_ARGO_HAN", "300"))
PORT_BASE = int(os.environ.get("CAU_ARGO_CONG", "8085"))
PATH_RE = "/auth/callback"
HINT = {
    "AADSTS7000218": "The Argo Azure app has public client off, so the code cannot be exchanged without a client secret.",
    "AADSTS50011": "The Argo Azure app has not registered http://localhost:8085/auth/callback.",
    "AADSTS9002327": "The Azure app registered this address as SPA. Change it to Mobile and desktop.",
}


def fetch_json(url: str, data: dict | None = None, token: str = "") -> dict:
    ask = urllib.request.Request(url, data=urllib.parse.urlencode(data).encode() if data else None)
    if token:
        ask.add_header("Authorization", "Bearer " + token)
    with urllib.request.urlopen(ask, timeout=30) as r:
        return json.load(r)


def still_valid(t: str) -> bool:
    try:
        part = t.split(".")[1]
        return json.loads(base64.urlsafe_b64decode(part + "=" * (-len(part) % 4)))["exp"] > time.time() + 60
    except (IndexError, KeyError, ValueError):
        return False


def explain(text: str) -> str:
    """Chỉ giữ mã lỗi và gợi ý: câu lỗi của Microsoft có thể kèm tên người dùng và trace id."""
    code = re.search(r"AADSTS\d+", text)
    return (code.group(0) + ". " + HINT.get(code.group(0), "")).strip() if code else text[:120]


def change_code(cfg: dict, code: str, check: str, redirect_url: str) -> str:
    try:
        t = fetch_json(cfg["token_endpoint"], {"grant_type": "authorization_code", "client_id": cfg["client"], "code": code, "code_verifier": check, "redirect_uri": redirect_url}).get("id_token", "")
    except urllib.error.HTTPError as e:
        raise RuntimeError("Code exchange failed: " + explain(e.read().decode("utf-8", "replace"))) from None
    if not still_valid(t):
        raise RuntimeError("Microsoft did not return a usable id_token.")
    try:
        if not fetch_json(argo_url() + "/api/v1/session/userinfo", token=t).get("loggedIn"):
            raise RuntimeError("Argo did not accept the new token.")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Argo rejected the token (HTTP {e.code}).") from None
    return t


def save(t: str) -> None:
    """FR-100: token vào Keychain, không vào tệp. Keychain từ chối thì KeychainError (một RuntimeError) với câu nói rõ chưa lưu.
    Lưu được thì xoá tệp token của bản cũ nếu còn.
    Cụm prod: không ghi Keychain ở đây; in một dòng ra ống, Setup (_keep_argo_prod) đọc, kiểm userinfo rồi mới lưu Keychain ARGO_PROD_TOKEN (FR-237)."""
    if CLUSTER == "prod":
        sys.stdout.write("JIG_ARGO_PROD_TOKEN " + t + "\n")
        sys.stdout.flush()
        return
    try:
        keychain.put("ARGO_NONPROD_TOKEN", t)
    except keychain.KeychainError as e:
        raise keychain.KeychainError("Argo token not saved: " + str(e)) from None
    FILE.unlink(missing_ok=True)


def open_chrome(url: str) -> None:
    command = os.environ.get("CAU_ARGO_MO")  # chỉ để test: khỏi mở Chrome thật
    chrome = "" if command else do_may.chrome_app()  # Chrome ở chỗ khác /Applications vẫn tìm được (FR-83); không có thì trình duyệt mặc định
    subprocess.run([command, url] if command else ["/usr/bin/open", *(["-a", chrome] if chrome else []), url], check=True, capture_output=True, timeout=30)


def main() -> int:
    try:
        oidc = fetch_json(argo_url() + "/api/v1/settings").get("oidcConfig") or {}
        cfg = fetch_json(oidc["issuer"].rstrip("/") + "/.well-known/openid-configuration")
    except (OSError, KeyError, ValueError) as e:
        print("Could not read the Argo SSO config: " + type(e).__name__)
        return 1
    cfg["client"] = oidc.get("cliClientID") or oidc["clientID"]
    scope = list(dict.fromkeys(["openid", *(oidc.get("scopes") or ["profile", "email"])]))
    check = secrets.token_urlsafe(48)
    state = secrets.token_urlsafe(24)
    redirect_url = f"http://localhost:{PORT_BASE}{PATH_RE}"
    finish: dict = {}

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *a):  # URL có mã đăng nhập, không ghi ra đâu
            pass

        def do_GET(self):
            u = urllib.parse.urlsplit(self.path)
            q = dict(urllib.parse.parse_qsl(u.query))
            if u.path != PATH_RE or q.get("state") != state:
                self.send_error(404)
                return
            try:
                if "code" not in q:
                    raise RuntimeError("Microsoft reported an error: " + explain(q.get("error_description") or q.get("error", "unknown")))
                save(change_code(cfg, q["code"], check, redirect_url))
                res = {"ok": True}
                text = "Signed in to Argo. You can close this tab."
            except (RuntimeError, OSError) as e:
                text = str(e)
                res = {"loi": text}
            body = f'<!doctype html><meta charset="utf-8"><title>Argo</title><p style="font:16px system-ui;margin:40px">{html.escape(text)}</p>'.encode()
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            finish.update(res)  # đặt sau khi gửi xong, không thì vòng chờ thoát trước khi tab nhận được trang

    try:
        machine = ThreadingHTTPServer(("127.0.0.1", PORT_BASE), Handler)  # đa luồng: Chrome hay mở sẵn kết nối rỗng, chờ một kết nối sẽ treo
    except OSError:
        print(f"Port {PORT_BASE} is in use, cannot receive the sign-in result.")
        return 1
    machine.timeout = 1
    hash_of = base64.urlsafe_b64encode(hashlib.sha256(check.encode()).digest()).rstrip(b"=").decode()
    query_params = {"client_id": cfg["client"], "response_type": "code", "redirect_uri": redirect_url, "scope": " ".join(scope), "state": state, "code_challenge": hash_of, "code_challenge_method": "S256"}
    try:
        open_chrome(cfg["authorization_endpoint"] + "?" + urllib.parse.urlencode(query_params))
    except (OSError, subprocess.SubprocessError) as e:
        print("Could not open the browser: " + type(e).__name__)
        return 1
    expire = time.time() + TIMEOUT
    while time.time() < expire and not finish:
        machine.handle_request()
    machine.server_close()
    if finish.get("ok"):
        print("Argo token saved.")
        return 0
    print(finish.get("loi") or "Timed out. If the Microsoft tab shows AADSTS50011, the Argo Azure app has not registered the CLI redirect address.")
    return 3


if __name__ == "__main__":
    sys.exit(main())
