# Stack của Jig

> **NHÁP, ngày 1/12/2026.** Tôi dựng bản này từ mã ở commit 71dca3f8. Authority chưa duyệt.
> Mỗi dòng trong bảng ghi rõ bằng chứng (tệp nào). Có dòng sai thì sửa ở đây.

Mọi PRD đều đối chiếu với tệp này. Một yêu cầu cần ra ngoài bảng (thư viện mới, ngôn ngữ mới, công cụ dựng mới, nâng phiên bản lớn) thì phải ghi vào `stack.md` của thư mục PRD đó, và cần Authority duyệt (cổng Q2).

| Lớp | Đang dùng | Bằng chứng |
|---|---|---|
| App | Swift 5, Cocoa và WebKit (WKWebView), arm64, macOS ≥ 13. Sparkle để cập nhật, SQLite, LocalAuthentication (Touch ID). Từ 2.2.2 ký bằng chứng chỉ tự ký cố định «Jig Release Signing» (codesign, keychain riêng jig-ky), không notarize, không hardened runtime; fork và `--kiem` ký ad-hoc | `build-app.sh` (lệnh swiftc, codesign), `app/main.swift`, `phat-hanh.sh` |
| Cầu | Python 3, chỉ thư viện chuẩn (`http.server`), chạy trên Mac ngoài Docker | `devops_cau.py`, `cau/`; `do_may.py`, `to_chuc.py` ghi rõ «chỉ thư viện chuẩn» |
| Skill đóng vào app | Python. `aws-sm` dùng boto3 | `bo-skill/` |
| Trang | HTML, CSS và JS thuần, không framework. Cầu ghép mã nội tuyến lúc khởi động vì CSP chỉ cho nội tuyến | `cau/pages.py`, `ui/token.css` |
| Terminal | xterm.js vendored, ttyd, tmux, PTY | `man/ssh/trang/vendor/`, `man/ssh/cau/` |
| Trình đọc tệp SSH | CodeMirror 6 và marked, đóng gói bằng esbuild ra `ssh_cm.js`. Đây là chỗ duy nhất có npm, và chỉ dựng trên Mac | `ssh_cm/package.json` |
| Bí mật | Keychain của macOS (dịch vụ `vn.classforme.jig`), không để trong tệp | `keychain.py` |
| Kiểm | `make check`: `node --check`, Biome (bản ghim qua `tools/cong-cu.sh`), test Python và `node --test`. e2e chạy trên Mac qua `.sas-jig/shield/mac.py` | `Makefile`, `tests/` |

## Luật
- Trang không thêm framework hay bước dựng. Thư viện ngoài thì vendor vào repo, kèm LICENSE.
- Cầu không thêm gói pip. Skill trong `bo-skill/` thì theo phụ thuộc mà skill đó đang có.
- Thêm phụ thuộc npm vào `ssh_cm` thì phải ghim phiên bản đúng, và dựng lại `ssh_cm.js` trên Mac.
