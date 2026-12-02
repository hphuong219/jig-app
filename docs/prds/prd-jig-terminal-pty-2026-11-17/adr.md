---
title: "Jig: ADR đổi kiến trúc terminal và tách cầu"
status: draft
created: 2026-11-17
updated: 2026-11-17
---

# ADR: Jig đổi kiến trúc terminal và tách cầu

Năm quyết định đi cùng PRD `prd.md` cùng thư mục. Mỗi quyết định: bối cảnh, phương án, đề xuất, đánh đổi, rủi ro, cách chuyển dần không gãy, các đơn vị trong `.shield/units.toml` bị chạm. Số đo dẫn ở đây lấy từ spike `spike/pty/` (PRD mục 9). Mục có `[ASSUMPTION]` là suy luận của tôi, chưa được Phương xác nhận.

Thứ tự làm: ADR-2 → ADR-5 → ADR-1, ADR-4, ADR-3. Lý do ở PRD mục 7.

## Hiện trạng (17/11/2026, Jig 1.10.0)

```
WKWebView (app/main.swift)                        Mac                                   Host
┌ shell.html  http://127.0.0.1:8301 ───────────┐
│ menu Host, Bảng lệnh, phím (postMessage)     │
│ ┌ iframe /ssh (ssh/trang.*)  cùng origin ──┐ │   devops_cau.py 4 883 dòng
│ │ Cây tệp, Tab tệp, thanh Phiên            │ │   hỏi /ssh/trang-thai mỗi 4 s
│ │ ┌ iframe ttyd :8303/<mã ngẫu nhiên> ───┐ │ │   ttyd ─ tmux -L fa-cau (1 phiên/Host)
│ │ │ khác origin, xterm.js của ttyd       │ │ │        └ cửa sổ = tab ─ ssh ─▶ tmux -L jig (AC-114)
│ │ │ app tiêm phim.js + terminal_ime.js   │ │ │
│ │ └──────────────────────────────────────┘ │ │
│ │ iframe xem trước sandbox="" (AC-34/53/55)│ │
│ └──────────────────────────────────────────┘ │
└──────────────────────────────────────────────┘
```

Cái giá đang trả, kèm mã:
- Một ttyd mỗi Host nên mỗi lúc chỉ thấy một terminal: ttyd chỉ có một client tmux, hai khung cùng một phiên tmux thì luôn thấy chung cửa sổ hiện hành. Cách B của PRD giao diện SSH bị xếp «Không làm» vì lẽ đó.
- ttyd 1.7.7 sập (SIGTRAP) khi lệnh dài ~6 000 byte (`TTYD_COMMAND_MAX = 2000`), nên lệnh của Host phải nằm trong tệp `lenh-<sha>` và Mac `cat` ra (`host_command_file`).
- Khung ttyd khác origin: phím của app chỉ bắt được bằng script app tiêm vào mọi frame (AD-2, AC-20, AC-21), kèm cơ chế chống giành focus (AC-51) và chống trang xem trước giành phím (AC-53). Bộ gõ (AC-1 đến AC-5, AC-23, AC-38, AC-84) cũng phải tiêm, và chỉ biết một `window.term` mỗi khung.
- Dán ảnh (AC-108) phải đi `postMessage` từ khung ttyd lên trang SSH; chép (AC-85) phải hỏi cầu đọc bộ đệm tmux.
- Đổi bố cục, đổi theme (AC-58) là nạp lại iframe ttyd, chớp tối đa 1 s (FR-65).
- Cổng 8303 đến 8308 phải nằm trong `frame-src` của CSP, nên CSP không ngăn được khung xem trước tự chuyển sang dải ttyd; AC-55 phải chặn ở tầng WebKit.
- Trạng thái Phiên đến chậm tối đa 4 s (hỏi định kỳ), lâu hơn khi không có Phiên (30 s).
- 37 kiểm trong `tests/ssh_luu.py` là `"…" in C.PAGE_SSH`: đổi tên biến là đỏ, đổi hành vi mà giữ chuỗi thì vẫn xanh.

---

## ADR-1: Cầu quản PTY, WebSocket, xterm.js nhúng thẳng trong trang

