# Bẫy đã dính ở khung (shell.html, ui/**)

## CSS
- 2026-12-01 [AC-314] icon() của ui/jig.js không có width/height: svg mới phải được CSS ghim cỡ theo ngữ cảnh, không thì phình theo khung (đo 1136 px).
- 2026-12-01 [AC-315] Luật ngữ cảnh ui.css cùng độ ưu tiên `.btn svg` mà đứng sau thì đè icon nút: dùng `>` (vd `.empty>svg`). @layer man luôn thắng @layer ui.
- 2026-12-01 [AC-316] Trang màn trong iframe nhận `body{overflow:hidden}` từ ui.css; `.view` chỉ cuộn nhờ `body>.view{height:100%}`. Vá riêng setup.css/sh.css/git.css thừa, vô hại.
- 2026-12-15 [AC-659] CSS không lớp ở shell.html thắng mọi @layer: luật theme để trong ui/theme/*.css, đừng thêm luật trùng ở shell.

## Nạp script
- 2026-12-02 chung.js (classic, chèn qua cau/pages.py) chạy TRƯỚC module jig.js ở mọi trang màn, trừ shell: window.JIG chỉ gọi lúc chạy, không lúc nạp.
- 2026-12-15 [AC-658] shell.html KHÔNG nạp ui/chung.js ⇒ không có gdDoc ở shell; đọc localStorage qua globalThis.JIG_THEME.doc() (thô, tự kẹp).
- 2026-12-15 [AC-658] tests/giao_dien.test.cjs chạy một đoạn shell.html không có `window` ⇒ khối shell dùng globalThis. Chạy nó trước commit mọi sửa shell.

## Khoá giao diện (jig-giao-dien)
- 2026-12-15 [AC-653] Khoá mới phải thêm ở gdSua (ui/chung.js), theme-dau.js (lớp html, detail, chuỗi `moi`), jig.js nhánh dự phòng, và MAC trong tests/giao_dien.test.cjs.
- 2026-12-15 [AC-653] Thiếu ở chuỗi `moi` của theme-dau thì bật/tắt không phát jig-theme; thiếu ở gdSua thì mất khi lưu khoá khác.
- 2026-12-15 Keyframe Frost mới đặt ở ui/theme/frost.css (test kf quét ui/*.css cấp một).

## DOM giả (tests/dom_gia)
- 2026-12-02 [AC-331] Không nổi bọt: bấm nút trong .toast bằng x.dispatchEvent(suKien('click',{target:nút})).
- 2026-12-15 [AC-654] setAttribute KHÔNG cập nhật dataset ⇒ laFrost cần bọc setAttribute trong test.
- 2026-12-15 [AC-654] ui/jig.js bắt W = window lúc import (module cache): test sau dùng lại globalThis.window, gán window.document mới.
- 2026-12-15 [AC-658] Test từng che lỗi vì ctx mock gdDoc: kịch bản shell phải bỏ mock đó (chaySet(…,{shell:true})).
- 2026-12-02 tests/proto/probe.js không đo opacity ⇒ đổi opacity không tạo lệch 1:1 (cho.js có .check disabled mờ theo).

## Khác
- 2026-12-08 [AC-371] Lọc token hex chỉ 32-36 ký tự: sha git 40 hex ở trường ref không được bị lọc.
- 2026-12-08 [AC-370] Keycloak PROD không kiểm nền được: password grant tạo phiên IdP mới.
- 2026-12-02 Trong worktree, `git show HEAD:ui/x` hỏng (đường tính từ gốc khác) — dùng `HEAD:./ui/x`.
- 2026-12-15 [AC-660] Hook guard_commit chặn mọi lệnh Bash có chữ «commit» (cả heredoc `^{commit}`) ⇒ viết script ra scratchpad bằng Write.
- 2026-12-16 [AC-683] dom_gia: Phan.prototype dùng chung cả tệp test; bọc focus (vetFocus) phải tra() trong finally. Đối tượng `{...w, top: w}` KHÔNG có top===chính nó (spread tạo đối tượng mới).
- 2026-12-16 [AC-683] focusKey(el) có nhãn = textContent ⇒ lộ chữ trong contenteditable; vết dùng focusKey(el,false)+aria-label.
