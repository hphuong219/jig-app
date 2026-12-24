# Bẫy còn đúng ở màn Setup

## Cầu
- [AC-385] Touch ID qua thì cầu nhớ mã, trang gửi ma_xn rỗng. Luật «mã bắt buộc» phải nhận mã nhớ. ⟨đọc cau/codes.py::touch_id⟩
- confirm.HIGH gồm cả PREPROD, dù PREPROD đang dùng cụm nào; route có kế hoạch ở PREPROD, PROD luôn đòi gõ env, chưa có danh sách miễn. ⟨đọc cau/confirm.py::refusal⟩
- [AC-322] confirm.typed chỉ so chữ, không chống gửi trùng; chống trùng là việc của đường gọi. ⟨đọc cau/confirm.py::typed⟩
- ThreadPoolExecutor không mang ngữ cảnh workspace: truyền ws, hay mỗi việc một copy_context().run; luồng nền qua owner.spawn. ⟨đọc midnight.py, cau/owner.py::spawn⟩
- [AC-364] prod_access chặn chạy trùng ở HAI chỗ (_mot_tho và _bat_dau): gỡ một chỗ thì test vẫn xanh. (thay tên cũ _mot) ⟨đọc cau/prod_access.py⟩

## Trang
- data-tip trên <input> không hiện: bọc span data-tipw rồi đặt data-tip lên span. ⟨đọc ui/ui.css, setup.js::lockRow⟩
- [AC-655] Thêm theme: thêm vào THEME_ORDER lẫn THEME_CARD. Preview chỉ khớp selector đúng `html[data-theme="<id>"]`. ⟨đọc setup.js::themeVarsOf⟩
- [AC-662] `.st-opt>span` ép cột dọc: con trực tiếp muốn nằm ngang thì viết `.st-opt>.st-gap`. ⟨đọc setup.css⟩
- [AC-662] aria-label bị đếm là nhãn khi so prototype: ô mới dùng aria-labelledby để không thêm nhãn. ⟨đọc tests/proto/probe.js⟩

## Ranh giới và test
- tests/**, docs/** không thuộc chủ màn. Bộ nhớ cấp module hay route GET mới ở cau/ làm đỏ tests/pham_vi.py → báo lead. ⟨đọc .shield/chu.toml, tests/pham_vi.py⟩
- [AC-313] Setup không import man.secret, kể cả trong test; cần thì gọi qua routes.ROUTES. ⟨đọc setup_cau.py⟩
- [AC-334] Check đỏ có khi do việc dở của phiên khác cùng cây: xem test thuộc tệp nào trước khi kết luận, vẫn báo lead.
- [AC-671] Test Appearance khoá thứ tự 4 hàng Snowfall, Settled snow, Rain, Lightning: chèn hàng mới thì báo QC. ⟨đọc setup_midnight.test.cjs⟩
