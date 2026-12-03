"""Nguồn GitLab (FR-215). Phía cầu: client.py — mr_list(new). Lệnh ghi (mr-duyet, mr-gop, tao-tag) và đọc (tags, tag-xem, tag-commit, thay-doi) đi qua
cau.runner.run tới jenkins_cfm.py ở gốc (tiến trình con giữ token GitLab). gl_cmd.py (tiến trình con của màn Git) đọc qua phien.py: giữ kết nối
trong một lượt (AC-346). Dùng: man/git (MR, tag), man/argo (commit từ image tag), man/cho (thay đổi sắp duyệt)."""
