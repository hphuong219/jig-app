# XÉT PRD v3 giảm gọi — jig-svc-ssh (SSH) — 2026-12-17

PRD: `../prd.md` v3 (caded02, release/2.4.4). Phần SSH: §4.6 AC-714, E-0.13, cùng D-129 và AC-713 (lõi) khi chúng quét mã SSH.
Bối cảnh: `../xet-prd/jig-svc-setup.md` §2.3 (dòng 88, 128). Chỉ đọc mã, không sửa.

Tóm: **CHẶN 2**, **NÊN SỬA 5**, **NHỎ 5**.

## 1. Đối chiếu mã

### 1.1 AC-714: `tệp:dòng` đúng, falsifier không làm được
- Dòng đúng: `man/ssh/tests/ssh_gitlab_login.py:1689-1691` (danh sách `kc_names` và `kc_saved`), `:1693-1697` (`kc_spy`). Gài gián điệp ở `:1752-1753`, trả lại ở `:1868-1869`, kết luận ở `:1897`. Nên ghi cả dải `1689-1699, 1752-1753, 1868-1869, 1897`.
- Ca còn có kiểm tĩnh `:1610-1615`: quét `man/ssh/cau/*.py` tìm `import keychain`, `from keychain`, `keychain.<x>(`, `/usr/bin/security`, `JIG_SECURITY_BIN`.
- **Falsifier của PRD («sau AC-502, SSH gọi `keychain.has` mà ca vẫn xanh») không tạo ra được** (mục C1):
  - `has` vốn đã bị gián điệp thay thẳng bằng `setattr(keychain, "has", spy)`, nên mọi lời gọi `keychain.has` đều bị bắt, kể cả khi trúng đệm;
  - gọi `keychain.has` thẳng trong `man/ssh/cau` thì kiểm tĩnh `:1611` đã đỏ.
  - Vì vậy falsifier này xanh cả trước lẫn sau AC-714, nên không phân biệt được hai trạng thái.
- Lỗ hổng thật: có **hàm mới không bị gián điệp** (`info`, `forget`, `_con` của AC-503) và **đệm ấm**. Khi đó lời gọi không qua `_run`, gián điệp im lặng.
  - Đường đi: SSH gọi một hàm **ngoài** `man/ssh/cau`, hàm đó gọi `keychain.info` (vd `cai_dat.status`, `argo_token.status` theo AC-502), nên kiểm tĩnh không thấy.
  - Gọi thẳng `keychain.info(` trong `man/ssh/cau` thì kiểm tĩnh đã bắt.
- `hasattr` ở `:1690` **lặng lẽ bỏ** tên không có. Nếu AC-502 đặt tên khác (vd `thong_tin`) thì danh sách thiếu mà không ai biết.
- `keychain.forget()` phải gọi **trước** khi gài gián điệp (`:1752`), vì sau khi gài thì `forget` cũng là gián điệp và sẽ ném lỗi.
- Hiện `keychain.py` chưa có `info`, `forget`, `_con` (`xet-prd/jig-svc-setup.md:9`), nên AC-714 làm trước AC-502 thì không có gì để thêm. PRD đã ghi «cùng đợt», vậy là đúng.

### 1.2 Chỗ khác ở SSH gọi Keychain hay chịu đệm Keychain
- `man/ssh/cau/*.py` và `nguon/ssh/ls.py`: **không** nạp `keychain`, không gọi `security` (đã rg). Màn SSH không chịu B-9.
- `man/ssh/tests/ssh_gitlab_login.py:1412-1437, 1464-1470` (nhóm AC-648): tiến trình con dùng `JIG_SECURITY_BIN=tests/fake_security.py` và `JIG_KEYCHAIN` tạm, rồi gọi `workspaces.switch` và `project.changed`. Đệm trong tiến trình con mới sinh nên lạnh, không ảnh hưởng. Nhưng nhóm này **dựa vào giao thức của `tests/fake_security.py`**, mà PRD §7 giao tệp đó cho Setup sửa (Q1-7). §5.8 chưa liệt kê nhóm này (mục N2).
- Kiểm tĩnh `:1610` chỉ quét `man/ssh/cau`, không quét `nguon/ssh/` (mục N3).

