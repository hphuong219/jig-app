---
title: "Jig: ClassForMe xem được secret PROD"
status: duyệt làn nhanh 2026-12-02
created: 2026-12-02
---
# PRD (làn nhanh): xem secret PROD ở Project không khai PROD

**Mã:** FR-219, AC-333 (jig-svc-secret), AC-334 (jig-svc-setup). Không chạm lõi, không đổi stack. XÉT: jig-svc-setup và jig-svc-secret, 02/12.

## Nguyên nhân
- Secrets chỉ hiện PROD khi Project khai PROD hoặc Setup đã gán profile cho PROD (`man/secret/cau/midnight.py:35-42`).
- ClassForMe có env cố định SIT, PT, UAT, PREPROD (`du_an.py:36`); Setup › Workspaces chỉ vẽ hàng cho env của Project (`man/setup/trang/setup.js:62-66`, `:298`) → không có chỗ gán PROD, nút Sign in to PROD tắt (`setup.js:68`, `:310`). Có từ 29461363 (30/11), không do AC-317.
- Có PROD rồi, «Hold to reveal» bấm nhả nhanh thì trang bỏ cả kết quả lẫn lời từ chối (`man/secret/trang/sm.js:341-352`, dòng 348 trước 349); lời `can_phien_prod` của GET không có nút Sign in (`ui/chung.js:228` chỉ bắt POST).

## FR-219
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-334 | jig-svc-setup | Setup › Workspaces luôn có hàng PROD («AWS environment per env», nhãn «Separate sign-in») kể cả khi Project không khai PROD; gán profile thì `hasProd` bật, nút Sign in to PROD dùng được, Secrets hiện PROD (qua `setup_map`, Secrets không đổi) | Workspace ClassForMe, aws-env.json không có PROD: không có `#f-ws-PROD`; chọn aeh-prod-saas, Save mà `/secret` `k.envs` không có PROD; nút Sign in to PROD vẫn disabled |
| AC-333 | jig-svc-secret | «Hold to reveal» luôn có phản hồi: có `loi` thì luôn toast kể cả đã thả nút; `can_phien_prod` thì đúng một toast lỗi có nút «Sign in to PROD…» (`JIG.toast {action}` gọi `window.ppDangNhap(null)`); thả trước khi giá trị về thì toast «Press and hold to reveal»; giữ và có phiên thì hiện giá trị như cũ | PROD chưa có phiên, có tệp local: pointerdown rồi pointerup ngay → 0 toast (phải đúng 1 có nút); có phiên: bấm nhanh không có toast hướng dẫn, giữ mà `.sm-val` không hiện giá trị |
