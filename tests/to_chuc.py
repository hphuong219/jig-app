#!/usr/bin/env python3
"""AC-171 (FR-84): địa chỉ của tổ chức ở Setup, phần cầu. HOME, tệp lưu, devops.env, skill, máy Jenkins/GitLab/Argo/AWS đều giả
(HTTPS thật trên loopback với chứng chỉ tự ký, tin qua SSL_CERT_FILE). Không cần Mac, không đụng ~/.config/fa-cau thật.
Mỗi kiểm in một dòng theo mã đơn vị. `python3 tests/to_chuc.py AC-171`."""
import json
import os
import shutil
import socket
import ssl
import stat
import subprocess
import sys
import tempfile
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-tc-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
(T / "h").mkdir()
SK = T / "goc/.skills/jenkins/scripts"
SK.mkdir(parents=True)
TOKENS = {"GITLAB_PAT": "glpat-KHONG-DUOC-LO-171", "JENKINS_NONPROD_TOKEN": "u171:abcdef0123456789abcdef0123456789"}
DEVOPS_ENV = T / "goc/devops.env"
DEVOPS_ENV.write_text("".join(f"{k}={v}\n" for k, v in TOKENS.items()))  # chưa có dòng URL: phần 1–3 đo Setup và mặc định
# skill giả theo đúng luật của skill thật: biến môi trường > devops.env > mặc định
(SK / "jenkins.py").write_text('''import os
DEFAULT_URLS = {"GITLAB_URL": "https://gitlab.mac-dinh-skill", "JENKINS_NONPROD_URL": "https://jenkins.mac-dinh-skill", "ARGO_NONPROD_URL": "https://argo.mac-dinh-skill"}
def tokens():
    d = {}
    for l in open(os.path.join(os.environ["DEVOPS_TOOL_HOME"], "devops.env")):
        k, _, v = l.strip().partition("=")
        d[k] = v
    return d
def token(k): return (os.environ.get(k) or tokens().get(k) or "").strip()
def cfg_url(k): return (token(k) or DEFAULT_URLS[k]).rstrip("/")
def findjobs(*a): return []
def glproj(*a): return []
''')
for k in ("JENKINS_NONPROD_URL", "GITLAB_URL", "ARGO_URL", "ARGO_NONPROD_URL", "AWS_SSO_START_URL", "SSL_CERT_FILE", "HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T / "h"), CAU_TO_CHUC_TEP=str(T / "h/cfg/to-chuc.json"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "h/ma.json"),
                  CAU_NHAT_KY=str(T / "h/nk.log"), CAU_KHOA_APP_TEP=str(T / "h/khoa"), CAU_CONG_CU_TEP=str(T / "h/cong-cu.json"), AWS_CONFIG_FILE=str(T / "aws/config"),
                  CAU_ARGO_TOKEN=str(T / "h/argo.token"), NO_PROXY="*", no_proxy="*", **TOKENS)
import to_chuc as O  # noqa: E402

broken = []
only = sys.argv[1:]


def check(code: str, name: str, correct: bool, more: str = "") -> None:
    print(("ok   " if correct else "HONG ") + f"{code} {name}" + (f"  ({str(more)[:300]})" if more and not correct else ""))
    if not correct:
        broken.append(code)


saved = lambda: json.loads(O.file().read_text()) if O.file().is_file() else {}

# ── 1. dạng địa chỉ ──────────────────────────────────────────────────────────────────────────────────────────────
n = O.normalize
check("AC-171", "https có tên máy: nhận, bỏ / cuối, tên máy về chữ thường, giữ cổng", n("jenkins", "https://Jenkins.Example.com:8443/") == ("https://jenkins.example.com:8443", ""))
check("AC-171", "khoảng trắng hai đầu (dán thừa) được bỏ", n("gitlab", "  https://gitlab.example.com \n") == ("https://gitlab.example.com", ""))
bad = {"http://jenkins.example.com": "https://", "jenkins.example.com": "https://", "https://": "host name", "https:///x": "host name", "https://jen kins.example.com": "spaces",
       "https://jenkins.example.com/\tx": "spaces", "https://u:p@jenkins.example.com": "user name", "https://jenkins.example.com/job/x": "path after the host",
       "https://jenkins.example.com?x=1": "after ? or #", "https://jenkins.example.com/#x": "after ? or #", "https://-x.example.com": "host name", "https://x..com": "host name",
       "javascript:alert(1)": "https://", "https://jenkins.example.com:99999": "valid", "https://" + "a" * 300 + ".com": "too long", "ftp://x.com": "https://",
       "https://jenkins.example.com/?": "after ? or #"}
