# Bộ não jig-svc-ssh (SSH)

## Phản xạ
- khi AC dựa vào hành vi nền tảng → đo trước khi viết mã, ghi «đã đo» hay «đoán» (AC-752: tôi đoán bảng chọn có tệp ẩn, sai, PRD phải thu hẹp)
- khi mã chạy theo cỡ dữ liệu → đo số ms ở cỡ trần trên WebKit rồi mới bàn giao (AC-769 vòng 1: chỉ dặn «không ném lỗi», màn treo 46–67 giây)
- khi sắp bàn giao → tự chạy phép tĩnh và test của tệp vừa sửa, ghi cả lượt đầu (AC-768 bỏ Biome: 6 biên bản e2e hết hiệu lực) → thu.md
- khi cách làm chạm main.swift → «Hỏi jig-svc-loi»; ui/ hay shell.html → «Hỏi jig-svc-vo»; test → «Hỏi jig-svc-qc», trước khi viết mã (CLAUDE.md mục 6)
- khi đề bài kèm phiếu QC ĐẠT → tìm chữ «nhẹ», «ghi nhận», «chưa chạy», trả lời một câu ở báo cáo, không đồng ý thì nói thẳng
- 2026-12-01 [AC-188] Midnight /ssh không đi qua mã 1.22: sửa ở sh.js/sh.css, đo cả trang Midnight → bay.md
- 2026-12-02 [AC-318] WS CONNECTING bỏ lệnh resize: fit trước connect(), onopen gửi lại cỡ → bay.md
- 2026-12-02 [AC-337] Ports: Forwarded là .sh-pt, Listening là .sh-pn; badge đếm cả tunnel đứt, hỏi kiem=1 → hop-dong.md
- 2026-12-15 [D-122] Skip Permissions chỉ ở SSH, một hộp danger cho mọi Host → quyet-dinh.md
- 2026-12-15 [AC-663] Frost, Storm: tuyết, mưa, sét đều nổi trên terminal, không bắt chuột (thay bản cũ «SSH không mưa, không sét») → quyet-dinh.md
- 2026-12-15 /ssh/tach không nạp shell.html: lớp phủ trong ui/chung.js sẽ lọt vào cửa sổ tách → hop-dong.md
- 2026-12-14 [FR-312] Lỗi gõ hay mất focus: hỏi số bản trước, xin «Copy Focus Trace», rồi mới đọc mã → ime-focus.md
- 2026-12-15 ✕ tab cuối = End on Host; Detach/Disconnect giữ phiên → bay.md
- 2026-12-15 [AC-642] Lệnh Host phải chạy được bằng bash 3.2 (sh Mac): case trong $(…) viết mẫu `(a)` → ssh-gitlab-login.md
- 2026-12-22 [AC-768] Mốc hết hạn Phiên chỉ ở tmux @jig_het; đặt từ cầu mà không phải Extend thì dùng `-o` → bay.md

## Chỉ mục
- mọi phiên, trước hết → goc-nhin.md
- sắp ghi một điều là chắc trong XÉT hay plan; vừa có phiếu QC, lời Authority hay đồng đội nói khác mình → so-va-cham.md
- đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → quyet-dinh.md
- phiên LÀM; phiên XÉT có triệu chứng giống → bay.md
- sửa Ports, ảnh trạng thái, nhật ký, theme, upload, chỗ sinh tiến trình ssh/tmux → hop-dong.md
- lỗi gõ Telex, mất phím, mất focus → ime-focus.md
- việc gitlab-login, nút Sign in, env của tab, tab Claude → ssh-gitlab-login.md
- trước bàn giao, hay cần tự thử và đọc log → thu.md
- lỗi khó, nhiều giả thuyết → `python3 .claude/nao/nao.py goi-y --agent jig-svc-ssh --ca <mã> "<tình huống>"` (mang.json), rồi `du-doan` trước khi thử
- e2e, mô phỏng Mac, test gitlab-login, mẹo shell hiếm gặp → tìm chữ «mở khi» trong thu-vien.md; đừng đọc trước
- giả thuyết đã cất → thu-vien.json, `goi-y` tự mở khi hết giả thuyết
- điều mới chưa biết xếp đâu → nhat-ky.md, gộp cuối phiên

## Đang dở
Mọi phiên: dòng đầu báo cáo hỏi lại từng điều «chờ» dưới đây. Nghe trả lời thì xoá dòng đó ngay.
- chờ lead đưa Authority, báo 2026-12-23: [AC-675] chạy e2e_gitlab_login.sh trên Mac. 24/12 lead nói chưa đưa. Hỏi: «đã đưa chưa, ngày nào?»
- hẹn 2.4.9 (lead 24/12): nút Delete kẹt mờ → bay.md; bộ hẹn giờ đóng Phiên; câu báo Local Network; hai việc Preview; gỡ trang /ssh/cu.
- chờ BA hỏi người dùng, từ 2026-12-24: có cần tải tệp ẩn lên không.
