# Vòng SSH thật: đánh giá màn SSH của bản Jig đang phát hành

Lần này bạn **không** dùng prototype. Bạn dùng màn SSH thật của Jig (mã 1.14.4), chạy trên một **cầu thử tách riêng**. Mục tiêu là **cải tiến bản đang có**:
- chỗ nào dùng tốt thì nói rõ để **giữ**;
- chỗ nào bất tiện thì **đề xuất đổi** cụ thể.

Vẫn đóng vai theo thẻ persona và theo `_giao-thuc.md`. Riêng phần URL và báo cáo thì làm theo tệp này.

## URL và Host
- Mở `http://127.0.0.1:<CỔNG>/#ssh`. Cổng ghi trong đề bài của bạn. Màn SSH nằm trong một iframe có URL `/ssh`. Dùng `page.frames()` để thao tác trong iframe đó.
- Chỉ có một Host là **`srv`**. Thực chất đó là chính máy Mac này, qua một sshd thử.

## LUẬT CỨNG, vì `srv` chạm tệp thật của người dùng
1. Mở Host xong, việc đầu tiên là chuyển tới thư mục mẫu `/tmp/jig-e2e-<CỔNG>/t/srv-proj`, bằng ô đường dẫn hoặc Go to Folder của Explorer, và chỉ làm việc trong đó. Cây tệp ở thư mục nhà chỉ được **nhìn**.
2. **Không** tạo, sửa, đổi tên, xoá hay tải lên tệp nào **ngoài** `srv-proj`. Trong `srv-proj` thì được sửa và lưu, ví dụ `README.md`.
3. Trong terminal chỉ gõ: `ls`, `cd`, `pwd`, `cat`, `tail`, `head`, `echo`, `grep`, `clear`. **Không gõ `claude` bằng tay**, vì lệnh đó chạy Claude Code thật. Muốn mở Claude thì chỉ dùng nút ✻ của Jig, nút này gọi bản giả. Không gõ `rm`, `mv`, `cp`, `sudo`, `ssh`, `kill`, `brew`, `git`, hay bất kỳ lệnh nào ghi ra đĩa.
4. Tab *Jenkins*, *Secrets*, *API*, *Setup* ở rail trái: **không** bấm.
5. *End on Host* và *Disconnect* thì được dùng, vì chúng chỉ tắt tmux thử.

## Báo cáo (tiếng Việt, ≤ 800 từ)
1. Tóm tắt một câu, nói như persona.
2. Bảng nhiệm vụ: kết quả · số lần bấm hoặc số phím · chỗ vấp, trích nguyên chữ trên màn.
3. **GIỮ:** những gì dùng tốt, kèm lý do. Tối đa 6 mục.
4. **ĐỔI:** những gì bất tiện. Mỗi mục gồm: mức (chặn / khó chịu / nhỏ) · chuyện gì xảy ra · đề xuất cụ thể.
5. **Ý kiến về 3 đề xuất đang bàn** (bạn chỉ đọc mô tả, chưa thấy chúng):
   - (a) đưa bộ chọn Host lên hàng tab trên cùng, mỗi Host đang mở là một tab, có `+ Host ⌘O`;
   - (b) gộp mọi trạng thái (kết nối dịch vụ, Phiên) vào một thanh duy nhất; khi đang *Connected* thì không hiện chip trạng thái;
   - (c) người mới chỉ bị hỏi cài tmux khi mở Host lần đầu, có nút *Continue without tmux*.

   Với mỗi đề xuất: nên làm / không nên / sửa lại thế nào, dựa trên những gì bạn vừa dùng.
6. Trải nghiệm: 3 chỗ tốn sức, 3 chỗ mất lòng tin, 3 chỗ không rõ phải làm gì tiếp, và điểm 1–10.
7. Ảnh bằng chứng: 3–6 đường dẫn tuyệt đối.
