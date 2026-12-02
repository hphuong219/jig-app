"""Nguồn AWS Secrets Manager (FR-215). Phía cầu: client.py — run_sm(*params, limit), key_of(key); trạng thái measured, SM_PY.
Skill aws-sm (bo-skill/aws-sm) chạy trong venv boto3 của bộ tool; value không qua cầu. Dùng: man/secret, man/api (tên key), cau/project (đo SM của Project mới).
PRD Jig Midnight: sso.py (profile, phiên SSO từ cache, đăng nhập mã thiết bị), sm_ds.py + sm_boto.py (liệt kê SM theo tag, tên key; lấy value vào tệp)."""
