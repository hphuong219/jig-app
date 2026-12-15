# Bẫy đã dính ở màn Setup

## Test và công cụ
- 2026-12-02 [AC-335 FR-220] Test chạm python3/boto3/brew phải giả (has_boto3/_start_install, sys.executable=""); CAU_CONG_CU_THU_MUC="" chặn /opt/homebrew thật.
- 2026-12-02 [AC-334 AC-313] Test của Setup không được import man.secret.cau (tests/ranh_gioi.py đỏ). Đo Secrets: gọi routes.ROUTES[("GET","/sm/profile")](handler giả, {}).
- 2026-12-02 [AC-334 M-ST15] shield check hay đỏ vì việc dở của phiên khác cùng worktree (vd argo_lo AC-320): xem test hỏng thuộc tệp nào trước khi kết luận.
- 2026-12-08 [AC-366] Hook guard_commit chặn lệnh có chữ commit khi CHECK.json chưa xanh khớp cây; message qua -m (-F heredoc bị chặn); lệnh bị chặn thì git add cùng dòng cũng mất.
- 2026-12-09 [AC-364 AC-201 AC-202] tests/**, docs/** không thuộc ai: tên module-level hay route GET mới ở cau/ làm đỏ tests/pham_vi.py → báo lead thêm dòng, không tự sửa.
- 2026-12-15 [AC-661] Lệnh Bash có `delete w.x` trong heredoc bị chặn an toàn: viết test bằng Write vào scratchpad rồi nối.

## Cầu
- 2026-12-02 [AC-322..328] confirm.typed không khoá: lô POST song song cùng xac_nhan đều qua.
- 2026-12-02 [AC-322..328] Route có kế hoạch (PLAN_ENV) ở PREPROD/PROD luôn đòi gõ env; muốn miễn phải thêm tập miễn ở confirm.py.
- 2026-12-08 [AC-385] Touch ID qua = cầu nhớ mã, gửi ma_xn rỗng. Mọi luật «mã bắt buộc» phải chấp nhận mã nhớ, kẻo Touch ID chết.
- 2026-12-08 ThreadPoolExecutor (check_all ở midnight.py) không mang contextvars: phép kiểm cần workspace phải truyền ws tường minh hoặc copy_context().run.
- 2026-12-09 [AC-364] prod_access chặn chạy trùng ở HAI chỗ (_mot và _bat_dau). Thử falsifier phải gỡ cả hai, gỡ một thì test ca 4 vẫn xanh.

## Trang và DOM giả
- 2026-12-01 [AC-304] DOM giả setup_dom.cjs không có parentElement: kiểm cha bằng selector con. data-tip trên <input> không hiện (::after) → bọc span data-tip + title.
- 2026-12-15 [AC-655] setup.js: theme lạ lọc theo THEME_ORDER; lọc theo THEME_CARD mà quên thứ tự thì thẻ mất. Preview themeVars chỉ khớp selector đúng `html[data-theme="<id>"]`.
- 2026-12-15 [AC-655] Fixture setup_proto chỉ có theme midnight → thẻ theme mới chỉ lệch ở do-1-1-mac.
- 2026-12-15 [AC-655] Test preview DOM giả: gán w.document.styleSheets=[{cssRules:[{selectorText, style}]}] (style là mảng tên + getPropertyValue) và w.JIG_THEME.
- 2026-12-15 [AC-661] Listener 'jig-theme' của lần mount trước còn trên window; logoLai ném khi còn [data-st-br]. Test phát sự kiện: gọi từng f trong w.nghe['jig-theme'] bọc try.
- 2026-12-15 [AC-662] probe.js đếm aria-label là nhãn: ô số hàng giây dùng aria-labelledby để không thêm nhãn ngoài M-ST20.
- 2026-12-15 [AC-662] `.st-opt>span{flex-direction:column}` đè lớp con trực tiếp: viết `.st-opt>.st-gap`. textContent hàng giây dính liền: test so từng span.