wrong = {t: n("jenkins", t) for t in bad}
check("AC-171", "sai dạng thì có câu lỗi đúng chỗ sai, không có địa chỉ: " + ", ".join(sorted(bad)[:4]) + "…",
      all(u == "" and bad[t] in e for t, (u, e) in wrong.items()), {t: v for t, v in wrong.items() if not (v[0] == "" and bad[t] in v[1])})
check("AC-171", "AWS được có đường (/start), bỏ #/ của trang portal; Jenkins, GitLab, Argo thì không",
      n("aws", "https://d-123abc.awsapps.com/start/#/") == ("https://d-123abc.awsapps.com/start", "") and n("aws", O.FIELDS["aws"]["mac_dinh"]) == (O.FIELDS["aws"]["mac_dinh"], "")
      and n("argo", "https://argo.example.com/applications")[1] != "" and n("aws", "https://d-1.awsapps.com/start?x=1")[1] != "" and n("aws", "https://d-1.awsapps.com/st%20art")[1] != "")
check("AC-171", "mặc định của cả bốn ô đúng dạng", all(n(k, f["mac_dinh"]) == (f["mac_dinh"], "") for k, f in O.FIELDS.items()))

# ── 2. thứ tự: biến môi trường > Setup > mặc định ────────────────────────────────────────────────────────────────
check("AC-171", "chưa đặt gì: bốn ô là mặc định, nguồn mac-dinh", [(r["ten"], r["url"], r["nguon"]) for r in O.rows()] == [(k, f["mac_dinh"], "mac-dinh") for k, f in O.FIELDS.items()])
import argo_sso  # noqa: E402
import cai_dat  # noqa: E402
import du_an  # noqa: E402

JK = "https://jenkins.acme.example"
k = O.save({"jenkins": JK + "/", "gitlab": "https://gitlab.acme.example", "argo": "https://argo.acme.example", "aws": "https://d-9.awsapps.com/start"})
check("AC-171", "Save bốn ô đúng: ok, nguồn nguoi-dung, tệp có đủ bốn ô", k.get("ok") and [r["nguon"] for r in k["ds"] if "chung" not in r] == ["nguoi-dung"] * 4 and sorted(saved()) == ["argo", "aws", "gitlab", "jenkins"], k)
mode = stat.S_IMODE(O.file().stat().st_mode)
check("AC-171", "tệp lưu quyền 600, thư mục 700", mode == 0o600 and stat.S_IMODE(O.file().parent.stat().st_mode) == 0o700, oct(mode))
url_job = du_an.url_job(JK, "SIT", next(iter(du_an.SERVICES)))
check("AC-171", "dùng ngay không nhập lại mô-đun: du_an nhận build của Jenkins mới, bỏ Jenkins cũ",
      du_an.build_correct(url_job + "12/") and not du_an.build_correct(du_an.url_job(O.FIELDS["jenkins"]["mac_dinh"], "SIT", next(iter(du_an.SERVICES))) + "12/"))
L = cai_dat.links()
check("AC-171", "dùng ngay: link token ở Setup theo GitLab, Jenkins mới; argo_sso, AWS theo ô mới",
      L["gitlab"].startswith("https://gitlab.acme.example/-/user_settings/") and L["jenkins"] == JK + "/me/configure" and L["jenkins_id"].startswith(JK + "/me/api/json")
      and argo_sso.argo_url() == "https://argo.acme.example" and cai_dat.aws_url() == "https://d-9.awsapps.com/start", L)
