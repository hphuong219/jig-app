---
title: "Jig: lọc env ở màn Secrets"
status: Authority duyệt PRD, Plan, Stack 2026-12-02 («oke làm đi»)
created: 2026-12-02
---
# PRD: lọc env ở màn Secrets

**Cho ai:** Persona 2 (dev lo env service mình), Persona 1. **Mã:** FR-222, AC-339, AC-340, AC-341. **Màn:** Secrets (`jig-svc-secret`), cục bộ trong `man/secret/trang/sm.js` (+ css, test). Không chạm lõi, không đổi stack, không cần jig-svc-vo (dùng `JIG.store`, ui/jig.js:123). XÉT: jig-svc-secret 02/12.

## Hiện trạng
Tab Secrets: profile `default` gom SIT/PT/UAT vào một danh sách (`sm.js:234`); thanh công cụ chỉ Search và «Group by env» (`:245-250`); nhóm env `:266`, số đếm `data-n` `:259`. Matrix: mỗi env một cột (`:499-511`), «Compare with code» chạy mọi env (`:550`). Files: mọi env (`:1088`). Prototype không vẽ bộ lọc env → lệch mới **M-SM12**.

## FR-222
Một bộ chọn env DUY NHẤT dùng chung cho ba tab Secrets, Config matrix, Files: `All` (mặc định) hay đúng một env của Project/profile (SIT, PT, UAT; PREPROD/PROD nếu có). Đặt trên thanh công cụ cạnh «Group by env» (và vị trí tương ứng ở Matrix, Files), theo design system. Nhớ theo Project (`JIG.store`). Chỉ ẩn/hiện, không đổi luật PROD (Fetch PROD vẫn gõ env, phiên PROD như cũ). Env đã nhớ không còn trong Project thì về `All`. Tab Compare envs và Push giữ cách chọn env riêng như nay.

| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-339 | Tab Secrets: chọn PT thì danh sách, số `data-n`, nhóm env chỉ còn PT; tải lại màn (và đổi tab rồi quay lại) vẫn PT; `All` hiện lại đủ | Chọn PT mà còn hàng/nhóm SIT hay UAT; số đếm còn tính SIT; tải lại mất lựa chọn; env đã nhớ không còn mà màn trống thay vì `All` |
| AC-340 | Config matrix: chọn PT thì chỉ còn cột PT; «Compare with code» chỉ gọi `/sm/doi-chieu` cho PT; «Errors only» vẫn chạy trên cột đang hiện | Còn cột SIT; có POST `/sm/doi-chieu` env sit khi đang chọn PT |
| AC-341 | Files: chọn PT thì chỉ còn tệp PT; cùng lựa chọn với hai tab kia | Còn tệp SIT/UAT; đổi lựa chọn ở Files mà tab Secrets không theo |

§9: thêm M-SM15 (đổi từ M-SM12 khi sync jig-app; prototype không có bộ chọn env ở Secrets/Matrix/Files).

## Đã chốt (02/12)
- Duyệt PRD, Plan, Stack cùng lúc.