### 1.3 D-129 và AC-713 trên mã SSH đang chạy: **làm đỏ** nếu không có miễn trừ
AC-713 tìm `threading.Thread(`, `ThreadPoolExecutor(`, `.submit(` và `.map(` trần trong `man/*/cau/` và `nguon/*/`. SSH có **11 chỗ**, không chỗ nào đi qua `runner` hay `owner.spawn`:

| Chỗ | Loại | Vì sao không đổi sang `owner.spawn` hay `runner.submit` |
|---|---|---|
| `man/ssh/cau/__init__.py:177` `workdir.cwd_tick` | Thread, vòng vô hạn | Luồng sống suốt đời cầu. `owner.spawn` gọi `du_an.pin()` (`cau/owner.py:45`), nên luồng sẽ ghim Project lúc khởi động mãi mãi |
| `man/ssh/cau/__init__.py:178` `network.network_tick` | Thread, vòng vô hạn | Như trên |
| `man/ssh/cau/events.py:91` `status_poll_loop` | Thread, sống tới khi hết người nghe SSE | Như trên. Dùng chung cho mọi luồng SSE |
| `man/ssh/cau/pty.py:306` `self.pump` | Thread của mỗi PTY | Sống theo WebSocket. Tên phiên Host không phụ thuộc Project hay Workspace (hop-dong) |
| `man/ssh/cau/sessions.py:69, 131` `workspace.open_port_for` | Thread nền | Mở lại tunnel đã lưu khi Phiên nối lại (AC-338), không thuộc Project |
| `man/ssh/cau/sessions.py:71` `host_tmux.host_tmux_adopt` | Thread nền | Không thuộc Project |
| `man/ssh/cau/mac_tmux.py:124` `remote_run.ssh_remote` (đổi tên tmux trên Host) | Thread bắn rồi quên, limit 10 s | Không thuộc Project |
| `man/ssh/cau/mac_tmux.py:280` `claude_on_shell` | Thread nền | Không thuộc Project |
| `man/ssh/cau/workspace.py:203` `ws_valid` | Thread nền | Không thuộc Project |
| `man/ssh/cau/preview.py:51-52` `with ThreadPoolExecutor(...)` + `version.map(...)` | Pool trong request | Đổi được sang `runner.pmap(version, …)` mà không đổi hành vi: `read_preview` trả tuple, SSH không dùng contextvars hay Cancel |

- SSH cầu **không** dùng `runner`, `contextvars`, `codes.request` hay `log_action` (rg `man/ssh/cau`: không có). Vì vậy luật `copy_context` của D-129 hiện không đổi gì về hành vi ở SSH. Chỉ có cái bẫy là ai đó «sửa cho đúng luật» bằng `owner.spawn`, và như thế thì luồng dài hạn bị ghim Project (mục C2).
- Luật «luồng nền dùng chung bọc `runner.task("")`, tự bắt lỗi và ghi `activity.log_event`»: `host_tmux_adopt`, `ws_valid`, `open_port_for` hiện không có `try/except` bao quanh cả hàm. Nếu D-129 áp ngược cho mã cũ thì SSH có việc (cỡ S). Còn nếu D-129 chỉ áp cho mã mới thì PRD phải nói rõ điều đó.
- `nguon/ssh/ls.py`: không có luồng.
- Test của SSH (`man/ssh/tests/*.py`, vd `ssh_gitlab_login.py:1686`) dùng `threading.Thread`. AC-713 phải loại thư mục `tests/`.

