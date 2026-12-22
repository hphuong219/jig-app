# XÉT jig-svc-argo — Drawer Why? hiện «cannot delete» của token cũ tới 10 s

Ngày 2026-12-22. Chỉ đọc, chưa sửa mã. Mục nợ: docs/prds/tech-debt.md:22.

## Nguyên nhân
- `man/argo/cau/argo.py:566` — `why()` trả `runner.memo("argo-why:"+app, 10, …)`; bản đệm mang `quyen_xoa`/`quyen_xoa_cau` (argo.py:556-558) của token lúc đọc.
- Đổi token chỉ bỏ `argo-cani`, không bỏ `argo-why`:
  - đăng nhập Argo (của Argo): `nguon/argo/login.py:78-79` (luồng app) và `nguon/argo/login.py:100-101` (Chrome/hồ sơ riêng);
  - dán token ở Setup: `man/setup/cau/setup.py:62-63`;
  - Sign in PROD: `man/setup/cau/midnight.py:481` chỉ bỏ `argo-app` (danh tính PROD nằm trong khoá can-i nên `argo-cani` không cần bỏ, nhưng Why? đệm theo app thì không có danh tính).
- `runner.delete_buffer("argo-cani", every=True)` chỉ tăng thế hệ mẫu `argo-cani` (cau/runner.py:744-757), không đụng thế hệ khoá `argo-why:<app>`. Hệ quả có thêm lỗ thứ hai: lượt Why? bắt đầu TRƯỚC khi đổi token vẫn được `_settle` ghi vào đệm SAU khi đổi (cau/runner.py:705-722), và request mở drawer ngay sau đăng nhập có thể gộp vào lượt cũ đó (`_single_flight` cùng g0).
- AC-735 (08e4e00) đã vá phía đệm can-i chung: `why().fetch` ghi can-i với dem chụp trước con (argo.py:540-541, 563), `open_plan` không nạp từ Why? (argo_xoa.py:88-89). Còn lỗ: chính drawer Why? (đọc `quyen_xoa_cau` từ bản đệm) vẫn hiện câu cũ ≤ 10 s, cộng thời gian lượt cũ đang chạy.
- Người đọc đệm thô khác: `argo_log.py:56` (pod/container cho log) và `argo_xoa.py:66` (thứ tự pod) — không mang quyền, chấp nhận được ≤ 10 s.

## Vá chỉ trong Argo được — không cần chạm Setup
Đề xuất: tem đệm Why? theo đệm can-i hiện hành (cùng cơ chế "is" của AC-734).
- `man/argo/cau/argo.py` ~528-566 (chỉ tệp này): trước `runner.memo`, chụp dưới `du_an.guard` `cur = _cani()` (dict hiện hành, tạo nếu vắng để danh tính ổn định) và `ai = _who(env)`; dict module `_why_tem[counter_lock(khoá)] = (cur, ai)`.
  Nếu tem cũ có mà `tem[0] is not cur` hoặc `tem[1] != ai` → `runner.delete_buffer(khoá)` (tăng thế hệ khoá: lượt cũ đang chạy không ghi đệm, request này không gộp vào lượt cũ) rồi memo đọc mới. Ghi tem mới sau đó.
- Phủ cả ba đường đổi token (đăng nhập Argo, dán token Setup, Sign in PROD người khác qua `ai`) vì cả hai đường đầu đều thay dict `argo-cani`; không cần sửa login.py hay setup.py.
- Chỉ áp cho `argo-why:` (không `argo-why-ngoai:`: quyen_xoa luôn null ở đó, argo.py:560-561). Có thể áp chung cho gọn, không hại.
- Phương án phụ (yếu hơn): thêm `runner.delete_buffer("argo-why:", every=True, starts=True)` cạnh login.py:79/101 — vá đăng nhập Argo, nhưng dán token cần thêm dòng ở `man/setup/cau/setup.py:63` (chủ Setup) và không phủ Sign in PROD (midnight.py:481, cũng của Setup). Hai chủ, ba chỗ phải nhớ bỏ cùng nhau. Không khuyên.

## AC đề xuất
AC-n (tech-debt, Argo): Sau khi token Argo đổi (đăng nhập Argo, dán token ở Setup, hay Sign in PROD bằng danh tính khác), lần mở Why? kế tiếp của bất kỳ app nào không trả bản đệm đọc bằng token cũ: `quyen_xoa`/`quyen_xoa_cau` là của token mới; lượt Why? bắt đầu trước khi đổi token không được ghi vào đệm cũng không được trả cho request mở sau khi đổi. Trong cùng token, đệm 10 s giữ nguyên (mở lại drawer trong 10 s không chạy tiến trình con mới).

Falsifier (QC dựng, Argo giả):
1. Token A: `why(X)` → con trả quyen_xoa False (drawer «cannot delete»). Gọi `runner.delete_buffer("argo-cani", every=True)` (giả đăng nhập/dán token), con giả đổi sang True; `why(X)` ngay (< 10 s) phải đếm thêm 1 lần gọi con và trả quyen_xoa True. Bản trước vá: trả False, 0 lần gọi con.
2. Cùng token: hai lần `why(X)` liền nhau → con chỉ chạy 1 lần (đệm không bị phá).
3. Lượt cũ đang chạy: con giả chặn (event); bắt đầu `why(X)` ở luồng 1, đổi token, `why(X)` ở luồng 2 phải ra kết quả token mới, và sau khi luồng 1 xong, `runner.memory["…|argo-why:X"]` là bản của luồng 2.
4. PROD: đổi `danh_tinh` của prod_src (giả Sign in PROD người khác) không đổi argo-cani → `why(app PROD)` vẫn đọc mới.
5. `argo-why-ngoai:` (doc=True) không đổi hành vi (0 can-i, AC-552).

## Cỡ, chạm
- Cỡ S (một hàm, ~15 dòng, argo.py).
- Không chạm lõi (dùng runner.delete_buffer/memo có sẵn), không chạm Setup, không đổi stack.
- Tests hiện có ghi thẳng `runner.memory[...argo-why...]` hay xoá `argo-why:` (tests/argo_why.py, argo_log.py, argo_xoa.py, man/argo/tests/*) vẫn chạy: tem vắng thì không bỏ đệm. QC cần chạy lại argo_cani_luot.py (khối AC-735), argo_why.py, argo_tim.py (AC-552), dem_the_he.py.
