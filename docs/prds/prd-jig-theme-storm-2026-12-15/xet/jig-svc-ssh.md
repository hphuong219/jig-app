# XÉT vòng 2 — jig-svc-ssh — PRD theme Storm (2026-12-15)

Nhánh `feat/frost-tuyet-set`, đọc cả phần chưa commit. Chưa sửa mã. Vòng 1 (lớp sét, độ đục vùng xterm, /ssh/tach): `xet/vong1/jig-svc-ssh.md`, vẫn đúng với Storm (thay `.fr-set` bằng `.st-set`, `frost` bằng `storm`).

## 1. Q-S10: mưa ở màn SSH

**Ý kiến: không đè terminal. Đề xuất ẩn hẳn mưa ở màn SSH**, cùng một luật với sét (D-S7).

Nếu vo cần cách ít việc hơn, chấp nhận được cách thứ hai: để mưa ở z 0 dưới iframe như mọi màn, và **không chép** luật tuyết shell.html:55.

Hệ quả kỹ thuật của ba cách:

| Cách | Làm thế nào | Hệ quả |
|---|---|---|
| A. Đè terminal (như tuyết) | chép shell.html:55 (`body[data-man=ssh] .fr-tuyet{z-index:2;pointer-events:none}`) cho lớp mưa | Vạch xiên chạy liên tục trên chữ xterm. Chuyển động nhanh hơn tuyết, hướng chéo cắt dòng chữ nên rối mắt hơn. Mưa phủ cả thanh tab (sh.css:340), Explorer và CodeMirror. e2e so ảnh vùng `.sh-xts` không còn tất định. Bấm và gõ vẫn qua được nhờ pointer-events:none. Lớp động phủ lên canvas xterm làm WebKit phải ghép lớp liên tục. **Không khuyên.** |
| B. Dưới iframe (z 0, mặc định) | không thêm luật SSH nào | Vùng terminal không thấy mưa, vì ba lớp nền đục che: `.sh-main` sh.css:169, `.sh-xts` sh.css:242, `--tm-background` đục. Explorer `.sh-side` có nền 80 % (sh.css:316) nên mưa lộ mờ khoảng 20 % sau cây tệp, vẫn chuyển động sau chữ. Đúng chữ «ẩn ở vùng terminal», nhưng phụ thuộc vào việc SSH giữ hai nền đục đó. |
| C. Ẩn hẳn ở SSH (khuyên) | `html[data-theme=…] body[data-man=ssh] .<lớp mưa>{display:none}` (hoặc `animation:none`), cùng chỗ với luật ẩn sét | Explorer cũng không có mưa. Không tốn animation khi ở SSH. Không phụ thuộc độ đục do SSH giữ. Test đơn giản: `display` ở #ssh. Hành vi đồng nhất với D-S7. |

Ghi chú:
- Cột `#ssh-nav` cấp shell (shell.html:64, `position:fixed`, z 4, nền `--surface-2` đục) không lộ mưa ở cả B lẫn C. Chỉ cách A mới phủ lên nó, và chỉ khi lớp mưa có z > 4.
- `/ssh/tach` không nạp shell.html, nên không có mưa ở cả ba cách (D-S11). Đừng đặt mã tạo lớp mưa vào ui/chung.js hay ui/theme-dau.js, vì hai tệp đó có vào tach (vòng 1).

Falsifier (cho AC-656, AC-659 của vo):
- C: Storm + Rain + Full, mở #ssh, kiểm `getComputedStyle(lớp mưa).display==='none'`, hoặc animation-name là `none`. Đột biến xoá luật ẩn thì test phải đỏ.
- B và C: chụp ảnh CDP vùng `.sh-xts` (cộng offset của iframe, tắt cursorBlink) hai lần cách 500 ms phải ra 0 px khác. Đột biến thêm `body[data-man=ssh] .<lớp mưa>{z-index:2}` thì phải đỏ.
- /ssh/tach: `document.querySelector('<lớp mưa>')===null`.

## 2. Điều kiện theo `frost` ở màn SSH

