# Màn SSH (`man/ssh/`)

Màn SSH (FR-215): Phiên, terminal (pty, WebSocket), Explorer, editor, cổng, không gian, lệnh lưu. Mọi đường đã có tiền tố /ssh và đều của cả Mac.

**Màn Midnight ở `/ssh`** (PRD Jig Midnight §4.7, FR-205 đến FR-208): `trang/sh.html`, `sh.css` (prototype/screens/ssh.css + phần Jig, @layer man),
`sh.js` (ES module, khung render của prototype/screens/ssh.js với cầu thật), `sh-lib.js` (phần thuần: đường dẫn, cây, menu, hằng số; `/ssh/sh-lib.js`),
`sh-term.js` (xterm + PTY + tmux, giao thức như js/pty.js; `/ssh/sh-term.js`). Hàng host và Explorer nằm trong màn; một hàng tab chung cho terminal và tệp;
việc ⋯ Session 1.22 ở menu chuột phải của tab terminal (M-S11). Preview Markdown (`.sh-md`) giãn hết bề ngang vùng tệp, không cột 820 px của prototype (AC-188, M-S13; `ssh_md_rong.test.cjs`, e2e `e2e_md_rong.sh`). Explorer đọc lại 10 giây bằng một lời gọi `/ssh/thu-muc-nhieu` (một lệnh ssh, ≤ 20 thư mục).
Add host ghi `~/.ssh/jig_hosts` (`cau/add_host.py`). Detach theo tab (D-10): `/ssh/tab lam=tach` đóng cửa sổ tmux ở Mac, phiên trên Host chạy tiếp. Việc 1.22 giữ theo D-19 (D-39, D-40): menu chuột phải của tab tệp (Show diff, Reload from Host, Wrap Lines, cỡ chữ, Run JS, đóng nhiều tab FR-138), Show diff trong hộp Overwrite, Run JS của xem trước HTML (nhúng tài nguyên qua `/ssh/xem-phu`, chốt giành phím `jigBam`, `jigGianh` trong `sh-lib.js`), khôi phục không gian ở màn rỗng, cổng đang nghe trong Ports. Lưu tệp ở env thấp không hỏi (D-09); Host PREPROD, PROD gõ tên env khi lưu, xoá, tạo, đổi tên, tải lên (trường `xac_nhan`, header `X-Fa-Xac-Nhan` cho `/ssh/len`); cầu kiểm lại ở `typed_write` (`cau/__init__.py`), env của host theo `add_host.host_env` (dòng `# jig env=`, không có thì đoán theo một đoạn tên), trang đọc cùng bảng ở `GET /ssh/them-host` (`env_host`). Trang cũ `/ssh/cu` không gửi tên env nên ghi lên Host PREPROD, PROD từ trang đó bị từ chối. Explorer không đọc lại khi màn khác đang mở trong shell (iframe SSH ẩn). Lệnh Bảng lệnh của shell tới qua postMessage `{jig:'lenh', k}`; `JIG.ssh` là tên toàn cục duy nhất
(cộng bốn hàm shell 1.22 gọi thẳng: moHost, ngatHost, hoiClaude, soChuaLuu, gỡ khi shell gọi `JIG.ssh.*`).

**Trang 1.22** (`ssh.html`, `ssh.css`, `js/` theo `js/THU_TU`) giữ ở `/ssh/cu` làm đường lui một bản phát hành, vì test trong `tests/` của nhiều chủ
(ui_kiem.py, tach_cau.py, tach_fe.py, ssh_luu.py, gop_git_argo.test.cjs, ket_noi.test.cjs, nap_ssh.cjs…) còn đọc `js/THU_TU` và `C.PAGE_SSH`.
Cửa sổ phụ `/ssh/tach` (FR-90) dùng `js/pty.js`, `js/phien.js`. Gỡ trang 1.22 cùng lúc gỡ các test đó (điều phối khung).