### Bối cảnh
Lý do có ttyd là để có xterm.js và một WebSocket tới PTY mà không phải viết. Cái giá ở trên lớn hơn phần tiết kiệm được: phần WebSocket tối thiểu trong spike là ~60 dòng Python stdlib (lớp `WS` và bắt tay trong `spike/pty/server.py`), cả server ~250 dòng.

### Phương án
| | Mô tả | Được | Mất |
|---|---|---|---|
| A. Giữ ttyd | Như nay, thêm ttyd thứ hai cho cách B | Không đụng gì | Mọi cái giá ở trên, cổng gấp đôi |
| **B. Cầu quản PTY + WebSocket, xterm.js trong trang** | Mỗi khung terminal là một `Terminal` của xterm.js trong tài liệu trang SSH, nói WebSocket `/ssh/pty` với chính cầu 8301. Cầu mở PTY (`os.forkpty`), chạy `tmux attach` vào cửa sổ của tab | Nhiều terminal một trang, không giới hạn độ dài lệnh của ttyd, không khung khác origin, phím và bộ gõ là mã thường của trang | Phải tự giữ mã WebSocket, luồng đọc PTY, áp lực ngược; vendor xterm.js |
| C. Như B nhưng dùng thư viện `websockets` | | Ít mã WS hơn | Python của app là stdlib (launchd, `/usr/bin/python3` hay Homebrew), thêm gói là thêm bước cài; Mac hiện không có gói này (đã kiểm 17/11) |

**Đề xuất: B.**

### Thiết kế
- **Một cổng.** WebSocket ở `ws://127.0.0.1:8301/ssh/pty?host=<Host>&tab=<id cửa sổ tmux>&c=<cột>&r=<hàng>`, cùng origin với trang. Dải 8303–8308 và `frame-src` của nó bỏ khỏi CSP.
- **Xác thực thay cho đường dẫn ngẫu nhiên.** Cầu đặt cookie `HttpOnly; SameSite=Strict` lúc trả `shell.html`; lúc nâng cấp WebSocket, cầu kiểm `Host` (chặn DNS rebinding như `_valid_host`), `Origin` phải đúng `http://127.0.0.1:8301`, và cookie phải đúng. Khung xem trước `sandbox=""` có origin `null`: cả Origin lẫn cookie đều trượt (spike: Origin `null` nhận 403), nên AC-55 có thêm một lớp ở cầu chứ không chỉ ở WebKit. Không còn bí mật nào nằm trong DOM, nên lý do «đường dẫn ttyd không ra khỏi iframe» hết hiệu lực (xem ADR-3).
- **Khung tin.** Nhị phân là byte của PTY, hai chiều. Chữ là lệnh JSON: `{"t":"r","c":…,"r":…}` đổi cỡ (`TIOCSWINSZ`, kernel tự phát SIGWINCH cho tmux client), `{"t":"p"}` / `{"t":"g"}` dừng/đọc tiếp. Trang đếm byte đã nhận mà xterm chưa vẽ xong (callback của `term.write`); quá 1 MB thì xin dừng, dưới 128 KB thì xin đọc tiếp. Phía cầu `sendall` chặn khi trang chậm, PTY đầy thì chương trình trong terminal tự chờ.
- **PTY.** `os.forkpty()` rồi `execve` ngay (setsid + tty điều khiển, để SIGWINCH tới đúng tiến trình). Trong cầu nhiều luồng, Python 3.12+ chỉ cảnh báo DeprecationWarning vì con không đụng khoá Python. Nếu muốn sạch cảnh báo: `subprocess.Popen(..., start_new_session=True)` qua một trình nhỏ gọi `TIOCSCTTY` rồi exec, đổi lại ~30 ms mỗi lần mở.
- **Mỗi khung xem là một phiên tmux nhóm.** Hai client nối cùng một phiên tmux luôn thấy chung cửa sổ hiện hành, nên mỗi khung xem chạy `tmux new-session -t <phiên Host> -s <phiên Host>-v<n> ; set destroy-unattached on ; select-window -t :<tab>`. Phiên nhóm dùng chung cửa sổ với phiên gốc, khung đóng thì phiên nhóm tự tắt, cửa sổ và chương trình còn nguyên. Phiên gốc vẫn là `session_name(host)` như nay, nên mọi chỗ đọc `list-windows`, `@jig_host`, móc `pane-title-changed`, bộ hẹn giờ (AC-49) không đổi.
- **Lệnh dài.** Lệnh của tab đi thẳng từ cầu vào argv của `tmux new-window`, không qua ttyd. Trần mới là của tmux: một thông điệp client → server tối đa ~16 KB (spike: 10 000 byte đạt, 16 300 được, 16 384 bị `command too long`). Lệnh thật của Jig là 3 235 byte (`script_host_tmux`), nên tệp `lenh-<sha>` thôi là bắt buộc; giữ nó làm đường cho lệnh quá ~16 KB, kèm test chặn độ dài.
- **xterm.js tự chứa.** Homebrew ttyd nhúng xterm.js vào chính tệp chạy (không có tệp `.js` nào dùng lại được, đã kiểm `strings`), nên phải vendor: `@xterm/xterm` 6.0.0 (MIT, phát hành 22/12/2025) và `@xterm/addon-fit` 0.11.0 (MIT), tải từ npm registry, ghi sha256 của tarball. App chạy offline, CSP `script-src 'self'`: các tệp nằm trong `Resources/cau/vendor/` và cầu phục vụ như `ssh/cm.js`. Bản cập nhật xterm.js là một commit riêng có ghi phiên bản.

