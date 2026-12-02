# Trí nhớ jig-svc-vo (khung chung: shell.html, ui/**)

- 2026-12-01 [AC-314] icon() của ui/jig.js không có width/height: svg chỉ có cỡ khi CSS ghim theo ngữ cảnh. Thiếu luật thì svg phình theo khung (đo 1136 px ở .ag-note). Thêm khuôn component mới có svg phải ghim cỡ.
- 2026-12-01 [AC-315] Luật ngữ cảnh trong ui.css cùng độ ưu tiên với `.btn svg` (:68) mà đứng sau thì đè icon nút; dùng `>` (vd `.empty>svg`) để không trúng svg lồng. CSS màn (@layer man) luôn thắng @layer ui.
- 2026-12-01 [AC-316] Trang màn trong iframe nhúng ui.css nên nhận `body{overflow:hidden}`; `.view` con của body chỉ cuộn nhờ `body>.view{height:100%}`. Ba vá riêng setup.css:6, sh.css:272, git.css:4 giờ thừa, vô hại (chủ màn gỡ nếu muốn).
- 2026-12-01 [AC-314..316] Authority gật hai lệch prototype: M-K9 (.callout>svg 16px), M-K10 (.empty>svg) ở PRD Midnight §9. Mã AC kế tiếp sau AC-313 của PRD Midnight; lệch Khung đánh M-K<n>.
- 2026-12-01 Đo khung trên Mac: rsync cfm-devops-console sang ~/jig-lam-vo/{truoc,sau}, cầu thử chỉ-đọc = chỉ cau.server.Handler (không cau.main) với CAU_PORT 8621/8622, do_POST/PUT/DELETE → 403; ssh khởi chạy nền phải dùng `bash -s` và `</dev/null` (zsh không tách từ, nohup giữ kênh ssh). Playwright client chạy trên .203 bằng `uv run --no-project --with playwright` nối CDP 9224 (không launch). Shell gọi POST /setup/kiem-het khi mở: route chặn.
- 2026-12-01 Mở màn qua `http://127.0.0.1:<cổng>/#<man>` + `napKhung('<man>')`; tên: cho, jenkins, git, argo, secret, ssh, api, cai-dat. Viewport 1280×800 → #view trong iframe cao 752 (SSH full 800).
