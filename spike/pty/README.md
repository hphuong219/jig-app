# Spike: terminal bằng PTY + WebSocket + xterm.js, không ttyd

Chứng minh ADR-1 trong `docs/prds/prd-jig-terminal-pty-2026-11-17/adr.md`. Kết quả số ở PRD cùng thư mục, mục 9.

Trạng thái 17/11: phần không trình duyệt đã đo trên .203 (đạt); phần WKWebView/Chrome đo trên Mac tối 17/11 (đạt), số ở PRD mục 9.

**Không phải mã của app.** Không import vào cầu, không vào `build-app.sh`, không ai gọi tới. Xong phase thì xoá hoặc để làm mẫu.

| Tệp | Việc |
|---|---|
| `server.py` | Python stdlib: `http.server` + WebSocket RFC 6455 viết tay + `os.forkpty`. Kiểm Host, Origin, cookie HttpOnly. Chế độ `tmux` (phiên nhóm mỗi khung), `raw` (zsh trần), `long` (lệnh n byte vào tmux) |
| `index.html`, `term.js` | Trang nhiều xterm.js trong cùng tài liệu, mỗi cái một WebSocket; áp lực ngược 1 MB / 128 KB |
| `do.js` | Bộ đo chèn vào trang: độ trễ phím → vọng, `cat` lớn, chuỗi sự kiện bộ gõ. Chạy được cả trên trang ttyd (`window.term`) để so |
| `wk.swift` | Bộ lái WKWebView thật tối thiểu (khuôn `tests/wk_lai.swift`) |
| `dan.cjs` | Đo riêng dán một dòng 10 000 byte qua Chrome (bước 9 của `run.cjs` chạy ngay sau `cat` 5 MB nên ghi `null`) |
| `run.cjs` | Driver: `node run.cjs wk` hoặc `node run.cjs chrome` (Chrome của Mac qua CDP 9222, context riêng, đóng khi xong) |
| `khach.py`, `khach_chay.sh` | Đo không cần trình duyệt: client WebSocket viết tay đóng vai trang (chặn, dán 10 KB, lệnh dài, hai khung, đổi cỡ, độ trễ, `cat` 5 MB, áp lực ngược). Chạy được trên .203: `SPIKE_DIR=/tmp/jigS SPIKE_TMUX=$(command -v tmux) SPIKE_SHELL="/bin/bash --norc --noprofile" bash khach_chay.sh 18341` (SPIKE_DIR phải ngắn: đường socket tmux tối đa 108 ký tự) |
| `chay.sh` | Dựng tmux riêng `TMUX_TMPDIR=/tmp/jigS`, tệp 5 MB, server :8341, ttyd so sánh :8342 và :8343, chạy cả hai driver, dọn tiến trình |
| `vendor/` | `@xterm/xterm` 6.0.0 (`xterm.js`, `xterm.css`) và `@xterm/addon-fit` 0.11.0, MIT, giấy phép ở `LICENSE-*` |

## Chạy (trên Mac)
```
rsync -a spike/pty/ mac:/tmp/jigS/src/
ssh mac 'cd /tmp/jigS && swiftc -parse-as-library -swift-version 5 -framework Cocoa -framework WebKit src/wk.swift -o wk && bash src/chay.sh'
# kết quả: /tmp/jigS/kq-wk.json, kq-chrome.json, rss.txt
ssh mac 'rm -rf /tmp/jigS'
```
Không đụng cầu thật 8301, cổng 8303–8308, `~/cfm-devops-console`, `/Applications/Jig.app`. Không ssh tới Host thật: terminal là zsh của Mac.

## xterm.js vendor
Homebrew `ttyd` 1.7.7 nhúng xterm.js vào chính tệp chạy, không có tệp `.js` dùng lại được, nên phải vendor. Tải bằng `npm pack` từ npm registry ngày 17/11/2026:

| Gói | Phiên bản | Phát hành | sha256 tarball |
|---|---|---|---|
| `@xterm/xterm` | 6.0.0 | 22/12/2025 | `908e66e04af6c8dc6b00dd3b54de088e2e81e5ed866284fd6c2fb3c2d1c7a3f6` |
| `@xterm/addon-fit` | 0.11.0 | | `26003b4517a132b64e4ff228fd88a5fda3fff5e606c76093f6dcff772e9ecec0` |

Chỉ chép `lib/xterm.js`, `css/xterm.css`, `lib/addon-fit.js` và `LICENSE`; dòng `sourceMappingURL` còn trong tệp nhưng không kèm `.map` (trình duyệt chỉ báo 404 ở công cụ dev).
