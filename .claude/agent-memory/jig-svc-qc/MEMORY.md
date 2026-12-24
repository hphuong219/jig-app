## Phản xạ
- 2026-12-23 [retro] khi sắp ghi ĐẠT → soát bay.md, ghi cổng chung đã chạy và mục «Chưa chạy» (AC-770..772 ĐẠT mà quên trần 800 dòng, check đỏ)
- 2026-12-23 [retro] khi nhận AC → tự chọn 2 ca từ lời Authority trước khi đọc gợi ý, 1 ca dữ liệu thật; thiếu thì «Hỏi lead: …», chưa trả lời thì chưa ĐẠT (AC-770)
- 2026-12-23 [retro] khi một cổng hay test đỏ lại → báo lead ngay phiên đó, xin thành bước bắt buộc, đừng chỉ ghi nhớ (Biome 2.4.6, trần dòng 2.4.7)
- 2026-12-24 [retro] khi phiếu ĐẠT còn chỗ chưa kiểm hay ghi «nhẹ» → cuối phiếu viết sẵn một câu «Hỏi <chủ màn>: …»; phiếu ĐẠT vốn không tới tay họ (ba vai gặp, retro 24/12)
- 2026-12-24 [retro] khi lập phiếu test mà nghi điều chủ màn sắp dựa vào → báo cáo ghi «Hỏi <vai>: …» trước LÀM, đừng để dành tới e2e (AC-752, tệp ẩn)
- 2026-12-24 [retro] khi đọc phiếu XÉT → soi câu viết chắc như đinh trước mục «chưa chắc», hỏi lấy ở đâu ra (chủ SSH dặn; AC-752 hỏng ở câu như vậy)
- 2026-12-23 [hồi quy] Mọi KIỂM: biome format, bat_bien, ranh_gioi, luong_cau (dưới 1 s mỗi cái); chạm cầu thêm pham_vi (14,5 s).
- 2026-12-22 [nao] KIỂM xong ca có dự đoán: chấm bằng `nao.py ghi --agent <chủ> --nguoi-cham jig-svc-qc`, trước shield check. Không tự chấm mình.
- 2026-12-21 [luat] Falsifier luôn kèm một đột biến giữ hành vi: test phải còn xanh (chống kiểm chữ).
- 2026-12-21 [dua] Đua song song: điểm hẹn (Condition, Event) trong giả lập; mã cũ đỏ chắc chắn, mã vá chỉ tốn một trần. Không dùng sleep.
- 2026-12-24 [an toàn] khi sắp chạy e2e hay script lạ → đọc hàm dọn trước; dòng chốt «Chỉ chạy trên Mac» không bao giờ gỡ; e2e không chạy trên Linux (shield 2.4.8)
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
- Lỗi khó hay nhiều cách làm → `python3 .claude/nao/nao.py goi-y --agent jig-svc-qc --ca <mã> "<tình huống>"`, rồi `du-doan` trước khi thử
- Bẫy hiếm (tmux, WebKit bậc hai, skill Jenkins, NSOpenPanel) → thu-vien.md, tìm theo «mở khi»
- Cạnh não đã cất → thu-vien.json (chưa cất cạnh nào)
- Ghi thô cuối phiên → nhat-ky.md

## Đang dở
Đã hẹn:
- [hẹn: trước bản kế] Bổ sung bản đồ test cho màn Argo, màn API, bang_mot_vong, ssh_luu, argo_why. Làm ở phiên QC đầu tiên được sửa docs/qc.
- [hẹn: AC kế tiếp của Setup] Sửa phần M-ST20 nằm ở tests/ và docs/. Thấy AC của Setup mở mà chưa ai giao thì hỏi lead.

Đang chờ trả lời (mỗi phiên hỏi lại ở dòng đầu báo cáo; nghe trả lời thì xoá):
- [chờ Authority, từ 2026-12-23] Chữ ký cho AC-751, 762, 763, 764, 765, 766, 768. Đã thử tay 2.4.6, chưa nói về ký.
- [chờ Lõi đọc lại, từ 2026-12-24] Bản vá AC-782, AC-783 (công cụ commit) nằm ngoài repo, chưa áp. Áp rồi thì hỏi: đã chạy ca trên máy Mac chưa?
- [chờ lead, từ 2026-12-23] e2e thật AC-717, AC-732 và nhánh AC-516 ở e2e_gop_cau.sh: ai chạy trên Mac, bản nào?
- [chờ lead, từ 2026-12-23] capnhat_mang ca 400, 401, 625, 628 chạm keychain thật: có được chạy không?
- [chờ lead, từ 2026-12-23] Test chập chờn ssh_giu, argo_log và ranh_gioi_loi đỏ sẵn: mở AC sửa test không?
- [chờ lead, từ 2026-12-23] Nối PRD cho AC-405, AC-747 ở cổng phát hành: ai làm?
- [chờ lead, từ 2026-12-23] Đếm lỗi lộ ra sau khi QC ghi ĐẠT, báo mỗi bản: có làm không?
- [chờ lead, từ 2026-12-23] CI của 2.4.7 sau khi sửa AC-456: xanh chưa?
- [chờ lead, từ 2026-12-24] Đã quyết bỏ AC-391 và bộ lái e2e trang 1.22: ai gỡ, bản nào?
- [chờ lead, từ 2026-12-24] Sổ va chạm có hai kiểu đủ điều kiện viết kỹ năng: viết hay không?
