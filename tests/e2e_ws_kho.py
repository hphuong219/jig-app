#!/usr/bin/env python3
"""Chạy khô phần cầu của tests/e2e_ws_wk.sh: `KHO=1 /bin/bash tests/e2e_ws_wk.sh` (Linux hay Mac, không WebKit). Kiểm mọi dữ liệu giả mà kịch bản dựa vào,
qua đúng các đường mà Khung và trang gọi. Tham số: địa chỉ cầu thử, thư mục cờ."""
import json
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

URL, CO = sys.argv[1].rstrip("/"), Path(sys.argv[2])
hong = 0


def goi(duong, than=None, **dau):
    h = {"Content-Type": "application/json", "Origin": URL, **{k.replace("_", "-"): v for k, v in dau.items()}}
    q = urllib.request.Request(URL + duong, data=None if than is None else json.dumps(than).encode(), headers=h)
    try:
        return json.loads(urllib.request.urlopen(q, timeout=30).read())
    except urllib.error.HTTPError as e:
        return {"loi": e.read().decode()[:200], "http": e.code}


def kiem(ma, ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + ma + " " + ten + ("" if dung else f"  ({str(them)[:300]})"))
    hong += not dung


P = {"X_Jig_Project": "classforme"}
v = goi("/workspace")
kiem("SM-WC1", "cầu thử mới: chưa có workspace, đang ở All projects", v.get("ds") == [] and v["dang"]["ma"] == "", v)
t = goi("/cai-dat/trang-thai")
kiem("AC-199", "ba Project: ClassForMe đang dùng, Pay Core, Tooling", t["du_an"]["ma"] == "classforme" and [p["ma"] for p in t["du_an_ds"]] == ["classforme", "pay", "tool"], t.get("du_an_ds"))
CC = ["cho", "jenkins", "git", "argo", "secret", "ssh", "api"]
a = goi("/workspace/luu", {"ten": "CFM", "mau": 1, "du_an": ["classforme"], "cong_cu": CC})
kiem("AC-199", "tạo workspace", a.get("ok") and len(a["ds"]) == 1, a)
k = goi("/du-an/tim", {"link": "https://gitlab.invalid/aeh/new"}, **P)
kiem("AC-199", "Find của Add a project: ba repo giả, hai repo có job", [h["bang_chung"] for h in k.get("hang", [])] == ["link", "ten", "khong"], k)
k = goi("/du-an/them", {"ten": "New Team", "ma": "newteam", "tag": "newteam", "repos": ["new-api", "new-web"], "chon": False}, **P)
kiem("AC-199", "Add project với chon:false: có Project mới, Project đang dùng không đổi", k == {"ok": True, "ma": "newteam"} and goi("/cai-dat/trang-thai")["du_an"]["ma"] == "classforme", k)
b = goi("/workspace/luu", {"ten": "CFM and Pay", "mau": 5, "du_an": ["classforme", "pay"], "cong_cu": CC})
d = goi("/workspace/doi", {"ma": a["ma"], "du_an": "classforme"})
kiem("AC-198", "đổi sang CFM", d.get("ok") and d["dang"]["ma"] == a["ma"], d)
c = {}
for _ in range(20):  # nguồn ngoài đọc ở luồng riêng
    c = goi("/cho-toi")
    if not c.get("ngoai", {}).get("dang_doc"):
        break
    time.sleep(0.5)
kiem("AC-196", "Waiting của CFM: 2 mục, ngoài workspace 2 mục (pay, tool)", c.get("dem") == 2 and sorted(x["du_an"] for x in c["ngoai"]["ds"]) == ["pay", "tool"], c)
(CO / "giu").write_text("")
k = goi("/sm/doi-chieu", {"env": "sit", "che_do": "main"}, **P)
time.sleep(1.5)
chay = goi("/workspace").get("dang_chay")
kiem("AC-204", "job giả (Compare with code) giữ khoá, dang_chay nêu ClassForMe", k.get("ok") and [(x["du_an"], x["viec"]) for x in chay or []] == [("classforme", "Compare with code")], [k, chay])
d = goi("/workspace/doi", {"ma": b["ma"], "du_an": "pay"})
kiem("AC-204", "đang có job vẫn đổi sang CFM and Pay, Project pay", d.get("ok") and goi("/cai-dat/trang-thai")["du_an"]["ma"] == "pay", d)
(CO / "giu").unlink()
for _ in range(40):
    if not goi("/workspace").get("dang_chay"):
        break
    time.sleep(0.25)
kiem("AC-204", "bỏ cờ giữ thì job xong, dang_chay rỗng", goi("/workspace").get("dang_chay") == [], goi("/workspace").get("dang_chay"))
for i in range(18):
    k = goi("/workspace/luu", {"ten": f"Team {i + 1:02d}", "mau": i % 7 + 1, "du_an": ["pay"], "cong_cu": CC})
kiem("AC-198", "đủ 20 workspace cho ca menu dài", len(goi("/workspace")["ds"]) == 20, k)
for w in goi("/workspace")["ds"]:
    goi("/workspace/xoa", {"ma": w["ma"]})
kiem("AC-199", "xoá hết thì về All projects, Project còn đủ", goi("/workspace")["ds"] == [] and goi("/workspace")["dang"]["ma"] == "" and len(goi("/cai-dat/trang-thai")["du_an_ds"]) == 4)
html = urllib.request.urlopen(URL + "/jenkins", timeout=10).read().decode()
kiem("AC-202", "trang nạp được, không còn chỗ chèn", "__CHUNG__" not in html and "__ENV__" not in html)
sys.exit(1 if hong else 0)