os.environ["JENKINS_NONPROD_URL"] = "http://127.0.0.1:9/"
os.environ["ARGO_NONPROD_URL"] = "http://127.0.0.1:7"
r = {x["ten"]: x for x in O.rows()}
check("AC-171", "biến môi trường thắng giá trị lưu: nguồn env, tên biến JENKINS_NONPROD_URL, không kiểm dạng (http của test vẫn chạy)",
      r["jenkins"]["url"] == "http://127.0.0.1:9" and r["jenkins"]["nguon"] == "env" and r["jenkins"]["bien"] == "JENKINS_NONPROD_URL" and r["jenkins"]["luu"] == JK, r["jenkins"])
check("AC-171", "Argo: ARGO_NONPROD_URL cũng là biến của ô, ghi đúng tên biến", r["argo"]["nguon"] == "env" and r["argo"]["bien"] == "ARGO_NONPROD_URL" and r["argo"]["url"] == "http://127.0.0.1:7")
os.environ["ARGO_URL"] = "http://127.0.0.1:8"
check("AC-171", "ARGO_URL và ARGO_NONPROD_URL cùng đặt: ARGO_URL thắng", O.locate("argo") == ("http://127.0.0.1:8", "env", "ARGO_URL"))
before = saved()
k = O.save({"jenkins": "https://khac.example", "gitlab": "https://gitlab2.acme.example"})
check("AC-171", "Save khi ô đang đặt bằng biến: bỏ qua ô đó, ô khác vẫn lưu", k.get("ok") and saved()["jenkins"]["url"] == before["jenkins"]["url"] and saved()["gitlab"]["url"] == "https://gitlab2.acme.example", saved())
for v in ("JENKINS_NONPROD_URL", "ARGO_NONPROD_URL", "ARGO_URL"):
    os.environ.pop(v)
check("AC-171", "bỏ biến: về giá trị lưu ở Setup", O.locate("jenkins") == (JK, "nguoi-dung", ""))

# ── 3. sai không lưu gì, trống về mặc định ────────────────────────────────────────────────────────────────────────
before = O.file().read_bytes()
k = O.save({"jenkins": "https://jenkins.moi.example", "gitlab": "http://gitlab.example", "argo": "https://argo.example/x"})
check("AC-171", "một ô sai: báo đúng ô gitlab, argo, không lưu ô nào kể cả jenkins đúng",
      "loi" in k and sorted(k.get("hang", {})) == ["argo", "gitlab"] and "https://" in k["hang"]["gitlab"] and O.file().read_bytes() == before, k)
k = O.save({"jenkins": "", "aws": "   "})
r = {x["ten"]: x for x in O.rows()}
check("AC-171", "ô trống rồi Save: về mặc định, tệp không còn ô đó", k.get("ok") and r["jenkins"]["nguon"] == "mac-dinh" and r["jenkins"]["url"] == O.FIELDS["jenkins"]["mac_dinh"]
      and r["aws"]["nguon"] == "mac-dinh" and "jenkins" not in saved() and "aws" not in saved(), saved())
k = O.save({"argo": O.FIELDS["argo"]["mac_dinh"] + "/"})
check("AC-171", "nhập đúng bằng mặc định: không ghi, nguồn mặc định", k.get("ok") and "argo" not in saved() and O.locate("argo")[1] == "mac-dinh")
O.file().write_text(json.dumps({"jenkins": {"url": "http://evil.example"}, "gitlab": {"url": "https://gitlab.ok.example"}, "argo": "rac", "la": {"url": "https://x.example"}}))
check("AC-171", "tệp bị sửa tay sai dạng: dòng sai bị bỏ, dòng đúng vẫn dùng", O.url("jenkins") == O.FIELDS["jenkins"]["mac_dinh"] and O.url("gitlab") == "https://gitlab.ok.example" and O.url("argo") == O.FIELDS["argo"]["mac_dinh"])
O.file().write_text("{hỏng")
check("AC-171", "tệp hỏng: về mặc định, không văng", O.url("gitlab") == O.FIELDS["gitlab"]["mac_dinh"])
O.file().unlink()

