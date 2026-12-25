# Tự kiểm, thử tay, chụp ảnh

## Tự kiểm trước bàn giao (chỉ chạy; ghi kết quả lượt đầu, kể cả đỏ)
- 2026-12-23 Luôn chạy: `make check-tinh`, `tests/bat_bien.py`, `tests/ranh_gioi.py`, `tests/luong_cau.py`; chạm cầu thì thêm `tests/pham_vi.py`. ⟨đọc CLAUDE.md⟩
- 2026-12-23 Sửa du_an.py hay cau/project.py thì bắt buộc có pham_vi.py: sai ở đó là lệnh ghi đi nhầm Project.
- 2026-12-15 Sửa shell.html: `node --test $(rg -l "shell\.html" tests/*.cjs)`, thêm `python3 tests/kiem_mau.py` và `tests/kiem_icon.py`.
- 2026-12-23 Sửa ui/jig.js: mọi màn dùng nó, nên tra thêm test của màn theo `scope` trong .shield/units.toml.
- 2026-12-23 Bản đồ test của QC chưa có dòng nào cho khung: dùng `scope`, không kết luận là không có test. ⟨đọc ban-do-test.md, 40 dòng đầu⟩
- 2026-12-24 Nháp để ở `../../jig-nhap/vo/` (tính từ gốc repo), TMPDIR cũng trỏ vào đó; không để gì của Jig ở /tmp hay ~/.cache. Xoá bằng đường dẫn viết đủ.

## Chụp và thử tay
- 2026-12-15 Chromium trên máy Linux: `uv run -q --no-project --with playwright python -I x.py`, executable_path trỏ chromium_headless_shell-1259. ⟨bản 1259 còn⟩
- 2026-12-15 [AC-654] Cầu chỉ-đọc: khuôn ở docs/prds/prd-jig-theme-storm-2026-12-15/qa/ac-654.md (POST/PUT/DELETE trả 403, cổng 8655).
- 2026-12-15 [AC-654] Cầu chỉ-đọc: HOME và CAU_* trỏ vào thư mục nháp, PYTHONDONTWRITEBYTECODE=1. Shell tự gọi POST /setup/kiem-het khi mở. [?]
- 2026-12-01 Mở màn: `http://127.0.0.1:<cổng>/#<man>` + `napKhung('<man>')`; tên: cho, jenkins, git, argo, secret, ssh, api, cai-dat.
- 2026-12-15 [AC-668] Thử hình không cần cầu: khuôn ac-668-qa.py đến ac-680-qa.py trong qa/ của PRD frost-tuyet-dong-2026-12-15.
- 2026-12-15 [AC-677] iframe file:// khác origin: dùng srcdoc; srcdoc cần color-scheme:dark, không thì nền trắng đục.
- 2026-12-15 [AC-654] So ảnh 0 px: chèn `animation:none;transition:none` vào MỌI frame; chụp mốc, bản mới, mốc để biết nhiễu.
- 2026-12-15 [AC-654] Nhiễu đã biết: Argo «Read hh:mm», Git số đếm về trễ dưới 8 s. So Frost với Storm thì tắt tuyết.
- 2026-12-15 [AC-660] So với bản cũ: `git worktree add --detach <nháp>/moc <sha>`, hai cầu chỉ-đọc hai cổng; xong thì gỡ worktree.
