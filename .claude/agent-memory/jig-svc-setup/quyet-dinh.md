# Quyết định Authority về màn Setup (còn hiệu lực)

- 2026-12-02 Test chạy trên Mac (mac-check.sh của lead, ~/jig-check/<nhãn>), .203 chỉ điều phối. Cách chạy → thu.md.
- 2026-12-11 [D-80 FR-242..246 AC-363..367] PROD theo nguồn: cau/prod_access.py (sổ phép kiểm C-PROD-1 của từng nguồn) thay hẳn cơ chế đăng nhập PROD chung; tệp cũ xoá ở AC-367. (thay bản 02-12)
- 2026-12-11 [D-80 AC-367 AC-393] Về env thấp khi nghỉ: setup.json là nguồn duy nhất, trang đọc GET /setup/nghi; tệp idle cũ chỉ đọc một lần để chuyển. (thay bản 08-12)
- 2026-12-09 [AC-364] Lệch plan đã chấp nhận: POST /setup/prod/kiem {nguon} kiểm lại chỉ nguồn đó, không «view(fresh) cả 4» → hop-dong.md.
- 2026-12-01 [AC-304] Hộp Profiles… ở Connections chỉ hiển thị (người dùng gật); gán profile thật ở form Workspace. Người dùng hay nhầm đây là chỗ chọn profile.
- 2026-12-01 [AC-304] Cột profile của hộp đọc nháp val(workspaces.<id>.<env>), không đọc awsOf; checkbox disabled checked = account đã có profile, không phải lỗi.
- 2026-12-15 [AC-655] Storm không vào mảng luôn-hiện (F-ST1/F-ST5 đòi đúng hai thẻ khi cầu chỉ có midnight/frost); thiếu storm.css = không thẻ, không Coming soon.
