# Plan — Jig hai theme: Midnight (đen) + Frost (tuyết) · 2026-12-14

Đầu vào: `yeu-cau.md` (lời Authority, Q1–Q2 đã chốt), `xet/vo-loi.md`, `xet/man-a.md`, `xet/man-b.md`. Checklist kiểm lại: `checklist.md`.

## Quyết định (D-F*)
| Mã | Quyết định | Nguồn |
|---|---|---|
| D-F1 | Hai theme: `midnight` (nền đen trung tính, không ánh navy, **giữ** nhấn indigo `#7C8CFF`/tím) và `frost` (zinc đen như zip, nhấn trắng, `--on-accent` tối, trang trí stitch/snowbank/frost-veins, tuyết) | Authority Q1 |
| D-F2 | Tuyết ~40 hạt, rơi cả chiều cao vùng nội dung, 3 lớp xa/gần khác tốc độ, chỉ ở `frost`, công tắc «Snowfall» ở Setup (khoá `snow` trong `jig-giao-dien`), tắt khi reduced-motion hay Motion = Calm bằng `animation:none`/`content:none` (không dựa luật 1 ms của `ui.css:26`) | Authority Q2, bẫy ở xet/vo-loi §3 |
| D-F3 | Lớp tuyết đặt **một chỗ ở shell**, phủ trên vùng `#view` với `pointer-events:none`, độ mờ thấp; vẽ bằng pseudo-element + `box-shadow` (không thêm SVG tay, không thêm DOM ở midnight). ~~**Ẩn khi màn SSH đang hiện** (không rơi đè terminal)~~ — 2026-12-15 người dùng đảo (phương án B): ở SSH tuyết rơi ĐÈ terminal (shell.html `body[data-man=ssh] .fr-tuyet{z-index:2;pointer-events:none}`), Calm/Snowfall tắt/reduced-motion/Midnight vẫn không tuyết | lead (xet man-a Q5, man-b AC-F-SH4) |
| D-F4 | Màu mang nghĩa giữ nguyên ở cả hai theme: `--ok/--warn/--err/--info`, `--env-*` (SIT xanh dương), `--run` tím. Chỉ bỏ xanh trang trí (nền, viền, rail, gradient nền) | lead (Q2/Q3 của XÉT) |
| D-F5 | Font hệ thống như hiện tại, không đổi CSP/stack (không nạp Red Hat Display/Instrument Sans) | lead (T-L4 bỏ) |
| D-F6 | Setup › Appearance chỉ còn **2 thẻ**: Midnight («Pure black, indigo glow») và Frost («Obsidian winter, snowfall»); bỏ Daylight/Phosphor «Coming soon». Preview thẻ vẽ bằng token của chính theme đó | lead (vo-loi Q5) |
| D-F7 | Chuyển theme mượt: lớp tạm `html.jig-doi-theme` ở shell và mọi iframe bật `transition` màu/nền/viền/bóng ~360 ms rồi gỡ; không nạp lại iframe, không reset terminal/editor; reduced-motion thì đổi tức thì | xet/vo-loi §2 |
| D-F8 | Nút chính ở Frost: nền trắng, chữ `--on-accent` tối (như Jig hiện tại), không dùng tím của zip | lead (Q2/Q3 XÉT) |
| D-F9 | Đổi token Midnight: cập nhật hằng prototype trong test (`tests/ui_kiem.py` …) kèm mã lệch `M-K12` ghi trong `midnight.css`; không sửa thư mục prototype gốc | lead |

## Phân việc (làm song song sau nền tảng)
Đường găng: **W1 → (W2 ‖ W3 ‖ W4 ‖ W5 ‖ W6) → W7 QA**. Các nhóm không chung tệp.

| Việc | Vai | Tệp | AC |
|---|---|---|---|
| W1 Nền tảng theme | vo + lõi | `cau/pages.py`, `cau/server.py` (script đầu head), `cau/core.py`, `ui/theme/midnight.css`, `ui/theme/frost.css` (mới), `ui/jig.js` (`JIG.setTheme`), `ui/chung.js` (`gdSua`, :88), `ui/ui.css` (trang trí frost, `@layer`), `shell.html` (đọc theme lúc mở, lớp tuyết, ẩn ở SSH), `man/*/trang/*.html` chỉ dòng `data-theme`, trang 1.22 + `/ssh/tach`, `tests/ui_kiem.py`, `tests/khung_midnight.test.cjs`, `ui/README.md` | F-L1…F-L4, F-V1…F-V9 |
| W2 Waiting + Jenkins | cho, jenkins | `man/cho/trang/cho.css`, `man/jenkins/trang/jenkins.css` (+ test màn nếu cần) | F-CH*, F-JK* |
| W3 Git + Argo | git, argo | `man/git/trang/git.css`, `man/argo/trang/argo.css` | F-GL*, F-AG* |
| W4 Secrets + API | secret, api | `man/secret/trang/sm.css`, `man/api/trang/api.css` | F-SM*, F-AP* |
| W5 Setup | setup | `man/setup/trang/setup.{js,css}`, `man/setup/cau/midnight.py`, test setup, `tests/e2e_gd_wk.sh` | F-ST1…F-ST5 |
| W6 SSH | ssh | `man/ssh/trang/sh.css`, `sh.js`, `sh-term.js`, `tach/*`, `js/pty.js` | F-SH1…F-SH5 |
| W7 QA | lead | mock ở scratchpad, Playwright Chromium headless: mọi màn × 2 theme × animation, đổi theme khi đang chạy, `make check`/test liên quan | checklist §E |

Chi tiết AC và falsifier: xem `xet/*.md` (mã T-*, AC-F-*); bản gộp có ô đánh dấu ở `checklist.md`.

## Rủi ro
- Repo có thay đổi chưa commit của người khác ở `man/jenkins/trang/jenkins.{css,js}`, `man/argo/*`, `man/secret/*`: chỉ thêm khối luật frost, không động phần đang dở.
- Đo 1:1 (`tests/proto`) và test khoá chuỗi (`setup_proto`, `argo_midnight`, `jenkins_midnight`): đổi chữ/token cần mã miễn trừ.
- WKWebView trên Mac không thử được ở máy Linux này: QA bằng Chromium; phần cần Mac (CPU tuyết, app native) ghi rõ là chưa kiểm.