### Giữ hay bỏ tmux trên Mac
| | Giữ tmux Mac (đề xuất) | Bỏ tmux Mac, PTY chạy thẳng `ssh` |
|---|---|---|
| App tắt/mở | ssh và chương trình sống tiếp, mở app là thấy lại nguyên màn hình | Cầu tắt là ssh chết. Host có tmux (AC-114) thì chương trình vẫn sống trên Host và mở lại nối được, nhưng mất màn hình đang dở; Host không có tmux thì mất việc |
| Bộ hẹn tắt Phiên (AC-49), dấu đứt (AC-11), `@jig_host` (AC-117), thư mục từng tab (AC-48, AC-83) | Không đổi, đều nằm trong tmux server | Phải viết lại trong cầu, và mất khi cầu chết |
| Cuộn (AC-33), chép (AC-85) | Vẫn do tmux, như nay | Cuộn bằng scrollback của xterm.js, chép bằng chọn của xterm: gọn hơn |
| Throughput, độ trễ | Thêm một tầng. Đo ở .203 không vẽ: phím → vọng p95 0,91 ms (không tmux 0,63), `cat` 5 MB 200 ms (không tmux 94 ms), tmux gửi 6,17 MB thay vì 5,31 MB. Cả hai nhỏ hơn nhiều so với thời gian trình duyệt vẽ `[ASSUMPTION]`, chờ số WKWebView | Nhanh hơn ở tầng server; xterm phải vẽ đủ 5 MB |
| Tầng chồng | Host có tmux thì có hai tmux nối nhau | Một tầng |

**Đề xuất: giữ tmux Mac trong phase này.** Nó là thứ giữ lời hứa «đóng app không mất terminal» cho Host không có tmux, và là chỗ đang neo bảy đơn vị. Bỏ tầng giữa cho Host có tmux là câu hỏi mở Q20, chỉ xét sau khi ADR-1 chạy một bản. **Giữ nguyên tmux trên Host** (AC-114, `script_host_tmux`): không đổi dòng nào.

### Đánh đổi, rủi ro
- **Mã WebSocket tự viết.** Rủi ro sai khung (phân mảnh, che, ping, đóng). Giảm: test đơn vị cho khung với vector RFC 6455, test fuzz độ dài 0/125/126/65535/65536; một kết nối một luồng, tối đa 6 Phiên × 6 tab = 36 khung, 72 luồng.
- **Giới hạn kết nối của trình duyệt.** WebSocket không ăn vào giới hạn 6 kết nối HTTP/1.1 mỗi host (SSE thì có, xem ADR-4).
- **IME.** xterm.js tự xử lý `compositionstart/update/end` (chỉ gửi khi `compositionend`) nhưng bỏ qua `insertReplacementText` mà Telex của macOS dùng để sửa chữ (đọc mã xterm.js 6.0.0; phép đo trên WKWebView chờ Mac, PRD mục 9). `app/terminal_ime.js` vẫn cần, nhưng thành hàm gắn vào từng `Terminal` (`gan(term)`) thay vì `document.querySelector('.xterm-helper-textarea')` và `window.term` toàn cục.
- **Phím Option, chuột, theme.** Các tuỳ chọn ttyd đang truyền bằng `-t` (`macOptionClickForcesSelection`, `altClickMovesCursor=false`, `minimumContrastRatio=4.5`, `scrollback=0`, font) chuyển thành tuỳ chọn của `new Terminal({...})`. Đổi theme (AC-58) là `term.options.theme = …`, không nạp lại.
- **Một tiến trình ít đi, một trách nhiệm nhiều lên.** Cầu chết là mọi khung đứt (như nay ttyd chết cùng cầu); tmux giữ chương trình, trang tự nối lại WebSocket.

