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
import cai_dat  # noqa: E402
from cau import connections as K, runner  # noqa: E402
setup = K  # FR-215: kiểm dịch vụ (setup_check) ở lõi, cùng module với Connections

hong = 0


def kiem(ten, dung, chi=""):
    global hong
    print(("ok   " if dung else "HONG ") + "FR-104 " + ten + ("" if dung else f"  {chi}"))
    hong += 0 if dung else 1


goi = []
tra = {"jenkins": (0, '{"ok": true}'), "gitlab": (0, '{"ok": false, "ma": 401}')}
runner.run = lambda *a, **k: (goi.append(a[1]), tra[a[1]])[1]
co = {"jenkins": True, "gitlab": True, "aws_cli": True, "boto3": True, "aws_phien": "aeh"}
cai_dat.status = lambda: {**co}
K.argo_token.status = lambda: {"co": False, "con_phut": 0}


def sso(con_giay):
    d = T / "aws/sso/cache"
    d.mkdir(parents=True, exist_ok=True)
    at = datetime.datetime.fromtimestamp(time.time() + con_giay, datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    (d / (hashlib.sha1(b"aeh").hexdigest() + ".json")).write_text(json.dumps({"accessToken": "KHONG-DUOC-LO", "expiresAt": at}))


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
print("XANH" if not hong else f"HONG {hong}")
sys.exit(1 if hong else 0)
