"""Nguồn Jenkins (FR-215). Phía cầu: client.py — status_table(new), clusters(), me(new), pending(new), check_gate(b, new), gate_result(rc, log, ref), prod_ready(ws, fresh), forget_prod();
hằng END, GATE_PASS, GATE_FAIL, GATE_LINE. Phía tiến trình con (giữ token): jenkins_cfm.py ở gốc, gọi qua cau.runner.run(lệnh, …).
Dùng: man/jenkins (bảng, Triggered by me), man/cho (chờ duyệt, gate), man/git (bảng SIT cho rc-tag), man/secret (tag đang chạy)."""
