"""Nguồn Argo CD (FR-215). Phía cầu: login.py — argo_view(), argo_app_state(), argo_login(own), run_argo_login(own), argo_cancel(), argo_app_report(d).
Phía tiến trình con (giữ token theo cụm): argo_token.py ở gốc; màn Argo chạy nó qua man/argo/cau/argo.child, child_env.
anh.py — rollout(env, repos): pod và image trên Argo cho cột Argo của màn Jenkins.
Dùng: man/argo (đăng nhập, bảng, sync, why, log, xoá), man/setup (trạng thái đăng nhập), man/jenkins (cột Argo)."""