### Chuyển dần không gãy
1. Cờ `CAU_TERM=pty|ttyd` (biến môi trường của cầu, mặc định `ttyd`), và nút ẩn trong Setup `[ASSUMPTION]`. Hai đường cùng gọi `terminal_command()` và cùng phiên tmux `fa-cau`, nên chuyển cờ giữa hai lần mở app không mất phiên: tmux không biết ai đang nối vào.
2. Bản 1: `pty` chỉ bật trên máy Phương, ttyd vẫn là mặc định. e2e chạy cả hai cờ.
3. Bản 2: mặc định `pty`, ttyd còn làm đường lui một bản.
4. Bản 3: gỡ ttyd, `start_ttyd`, dải cổng, `TTYD_COMMAND_MAX`, `frame-src` khỏi CSP; `brew install ttyd` khỏi hướng dẫn cài.

### Đơn vị bị chạm
| Đơn vị | Chạm thế nào |
|---|---|
| AD-1 | «Cầu và mọi ttyd chỉ nghe loopback» thành «cầu nghe loopback, WebSocket kiểm Host, Origin, cookie». Viết lại phép đo |
| AD-2 | Không còn cần tiêm `terminal_ime.js` vào mọi frame; `phim.js` vẫn tiêm cho khung xem trước. Sửa phép đo theo |
| AC-1 đến AC-5, AC-23, AC-38, AC-84 | `terminal_ime.js` thành `gan(term)`; test giữ nguyên ca, đổi cách dựng |
| AC-20, AC-21, AC-47 | Phím của app bắt bằng một trình nghe capture ở tài liệu trang hoặc `attachCustomKeyEventHandler` (spike có phép đo Cmd+T, chờ Mac); không còn khung khác origin |
| AC-51, AC-50 | Cơ chế «khung chưa được trao thì xterm không tự focus» thành thừa với terminal: chỉ `term.focus()` của khung đang hiện. Giữ ca test «chữ gõ ngay sau khi bấm Host tới đúng Host» |
| AC-53, AC-55 | Còn nguyên cho khung xem trước. AC-55 thêm lớp ở cầu (Origin `null` bị từ chối) |
| AC-108 | Trình nghe `paste` gắn thẳng `term.textarea`, gọi API dán ảnh của cầu; bỏ `postMessage` `dan-anh` |
| AC-85, AC-59, AC-33 | Chép, Option+kéo, cuộn: giữ cách tmux; tuỳ chọn xterm truyền qua `new Terminal` |
| AC-58 | Đổi theme không nạp lại khung |
| AC-11, AC-113, AC-83, AC-48, AC-28 | Không đổi phía tmux. Trang phải tự nối lại WebSocket khi cầu khởi động lại; dấu đứt vẫn từ `broken_mark` |
| AC-27, AC-109, AC-119, AC-77 | Tab vẫn là cửa sổ tmux; mở khung xem cho tab là việc của trang |
| AC-114, AC-52, AC-49 | Không đổi |
| AC-115, AC-117, AC-118, AC-120 | Trang SSH đổi phần dựng khung terminal; id, `data-*` giữ |

---

## ADR-2: Tách `devops_cau.py` thành gói module

### Bối cảnh
4 883 dòng, 170 hàm và lớp, 149 hằng ở cấp module, cộng ~530 dòng HTML/JS của trang Jenkins và Secret nằm trong chuỗi Python (dòng 4051–4576). Test `import devops_cau as C` rồi gán đè 170 chỗ (`C.ssh_remote = …` 20 lần, `C.ssh_tmux = …` 12, `C.HOST_KEEP = …` 8…). ADR-1, ADR-4 thêm mã vào đúng phần SSH; sửa trong một tệp năm nghìn dòng là việc đầu tiên phải gỡ.

