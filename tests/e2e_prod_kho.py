#!/usr/bin/env python3
"""Chạy khô phần cầu của tests/e2e_prod_wk.sh (Secrets ở PROD, D-78: không đăng nhập riêng cho PROD; chốt ghi là gõ «PROD», FR-171: Secrets không hỏi mã).
AC-618: đi đúng đường trang Secrets Midnight gọi — danh sách /sm/ds, Fetch /sm/fetch-mot, Push dry-run /sm/day-thu (như nhánh WebKit, KB.khongPhien);
không còn /sm/do, /sm/lap, /sm/fetch, /sm/day-lap của trang 1.22.
Có tham số URL: kiểm cầu thử mà kịch bản đã dựng (kho giả, AWS CLI giả của tests/e2e_prod_cau.sh).
AC-390 (D-78): tệp viết lại, chỉ còn chốt gõ «PROD» và AWS PROD sẵn sàng; không còn đăng nhập riêng hay route riêng cho PROD.
Không tham số: tự chạy `KHO=1 /bin/bash tests/e2e_prod_wk.sh` (cổng CONG, mặc định 8475) và thoát theo mã của nó, để tests/LOI chạy thật (D-20)."""
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

if len(sys.argv) < 2:
    goc = Path(__file__).resolve().parent.parent
    sys.exit(subprocess.run(["/bin/bash", str(goc / "tests/e2e_prod_wk.sh")], env={**os.environ, "KHO": "1"}, timeout=600).returncode)

URL, MA, hong = sys.argv[1].rstrip("/"), "ma-thu-e2e-prod", 0


def goi(duong, than=None, da="pay"):
    q = urllib.request.Request(URL + duong, data=None if than is None else json.dumps(than).encode(), headers={"Content-Type": "application/json", "Origin": URL, "X-Jig-Project": da})
    try:
        return json.loads(urllib.request.urlopen(q, timeout=60).read())
    except urllib.error.HTTPError as e:
        return {**json.loads(e.read() or b"{}"), "http": e.code}


def kiem(ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + "PROD " + ten + ("" if dung else f"  ({str(them)[:300]})"))
    hong += not dung


def khong_doi_dang_nhap(k):
    """Không có khoá nào đòi thêm bước ngoài gõ env và mã (can_go_env, can_ma là chốt được giữ)."""
    return not [x for x in k if x.startswith("can_") and x not in ("can_go_env", "can_ma")]


goi("/cai-dat/ma", {"moi": MA})  # có mã mà Fetch không đòi: thân Fetch không gửi ma_xn, như trang
# 1. Đọc PROD không cần bước đăng nhập nào của Jig: danh sách secret PROD của profile prod-admin (Setup gán cho PROD, M-SM5).
l = goi("/sm/ds?profile=prod-admin")
kiem("danh sách secret PROD không cần đăng nhập riêng: có pay/prod/order-svc, không lộ account", any(x.get("name") == "pay/prod/order-svc" and x.get("env") == "PROD" for x in l.get("own") or [])
     and not l.get("loi") and khong_doi_dang_nhap(l) and "acc-pay" not in json.dumps(l), l)
# 2. Setup › PROD access: AWS PROD sẵn sàng theo token của nguồn (sts giả trả assumed-role), danh tính có người và role.
c, a = goi("/setup/prod/kiem", {"nguon": "aws"}), {}
for _ in range(60):  # Check chạy ở nền: chờ dòng aws thôi dang_kiem
    a = next((r for r in goi("/setup/prod").get("ds") or [] if r.get("nguon") == "aws"), {})
    if a.get("trang_thai") != "dang_kiem":
        break
    time.sleep(0.25)
kiem("Setup PROD access: AWS san_sang, danh tính từ sts (e2e (Admin))", a.get("trang_thai") == "san_sang" and "e2e (Admin)" in str(a.get("danh_tinh")), [a, c])
# 3. Fetch PROD (/sm/fetch-mot): không gõ hay gõ sai env bị từ chối ở cầu, không gọi AWS, không ghi; gõ «PROD» thì ghi tệp làm việc.
THAN = {"profile": "prod-admin", "env": "PROD", "ten": ["pay/prod/order-svc"]}
r0 = goi("/sm/fetch-mot", THAN)
kiem("AC-618 Fetch PROD không gõ env: can_go_env PROD, không ghi", r0.get("can_go_env") == "PROD" and not r0.get("ok"), r0)
r = goi("/sm/fetch-mot", {**THAN, "xac_nhan": "PRD"})
kiem("AC-618 Fetch PROD gõ «PRD»: can_go_env PROD, không ghi tệp", r.get("can_go_env") == "PROD" and not r.get("ok") and "tep" not in r, r)
f0 = goi("/sm/truong?env=prod")
kiem("sau Fetch bị từ chối: chưa có tệp PROD", not any(s.get("truong") for s in f0.get("service") or []), f0)
r = goi("/sm/fetch-mot", {**THAN, "xac_nhan": "PROD"})
kiem("AC-618 Fetch PROD gõ «PROD»: ghi tệp làm việc aws_secrets_prod.json", r.get("ok") is True and r.get("tep") == "aws_secrets_prod.json" and khong_doi_dang_nhap(r), r)
f = goi("/sm/truong?env=prod")
kiem("Fill PROD có field", not f.get("loi") and f.get("service") and f["service"][0]["truong"][0]["ten"] == "CUA", f)
d = goi("/sm/day-thu", {"env": "PROD"})
kiem("AC-618 Push PROD dry-run (/sm/day-thu) thấy khác biệt", not d.get("loi") and any(m["ghi"] for m in d.get("muc") or []), d)
sys.exit(1 if hong else 0)
