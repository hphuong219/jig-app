# XÉT jig-svc-ssh — tech-debt R-6 (biến của app lọt vào env tiến trình SSH)

Ngày 2026-12-22. Chỉ đọc mã, chưa sửa.

## Kết luận: R-6 còn đúng, nhưng phạm vi hẹp hơn và rộng hơn review lõi nói

**Còn đúng.** `man/ssh/cau/pty.py:206-209` `child_env()` = `{**os.environ, "TERM": ...}` bỏ mỗi `TMUX`. Hàm này dùng ở `pty.py:215` (forkpty, tiến trình `tmux new-session -t` của khung xem) và `pty.py:467` (`tmux new-session -d -s <phiên gốc>` — **lệnh khởi động server tmux `-L fa-cau`**). Không có chỗ nào lọc biến của app.

**Một chỗ nữa review chưa nêu:** `man/ssh/cau/terminal.py:85` (đường lui `CAU_TERM=ttyd`) `Popen([ttyd, …, tmux new-session -A …])` không truyền `env=` → ttyd và server tmux nhận nguyên `os.environ` của cầu.

**Sửa lại một điểm của review:** "shell người dùng" ở đây KHÔNG phải shell tương tác. Pane trên Mac chạy `sh -c '… ssh … <host> …'` (`terminal.py:54-78`); shell người dùng gõ là shell trên Host, và ssh chỉ gửi biến theo `SendEnv` (mặc định macOS: `LANG LC_*`). Biến lọt vào các tiến trình phía Mac: vỏ `sh -c`, client `ssh` và mọi thứ nó gọi (`ProxyCommand`, `LocalCommand`, askpass — ví dụ `aws ssm start-session` là Python → ghi `.pyc` của aws-cli vào `~/Library/Caches/Jig/pyc/<số bản>`), `run-shell` của bộ hẹn (`mac_tmux.timer_command`), và mọi `new-window`/`respawn-pane` sau đó (`mac_tmux.py:272,357`, `workspace.py:149`, `sessions.py:118`) vì pane mới lấy env **toàn cục của server**, chụp lúc server khởi động. Người dùng có `SendEnv *`/`SendEnv PYTHON*` trong `~/.ssh/config` thì biến tới cả Host.

## Biến của app có trong `os.environ` của cầu (đều lọt)
| Biến | Ai đặt | Ghi chú |
|---|---|---|
| `PYTHONPYCACHEPREFIX` | `app/main.swift:1575` | trỏ cache pyc của Jig |
| `JIG_SO` | `app/main.swift:1576` | số bản app |
| `DEVOPS_TOOL_HOME` | `jig_cfg.py:46` | luôn đặt; nếu người dùng tự đặt (`SELF_SET`, `jig_cfg.py:26`) thì là biến của người dùng, phải giữ |
| `JIG_SKILLS` | `jig_cfg.py:48` | chỉ đặt khi không `SELF_SET` |
| `CAU_*`, `JIG_*` khác | chỉ khi môi trường khởi động có (test, `kiem-env.txt` `main.swift:21`) | không phải app đặt khi chạy thật → không lọc (lọc sẽ phá test đang dựa vào `CAU_SSH_CONFIG`…, và nếu người dùng tự đặt thì là của họ) |

**Không lọt token:** `keychain.export_env()` (`keychain.py:265-282`), `to_chuc.export_env`, `argo_token.scope`, `jenkins_cfm.pin` chỉ chạy trong tiến trình con skill, cầu không gọi (docstring `to_chuc.py:~294`, grep `export_env()` trong `devops_cau.py`, `cau/`, `man/*/cau` trống). Không cần lọc token ở SSH.

`PYTHONDONTWRITEBYTECODE`: cầu không bao giờ có (`main.swift:1574` gỡ). Vế này trong AC của lõi là rỗng (không falsifier được). Hệ quả ngược: người dùng tự đặt `PYTHONDONTWRITEBYTECODE=1` thì pane SSH mất biến đó — SSH không khôi phục được nếu lõi không truyền giá trị gốc (vd `JIG_GOC_PYTHONDONTWRITEBYTECODE`). Đề nghị: bỏ vế này, ghi là giới hạn đã biết (không đáng đổi lõi).

Chỗ khác của SSH dựng env con nhưng không đáng lọc: `copy_paste.py:67` (pbcopy), `remote_run.py:51`, `finder.py:65`, `files.py:172,223`, `ports.py:30,40`, `network.py`, `sessions.py:124,183` — ssh/tiện ích không tương tác, kế thừa `os.environ` ngầm. Ssh không tương tác vẫn gọi `ProxyCommand` của người dùng → cùng hệ quả pyc. Nếu muốn trọn thì cho `remote_run.ssh_commands` dùng chung env sạch; đề xuất gom vào cùng AC chỉ ở 2 chỗ `ssh` chạy nhiều (remote_run, finder/files) — hoặc để ngoài phạm vi (cỡ vẫn S).

