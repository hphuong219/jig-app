#!/usr/bin/env python3
"""FR-104: trạng thái kết nối dùng chung. HOME tạm, skill giả qua runner.run: không gọi mạng, không đọc ~/.aws thật."""
import datetime
import hashlib
import json
import os
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-kn-"))
os.environ.update(JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"))  # FR-100: security giả, không chạm Keychain thật
(T / "goc").mkdir()
os.environ.update(HOME=str(T), DEVOPS_TOOL_HOME=str(T / "goc"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_NHAT_KY=str(T / "nk.log"))
os.environ["CAU_AWS_SSO_CACHE"] = str(T / "aws/sso/cache")  # AC-395: connections và sso.py cùng đọc sso.cache_dir()
import cai_dat  # noqa: E402
from cau import connections as K, runner  # noqa: E402
setup = K  # FR-215: kiểm dịch vụ (setup_check) ở lõi, cùng module với Connections

hong = 0


def kiem(ten, dung, chi="", ma="FR-104"):
    global hong
    print(("ok   " if dung else "HONG ") + ma + " " + ten + ("" if dung else f"  {chi}"))
    hong += 0 if dung else 1


goi = []
tra = {"jenkins": (0, '{"ok": true}'), "gitlab": (0, '{"ok": false, "ma": 401}')}
runner.run = lambda *a, **k: (goi.append(a[1]), tra[a[1]])[1]
co = {"jenkins": True, "gitlab": True, "aws_cli": True, "boto3": True, "aws_phien": "aeh"}
cai_dat.status = lambda: {**co}
K.argo_token.status = lambda: {"co": False, "con_phut": 0}


def sso(con_giay, them=None):
    d = Path(os.environ["CAU_AWS_SSO_CACHE"])
    d.mkdir(parents=True, exist_ok=True)
    at = datetime.datetime.fromtimestamp(time.time() + con_giay, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (d / (hashlib.sha1(b"aeh").hexdigest() + ".json")).write_text(json.dumps({"accessToken": "KHONG-DUOC-LO", "expiresAt": at, **(them or {})}))


sso(3 * 86400)
v = K.view(False)
kiem("chưa kiểm lần nào và trang không đòi kiểm: không gọi dịch vụ, ghi Not checked yet", goi == [] and v["ds"][0]["chu"] == "Not checked yet", v)
v = K.view(True)
r = {x["ma"]: x for x in v["ds"]}
kiem("trang hiện: kiểm Jenkins và GitLab một lần", sorted(goi) == ["gitlab", "jenkins"], goi)  # AC-460: song song, thứ tự gọi không định
kiem("GitLab bị từ chối: đỏ, kèm lý do và giờ bắt đầu lỗi", r["gitlab"]["tt"] == "loi" and "HTTP 401" in r["gitlab"]["chu"] and r["gitlab"]["tu"], r["gitlab"])
kiem("dòng chính nói đúng chuyện nặng nhất", v["tieu_de"] == {"tt": "loi", "chu": "GitLab not working"}, v["tieu_de"])
kiem("mục đỏ trỏ đúng ô của dịch vụ trong Setup", r["gitlab"]["sua"] == "c-gitlab", r["gitlab"])
K.view(True)
kiem("trong 5 phút không kiểm lại", sorted(goi) == ["gitlab", "jenkins"], goi)
tra["gitlab"] = (0, '{"ok": true}')
k = setup.setup_check("gitlab")
kiem("Setup kiểm lại và ghi vào trạng thái chung: chỉ báo đọc cùng kết quả", k.get("ok") and K.view(False)["tieu_de"] == {"tt": "ok", "chu": "All connected"}, K.view(False))
tra["jenkins"] = (0, '{"ok": false, "mang": true}')
setup.setup_check("jenkins")
K.state["jenkins"]["tu"] = "08:00"; setup.setup_check("jenkins")
kiem("cùng lỗi lần nữa: giữ giờ bắt đầu lỗi", K.state["jenkins"]["tu"] == "08:00" and "VPN" in K.state["jenkins"]["chu"], K.state["jenkins"])
tra["jenkins"] = (0, '{"ok": true}'); setup.setup_check("jenkins")
sso(23 * 3600 + 120)
v = K.view(False)
kiem("SSO còn ≤ 24 giờ: vàng, dòng chính ghi AWS: SSO expires in 23 h", v["tieu_de"] == {"tt": "vua", "chu": "AWS: SSO expires in 23 h"}, v["tieu_de"])
sso(-60)
kiem("SSO hết hạn: đỏ", {x["ma"]: x for x in K.view(False)["ds"]}["aws"]["tt"] == "loi")
co["gitlab"] = False
r = {x["ma"]: x for x in K.view(False)["ds"]}
kiem("chưa có token: đỏ, Not set up, không gọi dịch vụ", r["gitlab"] == {"ma": "gitlab", "ten": "GitLab", "tt": "loi", "chu": "Not set up", "sua": "c-gitlab"}, r["gitlab"])
kiem("Argo chưa đăng nhập không làm đỏ dòng chính", r["argo"]["tt"] == "chua" and "Argo" not in K.view(False)["tieu_de"]["chu"])
K.argo_token.status = lambda: {"co": True, "con_phut": 20}
kiem("Argo còn ≤ 30 phút: vàng", {x["ma"]: x for x in K.view(False)["ds"]}["argo"]["tt"] == "vua")
kiem("không có token hay value trong trạng thái", "KHONG-DUOC-LO" not in json.dumps(K.view(False)))

# ── AC-460 (PV-4): kiểm song song, hai người gọi cùng lúc dùng chung một lượt ──
import threading  # noqa: E402

co["gitlab"] = True
tra.update(jenkins=(0, '{"ok": true}'), gitlab=(0, '{"ok": true}'))
cham = []


def ngu(*a, **k):
    cham.append(a[1])
    time.sleep(2)
    return tra[a[1]]


runner.run = ngu
t0 = time.monotonic()
v = K.view(True, now=True)
lau = time.monotonic() - t0
kiem(f"AC-460 runner ngủ 2 s, hai dịch vụ quá hạn: view trả trong ≤ 2,5 s (đo {lau:.2f} s; tuần tự là ~4 s)", lau <= 2.5 and sorted(cham) == ["gitlab", "jenkins"], cham)
kiem("AC-460 thứ tự dòng giữ nguyên", [x["ma"] for x in v["ds"]][:2] == ["jenkins", "gitlab"], v["ds"])
cham.clear()
kq = {}
lu = [threading.Thread(target=lambda: kq.__setitem__("view", K.view(True, now=True))), *(threading.Thread(target=lambda s=s: kq.__setitem__(s, setup.setup_check(s))) for s in ("jenkins", "gitlab"))]
for x in lu:
    x.start()
    time.sleep(0.05)
for x in lu:
    x.join()
kiem("AC-460 Connections và Setup gọi cùng lúc: runner chạy 2 lần, không phải 4", sorted(cham) == ["gitlab", "jenkins"], cham)
kiem("AC-460 người chờ nhận đúng kết quả của lượt chung", kq["jenkins"] == {"ok": True} and kq["gitlab"] == {"ok": True}, kq)
cham.clear()
setup.setup_check("jenkins")
kiem("AC-460 lượt xong thì lần gọi sau kiểm lại thật (khoá không giữ kết quả cũ)", cham == ["jenkins"] and not K.busy, (cham, K.busy))
runner.run = lambda *a, **k: (_ for _ in ()).throw(RuntimeError("hỏng"))
try:
    setup.setup_check("jenkins")
except RuntimeError:
    pass
kiem("AC-460 lượt ném lỗi vẫn nhả khoá", not K.busy, K.busy)

# ── AC-356 (FR-228): cache SSO quá hạn thì Connections hỏi cùng phép kiểm sts của AC-355 (nguon.aws.sso), không tự chạy aws ──
import types  # noqa: E402

from nguon.aws import sso as S  # noqa: E402

(T / "aws").mkdir(exist_ok=True)
(T / "aws/config").write_text("[sso-session aeh]\nsso_start_url = https://x.awsapps.com/start\nsso_region = ap-southeast-1\n\n"
                              "[profile aeh-dev]\nsso_session = aeh\nsso_account_id = 111111111111\nsso_role_name = Dev\nregion = ap-southeast-1\n")
sts_goi = []
sts_rc = {"rc": 0}


def sts_gia(lenh, **k):
    sts_goi.append(lenh[1:])
    if sts_rc["rc"] == 0:
        sso(3600, {"refreshToken": "KHONG-DUOC-LO-2"})  # botocore làm mới access token và ghi lại cache +60 phút
        return types.SimpleNamespace(returncode=0, stdout='{"Arn": "arn:aws:sts::111111111111:assumed-role/Dev/x", "Account": "111111111111"}')
    return types.SimpleNamespace(returncode=sts_rc["rc"], stdout="")


S.subprocess = types.SimpleNamespace(run=sts_gia, DEVNULL=-3, PIPE=-1, TimeoutExpired=TimeoutError)  # chỉ sso.py thấy aws giả, subprocess thật không đổi
cai_dat.aws_cli = lambda: str(T / "aws-gia")


def aws():
    return {x["ma"]: x for x in K.view(False)["ds"]}["aws"]


S.forget()
sso(-60)
r = aws()
kiem("cache quá hạn, sts rc=0: dòng AWS không đỏ, không «expired»", r["tt"] != "loi" and "xpired" not in r["chu"], r, "AC-356")
kiem("sts gọi đúng profile của sso-session, một lần", [x[:3] for x in sts_goi] == [["sts", "get-caller-identity", "--profile"]] and sts_goi[0][3] == "aeh-dev", sts_goi, "AC-356")
kiem("phiên còn dùng được mà không biết hạn phiên: không hiện số phút của access token", r["tt"] == "ok" and r["chu"] == "Working · SSO signed in", r, "AC-356")
sts_goi.clear()
sts_rc["rc"] = 255
S.forget()
sso(-60)
r1 = aws()
r2 = aws()
kiem("cache quá hạn, sts rc≠0: đỏ, SSO sign-in expired", r1["tt"] == "loi" and r1["chu"] == "SSO sign-in expired", r1, "AC-356")
kiem("hai view() liền nhau: sts chạy một lần (nhớ 60 giây của AC-355)", len(sts_goi) == 1, sts_goi, "AC-356")
kiem("Setup đọc cùng dòng (midnight.py so chữ «SSO sign-in expired»)", K.aws_row(cai_dat.status()) == {"tt": "loi", "chu": "SSO sign-in expired"}, K.aws_row(cai_dat.status()), "AC-356")
sts_goi.clear()
sso(3 * 86400)
kiem("cache còn hạn: không gọi sts", aws()["tt"] == "ok" and sts_goi == [], sts_goi, "AC-356")
nguon = (G / "cau/connections.py").read_text(encoding="utf-8")
kiem("connections.py không tự chạy aws sts: chỉ gọi sso.session_ok", "subprocess" not in nguon and "get-caller-identity" not in nguon and "sso.session_ok(" in nguon, "", "AC-356")
kiem("không token nào lọt vào trạng thái", "KHONG-DUOC-LO" not in json.dumps(K.view(False)), "", "AC-356")

# ── AC-395 (FR-228): cache còn hạn có refreshToken thì xanh; cache đọc ở sso.cache_dir(), không cạnh AWS_CONFIG_FILE ──
sts_rc["rc"] = 255
S.forget()
sts_goi.clear()
sso(59 * 60, {"refreshToken": "KHONG-DUOC-LO-3"})
r = aws()
kiem("token +59 phút, có refreshToken: xanh «Working · SSO signed in», không «expires in»", r["tt"] == "ok" and r["chu"] == "Working · SSO signed in", r, "AC-395")
kiem("token +59 phút, có refreshToken: không gọi sts", sts_goi == [], sts_goi, "AC-395")
kiem("Setup đọc cùng dòng xanh qua aws_row", K.aws_row(cai_dat.status()) == {"tt": "ok", "chu": "Working · SSO signed in"}, K.aws_row(cai_dat.status()), "AC-395")
kiem("token có refreshToken không lọt vào trạng thái", "KHONG-DUOC-LO" not in json.dumps(K.view(False)), "", "AC-395")
sso(59 * 60 + 30)  # giây lẻ: strftime cắt về giây
r = aws()
kiem("token +59 phút, không có refreshToken: vẫn vàng «SSO expires in 59 min»", r["tt"] == "vua" and r["chu"] == "SSO expires in 59 min", r, "AC-395")
kiem("không refreshToken: cũng không gọi sts", sts_goi == [], sts_goi, "AC-395")
B = T / "khac/sso-cache"  # AWS_CONFIG_FILE ở T/aws, cache ở thư mục khác hẳn (như CLI luôn ghi ~/.aws/sso/cache)
os.environ["CAU_AWS_SSO_CACHE"] = str(B)
kiem("hai thư mục khác nhau thật", B.parent != Path(os.environ["AWS_CONFIG_FILE"]).parent and not B.exists(), B, "AC-395")
r = aws()
kiem("cache chưa có ở thư mục CLI: Not signed in (không đọc cạnh AWS_CONFIG_FILE)", r["chu"] == "Not signed in", r, "AC-395")
sso(3 * 86400)
r = aws()
kiem("AWS_CONFIG_FILE và CAU_AWS_SSO_CACHE ở hai thư mục: dòng không báo «Not signed in»", r["tt"] == "ok" and r["chu"] != "Not signed in", r, "AC-395")
sso(59 * 60, {"refreshToken": "KHONG-DUOC-LO-4"})
r = aws()
kiem("hai thư mục, có refreshToken: xanh, không sts", r == {**r, "tt": "ok", "chu": "Working · SSO signed in"} and sts_goi == [], (r, sts_goi), "AC-395")
kiem("connections.py dựng đường cache từ sso.cache_dir(), không aws_file()", "sso.cache_dir()" in (G / "cau/connections.py").read_text(encoding="utf-8") and "aws_file()" not in (G / "cau/connections.py").read_text(encoding="utf-8"), "", "AC-395")
kiem("không token nào lọt vào trạng thái (hai thư mục)", "KHONG-DUOC-LO" not in json.dumps(K.view(False)), "", "AC-395")
# ── AC-370 (FR-234): một dòng «PROD n/m ready» đọc từ prod_access (C-PROD-1); không còn phiên PROD, không tự kiểm Jenkins PROD ──
from cau import prod_access as PA, workspaces as WS  # noqa: E402

sso(3 * 86400)
WS.active = lambda: {"ma": "w1"}
K.argo_token.status = lambda: {"co": True, "con_phut": 600}
pa_goi = []


def dong_pa(n, tt):
    return {"nguon": n, "trang_thai": tt, "ma": None, "ly_do": "", "danh_tinh": None, "sua": f"setup:prod:{n}", "luc": int(time.time())}


TT = {}
PA.view = lambda ws, fresh=False: (pa_goi.append(("view", ws, fresh)), {"ds": [dong_pa(n, TT[n]) for n in PA.NGUON]})[1]
PA.peek = lambda nguon=None, ws=None: (pa_goi.append(("peek", nguon, ws)), {n: (dong_pa(n, TT[n]) if TT[n] not in ("khong_dung", "chua_kiem") else None) for n in PA.NGUON})[1]
PA.dung = lambda ws, n: TT[n] != "khong_dung"
goi.clear(); sts_goi.clear()
co["jenkins_prod"] = True  # máy có token Jenkins PROD: trước AC-370 view(True) tự chạy kiem jenkins_prod
runner.run = lambda *a, **k: (goi.append(a[1]), tra.get(a[1], (0, '{"ok": true}')))[1]


def prod(check):
    return next((x for x in K.view(check, now=check)["ds"] if x["ma"] == "prod"), None)


TT.update(jenkins="san_sang", argo="het_phien", aws="san_sang", keycloak="tu_choi")
r = prod(True)
kiem("4 nguồn, 2 sẵn sàng: «PROD 2/4 ready»", r and r["chu"] == "PROD 2/4 ready" and r["tt"] == "vua" and r["rieng"], r, "AC-370")
kiem("Open Setup trỏ tới nguồn đầu tiên chưa sẵn sàng theo NGUON", r and r["sua"] == "setup:prod:argo", r, "AC-370")
kiem("trang hiện: gọi prod_access.view(ws) không fresh, ws là workspace đang dùng", ("view", "w1", False) in pa_goi and not any(x[0] == "peek" for x in pa_goi), pa_goi, "AC-370")
kiem("không tự kiểm Jenkins PROD hay sts: runner chỉ nhận jenkins, gitlab", set(goi) <= {"jenkins", "gitlab"} and "jenkins_prod" not in goi and sts_goi == [], (goi, sts_goi), "AC-370")
kiem("dòng PROD không làm đỏ hay vàng tiêu đề", K.view(False)["tieu_de"] == {"tt": "ok", "chu": "All connected"}, K.view(False)["tieu_de"], "AC-370")
kiem("không còn dòng PROD session, Jenkins PROD, Argo PROD", not {x["ma"] for x in K.view(False)["ds"]} & {"phien_prod", "jenkins_prod", "argo_prod"}, K.view(False)["ds"], "AC-370")
TT.update(jenkins="san_sang", argo="khong_dung", aws="san_sang", keycloak="thieu")
r = prod(True)
kiem("1 khong_dung, 2 sẵn sàng: «PROD 2/3 ready», sua tới keycloak", r and r["chu"] == "PROD 2/3 ready" and r["sua"] == "setup:prod:keycloak", r, "AC-370")
TT.update(jenkins="san_sang", argo="dang_kiem", aws="san_sang", keycloak="chua_kiem")
r = prod(True)
kiem("Keycloak chưa kiểm: «PROD 2/4 ready · 1 not checked», đang kiểm thì chấm chờ", r and r["chu"] == "PROD 2/4 ready · 1 not checked" and r["tt"] == "cho", r, "AC-370")
TT.update(jenkins="san_sang", argo="san_sang", aws="khong_dung", keycloak="khong_dung")
r = prod(True)
kiem("mọi nguồn dùng đều sẵn sàng: xanh «PROD 2/2 ready»", r and r["chu"] == "PROD 2/2 ready" and r["tt"] == "ok", r, "AC-370")
TT.update(jenkins="khong_dung", argo="khong_dung", aws="khong_dung", keycloak="khong_dung")
kiem("mọi nguồn khong_dung: không có dòng PROD", prod(True) is None and prod(False) is None, "", "AC-370")
pa_goi.clear()
TT.update(jenkins="san_sang", argo="het_phien", aws="san_sang", keycloak="chua_kiem")
r = prod(False)
kiem("trang không hiện: chỉ peek, không prod_access.view", pa_goi and all(x[0] == "peek" for x in pa_goi) and all(x[2] == "w1" for x in pa_goi), pa_goi, "AC-370")
kiem("peek: nguồn chưa có trong bộ đệm là chưa kiểm «PROD 2/4 ready · 1 not checked»", r and r["chu"] == "PROD 2/4 ready · 1 not checked" and r["sua"] == "setup:prod:argo", r, "AC-370")
kiem("connections.py không còn phiên PROD cũ, prod_rows", all(x not in (G / "cau/connections.py").read_text(encoding="utf-8") for x in ("prod_" + "session", "prod_rows", "lone_prod")), "", "AC-370")
print("XANH" if not hong else f"HONG {hong}")
sys.exit(1 if hong else 0)
