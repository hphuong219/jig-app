---
title: "Jig: Rebuild Jenkins giữ và cho sửa parameter"
status: Authority duyệt 2026-12-02 («làm hết đi»)
created: 2026-12-02
---
# PRD: Rebuild Jenkins giữ và cho sửa parameter

**Cho ai:** Persona 1, 2. **Mã:** FR-224, AC-343, AC-344 (`jig-svc-jenkins`). Không chạm lõi, không đổi stack (Stack: dùng nguyên `docs/stack.md`). Plan: một chủ, AC-343 rồi AC-344 (cùng tệp). XÉT jig-svc-jenkins 02/12.

## Hiện trạng
Trang gọi `/jenkins/rebuild` chỉ với `{url, xac_nhan, ma_xn}` (`man/jenkins/trang/jenkins.js:448`); cầu `rebuild()` (`man/jenkins/cau/jenkins.py:398-425`) dựng lại tag từ hàng bảng (:418) rồi `build_plan(env,[repo:ref],[])` với param_swap rỗng (:420). SIT gửi form rỗng (job lấy mặc định), UAT/PT/PREPROD/PROD chỉ param của gate (:143-167); GIT_TAG, SHORT_COMMIT… mất. Hộp xác nhận (:443) ghi «with the same parameters» — sai. FR-184 thiết kế Rebuild «như Trigger cùng tag»; không phải hồi quy Midnight.

## FR-224
Rebuild chạy lại build với ĐÚNG parameter của build gốc (đọc `/api/json` actions.parameters, theo PARAM_ORDER), hộp xác nhận liệt kê và cho sửa từng param; env có gate vẫn chặn tag gate chưa kiểm.

| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-343 | Rebuild đọc parameter của build gốc và gửi đúng các param đó (IMAGE_TAG, RC_TAG, GIT_TAG, SHORT_COMMIT… theo PARAM_ORDER); hộp xác nhận liệt kê từng param = giá trị; câu «with the same parameters» chỉ hiện khi đúng như vậy | Build SIT gốc có GIT_TAG=v1.2, Rebuild xong build mới có GIT_TAG rỗng/mặc định; hộp xác nhận không hiện GIT_TAG=v1.2 |
| AC-344 | Hộp xác nhận Rebuild có ô cho từng param, điền sẵn giá trị gốc, sửa được; gửi giá trị đã sửa; env có gate (PT/UAT/PREPROD/PROD) vẫn chặn RC_TAG/IMAGE_TAG chưa qua gate như Trigger | Sửa GIT_TAG trong hộp mà build mới vẫn mang giá trị cũ; ở UAT đổi RC_TAG sang tag chưa qua gate mà vẫn POST |