### Đề xuất: gói `cau/`, vỏ `devops_cau.py` giữ nguyên tên
```
cfm-devops-console/
  devops_cau.py            vỏ: chạy cau.main(); module này chuyển get/set thuộc tính sang module sở hữu (xem dưới)
  cau/
    __init__.py
    config.py              đường dẫn, biến môi trường, hằng (PORT, SSH_*, HOST_*, TTYD…)
    log.py                 log_event, log_action, nhật ký thao tác, CSV (AC-90)
    code.py                mã xác nhận, khoá sai (AC-63, AC-82)
    run.py                 run, classify, memo, bộ đệm
    jenkins.py             bảng Status, gate, duyệt build, MR, merge (AC-69, AC-73, AC-75, AC-107, AC-110, AC-112)
    sm.py                  Secrets: fetch, compare, push, fill (AC-97, AC-104, AC-105, AC-111)
    argo.py, setup.py, export.py, project.py
    api.py                 cầu sang goi_api (AC-101 đến AC-103)
    ssh/
      hosts.py             ssh_machine, session_name, tên cũ (AC-19, AC-52)
      mac_tmux.py          ssh_tmux, tab, móc, bộ hẹn (AC-27, AC-49, AC-109)
      host_tmux.py         script_host_tmux và họ (AC-114, AC-119)
      terminal.py          terminal_command, start_ttyd → sau ADR-1 thêm pty.py
      remote.py            ssh_remote, ssh_read, lỗi dễ đọc (AC-17, AC-18)
      files.py             dir, save, create, rename, delete, upload, fetch (AC-9, AC-10, AC-39 đến AC-46)
      search.py, preview.py (AC-24, AC-25, AC-34 đến AC-36, AC-54)
      session.py           ssh_open, close, extend, reconnect, end on Host (AC-29, AC-113)
      network.py           network_tick, tự nối lại, địa chỉ Mac (AC-113)
      ports.py             Ports (AC-81, AC-94, AC-96)
      workspace.py         không gian, lệnh lưu sẵn (AC-93, AC-95)
      copy_paste.py        chép từ tmux, dán ảnh (AC-85, AC-108)
    pages.py               ghép trang lúc khởi động (FR-70) cho mọi trang
    pages/jenkins.html, pages/jenkins.js, pages/secret.html, pages/secret.js   (ra khỏi chuỗi Python, như FR-70)
    server.py              Handler: bảng tuyến đường {("GET", "/ssh/trang-thai"): hàm}, kiểm Host, CSP
    main.py                dựng luồng nền, chạy server
```
Ranh giới: `config` không import ai; `ssh/*` không import `jenkins`, `sm`, `argo`; `server.py` là chỗ duy nhất biết đường dẫn HTTP; `pages.py` là chỗ duy nhất đọc tệp HTML/JS. Kiểm bằng một bài fitness của Shield (luật import, như `fitness/imports.py`). Không module nào quá 800 dòng.

### Chứng minh không đổi hành vi
1. **Chỉ chuyển, bằng máy.** Một script chuyển từng định nghĩa cấp module sang tệp đích theo bảng `tên → module`, viết lại tham chiếu chéo module thành `module.tên` (để gán đè trong test còn tác dụng). Bằng chứng: với mọi hàm, `ast.dump` sau khi chuẩn hoá `module.tên → tên` trùng hệt bản trước tách. Script và bảng commit cùng lúc, chạy lại được.
2. **Vỏ tương thích.** `devops_cau.py` đổi lớp module (`sys.modules[__name__].__class__ = _Vo`) để `C.x` đọc và `C.x = …` ghi thẳng vào module sở hữu `x`. 170 chỗ gán đè trong test chạy không sửa chữ nào. Gỡ vỏ là việc riêng, sau khi test chuyển sang gán đúng module.
3. **Bất biến ngoài.** Trước và sau tách phải trùng: sha256 của mọi trang ghép ra (`PAGE`, `PAGE_SSH`, `PAGE_SM`, …), tập tuyến đường GET/POST, tiêu đề CSP, `make check`, `shield check` XANH, e2e trên Mac.
4. **Từng phần một commit.** `ssh/*` trước (vì ADR-1 cần), Jenkins/Secret sau; mỗi commit ≤ 30 tệp mã.
5. `build-app.sh` chép cả thư mục `cau/`; launchd và app vẫn gọi `devops_cau.py`.

