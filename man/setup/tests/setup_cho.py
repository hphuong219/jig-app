#!/usr/bin/env python3
"""setup_cho.py — AC-456: vòng chờ của trang Setup (đăng nhập AWS, Argo, Argo PROD, phiên bản công cụ) đọc GET /setup/cho, không đọc Keychain.

    python3 man/setup/tests/setup_cho.py

security giả có log (tests/fake_security.py, FAKE_SECURITY_LOG): đếm số lần cầu gọi `security`. Chờ AWS giả 10 nhịp như trang (10 lần /setup/cho,
hết chờ thì một lần /setup/m) phải gọi ≤ 9 lần; trước AC-456 mỗi nhịp là một /setup/m nên 10 nhịp ≈ 90. HOME tạm, không mạng, không trình duyệt."""
from __future__ import annotations

import json
import os
import shutil
import sys
import tempfile
from pathlib import Path

G = Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-setup-cho-"))
for k in ("JENKINS_NONPROD_URL", "JENKINS_PROD_URL", "ARGO_URL", "ARGO_NONPROD_URL", "ARGO_PROD_URL", "GITLAB_URL", "AWS_SSO_START_URL", "JIG_PREPROD_USES", "JIG_KEYCHAIN_SERVICE"):
    os.environ.pop(k, None)
LOG = T / "security.log"
os.environ.update(HOME=str(T / "nha"), CAU_PORT="8598", DEVOPS_TOOL_HOME=str(T / "goc"), CAU_MA_TEP=str(T / "cfg/ma.json"), CAU_TO_CHUC_TEP=str(T / "cfg/to-chuc.json"),
                  CAU_SETUP_TEP=str(T / "cfg/setup.json"), CAU_PHIEN_PROD_TEP=str(T / "cfg/pp.json"), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"),
                  CAU_CONG_CU_TEP=str(T / "cfg/cong-cu.json"), CAU_XUAT_TEP=str(T / "cfg/xuat.json"), CAU_DEVOPS_RA=str(T / "khong-co/devops.json"), CAU_ARGO_TOKEN=str(T / "argo.token"),
                  CAU_KHOA_APP_TEP=str(T / "cfg/khoa"), CAU_AWS_ENV_TEP=str(T / "cfg/aws-env.json"), AWS_CONFIG_FILE=str(T / "aws/config"), CAU_AWS="/usr/bin/false", CAU_BREW="/usr/bin/false",
                  JIG_SECURITY_BIN=str(G / "tests/fake_security.py"), JIG_KEYCHAIN=str(T / "jig.keychain"), FAKE_SECURITY_LOG=str(LOG))
(T / "nha").mkdir(parents=True)
sys.path.insert(0, str(G))

import cai_dat  # noqa: E402
from cau import routes  # noqa: E402
from man.setup.cau import midnight  # noqa: E402
from nguon.argo import login  # noqa: E402

bad = 0


def check(code: str, what: str, ok: bool, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"{code} {what}" + ("" if ok else f"  → {extra}"))


class _H:
    out: dict = {}

    def _json(self, d, *a, **k):
        _H.out = json.loads(json.dumps(d))


def get(path: str) -> dict:
    routes.ROUTES[("GET", path)](_H(), {})
    return _H.out


def calls() -> int:
    return len(LOG.read_text().splitlines()) if LOG.is_file() else 0


