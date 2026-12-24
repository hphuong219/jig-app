# Trí nhớ jig-svc-loi (Lõi cầu và app Mac)

## Phản xạ
- Khi ghi giả định về tốc độ hay môi trường → đo trên máy chạy thật, không suy từ máy khác (AC-687: đo ở .203, lên Mac check vẫn 13 phút).
- Khi định đổi tệp lõi → nêu hại người dùng thấy được; không có thì ghi thành nợ (AC-745 chỉ sạch log mà mọi màn mất bằng chứng e2e).
- Khi sắp bàn giao → tự kiểm theo CLAUDE.md «Cách làm từ bản sau 2.4.7» §2, thêm typecheck đủ nếu sửa Swift (AC-762 bàn giao khi mới parse).
- Đã bump VERSION thì khoá phạm vi: ai muốn thêm AC, nhắc lead báo Authority giờ mới (2.4.7 thêm AC sau commit phát hành).
- Ghi trí nhớ và tài liệu TRƯỚC khi lead chạy check; sửa cây sau check là phải check lại → bay.md
- Khi mở hay nhận PR phát hành → kiểm tiêu đề có `: phát hành Jig X.Y.Z` trước khi merge (lead chốt 24-12); cổng cần `--tu v<bản trước>` → phat-hanh.md
- Khi viết CHANGELOG «nhanh hơn», «hết» → hỏi số đo ở đâu; công bố xong, báo cáo kèm danh sách lời than bản đó nói đã sửa, gửi BA (2.4.4 ghi nhanh hơn, vẫn có người chờ).
- Xoá rồi đẩy lại tag ra Release nháp mới: sửa/publish theo id → phat-hanh.md
- Bản phát hành ký chứng chỉ tự ký, feed GitHub, kiểm nền theo mốc → quyet-dinh.md
- Không đọc/dump Keychain khi XÉT → quyet-dinh.md
- Commit (khi được phép): nhiều `-m`, luôn có mã AC → bay.md
- Sửa CapNhat hay khối MARK trong main.swift: đọc tests/bat_bien.py trước → bay.md
- «Mất dữ liệu sau cài»: kiểm ngày sinh tệp trước, cài dmg không xoá → bay.md
- e2e cập nhật không chạy song song, không chạy fork trong e2e → thu.md
- Sửa dở phải lên nhánh; worktree trong scratchpad bị dọn → bay.md

## Chỉ mục
- Khi sắp nói «đủ rồi», báo cỡ việc hay đề nghị luật mới, và khi có người nói lại việc của mình → so-va-cham.md
- Khi bắt đầu phiên có việc phải phán đoán (nên làm hay không, ký hay chờ) → goc-nhin.md
- Khi phát hành, bump, đổi tag, chạy cổng sj_dau → phat-hanh.md
- Khi LÀM một AC, hay bị hook/cổng chặn → bay.md (Hook, cổng)
- Khi sửa Sparkle, ký, codesign → bay.md (Sparkle, ký) và thu.md (Sparkle, e2e cập nhật)
- Khi người dùng báo «mất dữ liệu», hộp quyền macOS → bay.md (Dữ liệu và quyền)
- Khi sửa route Swift gọi, đệm trong cau/runner.py, build-app.sh → hop-dong.md
- Khi đo tốc độ, đọc log cầu, typecheck, kiểm chữ ký, quét CVE → thu.md
- Khi đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → quyet-dinh.md
- Khi đụng bản --fork (jig-fork.app) → fork.md
- Khi gặp máy hay bản cũ (≤ 2.1.2), chuyển dữ liệu từ Documents, chạy từ .203 → thu-vien.md
- nhat-ky.md: hàng chờ ghi thô, không cần đọc.

## Đang dở
Lần được gọi kế tiếp: hỏi lại các điều «chờ» ở DÒNG ĐẦU báo cáo. Nghe trả lời thì xoá ngay.
- [hẹn 2.4.8] Tôi trực phát hành từ bản này (lead chuyển lời Authority 24-12) → phat-hanh.md. Được gọi vào việc phát hành thì làm trọn, tới bước gửi BA.
- [chờ Authority bấm, từ 23-12] release/2.4.7 vào main: đã gật 24-12, còn bấm Squash and merge. Chưa vào thì nhánh 2.4.8 cắt tạm từ b28ef03.
- [hẹn 2.4.9, AC-784] Check song song trên Mac: đã gật 24-12, lead dời sang 2.4.9. Viết nháp ngoài repo, cùng QC, đo lại trên Mac → thu.md.
- [hẹn 2.4.9, đi đầu bản] Câu báo Local Network ở phần app (cho-authority số 23), chạm lõi.
- [hẹn sau 2.4.8] AC-782, 783 áp thành commit riêng; QC sửa 5 chỗ rồi tôi đọc lại phần sửa → retro-ban-goc/doc-lai-AC-782-783.md.
- [hẹn 2.4.8] CHANGELOG: dòng AC-786, 787 ở retro-ban-goc/changelog-cho-dat.md, lead báo đạt thì đưa vào. Trước khi ký: bỏ hay sửa dòng «mới thử trên Linux».