### JS: không có nhánh nào theo tên theme
Không tệp JS nào của SSH so `'frost'` hay đọc `dataset.theme`. Kiểm bằng rg trong man/ssh/trang/**/*.js, ssh_cm/entry.js, app/terminal_ime.js, app/phim.js, man/ssh/cau/*.py.

Bảng màu xterm lấy từ token CSS `--tm-*` của theme đang áp:
- **sh-term.js:18-21** `theme()` đọc `--tm-*` từ getComputedStyle. **:54-55** khi tạo Terminal. **:149-153** `setTheme()` đọc lại, bỏ qua nếu bảng màu không đổi.
- **sh.js:1552-1554** gọi `theoTheme` khi có sự kiện `jig-theme` và khi `data-theme` của `<html>` đổi (MutationObserver).
- **js/pty.js:38-40** `mauTerm()` đọc `--tm-*`. **:182, :197** khi tạo. **:287-303** đổi màu khi có `jig-theme`, `data-theme` đổi (attributeFilter :302) hoặc prefers-color-scheme đổi. Áp cho /ssh/cu và /ssh/tach.
- **js/theo-term.js:46-55** (đường ttyd cũ) nạp lại khung với `?theme=` là `--tm-*`. Chỉ kích khi prefers-color-scheme đổi (:68), không theo `jig-theme`. Đây là nợ có từ Frost, không mới với Storm.
- **ssh_cm/entry.js:73** CodeMirror dùng `var(--t-*)`, nên tự đi theo token.

Token `--tm-*` của Frost nằm ở `ui/theme/frost.css:83`, dưới `html[data-theme="frost"]` (:7). Tệp này của vo.

### CSS: 41 luật gắn cứng `html[data-theme="frost"]`
- **man/ssh/trang/sh.css:311-354**: 35 lần, gồm menu, Explorer `.sh-side` (:316), Host panel, cây tệp, thanh tab `.sh-tabs` (:340), `.sh-body` isolation (:342), tab, nút Claude/Detach, padding `.sh-xt` (:354).
- **man/ssh/trang/tach/tach.css:22-27**: 6 lần, cho hàng đầu `.sh-tach-dau` và `.sh-tach-khung`.
- man/ssh/trang/ssh.css (/ssh/cu): 0.
- Test có ràng buộc: man/ssh/tests/ssh_frost.test.cjs:54, :83, :100 phát `jig-theme` với `theme:'frost'` (chỉ là dữ liệu sự kiện). ssh_md_rong.test.cjs:11 tách selector bằng `split(',')`. Nếu dùng `:is(a,b)` thì tách sai, nhưng test đó chỉ tìm `.sh-md`, mà luật frost không có `.sh-md`, nên hôm nay vô hại.

### Theo từng cách D-S13 của vo
- **(i) Storm đặt `data-theme="frost"` kèm thuộc tính phụ** (vd `data-troi="storm"`):
  - SSH **không phải sửa gì**. 41 luật và `--tm-*` của frost.css áp nguyên.
  - Đổi frost ↔ storm không đổi `data-theme`, nên MutationObserver (sh.js:1554, pty.js:302) không kích. Nhưng `jig-theme` vẫn kích (sh.js:1553, pty.js:298), và bảng màu giống nhau thì setTheme bỏ qua. Nếu sau này storm có `--tm-*` riêng, đường `jig-theme` vẫn đổi đúng, miễn theme-dau.js đặt thuộc tính phụ **trước** khi phát sự kiện. /ssh/tach đi qua storage nên cũng cần điều này. Phần đó thuộc AC-653 của vo.
  - Khuyên chọn cách này.
- **(ii) Storm là `data-theme="storm"`**: SSH phải sửa:
  - sh.css:311-354: 35 selector thành `html:is([data-theme="frost"],[data-theme="storm"])` (hoặc chép đôi);
  - tach.css:22-27: 6 selector, cùng cách;
  - cập nhật man/ssh/tests/ssh_frost.test.cjs và thêm ca storm;
  - kiểm ranh_gioi mục 4 (tiền tố `.sh-`, vẫn đạt).
  - xterm thì không sửa JS, nhưng storm.css phải có đủ `--tm-*`. Thiếu một token thì `filter(([,v])=>v)` bỏ màu đó và xterm rơi về màu mặc định của nó (sh-term.js:21, pty.js:40).
  - Cỡ **S** (thay chuỗi máy móc, đo lại ảnh SSH Frost 0 px).

## Có cần AC cho jig-svc-ssh không
- Với Q-S10 cách C hoặc B, và D-S13 cách (i): **không**. Luật ẩn mưa và sét nằm ở shell.html hoặc storm.css của vo. SSH không sửa mã.
- D-S13 cách (ii): **một AC cỡ S** cho SSH: «Storm ở /ssh và /ssh/tach có đúng các luật Frost».
  - Falsifier: ở Storm, `.sh-tabs` không có `--fr-header-bg`, `.sh-xt` padding khác `--s-8`, hoặc `.sh-tach-dau` cao khác 48 px.
  - Ảnh SSH Storm so với Frost khác ngoài lớp mưa thì đỏ.
- Q-S10 cách B: tuỳ chọn thêm một test tĩnh giữ nền đục của `.sh-main`/`.sh-xts` (vòng 1), cỡ S.

## Cỡ, chủ khác, stack
SSH: 0 (khuyên dùng C + i), hoặc S (nếu ii). Không chạm lõi, không cần thêm stack. Mọi luật ẩn ở SSH và lớp mưa đều do vo làm.