### Rủi ro
- Vòng import: tách theo đồ thị gọi, `config` và `log` ở đáy; hàm nào gọi ngược lên thì nhập trong thân hàm (đã có tiền lệ trong cầu).
- Biến toàn cục có trạng thái (`ssh_sessions`, `ssh_lock`, bộ đệm) phải ở đúng một module; vỏ tương thích bảo đảm test thấy cùng đối tượng.
- Nhánh khác đang sửa `devops_cau.py` (hai agent ở worktree khác): tách đụng hết, nên phải làm khi các nhánh đó đã gộp, và gộp xong mới cho nhánh mới mở `[ASSUMPTION]`.

### Đơn vị bị chạm
Mọi đơn vị có `devops_cau.py` trong `scope` (khoảng 90 trong 121): chỉ `scope` đổi đường, `receipt_cmd` không đổi. Cập nhật `scope` bằng chính bảng `tên → module`.

---

## ADR-3: Gộp trang SSH vào cùng tài liệu với `shell.html`

### Bối cảnh
Hôm nay `shell.html` nhúng mọi công cụ bằng iframe cùng origin (`/jenkins`, `/secret`, `/ssh`, `/api`, `/cai-dat`). Riêng SSH có giao thức `postMessage` dày: menu Host ở `shell.html` (`ssh:'trang-thai'`, `ssh:'tep'`, `ssh:'hien-cay'`), lệnh (`jig:'lenh'`), phím (`jig:'phim'`, `tra-phim`, `lay-phim`, `roi`), dán ảnh. Lý do cũ ghi ở đầu `ssh/trang.js` và `shell.html`: **đường dẫn ngẫu nhiên và cổng của terminal không ra khỏi iframe**, vì đường dẫn đó là thứ duy nhất ngăn trang khác nối vào ttyd.

### Lý do cũ còn đứng không
Sau ADR-1 không còn đường dẫn bí mật: WebSocket xác thực bằng cookie HttpOnly (JS không đọc được) và Origin. Không có gì trong DOM đáng giấu khỏi `shell.html`. Lý do còn lại là **khung xem trước chạy HTML không đáng tin**: khung đó giữ nguyên iframe `sandbox=""` (AC-34), `sandbox="allow-scripts"` khi Run JS (AC-35), và cơ chế chống giành phím (AC-53) vẫn tiêm `phim.js` vào khung đó.

### Phương án
| | Mô tả | Đánh đổi |
|---|---|---|
| A. Giữ iframe `/ssh` | Sau ADR-1, iframe `/ssh` cùng origin chứa xterm.js | Ít việc nhất; còn giao thức postMessage, focus giữa hai tài liệu (AC-51) |
| **B. Gộp SSH vào `shell.html`** | Trang SSH thành module mount vào `#ssh-khung` của shell; CSS bọc trong một lớp gốc; JS trong một phạm vi riêng | Bỏ postMessage và cầu nối phím cho SSH; một nơi giữ focus. Đụng nhiều: va CSS, va tên toàn cục, `cm.js` nạp vào shell |
| C. Gộp mọi công cụ | Jenkins, Secret, API, Setup cũng vào shell | Lợi ít, rủi ro to; các trang này ít trao đổi với shell |

**Đề xuất: B, làm sau ADR-1 và ADR-4.** Đây là bước lợi ít nhất trong ba bước cuối, có thể dừng ở A nếu Phương thấy đủ (Q21). Khi làm:
- CSS của SSH đặt dưới `.man-ssh` hoặc `@scope (.man-ssh)` (WebKit hỗ trợ từ Safari 17.4 `[ASSUMPTION]`, kiểm lại trên Mac).
- JS mỗi module là một hàm phạm vi riêng (ADR-5), chỉ xuất một đối tượng `SSH` cho shell gọi; thay `postMessage` bằng gọi hàm và sự kiện `CustomEvent` trên `document`.
- Iframe khác còn lại (Jenkins, Secret, API, Setup) vẫn là iframe; `phim.js` vẫn tiêm vào chúng.

