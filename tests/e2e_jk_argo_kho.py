#!/usr/bin/env python3
"""Chạy khô phần cầu của tests/e2e_jk_argo_wk.sh: `KHO=1 /bin/bash tests/e2e_jk_argo_wk.sh` (Linux hay Mac, không WebKit).
Kiểm mọi dữ liệu mà kịch bản WebKit dựa vào, qua đúng các đường trang Jenkins và Argo gọi, với cầu thật, jenkins_cfm.py và argo_token.py thật, skill argo thật, Argo giả.
Tham số: địa chỉ cầu thử, thư mục tạm của e2e (W), thư mục trạng thái của cầu (t)."""
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

URL, W, T = sys.argv[1].rstrip("/"), Path(sys.argv[2]), Path(sys.argv[3])
MA, APP, hong = "ma-thu-e2e-jka", "sit-pay-order-svc", 0
BI_MAT = ("khong-duoc-lot", "bi-mat-op", "bi-mat-job", "hunter2", "AKIAABCDEFGHIJKLMNOP", "eyJhbGciOiJIUzI1NiJ9.payload.sig")


def goi(duong, than=None):
    q = urllib.request.Request(URL + duong, data=None if than is None else json.dumps(than).encode(), headers={"Content-Type": "application/json", "Origin": URL, "X-Jig-Project": "pay"})
    try:
        return json.loads(urllib.request.urlopen(q, timeout=120).read())
    except urllib.error.HTTPError as e:
        return {**json.loads(e.read() or b"{}"), "http": e.code}


def kiem(ma, ten, dung, them=""):
    global hong
    print(("ok   " if dung else "HONG ") + ma + " " + ten + ("" if dung else f"  ({json.dumps(them, ensure_ascii=False, default=str)[:400]})"))
    hong += not dung


def argo_goi() -> list:
    f = W / "argo.jsonl"
    return [json.loads(x) for x in f.read_text().splitlines()] if f.exists() else []


def co(ten, bat):
    (W / "co" / ten).touch() if bat else (W / "co" / ten).unlink(missing_ok=True)


sach = lambda k: not [s for s in BI_MAT if s in json.dumps(k, ensure_ascii=False)]

b = goi("/bang?moi=1").get("bang") or {}
o, l, w = (b.get("order-svc") or {}).get("SIT") or {}, (b.get("ledger") or {}).get("SIT") or {}, (b.get("web") or {}).get("SIT") or {}
kiem("AC-245", "Jenkins một env: kết quả, Started, Duration, By (người, timer), BUILDING", o.get("kq") == "SUCCESS" and o.get("ai") == "Phuong L" and o.get("ai_id") == "phuong" and o.get("ms") == 312000
     and l.get("kq") == "FAILURE" and l.get("ai") == "timer" and w.get("kq") == "BUILDING" and w.get("ms") is None and set((b.get("order-svc") or {})) == {"SIT", "PT", "UAT"}, b)
t = goi("/toi")
kiem("AC-247", "Triggered by me: người dùng của token Jenkins", (t.get("toi") or {}).get("nonprod", {}).get("id") == "phuong", t)

n0 = len(argo_goi())
a = goi("/argo/app?moi=1")
ds = [x for x in argo_goi()[n0:] if x["p"] == "/api/v1/applications"]
s = ((a.get("bang") or {}).get("order-svc") or {}).get("SIT") or [{}]
kiem("AC-249", "Argo một env: app của SIT, PT, UAT không có app; câu health đã che; revision; một lời gọi Argo cho mọi env", s[0].get("ten") == APP and s[0].get("health") == "Degraded" and s[0].get("tag") == "rc-1.2.0"
     and "exceeded its progress deadline" in s[0].get("chu", "") and len(s[0].get("ban", "")) == 40 and a["bang"]["order-svc"].get("UAT") == [] and len(ds) == 1 and sach(a)
     and ((a["bang"].get("ledger") or {}).get("PT") or [{}])[0].get("health") == "Progressing", [s, a.get("khong_doc"), ds])