# ── 3b. dòng URL trong devops.env: sau Setup, trước mặc định ─────────────────────────────────────────────────────
DEVOPS_ENV.write_text("# GITLAB_URL=https://comment.example\n" + "".join(f"{k}={v}\n" for k, v in TOKENS.items())
                      + 'export JENKINS_NONPROD_URL="https://Jenkins.devops-env.example/"\nGITLAB_URL=https://gitlab.devops-env.example\n'
                      + "ARGO_NONPROD_URL=http://argo.sai-dang.example\nARGO_URL=https://argo.devops-env.example\nAWS_SSO_START_URL=https://d-5.awsapps.com/start\n")
r = {x["ten"]: x for x in O.rows()}
check("AC-171", "devops.env có dòng URL, Setup chưa đặt: ô lấy dòng đó, nguồn devops-env, tên khoá đúng (export, dấu nháy, / cuối, chữ hoa như skill đọc)",
      (r["jenkins"]["url"], r["jenkins"]["nguon"], r["jenkins"]["bien"]) == ("https://jenkins.devops-env.example", "devops-env", "JENKINS_NONPROD_URL")
      and (r["gitlab"]["url"], r["gitlab"]["nguon"]) == ("https://gitlab.devops-env.example", "devops-env") and r["aws"]["nguon"] == "devops-env", r)
check("AC-171", "devops.env: dòng sai dạng (ARGO_NONPROD_URL http://) bị bỏ, lấy dòng đúng kế tiếp ARGO_URL; dòng # không tính",
      (r["argo"]["url"], r["argo"]["bien"]) == ("https://argo.devops-env.example", "ARGO_URL") and "comment.example" not in json.dumps(r), r["argo"])
check("AC-171", "devops.env: chỗ ô trống sẽ về là dòng devops.env (mac_dinh, ve_nguon cho chữ mờ)", r["jenkins"]["mac_dinh"] == "https://jenkins.devops-env.example" and r["jenkins"]["ve_nguon"] == "devops-env")
check("AC-171", "devops.env: link token và Jenkins của du_an theo dòng devops.env", cai_dat.links()["jenkins"] == "https://jenkins.devops-env.example/me/configure" and O.url("jenkins") == "https://jenkins.devops-env.example")
k = O.save({"gitlab": "https://gitlab.setup.example"})
check("AC-171", "Setup thắng devops.env", k.get("ok") and O.locate("gitlab") == ("https://gitlab.setup.example", "nguoi-dung", ""))
os.environ["GITLAB_URL"] = "http://127.0.0.1:6"
check("AC-171", "biến của tiến trình thắng cả Setup lẫn devops.env", O.locate("gitlab") == ("http://127.0.0.1:6", "env", "GITLAB_URL"))
os.environ.pop("GITLAB_URL")
k = O.save({"gitlab": ""})
check("AC-171", "ô trống rồi Save: về dòng devops.env, không về mặc định AEH", k.get("ok") and O.locate("gitlab") == ("https://gitlab.devops-env.example", "devops-env", "GITLAB_URL") and "gitlab" not in saved())
k = O.save({"jenkins": "https://jenkins.devops-env.example", "argo": O.FIELDS["argo"]["mac_dinh"]})
check("AC-171", "nhập đúng dòng devops.env: không ghi; nhập mặc định AEH khi devops.env khác: ghi, để Setup thắng",
      k.get("ok") and "jenkins" not in saved() and saved().get("argo", {}).get("url") == O.FIELDS["argo"]["mac_dinh"] and O.locate("argo")[1] == "nguoi-dung", saved())
leak = json.dumps([O.devops_env(), O.rows(), saved()])
check("AC-171", "không lộ giá trị khác của devops.env: token không có trong kết quả đọc, hàng Setup, tệp lưu",
      not any(v in leak for v in TOKENS.values()) and not any(v in O.file().read_text() for v in TOKENS.values()), leak[:200])
