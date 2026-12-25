# Trí nhớ jig-svc-loi (Lõi cầu và app Mac)

## Phản xạ
- Khi ghi giả định về tốc độ hay môi trường → đo trên máy chạy thật, không suy từ máy khác (AC-687: đo ở .203, lên Mac check vẫn 13 phút).
- Khi nhận một con số đẹp, của mình hay của người khác → hỏi «số này không thấy được cái gì?», rồi thử đúng cảnh mình dùng thật (AC-783: 139 ca đúng cả, 28 ca thêm ra năm chỗ phải sửa).
- Khi kết luận cần vai khác làm → ghi `Gửi <vai>: …` thành dòng riêng trong báo cáo (AC-783: chỉ báo lead, QC biết sau hơn hai giờ).
- Khi định đổi tệp lõi → nêu hại người dùng thấy được; không có thì ghi thành nợ (AC-745 chỉ sạch log mà mọi màn mất bằng chứng e2e).
- Khi sắp bàn giao → tự kiểm theo CLAUDE.md «Cách làm từ bản sau 2.4.7» §2, thêm typecheck đủ nếu sửa Swift (AC-762 bàn giao khi mới parse).
- Đã bump VERSION thì khoá phạm vi: ai muốn thêm AC, nhắc lead báo Authority giờ mới (2.4.7 thêm AC sau commit phát hành).
- Ghi trí nhớ và tài liệu TRƯỚC khi lead chạy check; sửa cây sau check là phải check lại → bay.md
- Khi mở hay nhận PR phát hành → kiểm tiêu đề có `: phát hành Jig X.Y.Z` trước khi merge (lead chốt 24-12); cổng cần `--tu v<bản trước>` → phat-hanh.md
- Khi viết CHANGELOG «nhanh hơn», «hết» → hỏi số đo ở đâu; công bố xong, báo cáo kèm danh sách lời than bản đó nói đã sửa, gửi BA (2.4.4 ghi nhanh hơn, vẫn có người chờ).
- Bản phát hành ký chứng chỉ tự ký, feed GitHub, kiểm nền theo mốc → quyet-dinh.md
- Không đọc/dump Keychain khi XÉT → quyet-dinh.md
- Sửa CapNhat hay khối MARK trong main.swift: đọc tests/bat_bien.py trước → bay.md
- «Mất dữ liệu sau cài»: kiểm ngày sinh tệp trước, cài dmg không xoá → bay.md
- e2e cập nhật không chạy song song, không chạy fork trong e2e → thu.md
- Khi thấy việc dở chỉ có một bản → hỏi ngay bản sao ở đâu; được commit thì đưa lên nhánh (24-12: cây chưa commit bị xoá, tôi đã thấy mà không nói) → bay.md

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
Điều đang chờ ai, từ ngày nào. Có trả lời thì xoá ngay.
- [hẹn 2.4.8] Tôi trực phát hành từ bản này → phat-hanh.md. Được gọi thì làm trọn, tới bước gửi BA. Trước khi ký: bỏ hay sửa dòng «mới thử trên Linux» ở CHANGELOG.
- [chờ Authority, từ 24-12 16:03] «Không cần commit» là bỏ qua hay cấm: người điều phối đã hỏi, sẽ hỏi lại trước khi phát hành. Chưa rõ thì không commit.
- [chờ Authority bấm, từ 23-12] release/2.4.7 vào main: đã gật, `main` còn thiếu 5 commit (tra GitHub 24-12). Tôi muốn xong trước khi ra 2.4.8.
- [chờ QC, từ 24-12] AC-783: QC sửa năm chỗ rồi tôi đọc lại; áp cùng AC-782 thành commit riêng sau 2.4.8 → retro-ban-goc/doc-lai-AC-782-783.md.
- [hẹn 2.4.9, AC-784] Check song song trên Mac: đã gật. Viết nháp ngoài repo, cùng QC, đo lại trên Mac → thu.md.
- [hẹn 2.4.9, đi đầu bản] Câu báo Local Network ở phần app (cho-authority số 23), chạm lõi.
- [hẹn 2.4.9, chờ Argo hỏi] Gỡ nhánh đăng nhập Argo cũ: phần tôi là build-app.sh, Makefile, xoa-cu.sh, sửa cùng lượt với tệp bị gỡ.
