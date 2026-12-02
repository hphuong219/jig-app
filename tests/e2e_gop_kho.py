#!/usr/bin/env python3
"""Chạy khô phần cầu của tests/e2e_gop_wk.sh: `KHO=1 /bin/bash tests/e2e_gop_wk.sh` (Linux hay Mac, không WebKit). Kiểm kho giả mà kịch bản dựa vào và phần cầu của AC-206, AC-207
qua đúng các đường mà trang gọi. Tham số: địa chỉ cầu thử, thư mục cờ."""
import json
import sys
import threading
import time
import urllib.error
import urllib.request
from pathlib import Path

URL, CO = sys.argv[1].rstrip("/"), Path(sys.argv[2])
MA, hong = "ma-thu-e2e-gop", 0


def goi(duong, than=None, da=None, ws=None):
    h = {"Content-Type": "application/json", "Origin": URL, **({"X-Jig-Project": da} if da is not None else {}), **({"X-Jig-Workspace": ws} if ws is not None else {})}
    q = urllib.request.Request(URL + duong, data=None if than is None else json.dumps(than).encode(), headers=h)
    try:
        return json.loads(urllib.request.urlopen(q, timeout=60).read())
    except urllib.error.HTTPError as e:
        t = e.read().decode()
        return {**(json.loads(t) if t[:1] == "{" else {"loi": t[:200]}), "http": e.code}


def kiem(ma, ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + ma + " " + ten + ("" if dung else f"  ({str(them)[:400]})"))
    hong += not dung


nk = lambda: goi("/__e2e/nk")


def tu(moc):
    k = nk()
    return k["yc"][moc[0]:], k["sk"][moc[1]:]


def moc():
    k = nk()
    return len(k["yc"]), len(k["sk"])


