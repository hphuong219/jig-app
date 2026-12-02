# Addendum: cách làm hiện tại và ghi chú kỹ thuật
Ghi lại để phần thiết kế dùng, không phải yêu cầu.

- **Khung hiện tại:** app Swift WKWebView chạy cầu Python trên 127.0.0.1:8301, giao diện `shell.html`, mỗi màn là một iframe. FR-5 có thể đi tiếp từ mô hình iframe này.
- **Phiên:** mỗi Phiên một `ttyd` và một phiên `tmux` trên Mac, không ở Host. Vì vậy Phiên sống qua lúc đóng cửa sổ và app không cài gì lên Host.
- **Tệp:** dùng lại kết nối ssh qua ControlMaster, chạy lệnh shell sẵn có trên Host. FR-12 và FR-14 có thể đi cùng đường này, chạy `find` hoặc `grep` rồi kết thúc.
- **Khác biệt so với sản phẩm cùng loại:** VS Code Remote-SSH cài server lên Host; Warp và Wave cần thành phần trên Host cho cây tệp hoặc xem tệp từ xa. Nguồn ở `research-ssh-sp-cung-loai.md`.
- **Chi phí đã đo:** cầu 49 MB, khoảng 26 MB mỗi Phiên, console 16 MB. Chưa đo tiến trình WebKit trong app.
- **Tab terminal (FR-20):** ứng viên là mỗi tab một cửa sổ tmux trong cùng Phiên, để không tốn thêm một `ttyd`. Chưa thử. Không dùng chung ControlMaster theo cách hiện tại: dùng thử cho thấy Phiên chung kết nối có thể treo khi `exit` và kéo nhau chết (lỗi 11 trong `dung-thu-ssh-2026-11-06.md`).
- **Thư mục của terminal (FR-24):** chưa có cách đọc đã thử. Terminal chạy qua `ssh` nên tmux chỉ biết thư mục trên Mac. Phải tìm cách đọc thư mục của shell trên Host mà không cài gì, ví dụ đọc `/proc/<pid>/cwd` qua lệnh ssh riêng; cần thử trước khi làm.

## Kết quả thử sớm FR-20 và FR-24 (6/11/2026)
Thử trên Debian 12, OpenSSH 9.2, nối từ Mac qua cùng đường với Host thật.

- **FR-20.** Tab là cửa sổ tmux của Phiên, dùng chung một ttyd nên không tốn thêm cổng. Terminal dùng `ControlPersist=60` để kết nối chính chạy nền, không nằm dưới tab đầu. Đóng tab đầu thì các tab khác vẫn gõ được. Kết nối chính chết thì mọi tab thoát mã 255, nên dấu đứt theo từng tab vẫn đúng. Ngắt Phiên phải gọi `ssh -O exit`.
- **FR-24.** Mọi tab và lệnh tệp đi chung một tiến trình `sshd`, nên `ps --ppid $PPID --sort=start_time` trả các shell theo thứ tự mở, khớp thứ tự tab. Đọc `/proc/<nhóm tiền cảnh>/cwd`, không dùng được thì báo, không đoán. Số shell lệch số tab cũng báo, không đoán. Cách đặt biến môi trường qua RemoteCommand đã bỏ, vì đổi cách vào shell và làm mất motd.
- **FR-12, FR-14.** Lệnh chạy nền trên Host mặc định có stdin là `/dev/null`, nên phải giữ stdin thật ở fd 3 để nhận biết bị huỷ. Đo trên Host thật: đang tìm 5 tiến trình, sau khi huỷ 0, tự dừng ở giây 31 và còn 0.