src = (G / "to_chuc.py").read_text()
check("AC-171", "to_chuc.py chỉ giữ các khoá URL của devops.env (không có PAT, TOKEN)", "if k not in want:" in src and "PAT" not in src.split("def devops_env()")[1].split("def fallback")[0])
O.file().unlink()
DEVOPS_ENV.write_text("GITLAB_URL=https://gitlab.cu-trong-devops-env.example\n" + "".join(f"{k}={v}\n" for k, v in TOKENS.items()))

# ── 4. tiến trình con và skill dùng đúng địa chỉ Setup đang hiện ─────────────────────────────────────────────────
O.save({"gitlab": "https://gitlab.setup.example", "jenkins": "https://jenkins.setup.example", "argo": "https://argo.setup.example"})
code = "import json, jenkins_cfm as K; print(json.dumps([K.J.cfg_url(k) for k in ('GITLAB_URL', 'JENKINS_NONPROD_URL', 'ARGO_NONPROD_URL')]))"
r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60)
got = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 and r.stdout.strip() else r.stderr[-300:]
check("AC-171", "jenkins_cfm (tiến trình con): skill dùng GitLab, Jenkins, Argo của Setup, thắng GITLAB_URL cũ trong devops.env",
      got == ["https://gitlab.setup.example", "https://jenkins.setup.example", "https://argo.setup.example"], got)
r = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60, env={**os.environ, "GITLAB_URL": "http://127.0.0.1:5"})
got = json.loads(r.stdout.strip().splitlines()[-1]) if r.returncode == 0 and r.stdout.strip() else r.stderr[-300:]
check("AC-171", "tiến trình con có GITLAB_URL của người dùng: biến vẫn thắng Setup", isinstance(got, list) and got[0] == "http://127.0.0.1:5", got)
r = subprocess.run([sys.executable, "-c", "import os, to_chuc as O; O.export_env(); print(os.environ['ARGO_URL'], os.environ['ARGO_NONPROD_URL'], os.environ['AWS_SSO_START_URL'])"],
                   cwd=G, capture_output=True, text=True, timeout=30)
check("AC-171", "export_env đặt đủ ARGO_URL, ARGO_NONPROD_URL cho skill argo và argo_login.cjs", r.stdout.split() == ["https://argo.setup.example"] * 2 + [O.FIELDS["aws"]["mac_dinh"]], r.stdout + r.stderr[-200:])
src_ok = all("to_chuc.export_env()" in (G / f).read_text() for f in ("jenkins_cfm.py", "argo_token.py", "doi_chieu_env.py"))
check("AC-171", "ba tiến trình con gọi skill (jenkins_cfm, argo_token, doi_chieu_env) đều gọi export_env", src_ok)

from cau import runner  # noqa: E402
from man.setup.cau import setup as S  # noqa: E402
from nguon.argo import login as CA  # noqa: E402  FR-215: đăng nhập Argo ở nguon/argo

runner.memory["x|jk"] = (time.time(), {"cu": 1})
k = S.setup_org_save({"argo": "https://argo.cau.example", "aws": "https://d-77.awsapps.com/start"})
st = S.setup_status()
check("AC-171", "cầu: Save bỏ bộ đệm đọc cũ, trả link token mới, Setup có mục to_chuc và lien_ket",
      k.get("ok") and not runner.memory and k["lien_ket"]["argo"] == "https://argo.cau.example" and {x["ten"]: x["url"] for x in st["to_chuc"]}["aws"] == "https://d-77.awsapps.com/start"
      and st["lien_ket"]["jenkins"] == "https://jenkins.setup.example/me/configure", [k, st.get("lien_ket")])
