# Trí nhớ jig-svc-argo

## Phản xạ
- Lô = mỗi app một kế hoạch, TTL 10 phút; lô dài phải freshPlan từng app trước POST → bay.md, hop-dong.md
- Lô chụp env E lúc bấm, không đọc JIG.env giữa lô (nhanEnv bỏ qua busy) → bay.md
- Trần 5 app chỉ khi JIG.env === 'PROD'; PREPROD không trần → quyet-dinh.md
- Token PROD trong Keychain, id_token ~1 h: hết phiên là ca thường → quyet-dinh.md
- Đường ghi mới cần gõ env → TYPE_ALWAYS (chủ Setup); action mới vào Activity → chạm vo + jenkins → hop-dong.md
- Nhãn mới trên thanh chọn → regex M-A12 ở mien_tru.json (lead thêm scope) → hop-dong.md
- Không ghi thẳng runner.memory[…] trong hàm mới (L3 luong_cau) → dùng runner.memo(new=True) → bay.md
- Biến module mới ở man/argo/cau/*.py → dòng pham-vi.md, không thì make check dừng → bay.md
- Restart pods = DELETE ReplicaSet → quyền là can-i delete → bay.md
- Đếm toast bằng Set hoặc lọc `!out`, không `.length` (CI chậm đỏ) → bay.md
- argo_lo chạy kèm `--test-force-exit --test-timeout=30000` → bay.md
- e2e Mac: mac.py + SAS_JIG_THU_MUC riêng, cổng 86xx riêng → thu.md
- Đo 1:1 chạy thẳng từ .203 từng TRANG_THAI, không tat-ca → thu.md
- Thử SIT thật cần người dùng bấm tay (Keychain ngoài GUI không đọc được) → thu.md
- App 1 trong e2e lô không được là ledger → gia-lap.md
- Không spike, không chạy Argo thật ở phiên implement → quyet-dinh.md

- Lớp phủ shell trên iframe: elementFromPoint không thấy (pointer-events none, khác document) → đo bằng rect, iframe phủ kín #view → hop-dong.md

## Chỉ mục
- `quyet-dinh.md` — quyết định Authority/lead còn hiệu lực (Q-A, Q-B, Q-E, D-18). Mở trước khi đề xuất AC.
- `bay.md` — bẫy cầu, trang, test, scope. Mở mọi phiên LÀM; XÉT khi triệu chứng giống.
- `hop-dong.md` — hứa với lõi/Setup/vo/lead và hợp đồng JIG.argo.* giữa các AC lô. Mở khi sửa chỗ người khác dựa vào.
- `thu.md` — lệnh e2e Mac, đo 1:1, cổng, giới hạn thử SIT. Mở trước khi chạy test hay thử tay.
- `gia-lap.md` — Argo giả, cầu giả nhiều Project, DOM giả argo_lo. Mở khi viết hay sửa test.
- `nhat-ky.md` — ghi thô chưa xếp. Không cần đọc.

## Đang dở
- 2026-12-22 [AC-741] vòng 2: tem ghi qua runner.memo (L3), bàn giao AC-741.md mục Vòng 2; chờ QC chạy lại
