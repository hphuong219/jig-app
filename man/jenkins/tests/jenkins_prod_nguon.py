#!/usr/bin/env python3
"""jenkins_prod_nguon.py — AC-412 (D-80, FR-243, FR-246): env PROD của màn Jenkins theo URL Jenkins PROD, không theo Project.
Project «pay» (SIT, PT, UAT) không khai PROD. Có URL (biến, Setup › General hay devops.env, kể cả mẫu skill: Q1-P7) thì cầu nhận PROD ở mọi đường
(bảng Status, kế hoạch Trigger/lô/Replay/Helm/Rebuild, owner_of, bảng gộp ở tiến trình con, /toi); không URL thì không PROD và không gọi Jenkins PROD.
GET /jenkins/quyen không env trả {co} mà không chạy tiến trình con, không mở socket.
Skill jenkins THẬT, tiến trình con thật (runner.run); hai Jenkins giả trên loopback (gia_jenkins.py): nonprod và PROD. Không mạng ngoài 127.0.0.1.

    python3 man/jenkins/tests/jenkins_prod_nguon.py
"""
import atexit
import json
import os
import socket
import subprocess
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import gia_jenkins as GJ  # noqa: E402
import moi_truong as M  # noqa: E402

T, srv = M.dung(prefix="jig-jk-prod-nguon-")
check = M.check
prod = GJ.Gia({"PROD": {"order-svc": [GJ.B(7, "SUCCESS", GJ.NODE_STAGES, None, None, ["ok"])]}})
PROD = prod.start()
atexit.register(prod.stop)
goc = T / "goc"
DEV = goc / "devops.env"
DEV.write_text("", encoding="utf-8")  # skill không chép mẫu devops.env (có địa chỉ PROD thật) khi token() đọc lần đầu
os.environ["JENKINS_PROD_TOKEN"] = "tester:tok-123"
os.environ.pop("JENKINS_PROD_URL", None)

import du_an  # noqa: E402
import to_chuc  # noqa: E402
from cau import prod_access, runner  # noqa: E402
from nguon.jenkins import client as C  # noqa: E402
import man.jenkins.cau as MJ  # noqa: E402
from man.jenkins.cau import bang, jenkins as JK  # noqa: E402

prod_calls = lambda: [c for c in prod.calls]  # noqa: E731
RUN0 = runner.run
ran: list = []


def ghi_run(*a, **k):
    ran.append(a)
    return RUN0(*a, **k)


runner.run = ghi_run
check("AC-412", "Project pay không khai PROD", "PROD" not in list(du_an.ENV_ORDER), list(du_an.ENV_ORDER))

# ── 1. Không URL Jenkins PROD ở biến, to-chuc.json, devops.env ──
check("AC-412", "không URL: prod_configured False, envs() không có PROD", C.prod_configured() is False and C.envs() == ["SIT", "PT", "UAT"], C.envs())
check("AC-412", "không URL: clusters() không có cụm prod", [c["cum"] for c in C.clusters()] == ["nonprod"], C.clusters())
check("AC-412", "không URL: prod_access.cau_hinh(jenkins) False; GET /jenkins/quyen không env → {co: false}",
      prod_access.cau_hinh("", "jenkins") is False and MJ.ready({}) == {"co": False}, MJ.ready({}))
C.forget_prod()
ran.clear()
r = C.prod_ready("")
check("AC-412", "không URL: prod_ready khong_dung, không chạy kiem san_sang, không gọi Jenkins PROD",
      r.get("trang_thai") == "khong_dung" and not ran and not prod.calls and "Not set" in (r.get("ly_do") or ""), (r, ran))
r = bang.rows("PROD")
check("AC-412", "không URL: /jenkins/hang?env=PROD từ chối, không đọc bảng", "not in this project" in (r.get("loi") or "") and not ran, (r, ran))
r = JK.build_plan("PROD", [], [])
check("AC-412", "không URL: /ke-hoach {env: PROD} «not allowed»", "not allowed" in (r.get("loi") or ""), r)
check("AC-412", "không URL: owner_of không nhận build PROD", bang.owner_of(PROD.rstrip("/") + "/job/AEH/job/pay/job/PROD/job/order-svc/7/") is None)
r = C.status_table(True)
check("AC-412", "không URL: bảng gộp (Compare, Secrets, Git) không có cột PROD, không gọi Jenkins PROD",
      isinstance(r.get("bang"), dict) and not any("PROD" in (v or {}) for v in r["bang"].values()) and not prod.calls, (r, prod.calls))
r = C.me(True)
check("AC-412", "không URL: /toi không đọc cụm prod", "prod" not in (r.get("toi") or {}) and not prod.calls, r)