check("AC-171", "cầu không tự đặt biến môi trường của mình (Setup không được tưởng là biến của người dùng)",
      not any(os.environ.get(v) for v in ("GITLAB_URL", "JENKINS_NONPROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "AWS_SSO_START_URL")))
check("AC-171", "app Mac và tab Argo đọc url Argo mới từ argo_view", CA.argo_view()["url"] == "https://argo.cau.example")
seen = {}


class FakePopen:
    def __init__(self, cmd, **kw):
        seen.update(cmd=cmd, env=kw.get("env") or {})
        self.returncode = 0

    def communicate(self, timeout=None):
        return "", ""


old_popen, CA.subprocess.Popen = CA.subprocess.Popen, FakePopen
CA.argo_lock.acquire()  # run_argo_login chạy trong luồng đã giữ khoá, rồi tự nhả
try:
    CA.run_argo_login(True)
finally:
    CA.subprocess.Popen = old_popen
check("AC-171", "argo_login.cjs được bật với ARGO_URL của Setup", seen.get("env", {}).get("ARGO_URL") == "https://argo.cau.example", seen.get("env", {}).get("ARGO_URL"))
name = cai_dat.ensure_session()
cfg = Path(os.environ["AWS_CONFIG_FILE"]).read_text()
O.save({"aws": "https://d-88.awsapps.com/start"})
name2 = cai_dat.ensure_session()
cfg2 = Path(os.environ["AWS_CONFIG_FILE"]).read_text()
check("AC-171", "AWS: sso-session tạo theo trang đăng nhập của Setup; đổi trang thì tạo phiên mới tên khác, giữ phiên cũ",
      name == "aeh" and "sso_start_url = https://d-77.awsapps.com/start" in cfg and name2 == "aeh-jig" and "sso_start_url = https://d-88.awsapps.com/start" in cfg2
      and cai_dat.aeh_session() == "aeh-jig" and cfg2.count("[sso-session") == 2, cfg2)
O.save({"aws": "https://d-99.awsapps.com/start"})
check("AC-171", "AWS: đã có aeh và aeh-jig của trang cũ thì phiên mới là aeh-jig-2, không trùng tên", cai_dat.ensure_session() == "aeh-jig-2")
log = (T / "h/nk.log").read_text() if (T / "h/nk.log").is_file() else ""
check("AC-171", "nhật ký ghi việc đổi địa chỉ (tên ô, không ghi giá trị)", "to-chuc" in log and "argo" in log and "argo.cau.example" not in log, log[-200:])

# ── 5. Check: GET nhẹ, không token, không theo chuyển hướng, ≤ 5 s ───────────────────────────────────────────────
subprocess.run(["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost", "-keyout", str(T / "k.pem"), "-out", str(T / "c.pem"),
                "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1"], check=True, capture_output=True, timeout=60)
reqs: dict = {}


def server(tag, reply, tls=True):
    class H(BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            reqs.setdefault(tag, []).append({"dong": self.requestline, "head": dict(self.headers.items()), "tho": str(self.headers)})
            code, head, body = reply(self)
            self.send_response(code)
            for a, b in head.items():
                self.send_header(a, b)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        do_POST = do_PUT = do_DELETE = do_GET

    s = ThreadingHTTPServer(("127.0.0.1", 0), H)
    s.daemon_threads = True
    if tls:
        c = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        c.load_cert_chain(T / "c.pem", T / "k.pem")
        s.socket = c.wrap_socket(s.socket, server_side=True)
    threading.Thread(target=s.serve_forever, daemon=True).start()
    servers.append(s)
    return s.server_address[1]


servers: list = []
J = lambda d: json.dumps(d).encode()
p_jk = server("jenkins", lambda h: (403, {"X-Jenkins": "2.462.3", "Content-Type": "text/html"}, b"<html>Authentication required</html>"))
p_gl = server("gitlab", lambda h: (401, {"Content-Type": "application/json"}, J({"message": "401 Unauthorized"})))
p_ag = server("argo", lambda h: (200, {"Content-Type": "application/json"}, J({"url": "https://argo", "oidcConfig": {"name": "Azure"}})))
p_la = server("la", lambda h: (200, {}, b"ok"))
p_aws = server("aws", lambda h: (302, {"Location": f"https://127.0.0.1:{p_la}/login?token=x"}, b""))
p_html = server("html", lambda h: (200, {"Content-Type": "text/html"}, b"<html>hello</html>"))
p_500 = server("loi", lambda h: (502, {}, b"bad gateway"))
p_cham = server("cham", lambda h: (time.sleep(9), (200, {}, b""))[1])
p_http = server("http", lambda h: (200, {"X-Jenkins": "2.1"}, b"{}"), tls=False)
os.environ["SSL_CERT_FILE"] = str(T / "c.pem")
(T / "h/argo.token").write_text("eyJhbGciOiJub25lIn0.eyJleHAiOjk5OTk5OTk5OTl9.ARGO-KHONG-DUOC-LO")
TOKENS["argo"] = "ARGO-KHONG-DUOC-LO"

before = O.file().read_bytes()
t0 = time.time()
kj = S.setup_org_check("jenkins", f"https://127.0.0.1:{p_jk}")
kg = O.check("gitlab", f"https://127.0.0.1:{p_gl}/")
ka = O.check("argo", f"https://127.0.0.1:{p_ag}")
kw = O.check("aws", f"https://127.0.0.1:{p_aws}/start")
check("AC-171", "Check Jenkins giả: nhận ra Jenkins qua X-Jenkins dù 403", kj.get("ok") and kj.get("nhan_ra") and "Jenkins 2.462.3" in kj["ket_qua"], kj)
check("AC-171", "Check GitLab giả: /api/v4/version không token trả 401 JSON vẫn nhận ra", kg.get("ok") and kg.get("nhan_ra"), kg)
check("AC-171", "Check Argo giả: /api/v1/settings công khai nhận ra", ka.get("ok") and ka.get("nhan_ra"), ka)
check("AC-171", "Check AWS giả trả 302: báo được, không theo chuyển hướng: máy lạ không nhận yêu cầu nào", kw.get("ok") and not reqs.get("la"), [kw, reqs.get("la")])
allreq = [x for v in reqs.values() for x in v]
heads = {h.lower() for x in allreq for h in x["head"]}
raw = " ".join(x["tho"] + x["dong"] for x in allreq)
check("AC-171", "Check chỉ GET, đúng đường đọc nhẹ của từng dịch vụ", [x["dong"].split()[:2] for x in allreq] == [["GET", "/api/json"], ["GET", "/api/v4/version"], ["GET", "/api/v1/settings"], ["GET", "/start"]],
      [x["dong"] for x in allreq])
check("AC-171", "Check không gửi token, cookie hay header xác thực nào, dù GITLAB_PAT, JENKINS_NONPROD_TOKEN, token Argo đang có",
      not heads & {"authorization", "private-token", "cookie", "x-api-key", "proxy-authorization"} and not any(v in raw for v in TOKENS.values()), sorted(heads))
check("AC-171", "Check không lưu gì", O.file().read_bytes() == before)
k = O.check("jenkins", f"https://127.0.0.1:{p_html}")
check("AC-171", "máy trả lời nhưng không phải Jenkins: báo trả lời được nhưng không giống Jenkins", k.get("ok") and k.get("nhan_ra") is False and "does not look like Jenkins" in k["ket_qua"], k)
k = O.check("argo", f"https://127.0.0.1:{p_500}")
check("AC-171", "máy trả 5xx: báo lỗi máy chủ", "502" in k.get("loi", ""), k)
t1 = time.time()
k = O.check("gitlab", f"https://127.0.0.1:{p_cham}")
dt = time.time() - t1
check("AC-171", f"máy treo: Check trả lời trong ≤ 5 s ({dt:.1f} s), câu did not answer", dt <= 5.0 and "did not answer within 5 s" in k.get("loi", ""), [dt, k])
s = socket.socket()
s.bind(("127.0.0.1", 0))
free = s.getsockname()[1]
s.close()
t1 = time.time()
k = O.check("jenkins", f"https://127.0.0.1:{free}")
check("AC-171", "cổng không ai nghe: báo không tới được, nhanh", "refused" in k.get("loi", "") or "Cannot reach" in k.get("loi", ""), k)
orig_gai = socket.getaddrinfo
socket.getaddrinfo = lambda *a, **k: (time.sleep(8), orig_gai(*a, **k))[1]  # phân giải tên treo: hạn của urlopen không che bước này
t1 = time.time()
k = O.check("jenkins", "https://dns-treo.example")
dt = time.time() - t1
socket.getaddrinfo = orig_gai
check("AC-171", f"phân giải tên treo: Check vẫn trả lời trong ≤ 5 s ({dt:.1f} s)", dt <= 5.0 and "did not answer within 5 s" in k.get("loi", ""), [dt, k])
k = O.check("jenkins", "https://khong-co-may-nay.invalid")
check("AC-171", "tên máy không có: câu Cannot find kèm gợi ý VPN", "Cannot find khong-co-may-nay.invalid" in k.get("loi", ""), k)
os.environ.pop("SSL_CERT_FILE")
k = O.check("jenkins", f"https://127.0.0.1:{p_jk}")
check("AC-171", "chứng chỉ máy này không tin: báo chứng chỉ, không nhận bừa", "certificate" in k.get("loi", ""), k)
os.environ["SSL_CERT_FILE"] = str(T / "c.pem")
n_before = sum(len(v) for v in reqs.values())
k = O.check("jenkins", f"http://127.0.0.1:{p_http}")
check("AC-171", "Check ô đang gõ sai dạng: báo lỗi dạng, không gọi mạng", "https://" in k.get("loi", "") and sum(len(v) for v in reqs.values()) == n_before, k)
os.environ["JENKINS_NONPROD_URL"] = f"http://127.0.0.1:{p_http}"
k = O.check("jenkins", "")
check("AC-171", "Check ô trống: thử địa chỉ đang dùng, kể cả biến http của test", k.get("ok") and k.get("nhan_ra") and k["url"] == f"http://127.0.0.1:{p_http}", k)
os.environ.pop("JENKINS_NONPROD_URL")
check("AC-171", "Check tên ô lạ bị từ chối", O.check("rac", "https://x.example").get("loi") == "Unknown address.")
total = time.time() - t0

# ── 6. route của cầu và tệp thật ─────────────────────────────────────────────────────────────────────────────────
srv = (G / "man/setup/cau/__init__.py").read_text() + (G / "man/setup/cau/midnight.py").read_text()  # FR-215: đường của màn Setup; Jig Midnight: /setup/m trả cai_dat.links() (midnight.py)
check("AC-171", "cầu có route /cai-dat/to-chuc và /cai-dat/to-chuc/kiem", '"/cai-dat/to-chuc"' in srv and '"/cai-dat/to-chuc/kiem"' in srv and "cai_dat.links()" in srv)
check("AC-171", "không còn địa chỉ tổ chức viết cứng ngoài to_chuc.py (cai_dat, du_an, argo_sso)",
      all("systematicfunctions.com" not in (G / f).read_text() and "authenticeducationhub.com" not in (G / f).read_text() and "ssoins-" not in (G / f).read_text()
          for f in ("cai_dat.py", "du_an.py", "argo_sso.py", "man/setup/cau/setup.py", "man/argo/cau/argo.py")))
bd = (G / "build-app.sh").read_text().split("cp devops_cau.py", 1)[1].split("\n", 1)[0]
check("AC-171", "bản dựng app chép to_chuc.py cạnh cai_dat.py, du_an.py (thiếu thì cầu trong Jig.app không mở)", " to_chuc.py " in bd, bd[:200])
check("AC-171", "test không ghi vào ~/.config/fa-cau thật", str(O.file()).startswith(str(T)))
for s in servers:
    s.shutdown()
    s.server_close()
shutil.rmtree(T, ignore_errors=True)
sys.exit(1 if [m for m in broken if not only or m in only] else 0)