### 1.4 E-0.13: SSE `/ssh/su-kien` giữ một suất, nhưng PRD tả thiếu
- Trang Midnight mở SSE ở `man/ssh/trang/sh.js:116` (`listen()`) và giữ luồng chừng nào `el.isConnected` (`:114`). Chỉ việc **hỏi định kỳ** dừng khi khung ẩn (`:100`). Shell giữ iframe của mọi màn đã mở (`ui/chung.js:201`, `section.man.dang`), nên **sau lần đầu vào SSH, suất SSE bị giữ cả khi người dùng đang ở Argo, Jenkins hay Secrets**. Chưa vào SSH thì không giữ.
- Cầu đóng mỗi luồng sau 600 s (`man/ssh/cau/events.py:25`), rồi trang nối lại sau 1 s, lùi dần tới tối đa 30 s (`sh.js:101-103, 124-127`). Có những quãng ngắn suất được nhả rồi chiếm lại.
- **Thiếu (SUY, phải đo):** mỗi tab terminal mở một WebSocket cùng host:cổng với cầu (`man/ssh/trang/sh-term.js:69`; trang cũ và cửa sổ tách ở `js/pty.js:68`). Nếu WebKit tính WebSocket vào trần kết nối mỗi host (≈6) thì 4 tab SSH cộng SSE là 5 suất, chỉ còn 1 suất cho mọi `fetch` của các màn khác. Như vậy ngưỡng thời gian của AC-701b và AC-706 sai xa hơn nhiều so với giả định «SSE giữ 1». Cửa sổ tách là WKWebView riêng, có thể cùng tiến trình mạng. Cửa sổ tách **không** mở SSE (`tach/THU_TU` không có `su-kien.js`).
- Phía cầu: mỗi luồng SSE giữ một thread của ThreadingHTTPServer, trần `STATUS_STREAM_MAX = 4` (`events.py:24`). Mỗi PTY giữ một thread pump và các fd của nó. Điều này liên quan tới phép đo fd đỉnh của AC-711.

## 2. Đối chiếu trí nhớ jig-svc-ssh với PRD v3

| # | Nguồn (tệp trí nhớ:dòng) | Điều đã ghi | PRD nói gì | Đã xử lý chưa | Đề nghị sửa | Loại |
|---|---|---|---|---|---|---|
| M1 | `ssh-gitlab-login.md:57`; `MEMORY.md:20, 93` | [AC-644] Env tiến trình con trong `ssh_gitlab_login.py` CHỈ đi qua `clean_env(*drop)`. Kiểm tĩnh đọc chính tệp, và nhãn `check` không được chứa nguyên chuỗi `os.environ.items()` | AC-714 sửa đúng tệp này nhưng không nhắc. AC-713 «theo mẫu `clean_env` của AC-644» | Chưa | AC-714 thêm câu: «không thêm `subprocess` hay env mới; nếu có thì qua `clean_env()`; nhóm AC-644 phải còn xanh». AC-713: kiểm tĩnh tự đọc mã thì nhãn và danh sách miễn trừ không được chứa nguyên chuỗi `ThreadPoolExecutor(` hay `threading.Thread(`, vì sẽ tự khớp (cùng bẫy với AC-644) | NHỎ |
| M2 | `MEMORY.md:93`; `ssh-gitlab-login.md:44-45` | Phiên Claude trên .203 mang sẵn `GITLAB_LOGIN_TOKEN/SLOT/EXPIRES`, và .203 có `/usr/local/bin/gitlab-login` thật. Test SSH dựng env từ `os.environ` sẽ đỏ giả | Không nhắc | Đã xử lý trong mã (AC-644 `clean_env`) | Không cần sửa PRD. Người làm AC-714 chạy hẹp `python3 man/ssh/tests/ssh_gitlab_login.py AC-646` (cả tệp mất khoảng 3-4 phút, nằm trong `KT_DAI` của `Makefile:19`) | NHỎ |
| M3 | `hop-dong.md:10`; `ssh-gitlab-login.md:18` | Tên phiên Host không phụ thuộc Workspace hay Project | D-129 và E-0.3 mặc định mọi luồng cầu mang Project; AC-713 đòi `owner.spawn` hoặc `runner.submit` | Chưa | Như C2: SSH miễn trừ, không ghim Project | CHẶN (gộp vào C2) |
| M4 | `hop-dong.md:7` | SSH chỉ ghi `activity.log_event`, không `log_action` | D-129 «kiểm mã và `log_action` chỉ ở luồng request» | Không xung đột | Không cần | — |
| M5 | `bay.md:9-10`; `hop-dong.md:5-6` | [AC-338] Cầu tự mở lại tunnel đã lưu bằng `threading.Thread(workspace.open_port_for)`. Trang hỏi `kiem=1` theo nhịp | AC-713 sẽ bắt `sessions.py:69, 131` | Chưa | Miễn trừ ghi lý do «nền, không Project, AC-338». Không đổi thứ tự hay nhịp | gộp C2 |
| M6 | `MEMORY.md:34-35, 92` | `tests/ssh_go_lai.py` không chạy trong make check | AC-711 «mọi test mới phải chạy trong make check» | Đã xử lý: `Makefile:160` (AC-644, 6a2e9cc) | Trí nhớ cũ đã sửa trong phiên này. Không đụng PRD | NHỎ (trí nhớ) |
| M7 | `quyet-dinh.md` (D-122, D-F3, AC-353/354, AC-659) | Quyết định giao diện và Skip Permissions | PRD không chạm | Không xung đột | Không | — |
| M8 | `bay.md:12-13` | Cổng chờ theo `Date.now()` trong `setTimeout` lệch 1 ms dưới tải (flaky `ssh_tac_vu`) | `make check` song song (AC-687, `CHECK_J`) làm máy tải nặng hơn | Một phần (đã sửa hộp Delete) | Không sửa PRD. Ghi cho AC-711: số đo thời gian phía trang dưới `-j` có thể lệch | NHỎ |
| M9 | `ime-focus.md`; `MEMORY.md:90` | Nghi phạm mất focus là hộp Sparkle và khung xem trước | PRD không chạm | — | Không | — |

