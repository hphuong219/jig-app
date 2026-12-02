#!/usr/bin/env python3
"""Chạy khô phần cầu của tests/e2e_prod_wk.sh: `KHO=1 /bin/bash tests/e2e_prod_wk.sh`. Kiểm kho giả và AWS CLI giả mà kịch bản WebKit dựa vào."""
import json
import sys
import time
import urllib.error
import urllib.request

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


goi("/cai-dat/ma", {"moi": MA})
r = goi("/sm/lap", {"env": "prod", "profile": "p-pay"})
kiem("chưa đăng nhập PROD: lập danh sách Fetch PROD bị chặn, bảo đăng nhập", r.get("can_phien_prod"), r)
goi("/phien-prod/dang-nhap", {})
for _ in range(40):
    p = goi("/phien-prod")
    if not p.get("dang"):
        break
    time.sleep(0.25)
kiem("AWS CLI giả: đăng nhập PROD xong, có hạn", p.get("co") and p.get("profile") == "prod-admin", p)
goi("/sm/do", {"env": "prod"})
k = goi("/sm/lap", {"env": "prod", "profile": "p-pay"})
r = goi("/sm/fetch", {"ma": k.get("ma", ""), "xac_nhan": "prod", "bo": [], "ma_xn": MA})
kiem("Fetch PROD ghi tệp làm việc", "aws_secrets_prod.json" in r.get("ket_qua", ""), [r, k.get("loi")])
f = goi("/sm/truong?env=prod")
kiem("Fill PROD có field", not f.get("loi") and f["service"] and f["service"][0]["truong"][0]["ten"] == "CUA", f)
d = goi("/sm/day-lap", {"env": "prod", "profile": "p-pay"})
kiem("Push PROD dry-run thấy khác biệt", not d.get("loi") and any(m["ghi"] for m in d["muc"]), d)
goi("/vai", {"vai": "dev"})
x = [goi(p, {"env": "prod", "profile": "p-pay"}) for p in ("/sm/lap", "/sm/day-lap")]
kiem("vai Developer: PROD bị chặn", all(v.get("khoa_prod") for v in x), x)
goi("/vai", {"vai": "ops"})
sys.exit(1 if hong else 0)