### Chuyển dần
Cờ `?ssh=nhung` (hoặc khoá trong Setup) chọn giữa iframe `/ssh` và mount trực tiếp. Hai đường dùng cùng mã module (ADR-5), chỉ khác lớp nối: lớp `postMessage` và lớp gọi hàm cùng một giao diện. Một bản chạy song song rồi gỡ lớp `postMessage`.

### Đơn vị bị chạm
AC-50, AC-51 (focus khi bấm Host), AC-26 (chép đường dẫn từ menu), AC-47 (Cmd+S), AC-57 (khung gọn), AC-24, AC-45, AC-78, AC-79 (lệnh từ shell xuống SSH), AC-118 (menu Session trong `shell.html`), AC-53 (đường trả phím `tra-phim`), AC-32 (tiếng Anh), AC-115 (trang SSH ở `ssh/`).

---

## ADR-4: Đẩy trạng thái thay cho hỏi định kỳ

### Bối cảnh
`ssh/trang.js` hỏi `/ssh/trang-thai` mỗi 4 s khi có Phiên, 30 s khi không. Mỗi lần hỏi, cầu chạy `ssh_tmux()` (gọi tmux) và tính lại mọi Phiên. Đứt mạng thấy chậm tối đa 4 s cộng thời gian ssh tự nhận ra (`ServerAliveInterval=5`).

### Phương án
| | SSE `/ssh/su-kien` | WebSocket điều khiển | Giữ hỏi định kỳ |
|---|---|---|---|
| Mã phía cầu | Ít: giữ kết nối, ghi `event:`/`data:` | Dùng chung mã WS của ADR-1 | Không thêm |
| Tự nối lại | `EventSource` tự nối, có `Last-Event-ID` | Phải tự viết | Không cần |
| Giới hạn kết nối | Ăn 1 trong 6 kết nối HTTP/1.1 tới 8301 của mỗi tài liệu `[ASSUMPTION]`: ổn khi chỉ một tài liệu mở SSE | Không ăn | Không ăn |
| Hai chiều | Không cần: lệnh vẫn là POST | Có | |

**Đề xuất: SSE, một luồng cho tài liệu chứa màn SSH.** Lệnh vẫn POST như nay.
- Cầu có một bộ đếm phiên bản và `threading.Condition`. Việc gì đổi trạng thái Phiên (mở, đóng, đứt, nối lại, đổi tab, đổi cổng) thì tăng phiên bản và báo. Thêm một luồng nền hỏi tmux mỗi 1 s (một lần cho cả cầu, không phải mỗi trang) để bắt việc xảy ra ngoài cầu: tab thoát, `broken_mark` mới, `@jig_host` đổi.
- Mỗi sự kiện mang **ảnh chụp đủ** như `/ssh/trang-thai` trả hôm nay, không mang phần chênh: trang không phải ghép, mất một sự kiện không sai trạng thái. Có `id:` là phiên bản; nhịp giữ 15 s (`: ping`).
- `/ssh/trang-thai` giữ nguyên: lần nạp đầu, lúc SSE nối lại, và đường lui khi SSE hỏng.

### Rủi ro
- Luồng SSE chiếm một luồng của `ThreadingHTTPServer` suốt đời trang; đóng trang mà TCP không báo thì chỉ biết khi ghi nhịp giữ lỗi. Nhịp 15 s là trần rò.
- WKWebView ngủ trang ẩn: `EventSource` có thể đứt và tự nối, ảnh chụp đủ nên không sai.

### Chuyển dần
Cờ trang: có `EventSource` và cầu trả `text/event-stream` thì dùng; lỗi ba lần liên tiếp thì quay về hỏi định kỳ như nay. Một bản chạy cả hai (SSE + hỏi 30 s) để so, rồi bỏ hỏi.

### Đơn vị bị chạm
AC-11, AC-113 (đứt, tự nối lại: SM-16 của PRD giao diện SSH đòi ≤ 3 s), AC-117 (thanh Phiên), AC-29 (mốc tự tắt), AC-27 (số tab), AC-81, AC-96 (Ports), AC-7 (Host bấm sau cùng là Host được chọn: sự kiện đến muộn không được giật lựa chọn), P-JG-AWAIT-1.

