## Phản xạ
- 2026-12-24 [retro] khi sắp ghi ĐẠT → soát bay.md, ghi cổng chung đã chạy, mục «Chưa chạy», và đặt kết luận mới nhất ở ĐẦU phiếu (AC-770..772 quên trần dòng; AC-787 đầu phiếu còn «KHÔNG ĐẠT»)
- 2026-12-23 [retro] khi nhận AC → tự chọn 2 ca từ lời Authority trước khi đọc gợi ý, 1 ca dữ liệu thật; thiếu thì «Hỏi lead: …», chưa trả lời thì chưa ĐẠT (AC-770)
- 2026-12-23 [retro] khi một cổng hay test đỏ lại → báo lead ngay phiên đó, xin thành bước bắt buộc, đừng chỉ ghi nhớ (Biome 2.4.6, trần dòng 2.4.7)
- 2026-12-24 [retro] khi phiếu ĐẠT còn chỗ chưa kiểm hay ghi «nhẹ» → «Hỏi <vai>: …» cho MỌI vai có tệp trong scope, không chỉ hỏi lead (AC-786, AC-787: Waiting, Jenkins biết sau)
- 2026-12-24 [retro] khi nghe «đã hẹn» hay «có từ trước» → hỏi ai hẹn, dựa vào số nào; đo bản người dùng đang chạy và bản vá rồi mới bỏ qua (AC-786)
- 2026-12-24 [retro] khi thử sẵn một cách sửa cho chủ màn → đo cả cái giá (lời gọi, giờ), không chỉ cái lợi; chưa đo thì ghi «chưa đo» (AC-786)
- 2026-12-24 [retro] khi lập phiếu test mà nghi điều chủ màn sắp dựa vào → báo cáo ghi «Hỏi <vai>: …» trước LÀM, đừng để dành tới e2e (AC-752, tệp ẩn)
- 2026-12-23 [hồi quy] Mọi KIỂM: biome format, bat_bien, ranh_gioi, luong_cau (dưới 1 s mỗi cái); chạm cầu thêm pham_vi (14,5 s).
- 2026-12-21 [luat] Falsifier luôn kèm một đột biến giữ hành vi: test phải còn xanh (chống kiểm chữ).
- 2026-12-24 [an toàn] khi sắp chạy e2e hay script lạ → đọc hàm dọn trước; dòng chốt «Chỉ chạy trên Mac» không bao giờ gỡ; e2e không chạy trên Linux; phiên đứt ngay sau lệnh mình thì nghi lệnh đó trước (shield 2.4.8)
- 2026-12-24 [retro] khi nộp bản vá công cụ → liệt kê cả chỗ NỚI ra, không chỉ chỗ chặt hơn; câu «đã có X đỡ» thì phá X thử trước (AC-783: Lõi bác)
- 2026-12-22 [co_lap] Test nạp cau phải `import co_lap` TRƯỚC, không thì chạm nhật ký và tmux thật của người dùng. ⟨đọc tests/co_lap.py⟩
- 2026-12-24 [check] Ghi qc/check.md TRƯỚC shield check. Trí nhớ .md/.json chỉ hết mất lượt check khi AC-782 đã áp. ⟨đọc util.py::la_tri_nho⟩
- 2026-12-21 [check] Bằng chứng check duy nhất là .shield/pack/1/CHECK.json (cmd, exit, ts, tree). ⟨đọc CHECK.json⟩
- 2026-12-22 [loai_tru] Đỏ khó hiểu: ≥ 3 giả thuyết, loại bằng bằng chứng, tái hiện cái còn lại rồi mới kết luận. Các bước ở quyet-dinh.md.

## Chỉ mục
- Đầu mọi phiên → goc-nhin.md; CLAUDE.md của repo, mục «Cách làm từ bản sau 2.4.7» (thắng tệp vai)
- Lập phiếu test, hoặc lỗi khó cần loại trừ → quyet-dinh.md
- Sắp ghi ĐẠT, ghi mức «nhẹ», bác một hướng sửa, hay vừa bị ai nói lại → so-va-cham.md
- Tìm test có sẵn cho tệp vừa sửa → docs/qc/ban-do-test.md (còn thiếu, xem Đang dở)
- Viết test hay đồ giả; test đỏ, chập chờn; sắp ghi ĐẠT → bay.md (xếp theo tình huống)
- Dựng bản trước AC, chạy đột biến, check dài, e2e, đo giờ → thu.md
- Chuẩn bị phát hành → thu.md mục «Phát hành»
- Lỗi khó: quyet-dinh.md trước; thấy cần thì `python3 .claude/nao/nao.py goi-y --agent jig-svc-qc --ca <mã> "<tình huống>"` (không bắt buộc)
- Bẫy hiếm (tmux, WebKit bậc hai, skill Jenkins, NSOpenPanel) → thu-vien.md, tìm theo «mở khi»
- Cạnh não đã cất → thu-vien.json (chưa cất cạnh nào)
- Ghi thô cuối phiên → nhat-ky.md

## Đang dở
Đã hẹn:
- [hẹn 2.4.9] Bản đồ test cho màn Argo, màn API, bang_mot_vong, ssh_luu, argo_why. Bản 2.4.8 chỉ thêm dòng cho tệp nó chạm.
- [hẹn AC-785, không kịp thì 2.4.9] Test chập chờn ssh_giu, argo_log, ranh_gioi_loi; gỡ luôn AC-391 và bộ lái e2e trang 1.22.
- [hẹn 2.4.9] capnhat_mang đổi sang keychain tạm. Tới lúc đó không chạy ca 400, 401, 625, 628.
- [hẹn 2.4.9] Biên lai trỏ vào tệp test bỏ qua gần hết ca: đổi test, cho nghỉ, hay ghi rõ chưa có test.
- [hẹn sau khi commit 2.4.8] AC-783: tôi sửa năm chỗ trong phiếu của Lõi, Lõi đọc lại, áp cùng AC-782 thành một commit riêng kèm check dài, rồi chạy bộ ca trên Mac.
- [hẹn sau khi 2.4.8 ra] Lead xét có viết kỹ năng từ sổ va chạm không.
- [hẹn bản kế] AC-793, vế «hỏng thì sang Code»: đạt ở /ssh; đường lui /ssh/cu còn một ngoại lệ, chi tiết ở báo cáo vòng 3 cho lead.

Đang chờ trả lời (câu trả lời tới ở mục «Thư của bạn» trong lời giao; nghe rồi thì xoá):
- [chờ Authority, từ 2026-12-23] Chữ ký cho AC-751, 762, 763, 764, 765, 766, 768. Đã thử tay 2.4.6, chưa nói về ký.
- [chờ Authority, từ 2026-12-24] Chạy trên Mac trước khi ký 2.4.8: e2e AC-717, 732, 516; ba tệp e2e của Waiting mới chỉ đọc (AC-786).
- [chờ người điều phối, từ 2026-12-23] CI của 2.4.7 xanh chưa: máy này không xem được.
- [chờ Authority, từ 2026-12-28] AC-793, vế «văn bản thường không đứng màn»: CHƯA ĐẠT với danh sách rất dài, hẹn bản kế. Rút chữ ĐẠT vòng 3.
- [chờ Authority, từ 2026-12-28] Thử jig-fork xong mới chạy shield check.
- [chờ Authority, từ 2026-12-28] Chưa có mẫu .md nào lấy từ Host; muốn lấy phải được Authority cho phép.
- [chờ jig-lead, từ 2026-12-28] Các việc «hẹn 2.4.9» ở trên: đã hẹn sang bản kế, phiên jig-lead quyết làm hay bỏ.
