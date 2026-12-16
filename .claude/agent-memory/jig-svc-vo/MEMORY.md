# Bộ não jig-svc-vo (khung chung: shell.html, ui/**)

## Phản xạ
- Khoá giao diện mới: sửa đủ gdSua, theme-dau (`moi`, detail), jig.js dự phòng, MAC ở giao_dien.test → bay.md
- shell.html không nạp chung.js; khối shell dùng globalThis, chạy giao_dien.test trước commit → bay.md
- Luật theme để trong ui/theme/*.css; CSS không lớp ở shell thắng mọi layer → bay.md
- svg mới phải ghim cỡ bằng CSS; luật ngữ cảnh dùng `>` → bay.md
- DOM giả: không nổi bọt, setAttribute không cập nhật dataset, W bắt lúc import → bay.md
- Đổi JIG.toast, .selbar, jigDangDo, detail jig-theme là chạm chủ khác → hop-dong.md
- Storm là phái sinh Frost (GOC storm→frost); SSH: tuyết đè, không sét → quyet-dinh.md
- Sửa khối mưa/sét: giữ mốc chú thích để test cắt đúng đoạn → storm.md
- Chụp/so ảnh: cầu chỉ-đọc 8655, tắt animation mọi frame, chụp ba lần đo nhiễu → thu.md
- shield check chạy nền >2 phút; lệnh có chữ «commit» bị hook chặn → thu.md, bay.md

## Chỉ mục
- bay.md — bẫy đã dính (CSS, nạp script, khoá giao diện, DOM giả); mở mọi phiên LÀM.
- thu.md — cầu chỉ-đọc, Chromium .203, so ảnh, đường Mac, shield; mở trước khi chạy test hay thử tay.
- hop-dong.md — JIG.toast, .selbar↔.ch-bar, jigDangDo, jig-theme, peek, /setup/nghi; mở khi sửa chỗ chủ khác dựa vào.
- quyet-dinh.md — M-K9..11, Q1, D-F3 B, D-S13, AC-659; mở trước khi đề xuất AC.
- storm.md — mưa và sét ở shell (mốc khối, đo, svg); mở khi sửa theme Storm.
- nhat-ky.md — hàng chờ ghi thô; không cần đọc.

## Đang dở
- 2026-12-16 [AC-679 xong, td-241] Người lao công quét (rAF chỉ trong đoạn mốc «AC-679 quét: bắt đầu/hết» của khối tuyết, test ngoaiQuet). Bẫy, hook → nhat-ky.md cuối.
- 2026-12-16 [AC-680 xong, td-241] Quét theo độ cao (D-T22/23): lịch q.lich chụp lúc bấm, tổng 3–20 s; đo: rỗng 1280 5,42 s / 1920 8,09 s, đầy 1280 ~17,9 s / 1920 20 s. Bẫy → nhat-ky.md cuối.
- 2026-12-16 [AC-683 xong, fix/ssh-mat-focus, worktree jig-app-focus] Vết focus «Copy Focus Trace»; chưa thử WebKit Mac (stack WebKit dạng ten@url). Hợp đồng → hop-dong.md.
- 2026-12-15 [AC-676, 677, 678 xong, td-241] Canvas heightmap, ẩn khi co-nen, bồi theo chỗ bông .gan/.giua + mặt nạ 98%. Chưa thử WebKit Mac (boxShadow/getAnimations; lùi ngẫu nhiên nếu không đọc được). Bẫy → nhat-ky.md cuối.
- 2026-12-15 [AC-666/667 XÉT, release/2.4.1] Nền .jig-nen chung một dongNen, shade đếm riêng từng khung ⇒ khung A đóng hộp tắt nền khung B; chuyen() không vẽ lại nền.
- 2026-12-15 [AC-666] Đề xuất: jigNen nhận W, Map theo màn, chuyen vẽ lại, Esc ở shell. AC-667 (log nền/focus) cần route lõi cau/core.py. XÉT: /tmp/jig-svc-vo-xet.md
- 2026-12-15 Worktree release/2.4.1: /home/aeh-cfm/projects/phuonglh/jig-app-2.4.1; baseline khung_midnight+khung_tac_vu+giao_dien 46 pass/4 skip.
- 2026-12-08 [AC-371] STATUS_KIND (cau/activity.py) thiếu reveal, compare-env, paste-fill, unapprove-mr, close-mr ⇒ read_actions lọc mất; còn đúng 15-12, chưa có AC.
