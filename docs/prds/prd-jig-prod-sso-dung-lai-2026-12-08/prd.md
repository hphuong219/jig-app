---
title: "Jig: Sign in to PROD dùng lại phiên SSO còn sống"
status: HUỶ — Authority 2026-12-08 («oke, huỷ FR-230 và thay bằng hộp PROD access»). Bỏ phiên PROD; phần sts trước sso login đã nằm trong FR-228/AC-355. Xem de-xuat-2026-12-08-bo-phien-prod.md, mục Setup. (Trước đó: duyệt 2026-12-08)
created: 2026-12-08
---
# PRD (làn nhanh): Sign in to PROD không mở trình duyệt khi phiên SSO còn làm mới được

**Cho ai:** Persona 2 (Release approver, DevOps). **Mã:** FR-230, AC-358 (jig-svc-setup). Cỡ S. Không chạm lõi, không đổi stack. Làm sau FR-228 (dùng lại phép kiểm `sts` ở `nguon/aws/sso.py`).

## Hiện trạng
Sign in to PROD (`cau/prod_session.py:209`) luôn chạy `aws sso login --profile`, mở trình duyệt mỗi lần, kể cả khi phiên SSO còn làm mới được.

## FR-230
Sign in to PROD chạy `aws sts get-caller-identity --profile <p>` trước. rc=0 thì bỏ `aws sso login` và đi tiếp export-credentials, Jenkins, Argo; rc≠0 mới chạy `sso login`. Ba điều giữ nguyên: phiên PROD chỉ mở khi người dùng bấm, chỉ nằm trong bộ nhớ, và có hạn theo export-credentials. Gõ tên env (FR-171, FR-173) không đổi.

| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-358 | jig-svc-setup | `sts` rc=0 thì không chạy `sso login`, phiên PROD mở như cũ; rc≠0 thì chạy `sso login` như hiện nay | `tests/prod_session.py` với aws giả: `sts` rc=0 mà aws.log có «sso login» thì sai; `sts` rc=1 mà aws.log không có «sso login» thì sai; phiên PROD mở mà người dùng chưa bấm, hoặc khoá tạm ghi xuống đĩa thì sai |

## Cần Authority quyết
- Trước đây, việc PROD mở trình duyệt mỗi lần được coi là thêm một lớp an toàn. Bỏ lớp đó thì PROD chỉ còn dựa vào phiên SSO và cổng gõ tên env. Gật mới làm.
