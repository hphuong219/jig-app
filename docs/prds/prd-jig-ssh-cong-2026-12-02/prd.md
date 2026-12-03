---
title: "Jig: Ports ở màn SSH Midnight đủ thông tin như 1.22"
status: Authority duyệt Q1, Q2 ngày 2026-12-02 («có làm luôn đi»), đang làm
created: 2026-12-02
---
# PRD: Ports ở SSH Midnight

**Cho ai:** Persona 1 (DevOps), Persona 2 (dev tự mở tunnel tới service). **Mã:** FR-221, AC-336, AC-337, (AC-338 tuỳ Q-1). **Màn:** SSH (`jig-svc-ssh`), chỉ `man/ssh/trang/sh.js`, `sh.css` và test. Không chạm lõi, không đổi stack, không chạm chủ khác. XÉT: `xet/jig-svc-ssh.md`.

## Hiện trạng
Ports chỉ là hộp thoại (chuột phải tab › Ports…, `sh.js:294`; Bảng lệnh `sh.js:1260`); mỗi tunnel một dòng chữ `Mac 8080 → localhost:80` (`sh.js:370,378`). Khi dựng lại Midnight (FR-205) chỉ chép phần gọi API của `man/ssh/trang/js/cong.js` (1.22), bỏ phần trình bày: không tiêu đề cột, không Open in browser, tunnel đứt vẫn như sống (`dut` bỏ qua, GET `/ssh/cong` không `kiem`, `sh.js:369`), cổng đã lưu không có Open/Forget (`sh.js:379`), không bảng Port|Program và Look again (`sh.js:388`), ô nhập chỉ placeholder.

## FR-221
| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-336 | Bảng Forwarded đủ cột Mac / Host / Direction / Every time, câu giải nghĩa khi rê; hàng Mac → Host đang sống có Open in browser (`http://localhost:<mac>/`); hàng đứt ghi `closed` kèm Reopen (mở hộp gọi `/ssh/cong?…&kiem=1`); hàng đã lưu chưa mở có Open / Forget | Giết master ssh mà hàng không ra `closed`/Reopen; hàng Mac → Host không có link `http://localhost:<mac>/`; hàng đã lưu không có Forget |
| AC-337 | Bảng Listening có cột Port \| Program và Look again; ô thêm cổng có nhãn, câu giải thích đổi theo chiều (Mac → Host / Host → Mac), ô «Open every time this Host connects» | Đổi chiều sang Host → Mac mà câu giải thích không đổi; Listening không có cột Program |
| AC-338 (Q-1) | Hàng tab SSH hiện số cổng đang chuyển của Host; bấm mở Ports | Mở 1 tunnel mà không thấy «1»; đóng hết mà số còn |

Theo design system (token, `JIG.modal`). §9: AC-336, AC-337 ghi thêm vào M-S11; AC-338 cần mã mới M-S14.

## Câu hỏi đã chốt (02/12)
- **Q-1.** Làm AC-338.
- **Q-2.** Duyệt PRD, Plan, Stack cùng lúc («có làm luôn đi»).
