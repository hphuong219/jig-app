# XÉT jig-svc-vo — nợ «toast đã đóng còn trong DOM 220 ms, ppToast coi như còn hiện»

Nhánh release/2.4.4, 2026-12-22. Chỉ đọc mã, không chạy app hay test.

## Kết luận: nợ đã hết, mã gây lỗi không còn
- Nguyên nhân gốc (2026-12-02): `ppToast` ở `ui/chung.js:224` (bản trước f0cdf8e) chặn toast mới khi
  `ppT&&ppT.isConnected`. `JIG.toast` khi đóng chỉ thêm lớp `out` rồi `setTimeout(() => t.remove(), 220)`
  (`ui/jig.js:417`, vẫn y vậy hôm nay) ⇒ trong 220 ms `isConnected` vẫn true ⇒ lần từ chối PROD mới không có toast.
- Commit f0cdf8e (v2.2.0, AC-368 «bỏ phiên PROD») xoá cả khối PP: `PP`, `ppT`, `ppToast`, `ppTuChoi`, nút «Sign in to PROD…».
  `rg ppToast ui/ shell.html` không còn kết quả; test `tests/khung_prod.test.cjs:494` (CAM368) cấm nó quay lại.
- Soát người gọi `JIG.toast` còn lại: không chỗ nào trong `ui/`, `shell.html`, `man/*/trang/` dùng `isConnected`
  hay đếm `.toast` trong DOM để chống trùng toast.
  - `ngT` ở `ui/chung.js:212-216` (cảnh báo nghỉ PROD) chống trùng bằng `ngCanh===moc`, không bằng DOM. Không dính.
  - `endedToast` ở `man/argo/trang/argo.js:793-797` không chống trùng. Lần nào gọi cũng ra toast. Không dính.

## AC đề xuất
- **Đóng nợ, không sửa mã.** Bỏ dòng `docs/prds/tech-debt.md:36`, hoặc ghi «đã hết từ v2.2.0 (AC-368, f0cdf8e)».
  - Tệp đó thuộc lead, vo không tự sửa.
  - Falsifier: `rg 'ppToast|ppT\b' ui/ shell.html man/` có kết quả, hoặc có mã ngoài `tests/` quyết định «toast còn hiện» bằng `isConnected` hay `querySelector('.toast')` ⇒ nợ còn.
- (Tuỳ chọn, cỡ S, chỉ khi Authority muốn chặn tái phát) AC «toast đã đóng không còn là toast sống»:
  - Trong `bo()` ở `ui/jig.js:417`, cùng lúc thêm `out` thì đặt `t.dong = true`-kiểu cờ đọc được (ví dụ `t.dataset.dong = '1'`)
    và bỏ `role="status"` để trình đọc màn hình không đọc lại toast đang tắt. Ghi hợp đồng: «toast sống = `.toast:not(.out)`».
  - Falsifier: gọi `t.dong()`, trong 220 ms sau `document.querySelectorAll('.toast:not(.out)')` vẫn chứa `t`,
    hoặc `t.getAttribute('role') === 'status'` ⇒ sai. Sau 220 ms `t.isConnected` còn true cũng là sai.
  - Không đổi thời gian hay hiệu ứng tắt. Không cần ai sửa gì.

## Phạm vi
- Cỡ: S (đóng nợ là việc giấy tờ; AC tuỳ chọn khoảng 2 dòng trong `ui/jig.js`).
- Không chạm lõi, không cần đổi stack.
- Chủ khác: `docs/prds/tech-debt.md` là của lead.
- Trí nhớ argo (`.claude/agent-memory/jig-svc-argo/bay.md:29`, «chờ 260 ms trước lô sau») nhắc tới ppToast đã bị xoá.
  Argo nên tự dọn dòng này. Phần chờ 260 ms chỉ còn đúng cho test nào đếm `.toast` trong DOM.
