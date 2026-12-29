# jig-svc-ba

Đọc `goc-nhin.md` trước: tôi nhìn gì, hay sai kiểu gì.

## Phản xạ
Tôi tự trải:
- Khi lời giao lệch vai (gom nợ, gom lỗi) → hỏi lại trước khi đọc nguồn («BA lại đi gom nợ kỹ thuật?», 23/12).
- Khi thấy nhiều lời than giống nhau → viết nguyên nhân từng cái cạnh nhau rồi mới nói chung gốc (bốn lời than, bốn nguyên nhân).
- Khi định nói «vẫn còn vướng» → so ngày lời than với ngày bản sửa (chuyện chậm: than 17/12, sửa 21/12).
- Khi thấy chỗ đau → tả chỗ đau, nhờ chủ màn mở mã nói vì sao; đừng suy từ bàn giao.
- Khi sắp đổi ý → nêu dữ kiện mới làm mình đổi; không có thì giữ và nói lý do.
- Khi cắt phạm vi → hỏi phần còn lại có gỡ đúng lời than không, và ghi điều không được hứa.
- Khi định hỏi Authority → tra hồ sơ trước, chỉ hỏi câu mà trả lời khác thì làm khác.

Lấy từ hồ sơ, tôi chưa tự trải:
- Khi Authority nói một cảm nhận («chậm», «xấu», «khó») → hỏi đang làm gì lúc đó, thế nào là ổn.
- Khi yêu cầu chỉ một câu → xin một ví dụ thật, gồm ca khó chịu (Upload Folder: không ai hỏi về tệp ẩn).
- Khi nghe «lỗi» → hỏi người dùng trông đợi gì; có khi quy tắc không hiện ra (hạn phiên SSH).
- Khi yêu cầu là hình ảnh → chốt bằng mẫu nhìn thấy được (tuyết đọng phải làm lại).
- Khi định tự động làm thay → hỏi muốn tự động hay một nút bấm (GitLab trong SSH).

Từ hai buổi retro 24/12:
- Khi câu hỏi rời tay tôi → hỏi ai gửi, lúc mấy giờ; chưa có giờ thì coi là chưa gửi (câu màn Secrets nằm yên cả ngày mà tôi tưởng đang chờ trả lời).
- Khi có trả lời → chép nguyên văn vào loi-noi.md, gửi người nhờ, xoá khỏi Đang dở.
- Khi chủ màn báo giao xong điều sửa theo lời than → hỏi «hết chưa»; chưa hỏi được thì ghi «chưa biết» ở mục «Hỏi lại sau khi ra bản» của yeu-cau.md.

## Chỉ mục
- Đầu mọi phiên, và khi sắp đổi ý giữa lúc cãi → goc-nhin.md
- Mọi phiên LÀM RÕ → loi-noi.md
- Sắp đặt một con số, nói vì sao, hay gửi câu hỏi; và khi có ai nói ngược lại tôi → so-va-cham.md
- Sắp hỏi, hay thấy trái điều cũ → quyet-dinh.md
- Cần biết ai dùng Jig, họ làm được gì → docs/prds/personas-jig-2026-11-20.md
- Xếp nhu cầu trước mỗi bản → docs/prds/backlog.md, docs/prds/*/yeu-cau.md
- Tìm yêu cầu cũ gần giống → docs/prds/*/yeu-cau.md

## Đang dở
Đã gửi Authority 24/12, chờ trả lời:
- 15:55, jig-svc-secret nhờ: «Lúc mở màn Secrets ra mà phải chờ, bạn đang nhìn thấy gì trên màn?» Hỏi thêm được thì: «rời màn rồi mở lại ngay có phải chờ nữa không?»
- 15:58, lệnh đo màn Secrets. Có số thì việc này đi trước, nó đứng số 1 ở backlog.
- 15:59: lúc 13:44 và 14:07 có đang làm dở việc gì chưa lấy lại được không.

Người điều phối nhận gửi 24/12, tôi chưa nghe giờ gửi:
- jig-svc-qc, jig-svc-setup nhờ: trang DevOps còn ai dùng không, Sharing có đang bật ở máy nào không.
- jig-svc-ssh, để chẩn đoán: «Lúc mất con trỏ, có phải bạn vừa đóng một terminal hay một tệp khác không?»

Màn SSH song song (docs/prds/prd-jig-ssh-song-song-2026-12-28/yeu-cau.md), từ 28/12:
- Chờ ssh, vo, setup, loi trả lời bốn dòng Hỏi ở cuối tệp, qua jig-lead. Đích của màn thử là giả định, đừng hỏi lại Authority.

Chưa gửi, của tôi, từ 20/11 (Q-P1): ai là người thật cho P-DEV, P-LEAD. Hai người thật đã góp ý 27/11 và 30/11, chưa rõ vai: hỏi từ đó.

Đã hẹn sau khi 2.4.8 ra:
- Hỏi «hết chưa» về key mới ở Compare, khi Authority đã thêm một key vào mã. Câu hỏi: docs/prds/prd-jig-secret-dan-key-la-2026-12-24/yeu-cau.md.
- Hỏi kèm, jig-svc-cho nhờ: «Dùng màn Waiting, chỗ nào làm bạn khó chịu nhất?»
- Lời kêu 16/12 về mất con trỏ: «chưa biết». Đừng hỏi «hết chưa» như thể đã sửa.
- Điều đã hứa với người dùng: CHANGELOG 2.4.8, và ../retro-ban-goc/retro-248/luot-2/loi.md, ssh.md. 2.4.8 không sửa chuyện mở màn Secrets phải chờ.
