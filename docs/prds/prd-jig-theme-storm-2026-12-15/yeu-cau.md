# Yêu cầu của Authority (nguyên văn, 2026-12-15)

> Yêu cầu mới: thêm hiệu ứng SẤM SÉT cho theme Frost, bật/tắt được. Đi đường đầy đủ PRD → Plan → Stack, có cổng Authority.
>
> Nhánh làm việc: feat/frost-tuyet-set (đã có thay đổi "tuyết đè lên terminal SSH" của jig-svc-vo — làm tiếp trên nhánh này, không tạo nhánh khác). Hiệu ứng này không có trong zip Frost nên cần Authority duyệt.

## Chốt của người dùng (2026-12-15, trước PRD)
1. Kiểu: tia sét vẽ SVG ở nền dưới thẻ + chớp nhẹ nền (không đè chữ)
2. Màn SSH: KHÔNG chớp phủ vùng terminal
3. Tần suất: một cú mỗi 25–60 s ngẫu nhiên, mỗi cú ≤ 2 nhịp chớp trong 1 s, opacity đỉnh ≤ .12
4. Âm thanh: không
5. Mặc định: tắt
6. Tắt hẳn khi Calm, prefers-reduced-motion, trang ẩn; độc lập với Snowfall
7. Chỉ theme Frost (Midnight giữ nguyên pixel)
8. Bảng lệnh ⌘K: không thêm mục

Không push, không merge vào main; xong thì mở PR và dừng.

## XÉT sơ bộ của jig-svc-vo (chưa sửa mã), người dùng dán kèm
- Công tắc Snowfall/Motion ở Setup › Appearance: `man/setup/trang/setup.js:343-344` (snowRow :381, wireSnow :406-408) — chủ jig-svc-setup.
- Lưu ở `localStorage['jig-giao-dien']` qua `ui/chung.js:160-166`. Bẫy: `gdSua` lọc theo danh sách khoá cố định — phải thêm khoá `lightning` ở `ui/chung.js:162`.
- Áp: `ui/theme-dau.js:15-22` (lớp html + sự kiện 'jig-theme'), `ui/jig.js:283` (detail).
- Lớp hiệu ứng: `shell.html` tạo `div.fr-set` ngay sau khối tuyết (:363-375); keyframe `frSet` trong `ui/theme/frost.css` (không ở `ui/*.css` cấp một vì `tests/khung_midnight.test.cjs` quét ở đó).
- Test sét tệp riêng (`tests/khung_set.test.cjs`).
- Cỡ M, chủ: jig-svc-vo + jig-svc-setup. Không chạm lõi, không thêm thư viện.

## Bổ sung (nguyên văn, 2026-12-15, sau khi xem PRD ở Q1)
> phần giới hạn có thể config số giây ở tab theme

## Trả lời Q1 (nguyên văn, 2026-12-15)
> S7. đúng min 5s
> S1. tạo zip mới có mưa và sấm sét
> S3. ok
> S4. có
> S5 vì tách ra nên không cần gộp vào frost
> S6 oke

Lead hiểu: khoảng giây kẹp 5–600; sét (và mưa) TÁCH khỏi Frost thành bản mới — chờ làm rõ phạm vi «zip mới» trước khi viết lại PRD.

## Chốt phạm vi (nguyên văn, 2026-12-15)
> dựng theme Storm luôn, theo đề xuất

= (a) theme thứ ba «Storm» trong Jig; bảng màu + bố cục như Frost, mưa thay tuyết; công tắc Rain (mặc định bật) và Lightning (mặc định tắt) riêng; Frost giữ nguyên (không sét). Thư mục đổi tên từ prd-jig-frost-set-2026-12-15.

## Q1 vòng 2 (nguyên văn, 2026-12-15)
> theo đề xuất

= Q1 DUYỆT: Q-S8, Q-S10, Q-S11, Q-S12 theo đề xuất.

## Q2 (nguyên văn, 2026-12-15)
> duyệt, làm đi
