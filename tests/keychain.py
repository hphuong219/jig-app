#!/usr/bin/env python3
"""keychain.py — FR-100 token nằm trong Keychain. Chạy được trên .203: binary `security` giả (tests/fake_security.py) lưu vào
tệp tạm, không bao giờ chạm Keychain thật hay ~/.config/fa-cau thật. Mỗi kiểm một dòng theo mã đơn vị.

    python3 tests/keychain.py
"""
import base64
import json
import os
import stat
import subprocess
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-kc-"))
FAKE = G / "tests/fake_security.py"
KC, LOG = T / "kc/jig-test.keychain", T / "security-argv.jsonl"
KC.parent.mkdir()
for k in ("GITLAB_PAT", "JENKINS_NONPROD_TOKEN", "JENKINS_PROD_TOKEN", "ARGO_NONPROD_TOKEN", "FAKE_SECURITY_DENY"):
    os.environ.pop(k, None)
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_ARGO_TOKEN=str(T / "cfg/argo-nonprod.token"), CAU_MA_TEP=str(T / "cfg/ma.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  JIG_SECURITY_BIN=str(FAKE), JIG_KEYCHAIN=str(KC), FAKE_SECURITY_LOG=str(LOG))
(T / "goc").mkdir()
(T / "cfg").mkdir()
FAKE.chmod(FAKE.stat().st_mode | 0o111)

import argo_sso  # noqa: E402
import argo_token  # noqa: E402
import cai_dat  # noqa: E402
import keychain  # noqa: E402
from cau import runner  # noqa: E402
from man.setup.cau import setup

sai = 0


def check(ten: str, ok: bool, them="") -> None:
    global sai
    print(("ok   " if ok else "HONG ") + "FR-100 " + ten + ("" if ok else " " + json.dumps(them, ensure_ascii=False, default=str)[:400]))
    sai += not ok


def jwt(sec: int, tag: str = "a") -> str:
    body = base64.urlsafe_b64encode(json.dumps({"exp": int(time.time()) + sec}).encode()).decode().rstrip("=")
    return f"eyJ{tag}hbGci.{body}.sig{tag}"


def store() -> dict:
    return json.loads(KC.read_text()) if KC.is_file() else {}


def files() -> list:
    return sorted(str(p.relative_to(T)) for p in T.rglob("*") if p.is_file() and p.parent != KC.parent and p != LOG)


GL, JK, JP, AG = "glpat-KHONG-DUOC-LO-123", "phuong:" + "a1" * 12, "phuong:" + "b2" * 12, jwt(3600)
AP = jwt(7200)  # D-18: token Argo PROD trong devops.env cũng vào Keychain
ENV = cai_dat.env_file()
ARGO = cai_dat.argo_file()

# ── 1. di chuyển: tệp → Keychain, rồi xoá khỏi tệp ─────────────────────────────────────────────────
ENV.write_text(f"# GITLAB_PAT=vi-du\nGITLAB_URL=https://gitlab.acme.example\nGITLAB_PAT={GL}\nexport JENKINS_NONPROD_TOKEN=\"{JK}\"\nJENKINS_PROD_TOKEN={JP}\nARGO_PROD_TOKEN={AP}\n")
ENV.chmod(0o644)
ARGO.write_text(AG)
ARGO.chmod(0o600)
ARGO.with_name(ARGO.name + ".tmp").write_text(AG)  # lần ghi dở của argo_login.cjs
r = cai_dat.migrate_tokens()
s = store()
check("di chuyển: năm token vào Keychain (D-18: cả ARGO_PROD_TOKEN), dịch vụ vn.classforme.jig, tên theo biến skill đọc",
      s == {"vn.classforme.jig/GITLAB_PAT": GL, "vn.classforme.jig/JENKINS_NONPROD_TOKEN": JK, "vn.classforme.jig/JENKINS_PROD_TOKEN": JP, "vn.classforme.jig/ARGO_NONPROD_TOKEN": AG, "vn.classforme.jig/ARGO_PROD_TOKEN": AP}
      and sorted(r["chuyen"]) == sorted(keychain.NAMES) and r["loi"] == "", [r, list(s)])
check("di chuyển: devops.env chỉ còn dòng không phải token, mode 600, không còn tệp tạm",
      ENV.read_text().splitlines() == ["# GITLAB_PAT=vi-du", "GITLAB_URL=https://gitlab.acme.example"] and stat.S_IMODE(ENV.stat().st_mode) == 0o600
      and not (ENV.parent / ".devops.env.tam").exists(), ENV.read_text())
check("di chuyển: tệp argo-nonprod.token và tệp ghi dở bị xoá", not ARGO.exists() and not ARGO.with_name(ARGO.name + ".tmp").exists(), files())
leak = [t for t in (GL, JK, JP, AG, AP) if t in "".join(p.read_text(errors="replace") for p in T.rglob("*") if p.is_file() and p != KC)]
check("không còn token nào trong tệp ngoài Keychain (devops.env, thư mục cấu hình, nhật ký)", not leak, files())
check("chạy lại di chuyển khi đã xong: không gọi ghi nào, không lỗi", cai_dat.migrate_tokens() == {"chuyen": [], "loi": ""})

# ── 2. đọc: Keychain trước ──────────────────────────────────────────────────────────────────────────
check("has_token đọc Keychain", cai_dat.has_token("GITLAB_PAT") and cai_dat.has_token("JENKINS_PROD_TOKEN"))
ARGO.write_text(jwt(60, "cu"))
check("token Argo: Keychain thắng tệp cũ còn sót", argo_token.read_token() == AG and argo_token.status()["con_phut"] >= 59, argo_token.status())
ARGO.unlink()
code = "import os,to_chuc;os.environ['JENKINS_PROD_TOKEN']='DAT-SAN';to_chuc.export_env();print(os.environ.get('GITLAB_PAT')=={!r},os.environ['JENKINS_PROD_TOKEN'],os.environ.get('ARGO_NONPROD_TOKEN')=={!r},'ARGO_PROD_TOKEN' in os.environ)".format(GL, AG)
out = subprocess.run([sys.executable, "-c", code], cwd=G, capture_output=True, text=True, timeout=60).stdout.split()
check("tiến trình con: export_env đặt token từ Keychain vào biến cho skill, biến đặt sẵn vẫn thắng; D-18: token Argo PROD không vào biến của tiến trình con",
      out == ["True", "DAT-SAN", "True", "False"], out)
check("D-18: argo_token đọc token Argo PROD thẳng từ Keychain khi cần cụm prod", argo_token.read_token("prod") == AP)
out = subprocess.run([sys.executable, str(G / "argo_token.py")], cwd=G, capture_output=True, text=True, timeout=60).stdout
check("argo_token.py (tiến trình con) đọc token Argo từ Keychain, không in token", json.loads(out)["co"] and AG not in out, out)

# ── 3. lưu ở Setup: vào Keychain, không vào tệp ────────────────────────────────────────────────────
runner.run = lambda *a, limit=0, project="", env=None: (0, json.dumps({"ok": True, "ten": "phuong"}))
GL2 = "glpat-MOI-KHONG-DUOC-LO-9"
k = setup.setup_token("GITLAB_PAT", GL2)
check("Save GitLab token: vào Keychain, devops.env không có dòng token", k.get("ok") and store()["vn.classforme.jig/GITLAB_PAT"] == GL2 and "GITLAB_PAT=" not in ENV.read_text().replace("# GITLAB_PAT=", ""), k)
argo_sso.fetch_json = lambda *a, **kw: {"loggedIn": True}
AG2 = jwt(7200, "b")
k = setup.setup_argo(AG2)
check("dán token Argo: vào Keychain, không có tệp argo-nonprod.token", k == {"ok": True} and store()["vn.classforme.jig/ARGO_NONPROD_TOKEN"] == AG2 and not ARGO.exists(), k)

# ── 4. token không nằm trong argv ──────────────────────────────────────────────────────────────────
argv = LOG.read_text()
check("token không bao giờ nằm trong argv của security (ghi qua stdin -i, value hex)", not any(t in argv or t.encode().hex() in argv for t in (GL, JK, JP, AG, GL2, AG2)) and '["-i"]' in argv, argv[-300:])

# ── 5. Deny: báo rõ, giữ tệp cũ, không ghi tệp mới ─────────────────────────────────────────────────
KC.unlink()
keychain.forget()  # AC-502: DB giả bị xoá từ ngoài cầu, bỏ đệm cờ/exp
ENV.write_text(f"GITLAB_URL=https://gitlab.acme.example\nGITLAB_PAT={GL}\n")
ARGO.write_text(AG)
before = {p: (T / p).read_bytes() for p in files()}
os.environ["FAKE_SECURITY_DENY"] = "add"
r = cai_dat.migrate_tokens()
check("Deny lúc di chuyển: câu nói rõ token không chuyển được, tệp cũ giữ nguyên", "Deny" in r["loi"] and "kept" in r["loi"] and r["chuyen"] == [] and ENV.read_text() == before["goc/devops.env"].decode() and ARGO.read_text() == AG, r)
check("Deny: Setup hiện câu lỗi chuyển token", "Deny" in cai_dat.status()["keychain"])
check("Deny: token cũ vẫn dùng được (không mất token)", cai_dat.has_token("GITLAB_PAT") and argo_token.read_token() == AG)
k = setup.setup_token("JENKINS_NONPROD_TOKEN", JK)
check("Deny lúc Save token: câu Token not saved, không ghi gì ra đĩa", k.get("loi", "").startswith("Token not saved") and "Deny" in k["loi"] and "Nothing was written" in k["loi"] and "JENKINS_NONPROD_TOKEN" not in ENV.read_text(), k)
k = setup.setup_argo(AG2)
check("Deny lúc dán token Argo: báo chưa lưu, tệp cũ không bị ghi đè", k.get("loi", "").startswith("Argo token not saved") and ARGO.read_text() == AG, k)
after = {p: (T / p).read_bytes() for p in files() if p not in ("nk.log", "tt.jsonl")}
check("Deny: không có tệp mới, tệp cũ không đổi", {p: b for p, b in before.items() if p not in ("nk.log", "tt.jsonl")} == after and not KC.exists(), [sorted(before), sorted(after)])
ARGO.with_name("argo-moi.token").write_text(AG2)
os.environ["CAU_ARGO_TOKEN"] = str(ARGO.with_name("argo-moi.token"))
e = cai_dat.migrate_argo_file()
os.environ["CAU_ARGO_TOKEN"] = str(ARGO)
check("Deny sau đăng nhập argo_login.cjs: báo chưa lưu, tệp token mới bị xoá, không nằm lại trên đĩa", e.startswith("Argo token not saved") and "Deny" in e and not ARGO.with_name("argo-moi.token").exists(), e)
os.environ["FAKE_SECURITY_DENY"] = "all"
check("Keychain từ chối cả đọc: đọc lui về tệp cũ, không lỗi", argo_token.read_token() == AG and cai_dat.has_token("GITLAB_PAT"))
os.environ.pop("FAKE_SECURITY_DENY")
r = cai_dat.migrate_tokens()
check("lần mở sau Keychain cho phép: chuyển nốt, xoá tệp", r["loi"] == "" and sorted(r["chuyen"]) == ["ARGO_NONPROD_TOKEN", "GITLAB_PAT"] and not ARGO.exists() and "GITLAB_PAT" not in ENV.read_text() and cai_dat.status()["keychain"] == "", r)

# ── 6. xoá token ───────────────────────────────────────────────────────────────────────────────────
keychain.delete("GITLAB_PAT")
check("xoá token: mục biến mất, đọc ra rỗng, has_token sai", keychain.get("GITLAB_PAT") == "" and not cai_dat.has_token("GITLAB_PAT") and "vn.classforme.jig/GITLAB_PAT" not in store())
try:
    keychain.delete("GITLAB_PAT")
    gone = True
except keychain.KeychainError:
    gone = False
check("xoá token đã không còn: không lỗi", gone)
try:
    keychain.get("PATH")
    bad = False
except keychain.KeychainError:
    bad = True
check("chỉ nhận tên token đã khai", bad)

# ── 7. máy không có security (Linux) ───────────────────────────────────────────────────────────────
os.environ["JIG_SECURITY_BIN"] = str(T / "khong-co")
try:
    keychain.put("GITLAB_PAT", GL)
    refused = False
except keychain.KeychainError as e:
    refused = "not available" in str(e)
check("không có security: không lưu, nói rõ, không ghi tệp", refused and not keychain.available() and "GITLAB_PAT" not in ENV.read_text())
os.environ["JIG_SECURITY_BIN"] = str(FAKE)

# ── 8. cầu thử (e2e, app thử) không bao giờ chạm Keychain thật ────────────────────────────────────────
luu = {k: os.environ.pop(k, None) for k in ("JIG_SECURITY_BIN", "JIG_KEYCHAIN", "CAU_PORT", "CAU_MA_TEP")}
os.environ.update(CAU_PORT="8761", CAU_MA_TEP=str(T / "thu" / "ma.json"), PATH_TRUOC=os.environ.get("PATH", ""))
os.environ["PATH"] = str(T / "khong-co-path")  # security thật (nếu có) cũng không tìm được qua PATH
keychain.put("JENKINS_NONPROD_TOKEN", "tok-thu-1")
kho = T / "thu" / "keychain-thu.json"
check("cầu thử không đặt JIG_KEYCHAIN: token ghi vào kho trong thư mục thử, mode 600, không gọi security",
      keychain.get("JENKINS_NONPROD_TOKEN") == "tok-thu-1" and kho.is_file() and (kho.stat().st_mode & 0o777) == 0o600 and keychain.binary() in ("", "/usr/bin/security"))
keychain.delete("JENKINS_NONPROD_TOKEN")
check("cầu thử: xoá trong kho thử", keychain.get("JENKINS_NONPROD_TOKEN") == "")
os.environ["CAU_PORT"] = "8301"
check("cầu thật (8301) không dùng kho thử", keychain.test_store() is None)
os.environ["PATH"] = os.environ.pop("PATH_TRUOC")
for k, v in luu.items():
    os.environ.pop(k, None)
    if v is not None:
        os.environ[k] = v

import cai_dat, jig_cfg  # noqa: E401,E402

# ── 9. mở lại app không đè token đã lưu ở Setup (lỗi 1.17: thư mục skill dùng chung, Trigger/Status 401 sau khi thoát app) ──
cai_dat.OLD_ROOT = ENV.parent  # giả: devops.env của test là tệp dùng chung như ~/Documents/devops-tool-skill
JK_CU, JK_MOI = "phuong:" + "c3" * 12, "phuong:" + "d4" * 12
ENV.write_text(f"GITLAB_URL=https://gitlab.acme.example\nJENKINS_NONPROD_TOKEN={JK_CU}\n")
keychain.delete("JENKINS_NONPROD_TOKEN")
r = cai_dat.migrate_tokens()
check("dùng chung, lần đầu: token của devops.env vào Keychain, dòng của skill giữ nguyên",
      keychain.get("JENKINS_NONPROD_TOKEN") == JK_CU and f"JENKINS_NONPROD_TOKEN={JK_CU}" in ENV.read_text() and "JENKINS_NONPROD_TOKEN" in r["chuyen"], r)
k = setup.setup_token("JENKINS_NONPROD_TOKEN", JK_MOI)
r = cai_dat.migrate_tokens()  # thoát app rồi mở lại: cầu mới chạy di chuyển lúc khởi động
check("dùng chung: Save token mới ở Setup rồi mở lại app, Keychain vẫn giữ token mới, dòng cũ không đè",
      k.get("ok") and keychain.get("JENKINS_NONPROD_TOKEN") == JK_MOI and "JENKINS_NONPROD_TOKEN" not in r["chuyen"] and r["loi"] == "", [k, r])
check("dùng chung: mở lại lần nữa vẫn giữ token mới; dòng devops.env của skill không bị gỡ",
      cai_dat.migrate_tokens()["chuyen"] == [] and keychain.get("JENKINS_NONPROD_TOKEN") == JK_MOI and f"JENKINS_NONPROD_TOKEN={JK_CU}" in ENV.read_text())
cai_dat.OLD_ROOT = jig_cfg.OLD_ROOT
ENV.write_text(f"GITLAB_URL=https://gitlab.acme.example\nJENKINS_NONPROD_TOKEN={JK_CU}\n")
r = cai_dat.migrate_tokens()
check("thư mục riêng của Jig: Keychain đã có token thì giữ token đó, dòng sót trong devops.env bị gỡ",
      keychain.get("JENKINS_NONPROD_TOKEN") == JK_MOI and "JENKINS_NONPROD_TOKEN" not in ENV.read_text() and r["chuyen"] == [], r)

check("devops.env ở thư mục skill dùng chung (Documents) không bị gỡ dòng token; ở Application Support/Jig thì gỡ",
      cai_dat.shared_env(jig_cfg.OLD_ROOT / "devops.env") and not cai_dat.shared_env(jig_cfg.NEW_ROOT / "devops.env"))

src = (G / "keychain.py").read_text(encoding="utf-8")
check("mã: không in, không ghi nhật ký value; ghi qua -i và -X", "print(" not in src and "log_event" not in src and '["-i"]' in src and "-X {value.encode('utf-8').hex()}" in src)
check("bản dựng có keychain.py", "keychain.py" in (G / "build-app.sh").read_text())
print("XANH" if not sai else f"HONG {sai}")
sys.exit(1 if sai else 0)