DA = ("pay", "tool")
goi("/cai-dat/ma", {"moi": MA})
t = goi("/cai-dat/trang-thai")
kiem("SM-WC1", "cầu thử mới: chưa có workspace, Pay Core đang dùng, trang nêu envs của từng Project", t["ws"]["ds"] == [] and t["du_an"]["ma"] == "pay" and {p["ma"]: p["envs"] for p in t["du_an_ds"]}["tool"] == ["DEV", "SIT", "UAT"], t.get("du_an_ds"))
W = goi("/workspace/luu", {"ten": "Pay and Tool", "mau": 2, "du_an": list(DA), "cong_cu": ["cho", "jenkins", "git", "argo", "secret", "api"]})["ma"]
d = {m: goi("/cho-duyet?moi=1", da=m, ws=W) for m in DA}
kiem("AC-206", "chờ duyệt: hai Project trùng repo, trùng số build, khác URL, đều qua gate", [(b["repo"], b["so"]) for m in DA for b in d[m]["build"]] == [("order-svc", 7), ("ledger", 7), ("order-svc", 7), ("runner", 7)] and all(b["duoc"] and b["gate"]["ok"] for m in DA for b in d[m]["build"]), d)
b = {m: goi("/bang?moi=1", da=m, ws=W)["bang"]["order-svc"]["UAT"]["so"] for m in DA}
kiem("AC-206", "Latest builds: cùng repo, cùng env, số build khác", b == {"pay": 101, "tool": 201}, b)
b = {m: goi("/bang", da=m, ws=W)["bang"]["order-svc"]["UAT"]["so"] for m in DA}
kiem("AC-206", "đọc lại không moi: bộ đệm của Project nào ra Project đó", b == {"pay": 101, "tool": 201}, b)
mr = {m: goi("/mr?moi=1", da=m, ws=W)["mr"] for m in DA}
kiem("AC-206", "MR: cùng repo, cùng số !5, khác commit", [(x[0]["repo"], x[0]["iid"]) for x in mr.values()] == [("order-svc", 5)] * 2 and mr["pay"][0]["sha"] != mr["tool"][0]["sha"], mr)
ar = {m: goi("/argo/app?moi=1", da=m, ws=W) for m in DA}
kiem("AC-206", "Argo: cùng tên app, tag khác", [ar[m]["bang"]["order-svc"]["UAT"][0]["ten"] for m in DA] == ["uat-order-svc"] * 2 and [ar[m]["bang"]["order-svc"]["UAT"][0]["tag"] for m in DA] == ["v-pay", "v-tool"], ar)
(CO / "hong-tool").write_text("")
x = {p: (goi(p + "?moi=1", da="pay", ws=W), goi(p + "?moi=1", da="tool", ws=W)) for p in ("/bang", "/cho-duyet", "/mr", "/argo/app")}
kiem("AC-206", "Tooling hỏng cả bốn nguồn: chỉ câu trả của Tooling lỗi", all(not a.get("loi") and b.get("loi") for a, b in x.values()), {k: (a.get("loi"), b.get("loi")) for k, (a, b) in x.items()})
(CO / "hong-tool").unlink()
m0 = moc()
r = goi("/duyet", {"url": d["tool"]["build"][0]["url"], "id": "Chotool", "hanh_dong": "proceed", "ma_xn": MA}, "tool", W)
yc, sk = tu(m0)
kiem("AC-207", "duyệt một build của Tooling: nhật ký có đúng hai header, skill chạy ở tool, đúng URL", r.get("ok") and [(y["p"], y["da"], y["ws"], y["ma"]) for y in yc if y["m"] == "POST"] == [("/duyet", "tool", W, 200)] and [s[:4] for s in sk if s[2] == "answer"] == [["jk", "tool", "answer", d["tool"]["build"][0]["url"]]], [r, yc, sk])
m0 = moc()
r = goi("/duyet", {"url": d["tool"]["build"][0]["url"], "id": "Chotool", "hanh_dong": "proceed", "ma_xn": MA}, "pay", W)
kiem("AC-207", "cùng build đó gửi nhầm Project Pay Core: không gọi skill ghi", "no longer waiting" in r.get("loi", "") and not [s for s in tu(m0)[1] if s[2] == "answer"], r)
m0 = moc()
r = goi("/mr/gop", {"pid": 22, "iid": 5, "sha": mr["tool"][0]["sha"], "dich": "main", "ma_xn": MA}, "tool", W)
kiem("AC-207", "merge MR !5 của Tooling: skill chạy ở tool", r.get("ok") and [s[:4] for s in tu(m0)[1] if s[2] == "mr-gop"] == [["jk", "tool", "mr-gop", "22"]], [r, tu(m0)])
m0 = moc()
k = goi("/argo/sync/mo", {"app": "uat-order-svc"}, "tool", W)
r0 = goi("/argo/sync", {"ma": k.get("ma", ""), "xac_nhan": "UAT", "ma_xn": MA}, "pay", W)
r = goi("/argo/sync", {"ma": k.get("ma", ""), "xac_nhan": "UAT", "ma_xn": MA}, "tool", W)
kiem("AC-207", "Sync app trùng tên: kế hoạch của Tooling gửi từ Pay Core là 409, gửi đúng thì Argo nhận đúng bản của Tooling", r0.get("http") == 409 and r.get("ok") and [s[1:] for s in tu(m0)[1] if s[2] == "sync"] == [["tool", "sync", "uat", "uat-order-svc", "b" * 40]], [k, r0, r])
m0 = moc()
k = goi("/ke-hoach", {"env": "UAT", "repo": ["order-svc:v1.3.0-rc-1"]}, "tool", W)
r = goi("/chay", {"ma": k.get("ma", ""), "xac_nhan": "UAT", "ma_xn": MA}, "tool", W)
for _ in range(60):
    v = goi("/viec/" + r.get("viec", ""), da="tool", ws=W)
    if v.get("trang_thai") != "dang_chay":
        break
    time.sleep(0.25)
kiem("AC-207", "Trigger order-svc của Tooling: build của tool, lịch sử chỉ ở tool", v.get("trang_thai") == "xong" and "/job/tool/" in v["build"][0] and [x["id"] for x in goi("/lich-su", da="tool", ws=W)] == [r["viec"]] and goi("/lich-su", da="pay", ws=W) == [], [k, r, v])