c = goi("/argo/commit?" + urllib.parse.urlencode([("c", "order-svc=rc-1.2.0"), ("c", "ledger=1234abcd"), ("c", "web=feed0001")]))
cm = c.get("commit") or {}
kiem("AC-250", "cột Commit: tag rc- tra trên GitLab, tag hex là commit, repo không link GitLab", cm.get("order-svc|rc-1.2.0", {}).get("sha") == "12345678" and cm.get("ledger|1234abcd", {}).get("sha") == "1234abcd"
     and cm.get("web|feed0001") == {"loi": "This repo has no GitLab link."} and cm["order-svc|rc-1.2.0"]["link"].endswith("/aeh/pay/order-svc/-/commit/" + cm["order-svc|rc-1.2.0"]["id"]), c)
kiem("AC-250", "not the latest build: build Jenkins mới nhất ở SIT (rc-1.3.0) khác tag Argo đang chạy (rc-1.2.0); PT trùng tag thì không", o.get("rc") == "rc-1.3.0" and s[0].get("tag") == "rc-1.2.0"
     and ((b.get("order-svc") or {}).get("PT") or {}).get("rc") == ((a["bang"]["order-svc"].get("PT") or [{}])[0]).get("tag") == "rc-1.1.0", [o.get("rc"), s[0].get("tag")])
r = goi("/argo/ban?" + urllib.parse.urlencode({"app": APP, "rev": s[0].get("ban", "")}))
kiem("AC-250", "revision manifest: tin commit, tác giả bỏ email", r.get("chu") == "Bump " + APP and r.get("ai") == "Lan Nguyen", r)

v = goi("/argo/vi-sao?app=" + APP + "&moi=1")
kiem("AC-251", "Why?: Last sync, Unhealthy resources (Pod trước), Warnings 1 giờ, pod và container, Secret do ExternalSecret, quyền xoá",
     (v.get("op") or {}).get("pha") == "Failed" and [x["kind"] for x in v.get("hong") or []][:1] == ["Pod"] and [x["ly_do"] for x in v.get("canh") or []] == ["BackOff", "Unhealthy"]
     and [p["ten"] for p in v.get("pods") or []] == ["order-svc-7f9c-xk2lp", "order-svc-7f9c-q8r2m"] and v["pods"][0]["containers"] == ["app", "istio-proxy"] and v["pods"][0]["khoi_dong"] == 14
     and (v.get("secrets") or [{}])[0] == {"ten": "order-svc-env", "ns": "pay-sit", "es": "order-svc", "aws": "sit/pay/order-svc"} and v.get("quyen_xoa") is True, v)
kiem("AC-252", "Why?: không lọt value nào (manifest pod, câu health, op, events)", sach(v), [x for x in BI_MAT if x in json.dumps(v)])

P = {"app": APP, "pod": "order-svc-7f9c-xk2lp", "c": "app"}
k = goi("/argo/log?" + urllib.parse.urlencode(P))
kiem("AC-251", "Pod logs: 200 dòng cuối, đã che", len(k.get("dong") or []) == 200 and k.get("tong") is None and sach(k), [len(k.get("dong") or []), k.get("loi")])
k = goi("/argo/log?" + urllib.parse.urlencode({**P, "full": "1"}))
kiem("AC-259", "Show full: 50 000 dòng cuối của 60 000, có cắt", len(k.get("dong") or []) == 50000 and k.get("tong") == 60000 and k.get("cat") is True and k.get("an", 0) > 0 and sach(k), [len(k.get("dong") or []), k.get("tong")])
k = goi("/argo/log?" + urllib.parse.urlencode({**P, "prev": "1"}))
kiem("AC-251", "Previous run: log của lần chạy vừa chết, đã che", (k.get("dong") or [""])[0].endswith("panic: missing DB_URL") and sach(k), k)
k = goi("/argo/log/tai", {**P, "prev": False})
f = T / "nha/Downloads" / k.get("ten", "khong-co")
body = f.read_text(encoding="utf-8") if f.is_file() else ""
kiem("AC-259", "Download: tệp trong ~/Downloads của HOME thử, đủ 60 000 dòng, đã che, không tệp tạm", k.get("ok") and k.get("dong") == 60000 and body.count("\n") == 60002 and "hunter2" not in body
     and "[hidden by Jig]" in body and not [x for x in f.parent.iterdir() if x.name.startswith(".")], k)

