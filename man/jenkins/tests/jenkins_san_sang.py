#!/usr/bin/env python3
"""jenkins_san_sang.py — AC-373 (FR-235): C-PROD-1 của Jenkins PROD. `kiem san_sang` của jenkins_cfm.py (một GET /me, ngoài PAUSE 15 phút),
client.prod_ready (đệm 5 phút tốt, 30 giây lỗi; AC-412: khong_dung chỉ khi chưa có URL Jenkins PROD, không theo Project), đăng ký vào cau/prod_access, GET /jenkins/quyen.
Skill jenkins THẬT của repo, tiến trình con thật (runner.run); hai Jenkins giả trên loopback (gia_jenkins.py): nonprod và PROD. Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_san_sang.py
"""
import json
import os
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-san-sang-")
check = M.check
prod = GJ.Gia({"PROD": {}})
PROD = prod.start()
import atexit  # noqa: E402
atexit.register(prod.stop)
goc = T / "goc"
(goc / "devops.env").write_text("", encoding="utf-8")  # skill không chép mẫu devops.env (có địa chỉ PROD thật) khi token() đọc lần đầu
d = json.loads((goc / "du-an.json").read_text(encoding="utf-8"))
d["ds"][0]["envs"] = ["SIT", "PT", "UAT", "PROD"]
(goc / "du-an.json").write_text(json.dumps(d), encoding="utf-8")

from cau import prod_access, runner  # noqa: E402
from nguon.jenkins import client as C  # noqa: E402

me_calls = lambda: [c for c in prod.calls if c[1] == "/me/api/json"]  # noqa: E731


def kiem(token=None, url=PROD) -> tuple[dict, str]:
    """Chạy `kiem san_sang` ở tiến trình con thật; trả (dòng JSON cuối, toàn bộ stdout+stderr)."""
    for k, v in (("JENKINS_PROD_URL", url), ("JENKINS_PROD_TOKEN", token)):
        if v is None:
            os.environ.pop(k, None)
        else:
            os.environ[k] = v
    rc, out = runner.run("kiem", "san_sang", limit=8, project="pay")
    try:
        return json.loads(out.strip().splitlines()[-1]), out
    except (IndexError, ValueError):
        return {"rc": rc}, out


KHOA = {"nguon", "trang_thai", "ma", "ly_do", "danh_tinh", "sua", "luc"}

r, out = kiem(token="tester:tok-123", url=None)
check("AC-373", "chưa đặt địa chỉ PROD: thieu/chua_dat, không gọi Jenkins PROD", r.get("trang_thai") == "thieu" and r.get("ma") == "chua_dat" and not prod.calls and set(r) == KHOA, (r, out[-300:]))
r, out = kiem(token=None)
check("AC-373", "không có token PROD: thieu/thieu_token, không gọi Jenkins PROD", r.get("trang_thai") == "thieu" and r.get("ma") == "thieu_token" and not prod.calls, (r, out[-300:]))
r, out = kiem(token="abc")
check("AC-373", "token sai dạng (không có «:»): thieu/sai_dang, không lọt STATUS= hay token, không gọi", r.get("ma") == "sai_dang" and r.get("trang_thai") == "thieu"
      and "STATUS=" not in out and "abc" not in out.replace(r.get("ly_do", ""), "") and not prod.calls, (r, out[-400:]))
check("AC-373", "câu lý do sai_dang nói userId:apiToken", "userId:apiToken" in (r.get("ly_do") or ""), r)
prod.me = 401
r, out = kiem(token="tester:tok-123")
check("AC-373", "/me 401: het_phien/401", r.get("trang_thai") == "het_phien" and r.get("ma") == "401" and len(me_calls()) == 1, (r, out[-300:]))
prod.me = 403
r, out = kiem(token="tester:tok-123")
check("AC-373", "/me 403: tu_choi/403", r.get("trang_thai") == "tu_choi" and r.get("ma") == "403", (r, out[-300:]))
prod.me = 200
r, out = kiem(token="tester:tok-123")
check("AC-373", "/me 200: san_sang, danh_tinh «id (fullName)», ly_do rỗng", r.get("trang_thai") == "san_sang" and r.get("danh_tinh") == "tester (Tester)" and r.get("ly_do") == "" and r.get("ma") is None, (r, out[-300:]))
check("AC-602", "san_sang mang id của /me (khoá đệm quyền ở cầu); dòng lỗi không có id", r.get("id") == "tester", r)
check("AC-373", "chỉ GET /me (tree=id,fullName), không POST", all(c[0] == "GET" and c[1] == "/me/api/json" for c in prod.calls), prod.calls)

# Ngoài PAUSE 15 phút: cụm PROD đang tạm ngừng (lệnh đọc nền vừa bị 403) mà kiem san_sang vẫn gọi /me và bỏ tạm ngừng khi đọc được
import jig_cfg  # noqa: E402
pause = jig_cfg.ROOT / "jenkins-tam-ngung.json"
pause.write_text(json.dumps({PROD: {"den": time.time() + 900, "ma": 403}}), encoding="utf-8")
n0 = len(me_calls())
r, out = kiem(token="tester:tok-123")
gone = PROD not in json.loads(pause.read_text(encoding="utf-8"))
check("AC-373", "PROD đang tạm ngừng (403 của bang): kiem san_sang vẫn gọi /me, ra san_sang, bỏ tạm ngừng", r.get("trang_thai") == "san_sang" and len(me_calls()) == n0 + 1 and gone, (r, out[-300:]))