## 3. Danh sách mục

### CHẶN
- **C1 (AC-714): falsifier không làm được, ca vẫn xanh giả sau khi làm.** Sửa AC-714:
  - Việc:
    1. gọi `keychain.forget()` **trước** khi gài gián điệp (sau `:1691`, trước `:1752`);
    2. gián điệp **mọi hàm gọi được** của `keychain` (rg `inspect.isfunction` trên module, trừ lớp lỗi), thay cho danh sách cứng ở `:1690`. Như vậy `info`, `forget`, `_con` hay hàm mới về sau (vd `security -i` ở §8.1) tự có trong danh sách;
    3. thêm phép `check(C, "keychain có info và forget (AC-502)", hasattr(keychain,"info") and hasattr(keychain,"forget"))`, để thứ tự «cùng đợt AC-502» không lặng lẽ bị bỏ qua;
    4. mở rộng kiểm tĩnh `:1610` sang `nguon/ssh/*.py`.
  - Falsifier mới (đột biến trong bản chép ở scratchpad):
    - (a) dưới `security` giả, gọi `keychain.info("GITLAB_TOKEN")` một lần trước ca để đệm ấm. Chèn vào một đường SSH mà ca đi qua (vd `terminal.terminal_command`) lời gọi tới một hàm ngoài `man/ssh/cau` có gọi `keychain.info` (vd `cai_dat.status()`). Ca phải ĐỎ;
    - (b) bỏ `keychain.forget()` trước ca, hoặc trả danh sách về bản cứng cũ: (a) phải XANH. Chứng tỏ hai phần sửa đều cần;
    - (c) đổi tên `info` trong bản chép `keychain.py`: ca phải ĐỎ ở phép «có info và forget».
  - Cỡ vẫn S. Không chạm lõi hay chủ khác.