# AC-207, hồi quy upload_plan.json dùng chung
for m, e in (("pay", "sit"), ("tool", "uat")):
    goi("/sm/do", {"env": e}, m, W)
kt = goi("/sm/day-lap", {"env": "uat", "profile": "p-tool"}, "tool", W)
(CO / "cham-sosanh-pay").write_text("")
(CO / "cham-day").write_text("")
ra = []
luong = threading.Thread(target=lambda: ra.append(goi("/sm/day-lap", {"env": "sit", "profile": "p-pay"}, "pay", W)))
luong.start()
time.sleep(0.4)
m0 = moc()
r = goi("/sm/day", {"ma": kt.get("ma", ""), "xac_nhan": "uat", "ma_xn": MA, "chon": ["tool/uat/order-svc"]}, "tool", W)
luong.join()
day = [s for s in tu(m0)[1] if s[2] == "DA-DAY"]
kiem("AC-207", "Secrets: đẩy UAT của Tooling khi lượt so SIT của Pay Core chưa xong: đẩy đúng danh sách đã duyệt, hoặc 409 và không đẩy gì", (r.get("http") == 409 and not day) or (r.get("ok") == ["tool/uat/order-svc"] and day == [["sm", "tool", "DA-DAY", "p-tool", "tool/uat/order-svc"]]), [r, day])
kiem("AC-207", "lượt so của Pay Core vẫn ra đúng danh sách của Pay Core", [m["key"] for m in (ra[0] if ra else {}).get("muc", [])] == ["pay/sit/order-svc"], ra)
kt = goi("/sm/day-lap", {"env": "uat", "profile": "p-tool"}, "tool", W)
(CO / "cham-sosanh-pay").unlink()
luong = threading.Thread(target=lambda: ra.append(goi("/sm/day", {"ma": kt.get("ma", ""), "xac_nhan": "uat", "ma_xn": MA, "chon": ["tool/uat/order-svc"]}, "tool", W)))
m0 = moc()
luong.start()
time.sleep(0.3)
goi("/sm/day-lap", {"env": "sit", "profile": "p-pay"}, "pay", W)
luong.join()
day = [s for s in tu(m0)[1] if s[2] == "DA-DAY"]
kiem("AC-207", "lượt so của Pay Core chen đúng lúc skill của Tooling sắp đọc kế hoạch: vẫn đẩy đúng của Tooling", day == [["sm", "tool", "DA-DAY", "p-tool", "tool/uat/order-svc"]], [ra[-1:], day])
(CO / "cham-day").unlink()
kt = goi("/sm/day-lap", {"env": "uat", "profile": "p-tool"}, "tool", W)
goi("/sm/day-lap", {"env": "sit", "profile": "p-pay"}, "pay", W)
m0 = moc()
r = goi("/sm/day", {"ma": kt.get("ma", ""), "xac_nhan": "uat", "ma_xn": MA, "chon": ["tool/uat/order-svc"]}, "tool", W)
day = [s for s in tu(m0)[1] if s[2] == "DA-DAY"]
kiem("AC-207", "Pay Core so xong sau khi Tooling đã có danh sách: đẩy Tooling đúng danh sách đã duyệt, hoặc 409 và không đẩy gì", (r.get("http") == 409 and not day) or day == [["sm", "tool", "DA-DAY", "p-tool", "tool/uat/order-svc"]], [r, day])

r = goi("/ke-hoach", {"env": "UAT", "repo": ["order-svc:v1"]})
kiem("AC-202", "đường ghi thiếu header là 400 (nhật ký cầu phân biệt được)", r.get("http") == 400 and [(y["p"], y["da"], y["ma"], y["gan"]) for y in nk()["yc"] if y["ma"] == 400] == [("/ke-hoach", None, 400, True)], r)
kiem("AC-207", "nhật ký không có mã xác nhận", MA not in json.dumps(nk()))
sys.exit(1 if hong else 0)
