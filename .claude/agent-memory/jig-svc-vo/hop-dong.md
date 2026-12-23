# Hợp đồng với chủ khác

- 2026-12-02 [AC-331] JIG.toast(msg,type,{action:{label,onClick},ms}): có action thì giữ tới khi bấm (ms số thắng); nút [data-toast-act]/[data-toast-close]; trả phần tử, t.dong().
- 2026-12-02 [AC-331] CSS toast: `.toast>span>svg` 16px (không còn `.toast svg`) để nút trong toast giữ 15px.
- 2026-12-02 [AC-332] .selbar (ui.css, M-K11) chép token .ch-bar của Waiting; test AC-332 so với man/cho/trang/cho.css ⇒ cho đổi .ch-bar thì test vỏ đỏ (cố ý).
- 2026-12-02 [AC-330] jigDangDo() là hợp đồng «màn đang bận» chung (jig.js, từ def.busy); ném lỗi = không bận.
- 2026-12-15 [D-S13] Theme phái sinh: GOC={storm:'frost'} trong theme-dau, JIG_THEME.goc; html data-theme="frost" + data-troi="storm". Setup themeVars tra theo gốc.
- 2026-12-15 [AC-660] Detail jig-theme đủ 9 khoá {theme,goc,snow,rain,lightning,set_min,set_max,motion,doi} ở theme-dau và nhánh dự phòng jig.js.
- 2026-12-08 [AC-371, AC-372] Setup cấp cau/prod_access.peek(nguon,ws) (đọc bộ đệm C-PROD-1, không kiểm) và GET /setup/nghi → {bat, phut}.
- 2026-12-15 Công tắc hiệu ứng (snow/rain/lightning) nằm ở man/setup (jig-svc-setup); khung chỉ đọc khoá.
- 2026-12-16 [AC-683] Vết focus: khung gọi top.jigVetFocus(rec{t,kieu:'focus()'|'focusin'|'blur',man,khung_an,the,nguon[≤3],data_man,has_focus,duoc?}); shell giữ vòng 300 (jigVetLay, jigVetChep), nghi do shell tính. Stack cắt sau khung tên jigVetFocusBoc — đổi tên hàm bọc thì vetNguon hỏng.