- **C2 (AC-713 và D-129): kiểm tĩnh làm đỏ 11 chỗ trong SSH đang chạy, và «sửa cho đúng luật» sẽ làm vỡ.** PRD phải nói một trong hai điều:
  - (i) D-129 chỉ áp cho mã mới thêm ở đợt này. Danh sách miễn trừ ban đầu chứa đủ 11 chỗ của §1.3, lý do do jig-svc-ssh cấp (bảng §1.3). Lõi chỉ được thêm vào danh sách, không đổi mã SSH;
  - (ii) hoặc thêm một AC SSH (S) đổi `preview.py:51` sang `runner.pmap` và để 10 luồng dài hạn hay nền vào miễn trừ, kèm câu «không dùng `owner.spawn` cho luồng SSH, vì nó ghim Project».
  - Ngoài ra AC-713 phải ghi rõ: loại `man/*/tests/`; luật «luồng nền tự bắt lỗi và ghi `log_event`» áp ngược hay không. Nếu áp ngược thì SSH có 3 hàm phải bọc (`host_tmux_adopt`, `ws_valid`, `open_port_for`) và cần một AC SSH.
  - Falsifier cho phần SSH: đổi `sessions.py:69` sang `owner.spawn` mà test SSH không đỏ. Phép bổ sung: luồng `open_port_for` chạy sau khi đổi Project vẫn nhìn thấy Project cũ qua `du_an.selected()`. Lõi nên giữ AC-713 ở mức «chỉ đọc mã», và không đổi gì ở SSH khi chưa có chữ ký của jig-svc-ssh.

### NÊN SỬA
- **N1 (E-0.13): tả lại.** SSE của SSH giữ 1 suất **từ lần đầu mở màn SSH, kể cả khi đang ở màn khác** (iframe được giữ). Thêm ý: mỗi tab terminal có 1 WebSocket cùng host (`sh-term.js:69`). AC-711 phải đo xem WebKit có tính WS vào trần không. Kịch bản đo do jig-svc-ssh viết: 0/1/4 tab SSH, rồi đo độ trễ 8 `fetch` song song ở màn Argo.
- **N2 (§5.8 E-0.12):** thêm `man/ssh/tests/ssh_gitlab_login.py AC-648` vào danh sách bên gọi phải chạy lại khi `tests/fake_security.py` hay `keychain.py` đổi (AC-502, Q1-7). Nhóm này dùng `fake_security` trong tiến trình con.
- **N3 (AC-714 «Tệp»):** ghi đủ các dải `1610-1615, 1689-1699, 1752-1753, 1868-1869, 1897`. Thêm câu «chạy hẹp: `python3 man/ssh/tests/ssh_gitlab_login.py AC-646`».
- **N4 (AC-711, đo fd):** SSH đang mở thì góp fd (mỗi PTY: pty master, WS, pump; ssh ControlMaster; SSE). Phép đo fd đỉnh «bốn màn» phải ghi SSH đang mở hay tắt, không thì không so được.
- **N5 (D-129):** câu «luồng nền dùng chung bọc `runner.task("")`» cần thêm phạm vi «trong pool hay luồng mới thêm». Mã SSH không dùng tác vụ hay Cancel, nên bọc `runner.task("")` là vô nghĩa ở SSH.

### NHỎ
- **S1:** M1, bẫy tự khớp chuỗi của kiểm tĩnh (AC-644 và AC-713).
- **S2:** M2, chạy hẹp nhóm AC-646, phiên trên .203 có env GitLab thật.
- **S3:** M8, `make check -j` làm cổng thời gian phía trang dễ lệch (bẫy `Date.now` trong `setTimeout`).
- **S4:** AC-714 chỉ đổi test, nên không có cặp số đo. AC-711 falsifier «một AC không có cặp số đo» cần miễn trừ cho AC-714 (ghi «không đo: chỉ test»).
- **S5:** M6, trí nhớ cũ về `ssh_go_lai.py` đã sửa. Không đụng PRD.

## 4. Cần chủ khác
- **jig-svc-loi (AC-713):** nhận danh sách miễn trừ SSH ở §1.3. Không đổi mã SSH.
- **jig-svc-setup (AC-502):** giữ tên `info` và `forget` như `xet-prd/jig-svc-setup.md`. Đổi tên thì báo jig-svc-ssh. Đổi giao thức `tests/fake_security.py` thì chạy lại `ssh_gitlab_login.py AC-648`.
- **lead:** chốt C2 (i) hay (ii) trước khi giao AC-713.