- **Trang** (`trang/`): `sh.html`, `sh.css`, `sh.js`, `sh-lib.js`, `sh-term.js` (Midnight); `ssh.css`, `ssh.html`, `tach/tach.css`, `tach/tach.html`, `tach/tach.js`, `js/*.js (theo js/THU_TU)` (1.22); `vendor/ (xterm.js, giấy phép MIT)`. CSS và JS chung lấy từ `ui/`.
- **Cầu** (`cau/`): `__init__.py`, `add_host.py`, `ask.py`, `copy_paste.py`, `events.py`, `files.py`, `finder.py`, `host_tmux.py`, `mac_tmux.py`, `machines.py`, `network.py`, `ports.py`, `preview.py`, `pty.py`, `remote_run.py`, `sessions.py`, `terminal.py`, `workdir.py`, `workspace.py`. `cau/__init__.py` khai `ROUTES`, `SCOPE`, `NEW`, `PREFIX` = `/ssh`.
- **Nguồn**: `nguon/ssh` (`ls.py`: khuôn `ls -lApLb` của GNU, BSD và đọc gộp tối đa 20 thư mục bằng một lệnh, FR-208).
- **Test**: `make test-man MAN=ssh` chạy `tests/TESTS` (test 1.22 còn ở `tests/` gốc; test màn Midnight ở `man/ssh/tests/`: `ssh_midnight.test.cjs` AC-298, AC-299; `ssh_cay.test.cjs` AC-300; `ssh_doc_lai_midnight.test.cjs` AC-301 phía trang; `ssh_xac_nhan.test.cjs`, `ssh_xac_nhan.py` FR-171 (AC-264) trang và cầu; `ssh_d19.test.cjs` D-10, D-19, D-39, D-40; `sh_nap.cjs` nạp màn trong DOM giả) cùng `TESTS` của các nguồn trên. Trạng thái đo 1:1: `man/ssh/tests/trang_thai.cjs`.
- **Chuột trong terminal** (`app/terminal_ime.js`, `JigChuot.gan(term, { mo })`, dùng ở `sh-term.js` và `js/pty.js`; `ssh_chuot.test.cjs`): tmux chuyển chế độ chuột của chương trình ra tới xterm. Chế độ `any` (Claude Code) thì kéo, bấm đúp, bấm ba lần là chọn chữ của xterm và ⌘C chép ngay ở trang; bấm và cuộn vẫn tới chương trình. Chế độ khác (shell, vim, htop) giữ nguyên AC-85: tmux chọn, ⌘C hỏi `/ssh/chep-term`. ⌘ hay Ctrl+bấm mở link http(s) ở trình duyệt, mọi chế độ. Link bị cắt xuống dòng được nối theo phỏng đoán (dòng trên chạm mép phải, dòng dưới mở đầu bằng đoạn giống link); gạch chân khi rê cho thấy đúng phần sẽ mở.
- **Đăng nhập GitLab** (FR-301, PRD ssh-gitlab-login 2026-12-15): mở tab (thường, Claude, Host không tmux) KHÔNG gọi `gitlab-login login` (AC-672, D-G13); tab mới chỉ mượn im lặng token còn ≥ 10 phút của phiên anh em cùng prefix (D-G15); tab Claude/Skip Permissions gõ claude ngay (D-G17). Đăng nhập chỉ khi người dùng bấm nút (AC-673); `host_tmux.script_host_tmux(..., login=True)` là lệnh có pha đăng nhập. Công tắc theo Host của AC-641 đã bỏ (D-G16): không menu, không `POST /ssh/gitlab-login`, không `gitlab_tat`; tệp `gitlab-login.json` cũ bị bỏ qua. Nút «Open GitLab sign-in» kèm user_code (AC-645): lệnh Host lọc stderr của gitlab-login (in lại nguyên) và phát mốc OSC 2 `jig:gl-ma:<hex uri>:<hex mã>:<giây>`; móc `HOST_MARK_HOOK` ở tmux Mac chỉ nhận mốc gl trong pha đăng nhập (`@jig_gl_pha`: lệnh tab đặt 1, `gl-bat-dau` lên 2, mốc host xoá) vào `@jig_gl`; ảnh trạng thái có `tab.gl`; trang và `POST /ssh/gitlab-mo {url}` cùng kiểm origin `https://gitlab.devops.systematicfunctions.com` rồi `/usr/bin/open` (`CAU_GITLAB_MO` cho test). Phiên nhận lại (AC-643): lệnh Host phát mốc `jig:gh-<GITLAB_LOGIN_EXPIRES>` (0 là không token) ngay trước mốc tmux, móc `HOST_MARK_HOOK[3]` chép vào `@jig_gh` khi pane còn pha (lệnh tab xoá mốc cũ), ảnh trạng thái có `tab.gh`; trang hiện «GitLab sign-in expired» + «Sign in again» khi quá hạn; bấm gửi `POST /ssh/tab {lam: gitlab-lai}`, cầu hỏi Host như FR-90 `chay`: shell rảnh thì gõ đúng `eval "$(gitlab-login login)"` rồi gỡ `@jig_gh`, đang chạy chương trình thì trả câu báo, không gõ. Test `ssh_gitlab_login.py AC-…`, `ssh_gitlab_login.test.cjs`.
- **Nợ ranh giới của 1.22** (`tests/ranh_gioi_no.json`): 291 selector CSS chưa có tiền tố `.sh-`, 307 tên toàn cục ngoài `JIG.ssh`. Chỉ được giảm; màn dựng lại theo prototype thì gỡ hết.

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Phạm vi: `project_get`, `project_post` gắn một Project; `mac_get`, `mac_post` của cả Mac; `page`, `mac_page` là trang.

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/ssh` | – | mac_get |
| GET | `/ssh/sh-lib.js` | – | mac_get |
| GET | `/ssh/sh-term.js` | – | mac_get |
| GET | `/ssh/cu` | – | mac_get |
| GET | `/ssh/tach` | – | mac_get |
| GET | `/ssh/cm.js` | – | mac_get |
| GET | `/ssh/pty` | – | mac_get |
| GET | `/ssh/pty/cookie` | – | mac_get |
| GET | `/ssh/vendor/xterm.js` | – | mac_get |
| GET | `/ssh/vendor/addon-fit.js` | – | mac_get |
| GET | `/ssh/vendor/addon-unicode11.js` | – | mac_get |
| GET | `/ssh/terminal_ime.js` | – | mac_get |
| GET | `/ssh/trang-thai` | – | mac_get |
| GET | `/ssh/su-kien` | – | mac_get |
| GET | `/ssh/khong-gian` | – | mac_get |
| GET | `/ssh/lenh-luu` | – | mac_get |
| GET | `/ssh/cong` | – | mac_get |
| GET | `/ssh/cong/nghe` | – | mac_get |
| GET | `/ssh/tai` | – | mac_get |
| GET | `/ssh/them-host` | – | mac_get |
| POST | `/ssh/mo-config` | – | mac_post |
| POST | `/ssh/mo` | – | mac_post |
| POST | `/ssh/tat` | – | mac_post |
| POST | `/ssh/thu-muc` | – | mac_post |
| POST | `/ssh/thu-muc-nhieu` | – | mac_post |
| POST | `/ssh/them-host` | – | mac_post |
| POST | `/ssh/xem-phu` | – | mac_post |
| POST | `/ssh/tep` | – | mac_post |
| POST | `/ssh/luu` | – | mac_post |
| POST | `/ssh/tai-ve` | – | mac_post |
| POST | `/ssh/tao` | – | mac_post |
| POST | `/ssh/doi-ten` | – | mac_post |
| POST | `/ssh/xoa-hoi` | – | mac_post |
| POST | `/ssh/xoa` | – | mac_post |
| POST | `/ssh/noi-lai` | – | mac_post |
| POST | `/ssh/gia-han` | – | mac_post |
| POST | `/ssh/tab` | – | mac_post |
| POST | `/ssh/hoi-claude` | – | mac_post |
| POST | `/ssh/go` | – | mac_post |
| POST | `/ssh/cwd` | – | mac_post |
| POST | `/ssh/chep-term` | – | mac_post |
| POST | `/ssh/cong` | – | mac_post |
| POST | `/ssh/cong/dong` | – | mac_post |
| POST | `/ssh/cong/lai` | – | mac_post |
| POST | `/ssh/cong/luu` | – | mac_post |
| POST | `/ssh/khong-gian` | – | mac_post |
| POST | `/ssh/khong-gian/bo` | – | mac_post |
| POST | `/ssh/khoi-phuc` | – | mac_post |
| POST | `/ssh/lenh-luu` | – | mac_post |
| POST | `/ssh/lenh-luu/xoa` | – | mac_post |
| POST | `/ssh/lenh-luu/go` | – | mac_post |
| POST | `/ssh/gitlab-mo` | – | mac_post |
| POST | `/ssh/tim` | – | mac_post |
| POST | `/ssh/huy-tim` | – | mac_post |
| POST | `/ssh/len` | – | mac_post |
| POST | `/ssh/dan-anh` | – | mac_post |
