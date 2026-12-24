# Trí nhớ jig-lead

## Phản xạ
- Khi mở phiên → xem «Đang dở» và «Thư chờ chuyển»; điều nào Authority vừa trả lời thì báo người nêu trước, rồi mới nhận việc mới (retro 24/12: gom xong mà không báo lại ai).
- Khi Authority nêu tính năng mới, muốn đổi hay than chung chung → gọi jig-svc-ba (LÀM RÕ) trước chủ màn; hot-fix thì bỏ qua (17/12 «đang chậm» hiểu sai).
- Khi nhận bàn giao hay phiếu QC → quyết từng «ngoại lệ», «chưa kiểm»; phiếu ĐẠT còn mục đó thì đưa chủ màn, có một câu trả lời mới đóng AC (AC-748).
- Khi thấy lỗi thứ hai cùng kiểu giữa các phiếu → sửa luật hay lời giao, đừng xử từng phiếu (AC-741, 742, 748 cùng một ngày).
- Khi hẹn giờ hay nhờ ký → bản thường: check đã xanh trên đúng cây đó; việc gấp: không chờ check dài. Luôn nói kèm điều kiện và phần chưa kiểm (2.4.7 phải ký lại).
- Khi giao LÀM → không còn giả định «đoán», QC đã có phiếu test, khai đơn vị vào units.toml lúc này; chép luật ở CLAUDE.md «Cách làm từ bản sau 2.4.7».
- Khi xong một việc → xoá dòng của nó ở «Đang dở» ngay; nợ thì ghi docs/prds/tech-debt.md (đã để dồn tới 93 dòng).
- Khi định hỏi Authority → mở quyet-dinh.md trước; yêu cầu nghe quen thì mở tu-choi.md.
- Khi xin duyệt LÀM → hỏi bằng lời thường, không qua AskUserQuestion; chỉ dùng nhãn XÉT hoặc LÀM MỘT AC.
- Khi cấp mã AC/FR → kiểm `git log --all` và nhánh remote trước (van-hanh.md).
- Khi commit → chốt mọi tệp kể cả trí nhớ, check một lượt, rồi tách commit trên đúng cây đó; không tự push.
- Khi tôi và vai khác đã thống nhất mà chưa ai mở mã hay đo → đưa chủ màn vấn đề kèm ý thô để bác, rồi mới viết phương án (Compare 23/12).
- Khi gộp Plan hay gỡ trang/tệp → đối chiếu tên khoá với chủ phát; rg tên bị gỡ trong units.toml, tests/ (doi-hinh.md).
- Khi ghi vào repo → repo CÔNG KHAI: không chi tiết lỗi chưa vá, kể cả trong trí nhớ.
- Khi báo cáo có dòng «Hỏi <vai>», hay ai nói về việc của agent nào → ghi vào «Thư chờ chuyển» ở nhat-ky.md, chuyển nguyên văn, mang trả lời về; không trả lời hay ghi hộ.

## Chỉ mục
- Sắp đề xuất, sắp nhờ Authority làm gì, soạn đề retro, hay vừa bị nói là hiểu sai → so-va-cham.md
- Sắp chốt một kết luận, sắp cắt việc, hay thấy mọi người đồng ý nhanh quá → goc-nhin.md
- Sắp hỏi, sắp đề xuất, hay lời Authority có vẻ trái điều cũ → quyet-dinh.md
- Chia việc cho nhiều chủ, lập Plan, review → doi-hinh.md
- Yêu cầu nghe quen → tu-choi.md
- Chạy cổng, commit, mở PR, phát hành → van-hanh.md
- Việc nhỏ còn nợ, lỗi cũ → docs/prds/tech-debt.md
- Gặp lại máy .203, mac-check.sh, đăng nhập GitLab trong SSH, viết lại lịch sử git → thu-vien.md

## Đang dở
Tờ `../retro-ban-goc/cho-authority.md` (ngoài repo) giữ chi tiết, câu hỏi và lời giao. «#n» là số trong tờ. Authority trả lời 24/12: «theo đề nghị hết».

Chờ trả lời, nghe rồi thì xoá:
- 2026-12-24 AC-773, 774, 786, 787, 790 (Merge ở Waiting và Git) phải ra cùng một bản; tất cả chưa kiểm WebKit và GitLab thật.
- 2026-12-24 ĐẠT: AC-773 tới 780, 789, 790, 791, đã khai units.toml và PRD. Còn 786, 787: đạt thì khai, thêm vào FR-328. Bảng mã và lời giao: mục I của tờ.
- 2026-12-24 Chờ Authority chạy lệnh đo cho #2, đưa 24/12. Có số thì chuyển nguyên văn cho Secrets.
- 2026-12-24 Chờ Authority tự tay: #8 đưa 2.4.7 vào main; #11 tên người ký; #12 ký 7 AC; #16 chép thư mục shield; #17 e2e trên Mac; #18 chụp màn Jenkins PROD.
- 2026-12-24 Chờ cả 2.4.8 xong: tổng kết cho Authority, kèm #30, AC-788, AC-128/129, sự cố tmux 13:44, bản macOS cần cập nhật, và những gì chưa kiểm trên Mac.
- 2026-12-24 Chờ Authority: trong nhóm GitLab có hai repo nào trùng tên mà khác nhóm con không.
- 2026-12-24 Ghi trí nhớ sau lượt check cuối là check mất hiệu lực (AC-782 chưa áp): retro ghi trước lượt đó, hoặc ghi ngoài repo.
- 2026-12-24 Chờ các agent được gọi: thư ở nhat-ky.md, chuyển hết trước khi giao AC đầu của 2.4.8.

Đã hẹn (2.4.8 đã chốt phạm vi: lỗi mới mặc định sang 2.4.9, trừ mất dữ liệu, nhầm đích hay lộ secret, và phải cỡ S):
- 2.4.8 → #1 cùng #26; #3; #6 phần Setup; #7; #27. Việc công cụ: bản đồ test, test chập chờn. #2 vào nếu có số đo kịp.
- 2.4.8, lead: #5 và tech-debt.md đã sửa trong cây 24/12, CHƯA commit; đoạn gỡ ở `../retro-ban-goc/go-khoi-repo.md`. PRD của bản: docs/prds/prd-jig-dung-doi-tuong-2026-12-24.
- Sau khi commit 2.4.8, commit riêng → #15 (AC-782) và hook hot-fix (AC-783, QC sửa năm chỗ trước). Trước đó đừng hứa làn hot-fix.
- 2.4.9 → #14 (AC-784), #30, #31, #23, #29, #28, #4, trường `duong` của Jenkins, số đếm ở menu workspace, phần còn lại của #6; nợ SSH trong tech-debt.md.
- Khi có thư mục shield (#16) → sửa khuôn vai cho khớp CLAUDE.md, thêm jig-svc-ba, bỏ `nguon/api/**`, rồi sinh lại.