## AC đề xuất

**AC-R6 (jig-svc-ssh).** Tiến trình SSH phía Mac do cầu sinh (server tmux `-L fa-cau` khi cầu khởi động nó, PTY khung xem, ttyd ở đường lui) không mang `PYTHONPYCACHEPREFIX`, `JIG_SO`, `JIG_SKILLS`, và `DEVOPS_TOOL_HOME` khi cầu tự đặt; giữ nguyên mọi biến khác (`PATH`, `LANG`, `HOME`, `SSH_AUTH_SOCK`, `DEVOPS_TOOL_HOME` người dùng tự đặt), vẫn đặt `TERM=xterm-256color`, vẫn bỏ `TMUX`.

Falsifier (bất kỳ cái nào đúng là hỏng):
1. Cầu chạy với `PYTHONPYCACHEPREFIX=/x JIG_SO=9.9.9`, không có server tmux `fa-cau`; mở tab Host → `tmux -L fa-cau show-environment -g PYTHONPYCACHEPREFIX` in `PYTHONPYCACHEPREFIX=/x` (mong: `-PYTHONPYCACHEPREFIX` hoặc báo không có), tương tự `JIG_SO`.
2. Như 1 nhưng `CAU_TERM=ttyd` → cùng kết quả hỏng.
3. Mở tab thứ hai / Reconnect (new-window, respawn-pane) → `ps eww` của `ssh` trong pane có `PYTHONPYCACHEPREFIX=`.
4. `show-environment -g` mất `PATH`, `LANG` hay `SSH_AUTH_SOCK`, hoặc `TERM` khác `xterm-256color` → hỏng (lọc quá tay).
5. Người dùng tự đặt `DEVOPS_TOOL_HOME=/y` trước khi mở app → pane không còn `DEVOPS_TOOL_HOME=/y` → hỏng.
6. Đột biến: xoá dòng lọc trong helper → falsifier 1 phải đỏ.

Ca biên phải giữ:
- **Server tmux đã chạy từ bản cũ** (cầu khởi động lại/app cập nhật, phiên giữ qua D-…): env toàn cục đã chụp, sửa `child_env` không gỡ được. Đề xuất: sau khi chắc server sống (`start_session`, `pty.py:466`), chạy một lần `tmux -L fa-cau set-environment -gu PYTHONPYCACHEPREFIX ; set-environment -gu JIG_SO …` (chỉ khi giá trị trong server trùng giá trị của cầu, để không xoá biến người dùng). Pane mở sau đó sạch; pane đang sống giữ nguyên env cũ (chấp nhận, ghi là giới hạn). Falsifier 7: server dựng với env bẩn, rồi cầu mới mở tab → tab mới vẫn có `PYTHONPYCACHEPREFIX` → hỏng.
- Không đụng `update-environment` theo phiên của Host (`host_tmux.py:123-128`, D-G2) — đó là env trên Host, khác server Mac.

## Chỗ sẽ sửa (cho plan)
- `man/ssh/cau/terminal.py`: thêm helper `clean_env()` (đặt ở đây vì `pty.py:30` đã import `terminal`, tránh vòng import); danh sách tên app + điều kiện `jig_cfg.SELF_SET`.
- `man/ssh/cau/pty.py:206-209`: `child_env()` dùng helper.
- `man/ssh/cau/terminal.py:85`: thêm `env=`.
- `man/ssh/cau/pty.py:~470`: gỡ biến khỏi env toàn cục của server đã có (ca biên trên).
- Tuỳ chọn: `remote_run.py:51`, `finder.py:65`, `files.py:172,223` dùng cùng env.

## Cỡ, chạm
- **Cỡ S** (≈20 dòng ở `man/ssh/cau/`). Với ca biên server cũ vẫn S.
- **Chạm lõi: không** (lõi giữ cách đặt biến cho cầu; chỉ đọc `jig_cfg.SELF_SET`). Nếu muốn khôi phục `PYTHONDONTWRITEBYTECODE` của người dùng thì mới chạm lõi (`main.swift:1574`) — đề nghị không làm.
- **Chạm chủ khác:** QC dựng test (cần server tmux socket riêng trong `TMUX_TMPDIR` tạm, như `tests/ssh_go_lai.py`; `config.SSH_SOCK` là `fa-cau` nên test phải đổi socket). **Stack:** không.
