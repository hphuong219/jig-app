"""gia_aws_sso.py — AWS giả trên 127.0.0.1 cho AC-732 (S-1), chép từ phiên XÉT của jig-svc-secret: sso-oidc CreateToken, sso GetRoleCredentials, sts GetCallerIdentity, secretsmanager ListSecrets.
XOAY=1: refresh token dùng một lần (lần dùng thứ hai → InvalidGrantException). TRE: giây trễ của CreateToken.
Access token cũ (AT0) coi là hết hạn ở server → GetRoleCredentials 401 Unauthorized."""
import json, os, sys, threading, time, itertools
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs

XOAY = os.environ.get("XOAY") == "1"
TRE = float(os.environ.get("TRE", "0.3"))
lock = threading.Lock()
valid_rt = {"RT0"}
valid_at = {"AT0"} if os.environ.get("AT0_OK") == "1" else set()
n = itertools.count(1)
stats = {"create_ok": 0, "create_fail": 0, "grc_ok": 0, "grc_401": 0}


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, body, ctype="application/json", err=None):
        b = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(b)))
        if err:
            self.send_header("x-amzn-ErrorType", err)
        self.end_headers()
        self.wfile.write(b)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path == "/stats":
            return self._send(200, json.dumps(stats))
        if u.path.startswith("/federation/credentials"):
            tok = self.headers.get("x-amz-sso_bearer_token")
            with lock:
                ok = tok in valid_at
                stats["grc_ok" if ok else "grc_401"] += 1
            if not ok:
                return self._send(401, json.dumps({"message": "Session token not found or invalid"}), err="UnauthorizedException")
            exp = int((time.time() + 3600) * 1000)
            return self._send(200, json.dumps({"roleCredentials": {"accessKeyId": "AKIAFAKE", "secretAccessKey": "x", "sessionToken": "y", "expiration": exp}}))
        self._send(404, "{}")

    def do_POST(self):
        u = urlparse(self.path)
        ln = int(self.headers.get("Content-Length") or 0)
        body = self.rfile.read(ln).decode() if ln else ""
        if u.path == "/token":
            d = json.loads(body or "{}")
            rt = d.get("refreshToken")
            with lock:
                ok = rt in valid_rt
                if ok and XOAY:
                    valid_rt.discard(rt)
            time.sleep(TRE)
            if not ok:
                with lock:
                    stats["create_fail"] += 1
                return self._send(400, json.dumps({"error": "invalid_grant", "error_description": "refresh token used"}), err="InvalidGrantException")
            i = next(n)
            with lock:
                valid_at.add(f"AT{i}")
                valid_rt.add(f"RT{i}")
                stats["create_ok"] += 1
            return self._send(200, json.dumps({"accessToken": f"AT{i}", "expiresIn": 3600, "refreshToken": f"RT{i}", "tokenType": "Bearer"}))
        tgt = self.headers.get("X-Amz-Target") or ""
        if "ListSecrets" in tgt:
            return self._send(200, json.dumps({"SecretList": [{"Name": "sit/svc-a"}]}), ctype="application/x-amz-json-1.1")
        if "GetCallerIdentity" in body:
            xml = ('<GetCallerIdentityResponse xmlns="https://sts.amazonaws.com/doc/2011-06-15/"><GetCallerIdentityResult>'
                   '<Arn>arn:aws:sts::000000000000:assumed-role/R/u</Arn><UserId>X</UserId><Account>000000000000</Account>'
                   '</GetCallerIdentityResult><ResponseMetadata><RequestId>1</RequestId></ResponseMetadata></GetCallerIdentityResponse>')
            return self._send(200, xml, ctype="text/xml")
        self._send(404, "{}")


if __name__ == "__main__":
    s = ThreadingHTTPServer(("127.0.0.1", int(sys.argv[1]) if len(sys.argv) > 1 else 0), H)
    print(s.server_address[1], flush=True)  # cổng thật (0 = hệ điều hành chọn)
    s.serve_forever()
