# XÉT jig-svc-ssh: «đang gõ ở màn SSH vẫn mất focus. Issue đã đặt log chưa» (16/12, đọc origin/main dafe8d2 = v2.4.2)

## 1. Log blur: CHƯA làm, mới chỉ đề xuất
- AC «ghi dấu blur» chỉ có trong trí nhớ jig-svc-ssh ngày 14/12. Không có commit nào: `git log --all --grep 'blur|focus'` chỉ ra AC-666 và AC-669, cả hai không ghi log.
- Mã v2.4.2 không ghi lại lúc mất focus. `app/phim.js:61` chỉ postMessage `{jig:'roi'}` cho shell (`shell.html:1588`), không ghi xuống đĩa.
- Những log đang có, giúp được một phần:
  - `~/Library/Logs/fa-cau-jenkins.log`, có giờ: SSH-MO, SSH-TAT, SSH-NOI-LAI, SSH-DOI-MANG. Lệnh: `grep -E 'SSH-' ~/Library/Logs/fa-cau-jenkins.log | tail -50`.
  - `fa-devops-console.err`: access log, không có giờ. Cặp `/setup/nghi` + `/ket-noi` nghĩa là cửa sổ vừa hiện lại.
  - Tìm app nào giành front: `/usr/bin/log show --last 100m --style compact --predicate 'subsystem == "com.apple.processmanager" AND (eventMessage CONTAINS "SetFrontProcess" OR eventMessage CONTAINS "BringForward:")'`. Lệnh này không thấy cửa sổ nội bộ của Jig, ví dụ hộp Sparkle.
  - Bản phát hành không ghi gì về Sparkle: dòng `ghiKiem("NEN…")` chỉ có ở bản `#if KIEM` (`app/main.swift:283,293`).

## 2. Nghi phạm kể từ 2.2.2
| Nghi phạm | Ở đâu | Mức | Chủ |
|---|---|---|---|
| D-121 Sparkle kiểm nền ở mốc 08:00/12:00/17:30, và khi app được kích hoạt mà mốc đã lỡ | `app/main.swift:198-213`, `286 checkForUpdatesInBackground`, `303` | CAO nếu có bản mới: SPUStandardUserDriver mở cửa sổ «Update available», cửa sổ này thành key window, xterm mất focus. Chỉ xảy ra đúng mốc giờ, không theo nhịp 15 phút. | loi |
| Khung xem trước HTML có Run JS gọi focus() theo timer (live-reload) | `man/ssh/trang/js/xem.js:131-177` | TRUNG BÌNH: chỉ tự trả phím khi khung xem trước đang ẩn (`xemAn`). Khung đang hiện cạnh terminal thì không trả. | ssh |
| AC-666 `.jig-nen` | `shell.html:1025-1031` | THẤP: chỉ blur phần tử nằm trong `.backdrop/.drawer-wrap` của màn vừa rời | vo |
| `#rail-tuyet`, timer tuyết đọng | `shell.html:399-470` | THẤP: setTimeout 500 ms, canvas, bật tắt `hidden`, không gọi focus. Ở SSH bị ẩn (visibility hidden). | vo |
| toast `JIG.toast` | `ui/jig.js:407` | THẤP: không gọi focus | vo |
| jigFull | `shell.html:1011` | THẤP: chỉ toggle class full-view | vo |
| Nhịp 30 s nghiKiem, nhịp 60 s jigNghiLai | `shell.html:335,337`; `ui/chung.js:209` | THẤP: ở SSH `envDs` undefined nên trả false ngay. Đáng chú ý là mặc định `phut:15` trùng với «~15 phút» trong báo lỗi cũ. | vo |
| windowDidBecomeKey gọi jigBam() | `main.swift:1592,403`; `xem.js:135` | KHÔNG: chỉ ghi giờ | loi/ssh |
| SSE `/ssh/su-kien` đóng sau 600 s rồi nối lại | `man/ssh/cau/events.py` STATUS_STREAM_LIFE | THẤP: ảnh không đổi thì không vẽ lại. Các chỗ gọi focus khi vẽ lại đều trao focus CHO terminal. | ssh |
| Thanh SSH bên shell: moHost, vaoKhungSsh gọi `khung.blur()` | `shell.html:1052,1084,1167` | THẤP: chỉ chạy khi người dùng thao tác | vo |
Đọc mã không tìm ra thủ phạm chắc chắn. Cần log để bắt.

## 3. AC đề xuất: ghi dấu mất focus terminal SSH (chưa đánh số)
Khi xterm của màn SSH (`.xterm-helper-textarea`, cả khung ttyd) mất focus mà trong 800 ms trước đó không có pointerdown, phím tắt hay lệnh của người dùng:
- trang SSH POST `/ssh/dau-focus`;
- cầu ghi một dòng `SSH-FOCUS` có giờ vào `fa-cau-jenkins.log` bằng `activity.log_event`.

Mỗi dòng gồm:
- `kieu`: focusout trong trang, window blur của khung SSH, hay app mất active;
- `den`: phần tử mô tả bằng tag#id.class, lấy sau một tick, theo thứ tự:
  - `document.activeElement` của trang SSH;
  - nếu không có thì `top.document.activeElement` (cùng origin; nếu là iframe thì ghi id section của nó);
  - `top.document.hasFocus()===false` thì ghi `ngoai-cua-so`;
  - `document.visibilityState`;
- `cach_go_ms`: bao lâu từ phím cuối, chỉ số mili giây;
- `stack`: tối đa 5 khung (tên hàm:tệp:dòng), lấy từ lớp bọc `HTMLElement.prototype.focus/blur` cài trong realm trang SSH và realm top. Có stack thì biết đoạn mã nào gọi focus.

Giới hạn: tối đa 1 dòng/2 s, không ghi phím hay nội dung. Authority xem bằng `grep SSH-FOCUS ~/Library/Logs/fa-cau-jenkins.log | tail`. Dòng có `ngoai-cua-so` thì đối chiếu cùng giờ với lệnh `/usr/bin/log show` ở mục 1.

Falsifier, kiểm bằng e2e WebKit `man/ssh/tests/e2e_dau_focus_wk.sh`:
- F1: đang gõ trong xterm, shell gọi `document.querySelector('#rail-tuyet').focus()` bằng mã, không có chuột. Phải ra đúng 1 dòng, `den` = `button#rail-tuyet`, stack chứa hàm gọi. Không có dòng thì đỏ.
- F2: bấm chuột vào rail. Không được ra dòng nào (chống nhiễu).
- F3: Cmd+Tab sang app khác. Ra dòng có `den=ngoai-cua-so`.
- F4: gõ `bimatXYZ` rồi gây blur. Log không được chứa chuỗi đó.
- F5: đột biến, bỏ listener window blur hoặc bỏ lớp bọc focus. Test node đỏ.
- F6: gây 10 blur trong 1 s. Ra tối đa 1 dòng.

Cỡ M. Tệp: một module mới trong `man/ssh/trang/js/`, route mới trong `man/ssh/cau/`, test node và e2e. Tất cả thuộc ssh.
Chạm chủ khác:
- không cần sửa tệp của vo hay loi. Riêng lớp bọc focus trong realm top là chạm hành vi runtime của shell (vo): lead quyết làm từ trang SSH hay giao vo đặt trong `shell.html`;
- tuỳ chọn, cho loi: ghi `windowDidResignKey` / `applicationDidResignActive` kèm lớp của key window mới (SUUpdateAlert…) và frontmost app. Chỉ có cách này mới phân biệt được hộp Sparkle trong Jig với app khác (cỡ S, `app/main.swift:1592`).
Không cần thêm gì ngoài stack.
