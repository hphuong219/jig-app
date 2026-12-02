"""Nguồn SSH (FR-215). 1.22.3 chưa tách: ControlMaster, đọc thư mục và tệp còn ở man/ssh/cau (sessions, remote_run, files) vì gắn chặt với phiên
của màn SSH (khoá ssh_lock, bảng ssh_sessions). Tách khi làm FR-208 (Explorer đọc gộp): `ls` gộp và tệp lên đây, màn gọi qua hàm công khai."""