# Cầu: client.prod_ready — đệm, quá giờ, khong_dung
C.forget_prod()
prod.calls.clear()
a = C.prod_ready("")
b = C.prod_ready("")
check("AC-373", "prod_ready hai lần liền: một lời gọi /me (đệm), san_sang", a.get("trang_thai") == b.get("trang_thai") == "san_sang" and len(me_calls()) == 1, (a, b, prod.calls))
key = PROD
check("AC-373", "đệm tốt 5 phút", abs(C._prod[key][0] - time.time() - 300) < 5, C._prod.get(key))
C.prod_ready("", fresh=True)
check("AC-373", "fresh bỏ đệm: gọi lại", len(me_calls()) == 2, prod.calls)
prod.me = 403
C.forget_prod()
a = C.prod_ready("")
b = C.prod_ready("")
check("AC-373", "lỗi cũng đệm (30 giây): 403 hai lần liền chỉ một lời gọi", a.get("trang_thai") == b.get("trang_thai") == "tu_choi" and len(me_calls()) == 3 and abs(C._prod[key][0] - time.time() - 30) < 5, (a, C._prod.get(key)))
C.forget_prod()
C.prod_ready("")
check("AC-373", "forget_prod: gọi lại", len(me_calls()) == 4, prod.calls)

prod.me, prod.treo = "treo", 15
C.forget_prod()
t0 = time.time()
a = C.prod_ready("")
dt = time.time() - t0
check("AC-373", f"Jenkins PROD treo 15 s: loi/qua_gio trước 10 s (đo {dt:.1f} s)", a.get("trang_thai") == "loi" and a.get("ma") == "qua_gio" and dt < 10, a)
prod.me = 200

# AC-412 (D-80): khong_dung chỉ khi chưa có URL Jenkins PROD; có URL thì kiểm dù workspace lạ hay Project không khai env cụm prod
prod.calls.clear()
C.forget_prod()
r = C.prod_ready("khong-co")
check("AC-412", "có URL, workspace lạ: vẫn kiểm (Project đang dùng), không khong_dung", r.get("trang_thai") == "san_sang" and len(me_calls()) == 1, r)
find0 = C.du_an.find
C.du_an.find = lambda c: {**(find0(c) or {}), "envs": ["SIT", "UAT"]}
C.forget_prod()
r = C.prod_ready("")
C.du_an.find = find0
check("AC-412", "có URL, Project không có env ở cụm prod: vẫn kiểm Jenkins PROD (san_sang), không khong_dung", r.get("trang_thai") == "san_sang" and len(me_calls()) == 2, r)
u0 = os.environ.pop("JENKINS_PROD_URL", None)
prod.calls.clear()
C.forget_prod()
ran, run0 = [], runner.run
runner.run = lambda *a, **k: ran.append(a) or run0(*a, **k)
r = C.prod_ready("", fresh=True)
runner.run = run0
check("AC-412", "không URL: khong_dung «Not set», không chạy kiem san_sang, 0 lời gọi", r.get("trang_thai") == "khong_dung" and "Not set" in (r.get("ly_do") or "")
      and not ran and not prod.calls, (r, ran))
os.environ["JENKINS_PROD_URL"] = u0 or PROD
C.forget_prod()

# Đăng ký vào prod_access lúc nạp màn Jenkins; GET /jenkins/quyen
import man.jenkins.cau as MJ  # noqa: E402
reg = prod_access._dang_ky.get("jenkins")
check("AC-373", "màn Jenkins đăng ký prod_access.register('jenkins', client.prod_ready, quen=client.forget_prod)", bool(reg) and reg[0] is C.prod_ready and reg[2] is C.forget_prod, reg)
check("AC-412", "đăng ký có co=client.prod_configured", len(reg) > 3 and reg[3] is C.prod_configured, reg)
prod.calls.clear()
k = MJ.ready({"env": ["SIT"]})
check("AC-373", "/jenkins/quyen env nonprod: ap_dung false, không kiểm (AC-412: kèm co)", k == {"san_sang": None, "ap_dung": False, "co": True} and not prod.calls, k)
prod_access.forget("jenkins")
k = MJ.ready({"env": ["PROD"]})
check("AC-373", "/jenkins/quyen env PROD: không chặn (dang_kiem), kiểm ở nền", k.get("ap_dung") is True and (k.get("san_sang") or {}).get("trang_thai") == "dang_kiem", k)
r = prod_access.one("", "jenkins", wait=True)
check("AC-373", "prod_access.one: san_sang với danh tính", r.get("trang_thai") == "san_sang" and r.get("danh_tinh") == "tester (Tester)", r)
# AC-605: lần đầu san_sang, /jenkins/quyen xếp một lượt nền `quyen PROD` (tiến trình con cũng GET /me); chờ nó xong rồi mới đếm /me của C-PROD-1
MJ.ready({"env": ["PROD"]})
for _ in range(300):
    with C._rights_lock:
        if not any(len(x) == 5 and x[2] == "job" for x in C._bay):
            break
    time.sleep(0.05)
n0 = len(me_calls())
k = MJ.ready({"env": ["PROD"]})
check("AC-373", "đọc lại không moi: dùng đệm, không gọi Jenkins", (k.get("san_sang") or {}).get("trang_thai") == "san_sang" and len(me_calls()) == n0, k)
prod.me = 401
k = MJ.ready({"env": ["PROD"], "moi": ["1"]})
r = prod_access.one("", "jenkins", wait=True)
check("AC-373", "moi=1 (Refresh): bỏ đệm hai tầng, kiểm lại ra het_phien", (k.get("san_sang") or {}).get("trang_thai") == "dang_kiem" and r.get("trang_thai") == "het_phien" and len(me_calls()) == n0 + 1, (k, r))
check("AC-373", "C-PROD-1 không mang token", "tok-123" not in json.dumps(r), r)

M.ket()
