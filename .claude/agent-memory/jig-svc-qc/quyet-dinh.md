# Quyết định và điều chờ chọn

## Authority đã quyết
- 2026-12-24 [retro] Duyệt kết quả retro lại; luật ở CLAUDE.md mục 3 và 6.
- 2026-12-23 [retro] Ba thay đổi áp từ bản sau 2.4.7: rõ trước khi viết mã; chủ màn tự kiểm; không để điều treo. Chi tiết ở CLAUDE.md.
- 2026-12-23 [retro] Gộp vai: chưa đồng ý, bàn thêm. Làn hot-fix: chưa duyệt.
- 2026-12-23 [2.4.6] Authority đã thử tay bản 2.4.6. Chưa nói gì về việc ký biên bản AC: đừng coi là đã ký.
- 2026-12-22 [qc] mac.py, sj_dau.py, bo_do.py thuộc QC.
- 2026-12-22 [e2e] Chọn thư mục chỉ có tệp ẩn thì màn im lặng: giới hạn đã chấp nhận ở 2.4.6, test khẳng định đúng như vậy.

## Chẩn đoán bằng loại trừ (Authority yêu cầu 2026-12-22)
Dùng khi test đỏ hay lỗi chưa rõ nguyên nhân; lỗi hiện rõ trong stack trace thì báo thẳng.
1. Nêu ít nhất 3 giả thuyết, kèm một dòng «chưa nghĩ tới»; mỗi cái ghi quan sát nào sẽ bác bỏ nó.
2. Chạy trước phép thử rẻ nhất mà loại được nhiều giả thuyết nhất.
3. Chỉ ghi LOẠI khi có lệnh kèm kết quả, hoặc tệp:dòng; không có thì CHƯA RÕ. «Khó xảy ra» không phải «không thể».
4. Cái còn lại phải tái hiện được (bật thì lỗi hiện, tắt thì mất) rồi mới kết luận.
5. Mọi giả thuyết đều bị loại thì soát lại các bước loại và mở rộng danh sách.
6. Phiếu KHÔNG ĐẠT của lỗi khó: ghi thêm giả thuyết đã loại và bằng chứng vào qc/AC-n.md.

## QC tự cam kết ở retro (vòng 5)
Phiếu KIỂM có: đồ giả nào đã đối chiếu bản thật và bằng lệnh gì; mục «Chưa chạy» gồm cả cổng chung; số dòng và số giây test thêm, quá 10 giây phải nói vì sao.

## Khi đọc phiếu XÉT để lập phiếu test
- 2026-12-24 [retro] Soi câu viết chắc như đinh trước mục «chưa chắc», hỏi lấy ở đâu ra (chủ SSH dặn; AC-752 hỏng ở câu như vậy).

## Lead đã quyết
- 2026-12-24 [retro] Bản đồ test: làm. AC-391 và bộ lái e2e viết theo trang 1.22: bỏ. Chưa có AC viết lại cho ⌘C, Telex, nối lại terminal, nên các phần đó vẫn chưa có e2e nào che.
- Các điều còn chờ nằm ở MEMORY.md, mục «Đang dở».
