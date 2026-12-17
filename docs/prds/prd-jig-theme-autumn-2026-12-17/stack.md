# Stack — Theme Autumn · 2026-12-17

**Không đổi stack.** Theo `docs/stack.md`.

- Lá rơi: 14 `<i>` vẽ bằng CSS (border-radius), `@keyframes` chỉ transform/opacity, trong `ui/theme/autumn.css`. Không SVG (kiem_icon cấm `<svg`/data:image).
- Lá đọng + công nhân: một canvas 2D `.au-dong` + JS thuần trong `shell.html`, rAF chỉ trong lượt quét — cùng khuôn tuyết đọng/lao công AC-676..680.
- Preview Setup: gradient CSS trong `setup.css` (không SVG data-URI), màu từ token `--au-*`.
- Không thư viện, không âm thanh, CSP giữ nguyên, không chạm lõi (`cau/pages.py:13` tự nhận `ui/theme/autumn.css`).
- Test: `node --test` (tests/dom_gia.cjs, mock timers), Python có sẵn; kiểm mắt Chromium đã có trong `~/.cache/ms-playwright` trên .203 (không `playwright install`).

Chủ đề nghị: jig-svc-vo, jig-svc-setup, jig-svc-ssh (XÉT 2026-12-17) — cả ba «không cần stack mới».