---

## ADR-5: Frontend tách module ghép lúc khởi động, định dạng tự động, test theo hành vi

### Bối cảnh
`ssh/trang.js` 337 dòng nhưng mỗi dòng là một chuỗi lệnh dài (dòng dài nhất hàng nghìn ký tự), `shell.html` 459 dòng JS nhúng, trang Jenkins/Secret còn nằm trong chuỗi Python. Test hành vi JS mới có ở `tests/*.test.cjs` (chạy tệp thật trong `node:vm` với `window` giả, như `phim.test.cjs`); phần lớn còn lại là dò chuỗi mã: 37 `"…" in C.PAGE_SSH`, 54 `in C.` trong `ssh_luu.py`, 11 trong `ssh_cay.py`.

### Đề xuất
1. **Module ghép lúc khởi động, không có bước build.** `ssh/js/` gồm các tệp theo việc: `nen.js` (lay, el, $, hộp thoại), `phien.js` (thanh Phiên, menu Session), `tabs.js`, `cay.js`, `tep.js` (Tab tệp, CodeMirror), `xem.js` (xem trước), `terminal.js` (khung xterm, ADR-1), `cong.js` (Ports), `lenh.js` (Bảng lệnh, lệnh lưu). Thứ tự ghép nằm trong `ssh/js/THU_TU`; cầu đọc và nối như FR-70 nối `trang.js` hôm nay. CSP inline không đổi.
2. **Mỗi module là một hàm phạm vi riêng** nhận phụ thuộc và trả giao diện: `const Tabs = ((nen, phien) => { …; return { mo, dong, chon } })(Nen, Phien);`. Cuối tệp: `if (typeof module === 'object') module.exports = …` để `node:test` nạp riêng từng module.
3. **Định dạng tự động.** Biome (một tệp chạy, không `node_modules`) hoặc Prettier ghim phiên bản trong `tools/`, chạy ở `make fmt` và kiểm ở `make check` (`--check`). Chỉ là công cụ của người làm; app không cần.
4. **Chứng minh không đổi hành vi lúc định dạng và tách.** Bước định dạng: `esbuild --minify-whitespace` của trước và sau phải trùng byte (định dạng chỉ đổi khoảng trắng). Bước tách: tệp ghép ra phải trùng byte với `trang.js` trước tách (như AC-115 đã làm, 61 798 byte), rồi mới định dạng.
5. **Test theo hành vi.** Mỗi kiểm `"…" in C.PAGE_SSH` thay bằng một trong:
   - test `node:test` nạp đúng module với DOM giả tối thiểu và gọi hàm (như `phim.test.cjs`, `cay.test.cjs`);
   - e2e trên Mac (Chrome qua CDP, WKWebView qua `tests/wk_lai.swift`) cho cái cần DOM thật: cuộn vào tầm nhìn (AC-31), xem trước sandbox (AC-34).
   Đổi từng kiểm một, mỗi kiểm giữ mã đơn vị, và **trước khi xoá kiểm dò chuỗi, phải thấy test mới đỏ khi đảo hành vi** (đột biến tay, ghi vào commit).
6. Luật mới của Shield (`P-FIT-J-DO` mở rộng): kiểm mới không được là `"…" in <PAGE>`.

### Rủi ro
- Tách module đụng nhánh đang sửa `ssh/trang.js` (FR-61 đến FR-69). Làm sau khi các bước 1–3 của PRD giao diện SSH đã gộp, hoặc giữa hai bước.
- DOM giả lệch DOM thật: chỉ dùng cho logic, cái gì phụ thuộc layout thì để e2e.

### Đơn vị bị chạm
Mọi đơn vị có phép đo trong `tests/ssh_luu.py`, `tests/ssh_cay.py` dò chuỗi: AC-24, AC-26, AC-31, AC-32, AC-33, AC-34, AC-35, AC-36, AC-39 đến AC-46, AC-57, AC-77 đến AC-79, AC-95, AC-109, AC-115 đến AC-120. `receipt_cmd` đổi theo test mới, mã giữ nguyên.
