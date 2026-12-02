#!/usr/bin/env python3
"""Dựng tệp jsonl cho một lô khẳng định của lăng kính trinh-duyet rồi nộp. DO không có verdict, máy suy từ mã thoát của reproduce."""
import json, subprocess, sys
from pathlib import Path
D = Path(__file__).resolve().parent; GOC = D.parents[4]
GL = "sự kiện giả lập"
C = {
 "AC-1": f"Trên xterm thật và bash UTF-8 của Host Linux, chuỗi insertReplacementText {GL} ra đúng việt, đường, người, toán, hoà trong tệp trên Host; đối chứng không có terminal_ime.js thì sai cả năm. Telex thật trong WKWebView không có ở đây.",
 "AC-2": "Phím thật qua CDP, insertText và tổ hợp bộ gõ của Chrome tới terminal đúng một lần; phím thường sau một phím 229 không gửi đôi. Đo trên Chrome, phần phím 229 là sự kiện giả lập.",
 "AC-3": f"Phím 229 ngoài composition không tới listener của ô nhập, xterm không gửi lại ô nhập khi độ dài không đổi; đang composition thì vẫn tới; đối chứng thiếu script thì xterm gửi lại. Toàn bộ là {GL} trên xterm thật.",
 "AC-4": f"Mười tám phím điều khiển thật xoá ngữ cảnh ô nhập, bốn phím bổ trợ thì không; Telex sau Backspace sửa đúng trên chữ mới; Backspace qua bộ gõ gửi đúng một lần xoá. Nhánh bộ gõ là {GL}.",
 "AC-5": "Bấm Host hoặc Cmd+O rồi gõ ngay, không bấm vào khung, chữ đầu tới đúng terminal; iframe.focus() rơi xuống ô nhập; phím rơi vào BODY được đưa về ô nhập; sau khi tải lại cửa sổ vẫn gõ được. Focus của Chrome, phím là sự kiện giả lập của CDP, không phải WKWebView.",
 "AC-23": f"Giữ Shift thật, phím chữ qua bộ gõ là {GL}: chữ tới terminal đúng một lần và Host nhận đúng; đối chứng bỏ nhánh tự gửi trong script thì chữ mất.",
 "AC-6": "Bấm đúp ở 0 đến 540 ms không vượt × tab tệp, Lấy bản trên Host, Ghi đè, × tab terminal, Ngắt, Cmd+W; Enter xác nhận và Esc huỷ được đo ở từng nút, gồm cả Ngắt chạy từ Bảng lệnh.",
 "AC-7": "Đo bằng chuột thật lên Danh sách Host, có làm chậm /ssh/mo: Host được chọn và Host nhận chữ gõ, gồm bấm đúp Host mới khi đang đứng ở Host khác.",
 "AC-20": "Mười tám phím của app được đo ở terminal, trình soạn, ô đường dẫn, ô Bảng lệnh, Jenkins, Secret và khung xem Markdown; chuỗi Cmd+K Cmd+S được đo cả ca hết giờ và có phím chen giữa. Đo trên Chrome.",
 "AC-21": "Byte đo ngay trên Host Linux bằng trình đọc tty raw cho Ctrl+A đến Ctrl+Z; riêng Ctrl+B đo thêm tác dụng của Ctrl+B rồi c.",
}
BY = "agent:bmv-hunter-acceptance@r1-2"
X_ = {}
AD = {}
exec((D / "_nop_them.py").read_text(encoding="utf-8")) if (D / "_nop_them.py").exists() else None
ds = sys.argv[1:]
ra = D / "_lo.jsonl"
with ra.open("w", encoding="utf-8") as f:
    for u in ds:
        o = {"unit": u, "claim": C[u], "kind": "DO", "lens": "trinh-duyet", "reproduce": f"bash .bmv/pack/1/do/trinh-duyet/{u}.sh",
             "evidence": f".bmv/pack/1/do/trinh-duyet/log/{u}.log", "by": BY, "snapshot": "worktree:chua-commit"}
        if u in X_: o["invariant"] = X_[u]; o["falsifier_tried"] = C[u]
        if u in AD: o["falsifier_tried"] = AD[u]
        f.write(json.dumps(o, ensure_ascii=False) + "\n")
r = subprocess.run(["python3", ".bmv/core/bmv.py", "claim", "add", "--round", "1", "--lens", "trinh-duyet", "--file", str(ra)], cwd=GOC, capture_output=True, text=True)
print(r.returncode, r.stdout[-600:], r.stderr[-600:]); ra.unlink(missing_ok=True); sys.exit(r.returncode)
