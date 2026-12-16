# Thử tay, cổng, thư mục thử

- 2026-12-15 shield check: `python3 ../factory-agent/shield/core/shield.py --root . check` (>2 phút, chạy nền). Bước thiếu: `python3 .sas-jig/sword/sj_dau.py AC-n`.
- 2026-12-15 [AC-654] Cầu chỉ-đọc trên .203: script nạp cau.server.Handler (không cau.main), do_POST/PUT/DELETE → 403, ThreadingHTTPServer cổng 8655.
- 2026-12-15 [AC-654] Cầu chỉ-đọc: HOME + CAU_* tệp trạng thái vào scratchpad, PYTHONDONTWRITEBYTECODE=1. Khuôn: docs/prds/prd-jig-theme-storm-2026-12-15/qa/ac-654.md.
- 2026-12-01 Mở màn: `http://127.0.0.1:<cổng>/#<man>` + `napKhung('<man>')`; tên cho, jenkins, git, argo, secret, ssh, api, cai-dat, thêm /ssh/tach.
- 2026-12-01 Shell gọi POST /setup/kiem-het khi mở: cầu chỉ-đọc chặn route này. Viewport 1280×800 → #view trong iframe cao 752 (SSH 800).
- 2026-12-15 Chromium .203: uv playwright 1.58 đòi chromium-1208 (không có) → launch(executable_path=~/.cache/ms-playwright/chromium_headless_shell-1259/*/chrome-headless-shell).
- 2026-12-15 Chromium .203: TMPDIR=/dev/shm/…, bọc systemd-run --user --scope; PIL qua `uv run --with pillow`.
- 2026-12-15 Thử CSS không cần cầu: ghép "@layer ui, man, theme;"+midnight.css+frost.css+ui.css+khối <style> thứ hai của shell.html thành tệp tĩnh, so HEAD với WT.
- 2026-12-15 [AC-654] So ảnh 0 px: chèn `animation:none;transition:none` vào MỌI frame (p.frames), không thì iframe lệch pha ~700 px.
- 2026-12-15 [AC-654] Chụp Frost₁/X/Frost₂ đo nhiễu (Argo «Read hh:mm», Git số đếm trễ <8 s). Frost so Storm phải tắt tuyết (snow:false).
- 2026-12-15 [AC-660] So ảnh với mốc: `git worktree add --detach <scratch>/moc <sha>`, hai cầu chỉ-đọc 8655 (HEAD) / 8657 (mốc), chụp mốc₁/HEAD/mốc₂.
- 2026-12-01 Đường Mac: rsync sang ~/jig-lam-vo/<việc>; cầu thử CAU_PORT 8621/8622; ssh nền dùng `bash -s` và `</dev/null` (zsh không tách từ).
- 2026-12-02 e2e trên Mac: ssh `CONG=84xx /bin/bash tests/e2e_thu.sh tests/e2e_<…>_wk.sh </dev/null`; do-1-1-mac dùng CONG riêng ≥8571 khi màn khác cũng đo.
- 2026-12-01 Playwright từ .203 nối CDP 9224 của Mac: `uv run --no-project --with playwright` (connect, không launch).
- 2026-12-16 [AC-683] shield check: phải `env -u` đủ GITLAB_LOGIN_TOKEN, _SLOT, _EXPIRES (thiếu SLOT/EXPIRES thì AC-644 đỏ giả); chạy nền, ~15 phút, đừng bọc timeout 580.
