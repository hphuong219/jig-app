#!/usr/bin/env python3
"""AC-460 (PV-5): Activity đọc mỗi tệp một lần. 500k dòng nhật ký cầu + 60k dòng thao tác: log_view ≤ 200 ms (bản đọc hai lần ~650-850 ms),
kết quả giống hệt cách đọc cũ (bản tham chiếu dưới đây chép thuật toán trước AC-460: đọc trọn hai tệp, lọc từng dòng)."""
import json
import os
import random
import sys
import tempfile
import time
from pathlib import Path

G = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(G))
T = Path(tempfile.mkdtemp(prefix="jig-nk-"))
os.environ.update(HOME=str(T), CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"))
from cau import activity as A  # noqa: E402

hong = 0


def kiem(ten, dung, chi=""):
    global hong
    print(("ok   " if dung else "HONG ") + "AC-460 " + ten + ("" if dung else f"  {chi}"))
    hong += 0 if dung else 1


def cu(filter_by: dict) -> list:
    """Thuật toán trước AC-460 (read_actions): đọc trọn, lọc từng dòng, không dừng sớm."""
    new = []
    for s in A.ACTIONS_FILE.read_text(encoding="utf-8", errors="replace").splitlines():
        try:
            d = json.loads(s)
        except ValueError:
            continue
        if isinstance(d, dict) and d.get("thao_tac") in A.STATUS_KIND:
            new.append({k: str(d.get(k) or "") for k in ("luc", "du_an", "thao_tac", "ket_qua", "nguoi", *A.STATUS_FIELDS)})
    head = new[0]["luc"] if new else "9999"
    old = []
    for s in A.LOG_FILE.read_text(encoding="utf-8", errors="replace").splitlines():
        m = A.OLD_LINES.match(s)
        if m and m.group(1) < head:
            d = A.old_line(m.group(1), m.group(2), m.group(3).split(" "))
            if d:
                old.append(d)
    items = old + new
    for k in ("du_an", "env", "repo", "thao_tac"):
        if filter_by.get(k):
            items = [d for d in items if d.get(k) == filter_by[k]]
    return items[::-1]


def cu_view(filter_by: dict) -> dict:
    off, items = cu({}), cu(filter_by)
    return {"dong": items[:A.LOG_SHOWN], "tong": len(items), "env": sorted({d["env"] for d in off if d["env"]}), "repo": sorted({d["repo"] for d in off if d["repo"]})}


def sinh(head_i: int, n_log: int = 500000, n_tt: int = 60000) -> None:
    """Nhật ký cầu theo giờ tăng dần (ghi nối tiếp); dòng JSON đầu ở sau head_i dòng log, nên phần log sau đó bị lọc (< head)."""
    random.seed(1)
    kinds = ["DUYET SIT repo%d proceed https://j/x/12 rc=0", "TRIGGER UAT repo%d main rc=0 job/x", "FETCH SIT account=a%d key=5 rc=0",
             "TAG repo%d v1 abc rc=0", "LUU SIT field=3 a:b", "XOA SIT f%d", "DUYET SIT ngan"]
    base = time.mktime((2026, 1, 1, 0, 0, 0, 0, 0, -1))
    ts = lambda i: time.strftime("%Y-%m-%d %H:%M:%S", time.localtime(base + i * 60))  # noqa: E731
    with open(A.LOG_FILE, "w") as f:
        for i in range(n_log):
            f.write(ts(i) + " " + (random.choice(kinds).replace("%d", str(i % 40)) if i % 3 else "GET /jenkins/status?repo=abc&env=SIT ok 200 bytes=12345 took=0.234s") + "\n")
            if i == 7:
                f.write("dòng tiếp không có giờ\n")
    with open(A.ACTIONS_FILE, "w") as f:
        for i in range(n_tt):
            f.write(json.dumps({"luc": ts(head_i + i * 8), "du_an": random.choice(["pay", "cfm", ""]), "thao_tac": random.choice(["trigger", "fetch", "approve", "save", "x"]),
                                "ket_qua": "ok", "env": random.choice(["SIT", "UAT", ""]), "repo": "r%d" % (i % 30), "doi_tuong": "t", "ref": "", "gate": "", "ghi_chu": "n" * 20, "nguoi": "u"},
                               ensure_ascii=False) + "\n")
            if i == 5:
                f.write('{"luc": "2026-01-0\n')  # dòng ghi dở: bỏ qua như cũ


LOC = ({}, {"env": "SIT"}, {"thao_tac": "trigger", "du_an": "pay"}, {"repo": "repo3"})
for head_i, nhan in ((3000, "nhật ký cũ ít (thường gặp)"), (45000, "30k dòng chữ cũ (nặng)")):
    sinh(head_i)
    for f in LOC:
        moi = A.log_view(f)
        moi.pop("du_an")
        kiem(f"{nhan} lọc {f}: giống hệt cách đọc cũ (tong={moi['tong']})", moi == cu_view(f))
    kiem(f"{nhan}: log_csv giống hệt (read_actions)", A.read_actions({"env": "UAT"}) == cu({"env": "UAT"}))
    tot = min((lambda t: (A.log_view({}), time.perf_counter() - t)[1])(time.perf_counter()) for _ in range(3))
    if head_i == 3000:
        kiem(f"{nhan}: 500k + 60k dòng, log_view ≤ 200 ms (đo {tot * 1000:.0f} ms)", tot <= 0.2, tot)
    else:
        print(f"đo  AC-460 {nhan}: log_view {tot * 1000:.0f} ms")
(A.ACTIONS_FILE).write_text('{"thao_tac": "trigger", "luc": "2026-02-01 00:00:00"}, {"thao_tac": "fetch", "luc": "2026-02-01 00:00:01"}\n'
                            + json.dumps({"thao_tac": "save", "luc": "2026-02-01 00:00:02"}) + "\n")
kiem("dòng có hai giá trị JSON vẫn bị bỏ như cũ (không lọt qua đường parse cả tệp)", A.read_actions({}) == cu({}) and [d["thao_tac"] for d in A.read_actions({})][0] == "save")
print("XANH" if not hong else f"HONG {hong}")
sys.exit(1 if hong else 0)
