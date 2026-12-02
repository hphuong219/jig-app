# Jig 2.0.1, bản vá sau 2.0.0 Midnight (1/12/2026)

Nhánh `jig-2.0.1` (worktree `factory-agent-jig-sua`), gốc `1b8ac09` (2.0.0 gộp vào v2). Commit phát hành: `400ba20` («: phát hành Jig 2.0.1»).
Chưa push, chưa PR, chưa chạy `phat-hanh.sh` (chờ người dùng ký).

## Lỗi người dùng báo trên 2.0.0 và đơn vị

| Lỗi | Đơn vị | Commit |
|---|---|---|
| Argo không thấy bảng app: icon callout phình 1136 px đẩy bảng xuống | AC-314 | 0b5ea43 |
| Icon trong nút Sign in to Argo to 40 px | AC-315 | 0b5ea43 |
| Waiting (và các màn trong iframe) không cuộn được | AC-316 | 0b5ea43 |
| Secrets thiếu env khi Setup chưa gán profile AWS; Sign in, locate, Push | AC-317 (D-76 S1–S6, test mang nhãn `D-76`) | 2d1a9ac, 1676530, fcf2192, 1e69252, 2c86647, f015cca, efeb9d7 |
| Setup: hộp Profiles… dẫn sang Workspaces › AWS environment per env | AC-304 | cf35f6d |
| SSH Preview .md không giãn hết bề ngang | AC-188 | d4fb2cc |
| `tests/ssh_giu.py` đỏ trên Mac (/var và /private/var) | AC-114 | cc16214 |

Kèm theo: cập nhật bản cài SAS-Jig (b595fec), khai đơn vị (f6f8ab5), trí nhớ chủ màn (7cb433c).
Ô đếm của Argo không có commit riêng. Phải đo trên app với Argo thật.

## Kiểm tra đã chạy và chưa chạy

- **Theo yêu cầu người dùng, chưa chạy đủ check và e2e của bản này.**
- Shield check trên .203: xanh trên cây trước cf35f6d (AC-304) và trước khi bump VERSION. Sau đó chưa chạy lại.
- Trên Mac (bản sao sạch, trước cf35f6d):
  - `make check`: chỉ đỏ AC-170 `tests/do_may.py`. Đây là lỗi test đã biết, có từ 1.x (`sys.executable` của Homebrew; `install_aws` gọi pip thật), không phải lỗi app.
  - `make ranh-gioi`, `make kiem-mau`, `make loi-ranh-gioi`: xanh.
  - `make loi-jenkins-argo`: bị dừng giữa chừng, chưa có kết quả.
- Thư mục dựng `~/cfm-devops-console` trên Mac có test cũ chỉ nằm trên Mac (`tests/ws_setup*.test.cjs`, `argo_*.test.cjs`…). Chúng làm `make ranh-gioi` đỏ ở thư mục đó, không vào app.
- E2E trên Mac (`*_wk.sh`, `*_wk_mac.sh`, `e2e_capnhat.sh`): chưa chạy.

## Cổng phát hành (`sj_dau.py phat-hanh --tu 1b8ac09 --khong-chay`)

Cổng **chưa mở**. Còn thiếu:
- **giao:** chưa có biên bản giao cho bản đã cài.
- **xanh, check:** mọi đơn vị còn thiếu vì không chạy test. Cần chạy receipt và `shield.py check` trên cây cuối.
- **e2e:** AC-114 cần `e2e_chep_mac.sh`; AC-293 cũng thiếu e2e.
- **ky:** người dùng chưa chạy thật AC-114, AC-188, AC-314, AC-315, AC-316, AC-317.
- **prd:** P-J-RSYNC-1, P-FIT-J-DO, P-FIT-J-JS, P-JG-HAI-1 chưa nối PRD. Chúng bị kéo vào cổng vì commit cài SAS-Jig nhắc mã của chúng.
- AC-304 có scope `man/setup/` (không có glob) nên cổng coi là «không chạm giao diện». Vẫn nên đo tay.

## Đường lùi

Lùi bằng DMG 2.0.0 (`~/Downloads/Jig-2.0.0.dmg`), vì Sparkle không hạ bản. Bản này không đổi định dạng dữ liệu: không chạm `jig_move.py`, `jig_cfg.py`.