try:
    check("AC-456", "GET /setup/cho có trong bảng đường, phạm vi mac_get", ("GET", "/setup/cho") in routes.ROUTES and routes.TABLE["scope"].get(("GET", "/setup/cho")) == "mac_get")
    get("/setup/m")  # nạp lần đầu (ảnh khởi động của trang)
    if midnight._ver_busy.acquire(timeout=15):  # luồng hỏi phiên bản xong, nhịp đo không lẫn
        midnight._ver_busy.release()

    # trước AC-456: mỗi nhịp chờ là một /setup/m
    n0 = calls()
    get("/setup/m")
    per_view = calls() - n0
    print(f"     /setup/m gọi security {per_view} lần mỗi nhịp → 10 nhịp cũ ≈ {10 * per_view}")

    cai_dat.aws_lock.acquire()  # đăng nhập AWS đang chạy (như cai_dat.aws_login giữ khoá)
    try:
        n0 = calls()
        seen = [get("/setup/cho") for _ in range(10)]
        cho_calls = calls() - n0
    finally:
        cai_dat.aws_lock.release()
    check("AC-456", "10 nhịp /setup/cho khi chờ AWS: dang=True mọi nhịp, 0 lần security", all(c["aws"]["dang"] for c in seen) and cho_calls == 0, (cho_calls, seen[0]))
    cai_dat.aws_report["loi"] = ""
    end = get("/setup/cho")
    check("AC-456", "hết chờ: /setup/cho báo dang=False", end["aws"]["dang"] is False and end["argo"]["np"]["dang"] is False and end["argo"]["prod"]["dang"] is False, end)
    n0 = calls()
    m = get("/setup/m")
    total = cho_calls + calls() - n0
    check("AC-456", f"falsifier: chờ AWS 10 nhịp + một /setup/m khi xong gọi security {total} lần ≤ 9 (cũ ≈ {10 * per_view})", total <= 9, total)
    check("AC-456", "ảnh /setup/m sau khi xong: aws không còn dang, khuôn conn giữ nguyên", m["conn"]["aws"]["dang"] is False
          and set(seen[0]["aws"]) <= set(m["conn"]["aws"]) and set(seen[0]["argo"]["np"]) <= set(m["conn"]["argo"]["np"]) and set(seen[0]["argo"]["prod"]) <= set(m["conn"]["argo"]["prod"]))

    # lỗi AWS, Argo, Argo PROD đang chờ, phiên bản: cùng nghĩa với view()
    cai_dat.aws_report["loi"] = "AWS sign-in did not finish. Try again."
    c, v = get("/setup/cho"), midnight.view()
    check("AC-456", "loi của AWS giống conn.aws.loi của /setup/m", c["aws"]["loi"] == v["conn"]["aws"]["loi"] == "AWS sign-in did not finish. Try again.", c["aws"])
    cai_dat.aws_report.clear()
    cai_dat.settings_lock.acquire()
    try:
        c = get("/setup/cho")
        check("AC-456", "cài AWS tools đang chạy: dang và cai_dang", c["aws"]["dang"] is True and c["aws"]["cai_dang"] is True, c["aws"])
    finally:
        cai_dat.settings_lock.release()
    login.argo_lock.acquire()
    login.argo_reports["bao"] = "Waiting for Argo sign-in"
    try:
        c, v = get("/setup/cho"), midnight.view()["conn"]["argo"]["np"]
        check("AC-456", "Argo đang chờ (cầu): dang, kieu, bao giống /setup/m", c["argo"]["np"]["dang"] is True and all(c["argo"]["np"][k] == v[k] for k in ("dang", "kieu", "bao", "nhac", "cach")), (c["argo"]["np"], v))
    finally:
        login.argo_lock.release()
        login.argo_reports.clear()
    midnight._argo_prod.update(dang=True, bao="Opening Argo PROD sign-in")
    try:
        c = get("/setup/cho")
        check("AC-456", "Argo PROD đang chờ: dang, bao", c["argo"]["prod"] == {"dang": True, "bao": "Opening Argo PROD sign-in"}, c["argo"]["prod"])
    finally:
        midnight._argo_prod.update(dang=False, bao="")
    midnight._ver_busy.acquire()
    try:
        check("AC-456", "đang hỏi phiên bản công cụ: v_cho", get("/setup/cho")["v_cho"] is True)
    finally:
        midnight._ver_busy.release()
    check("AC-456", "hỏi xong: v_cho False", get("/setup/cho")["v_cho"] is False)
finally:
    if midnight._ver_busy.acquire(timeout=15):
        midnight._ver_busy.release()
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" setup_cho: {bad} sai")
sys.exit(1 if bad else 0)