# ── 2. Có URL (biến môi trường), Project vẫn không khai PROD ──
os.environ["JENKINS_PROD_URL"] = PROD
check("AC-412", "có URL: prod_configured True, envs() = env thấp + PROD cuối", C.prod_configured() is True and C.envs() == ["SIT", "PT", "UAT", "PROD"], C.envs())
cum = {c["cum"]: c for c in C.clusters()}
check("AC-412", "có URL: clusters() có cụm prod với env PROD (trang prodSide() đúng)", cum.get("prod", {}).get("env") == ["PROD"] and not cum["prod"]["not_set"], cum)
reg = prod_access._dang_ky.get("jenkins")
check("AC-412", "đăng ký prod_access có co=client.prod_configured", bool(reg) and len(reg) > 3 and reg[3] is C.prod_configured, reg)

# Không tiến trình con, không socket khi trả {co}
def cam(*a, **k):
    raise AssertionError("AC-412: /jenkins/quyen không env không được chạy tiến trình con hay mở socket")


goc_popen, goc_socket, goc_run = subprocess.Popen, socket.socket, runner.run
subprocess.Popen, socket.socket, runner.run = cam, cam, cam
try:
    k, loi = MJ.ready({}), ""
    co = C.prod_configured()
except AssertionError as e:
    k, co, loi = {}, None, str(e)
finally:
    subprocess.Popen, socket.socket, runner.run = goc_popen, goc_socket, goc_run
check("AC-412", "có URL: /jenkins/quyen không env → đúng {co: true}, không one(), không tiến trình con, không socket",
      k == {"co": True} and co is True and not loi, (k, loi))
runner.run = ghi_run
k = MJ.ready({"env": ["SIT"]})
check("AC-412", "/jenkins/quyen env nonprod mang co", k == {"san_sang": None, "ap_dung": False, "co": True}, k)

r = bang.rows("PROD", True)
check("AC-412", "có URL: /jenkins/hang?env=PROD không từ chối, đọc thư mục PROD ở Jenkins PROD",
      "loi" not in r and r.get("env") == "PROD" and [x["repo"] for x in r.get("hang") or []] == ["order-svc"]
      and any("/job/PROD/" in c[1] for c in prod.calls), (r, prod.calls))
r = JK.build_plan("PROD", [], [])
check("AC-412", "có URL: /ke-hoach {env: PROD} qua chốt env (tới chốt repo)", "not allowed" not in (r.get("loi") or "") and "Select" in (r.get("loi") or ""), r)
u = PROD.rstrip("/") + "/job/AEH/job/pay/job/PROD/job/order-svc/7/"
check("AC-412", "có URL: owner_of nhận build PROD của Project không khai PROD", bang.owner_of(u) == ("PROD", "order-svc"), bang.owner_of(u))
prod.calls.clear()
r = C.status_table(True)
check("AC-412", "có URL: bảng gộp ở tiến trình con đọc thư mục PROD (cột PROD)",
      ((r.get("bang") or {}).get("order-svc") or {}).get("PROD", {}).get("so") == 7 and any("/job/PROD/" in c[1] for c in prod.calls), (r, prod.calls))
r = C.me(True)
check("AC-412", "có URL: /toi đọc người dùng ở cụm prod", "prod" in (r.get("toi") or {}), r)
C.forget_prod()
ws_la = C.prod_ready("khong-co")
check("AC-412", "có URL: workspace không có Project khai PROD vẫn kiểm (không khong_dung)", ws_la.get("trang_thai") == "san_sang", ws_la)

# ── 3. Gỡ URL: cờ về ngay, không đệm ──
os.environ.pop("JENKINS_PROD_URL")
check("AC-412", "gỡ URL: co về false ngay (không đệm), envs() bỏ PROD", MJ.ready({}) == {"co": False} and "PROD" not in C.envs(), MJ.ready({}))

# ── 4. Setup › General và devops.env (Q1-P7: kể cả mẫu skill). Ô Setup, devops.env chỉ nhận https: địa chỉ không gọi tới ──
HTTPS = "https://jk-prod.example"
s = to_chuc.save({"jenkins_prod": HTTPS})
check("AC-412", "đặt ở Setup › General: co true", s.get("ok") and MJ.ready({}) == {"co": True}, s)
s = to_chuc.save({"jenkins_prod": ""})
check("AC-412", "gỡ ở Setup › General: co false ngay", s.get("ok") and MJ.ready({}) == {"co": False}, s)
DEV.write_text(f"JENKINS_PROD_URL={HTTPS}\n", encoding="utf-8")
check("AC-412", "chỉ dòng JENKINS_PROD_URL trong devops.env (Q1-P7): co true, envs() có PROD", MJ.ready({}) == {"co": True} and C.envs()[-1] == "PROD", C.envs())
DEV.write_text("", encoding="utf-8")

runner.run = RUN0
M.ket()
