# Điều đã hứa với chủ khác

## Xuất cho trang DevOps (secret)
- [AC-777] export.run_export() trả "" (tốt), "loi" (hỏng cả lượt) hay "loi: Pay (SIT)" (chỉ Project đó hỏng, phần còn lại đã ghi). So bằng truthy, không so == "loi". Secrets xác nhận 24/12.
- [AC-777] export_view().sot: tệp ở nơi chia sẻ chưa khớp lựa chọn. Thêm đường ghi vào nơi đó thì phải để leftovers() thấy được. ⟨đọc devops_xuat.py::leftovers⟩

## PROD access (jenkins, argo, secret, api, vo)
- register(nguon, fn, nen, quen, co): fn(ws) → C-PROD-1; co(ws) = đã cấu hình chưa, chỉ đọc tệp hay biến. (thay bản 09-12) ⟨đọc cau/prod_access.py::register⟩
- view(ws) → {ds, san_sang, tong, dau, co}; one(ws, nguon, fresh, wait); peek(nguon, ws) chỉ đọc đệm; put(); forget(nguon, ws). ⟨đọc cau/prod_access.py::view⟩
- [AC-364] Keycloak (chủ API) nen=False: quá hạn vẫn trả bản cũ, API tự put/forget. Nguồn khác quá hạn thì trả bản cũ kèm kiem_lai. ⟨đọc cau/prod_access.py::_mot_tho⟩
- [AC-364] POST /setup/prod/kiem {nguon} chỉ kiểm nguồn đó; không nguon thì kiểm hết. [?]
- [AC-365] Đích c-prod và prod-<nguon> đều trỏ hộp PROD access; shell còn gọi thì giữ. ⟨đọc setup.js::MO_O⟩

## Khung app (vo)
- [AC-393] GET /setup/nghi → {ve_thap, nghi_phut, da_luu}, mặc định bật 15 phút. Não của vo ghi khuôn khác; shell đọc đúng khuôn này. ⟨đọc midnight.py::nghi, shell.html::jigNghiLai⟩
- [AC-661] themeMark đọc snow, snow_dong, rain, lightning, set_min, set_max từ detail jig-theme, thiếu thì đọc localStorage. ⟨đọc setup.js::themeMark⟩
- [AC-654] Khoá giao diện mới phải được vo thêm vào chuỗi `moi` của theme-dau.js, không thì cửa sổ khác không cập nhật. ⟨đọc ui/theme-dau.js::ap⟩
- [AC-677] Thanh lưu dính đáy: lớp tuyết đọng của shell cao tối đa 24 px, đệm đáy Frost ít nhất 28 px. Đo Chromium 15-12, chưa đo WebKit.

## Miễn trừ so prototype (QC, lead)
- [M-ST19..21] Theme, Snowfall, Storm, Settled snow: đổi chữ hay lớp thì khớp MIEN (setup_proto), tests/proto/mien_tru.json và §9 PRD Midnight.
- 2026-12-24 [M-ST20] Lớp đúng của hàng Lightning là `st-lightning`; `st-set` là lớp sét của shell. QC đã sửa ba chỗ ghi theo. ⟨đọc setup.js::setRow⟩
- [M-ST20] Phép dò xếp tên lớp theo chữ cái, nên khoá miễn trừ là `label.st-lightning.st-opt`. (thay bản 23-12)
