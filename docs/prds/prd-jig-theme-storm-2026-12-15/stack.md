# Stack — Theme Storm · 2026-12-15

**Không đổi stack.** Theo `docs/stack.md`.

- Mưa: CSS thuần (pseudo-element, `box-shadow`, `@keyframes` chỉ transform) trong `ui/theme/storm.css`.
- Sét: SVG nội tuyến + JS thuần trong `shell.html`; không thư viện, không âm thanh.
- CSP giữ nguyên; không chạm lõi cầu (`cau/pages.py` tự nhận `ui/theme/storm.css` theo tên tệp).
- Test: `node --test` (tests/dom_gia.cjs, mock timers) và Python có sẵn; kiểm mắt bằng Chromium đã có trong `~/.cache/ms-playwright` trên .203 (không `playwright install`).

Chủ đề nghị: jig-svc-vo, jig-svc-setup (XÉT vòng 2) — cả hai «không cần stack mới».