h = goi("/argo/hoi", {**P, "prev": True})
dan = (W / "claude.log").read_bytes().decode("utf-8", "replace") if (W / "claude.log").exists() else ""
osa = (W / "osa.log").read_text() if (W / "osa.log").exists() else ""
kiem("FR-165", "Ask Claude: Terminal gắn vào phiên tmux riêng (osascript giả), câu hỏi đã che dán vào claude giả bằng bracketed paste, không Enter, không clipboard",
     h.get("ok") and h.get("mo") is True and h.get("dan") is True and h.get("chep") is False and dan.startswith("\x1b[200~This Argo CD app on SIT is Degraded.") and dan.endswith("\x1b[201~")
     and "panic: missing DB_URL" in dan and not [x for x in BI_MAT if x in dan] and 'tell application "Terminal"' in osa and " attach -t '=hoi-" in osa and not (W / "clip.txt").exists(), [h, osa[-200:], dan[-80:]])

goi("/cai-dat/ma", {"moi": MA})
k = goi("/argo/xoa/mo", {"app": APP, "viec": "nap"})
kiem("AC-256", "kế hoạch Reload secrets: Secret, ExternalSecret, đường AWS, hai pod theo thứ tự", (k.get("secret") or {}).get("es") == "order-svc" and k.get("pods") == ["order-svc-7f9c-xk2lp", "order-svc-7f9c-q8r2m"] and k.get("co_ma"), k)
x = goi("/argo/xoa", {"ma": k.get("ma", ""), "xac_nhan": "sit", "ma_xn": MA})
kiem("AC-256", "gõ sai env: giữ hộp, không xoá", x.get("loi") == "sai-env" and x.get("giu") and not [g for g in argo_goi() if g["m"] == "DELETE"], x)
x = goi("/argo/xoa", {"ma": k.get("ma", ""), "xac_nhan": "SIT", "ma_xn": MA})
t, het = {}, time.time() + 90
while x.get("id") and time.time() < het:
    t = goi("/argo/xoa/tien-do?id=" + x["id"])
    if t.get("xong"):
        break
    time.sleep(0.5)
xoa = [g for g in argo_goi() if g["m"] == "DELETE"]
kiem("AC-257", "Reload secrets chạy hết: sáu bước xong, xoá Secret rồi từng pod", t.get("ket_qua") == "ok" and [b["tt"] for b in t.get("buoc") or []] == ["xong"] * 6 and len(xoa) == 3 and all(g["ma"] == 200 for g in xoa), [x, t])
nk = [json.loads(z) for z in (T / "tt.jsonl").read_text().splitlines() if "argo-delete" in z] if (T / "tt.jsonl").exists() else []
kiem("AC-258", "Activity argo-delete, không value", len(nk) == 1 and nk[0]["ket_qua"] == "ok" and nk[0]["env"] == "SIT" and MA not in (T / "tt.jsonl").read_text(), nk)

k = goi("/argo/xoa/mo", {"app": APP, "viec": "restart"})
co("them-pod", True)
x = goi("/argo/xoa", {"ma": k.get("ma", ""), "xac_nhan": "SIT", "ma_xn": MA})
co("them-pod", False)
kiem("AC-256", "danh sách đổi (có pod mới): không xoá gì, trả kế hoạch mới", x.get("loi") == "doi" and "order-svc-7f9c-them" in ((x.get("ke_hoach") or {}).get("pods") or []) and len([g for g in argo_goi() if g["m"] == "DELETE"]) == 3, x)
co("can-no", True)
v = goi("/argo/vi-sao?app=" + APP + "&moi=1")
k = goi("/argo/xoa/mo", {"app": APP, "viec": "pod", "pod": "order-svc-7f9c-them"})
co("can-no", False)
kiem("AC-258", "can-i no: Why? khoá Actions kèm câu, cầu từ chối kế hoạch", v.get("quyen_xoa") is False and v.get("quyen_xoa_cau") and k.get("loi") == "quyen", [v.get("quyen_xoa"), k])
k = goi("/argo/xoa/mo", {"app": "sit-pay-ledger", "viec": "nap"})
kiem("AC-257", "Secret làm tay: Reload secrets bị khoá kèm câu", k.get("loi") == "tay" and "made by hand" in k.get("cau", ""), k)
k = goi("/argo/vi-sao?app=prod-pay-order-svc")
kiem("AC-249", "PROD: không có app trong bảng, Why? từ chối", k.get("loi") == "khong-app", k)
sys.exit(1 if hong else 0)
