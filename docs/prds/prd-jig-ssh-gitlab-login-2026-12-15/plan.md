# Plan — Tự đăng nhập GitLab khi mở tab SSH · 2026-12-15

Đầu vào: `prd.md`, `xet/jig-svc-ssh.md`. Chủ duy nhất **jig-svc-ssh**, nên tuần tự (cùng tệp host_tmux.py / sh.js). Worktree `~/projects/phuonglh/jig-app-gitlab-login`, nhánh `feat/ssh-gitlab-login` (từ origin/main d5c892d).

## Hợp đồng trong màn (chốt sớm ở AC-642, các AC sau dùng lại)
| Mã | Hợp đồng |
|---|---|
| C-G1 | Lệnh giả/thật: `CAU_GITLAB_LOGIN_LENH` (đường tuyệt đối) thay `gitlab-login`, như `CAU_CLAUDE_LENH` (host_tmux.py:108) |
| C-G2 | Mốc OSC 2 trong pha login: `jig:gl-bat-dau`, `jig:gl-ma:<hex uri>:<hex user_code>:<expires_in>`, `jig:gl-xong`, `jig:gl-loi`; chỉ nhận giữa `gl-bat-dau` và mốc `shell`/`tmux` (pty) |
| C-G3 | Biến mang theo phiên: `GITLAB_LOGIN_*`, `GIT_CONFIG_*` (theo nguon/gitlab-login-mo-ta.md §6) — danh sách tên trong `update-environment` đặt `-t <phiên>` |
| C-G4 | Route trong man/ssh/cau: `POST /ssh/gitlab-mo` (mở URL sau khi kiểm origin), công tắc theo Host (đọc/ghi `gitlab-login.json`), «Sign in again» qua FR-90 `chay` |
| C-G5 | Nhật ký cầu: `SSH-GITLAB-<VIEC> host ok|loi`, không bao giờ có token |

## Bảng việc
| Thứ tự | AC | Cỡ | Phụ thuộc | Tệp:dòng (XÉT) | Test | e2e |
|---|---|---|---|---|---|---|
| 1 | AC-641 | S | — | workspace.py:19-21 (tệp JSON cạnh cong-luu.json), __init__.py route, sh.js:419-430 termMenu + menu Host | test py công tắc + cjs menu | — |
| 2 | AC-642 | M | 641 | host_tmux.py:64-97 (pha login trong /bin/sh bọc ngoài, mượn token D-G3, update-environment -t), :55-61 prefix | test script Host với tmux giả + gitlab-login giả (đếm lần gọi, ngưỡng 10 phút, Ctrl+C, không có lệnh) | AC-649 |
| 3 | AC-645 | S | 642 | pty (móc mốc gl), sh.js nút, __init__.py `/ssh/gitlab-mo` (lối argo_sso.py:105) | cjs lọc origin 6 ca; py route /usr/bin/open giả | AC-649 |
| 4 | AC-644 | M | 642 | host_tmux.py:88-93 nhánh claude; mac_tmux.py:227-273 (đường không tmux, bỏ «hết giờ vẫn gõ» khi BẬT); AC-639 Skip Permissions | test thứ tự export trước JIG-CLAUDE-GIA; giả thoát 1 | AC-649 |
| 5 | AC-643 | M | 642, 645 | host_tmux.py:83-85, 183-207 (nhận lại), sh.js chỉ báo + nút, FR-90 `chay` | test EXPIRES quá khứ/còn hạn; bấm khi pane bận không gõ | AC-649 |
| 6 | AC-647 | M | 642 | sessions.py:135 (End on Host), :148 (ssh_close), mac_tmux.py:322-330, sh.js:393/403/412 | test logout trước kill, Detach không logout, ✕ không cuối không logout, Host im | AC-649 |
| 7 | AC-648 | S | 642 | host_tmux.py:37-61, __init__.py:69, build-app.sh:83 (chỉ đọc) | test đổi Workspace không đổi tên; prefix fork khác | — |
| 8 | AC-646 | S | 642–647 | toàn luồng | test grep token giả trong argv (tmux/giả ghi argv), tệp `$CAU_SSH_DK`, nhật ký, /ssh/trang-thai; keychain.py không gọi | AC-649 |
| 9 | AC-649 | M | tất cả | man/ssh/tests/e2e_gitlab_login.sh (export CAU_GITLAB_LOGIN_LENH trước e2e_thu.sh, không sửa e2e_thu.sh) | — | chính nó; đột biến bỏ mượn → đỏ |

Đường găng: 641 → 642 → 645 → 644 → 643 → 647 → 648 → 646 → 649 (một chủ, tuần tự).

## Đăng ký đơn vị
Khai từng AC vào `.shield/units.toml` lúc giao LÀM (không khai trước), `chu = "jig-svc-ssh"`.

## Ràng buộc mọi phiên LÀM
- Chạy trong worktree `~/projects/phuonglh/jig-app-gitlab-login`; không đổi nhánh ở `~/projects/phuonglh/jig-app`.
- Không chạy `gitlab-login login` thật; chỉ gitlab-login giả bám `nguon/gitlab-login-mo-ta.md`.
- Không `set-environment -g` / `-g update-environment`; token không argv/đĩa/nhật ký/trạng thái; không đọc Keychain để đẩy lên Host.
- Không push, không merge main. Commit `git -c user.name="Hoàng Phương" -c user.email=77042020+hphuong219@users.noreply.github.com`.

## Authority thử thật (jig-fork trên Host dùng chung)
Mở tab 1 (login, nút Open GitLab sign-in), tab 2 (không hỏi lại), tab Claude (claude chỉ chạy sau login, git hoạt động), Detach rồi mở lại, End on Host (token bị thu hồi: `gitlab-login status` ở shell khác báo hết hạn sau khi revoke).

## Vòng 2 (2026-12-15) — bỏ tự đăng nhập, thay bằng nút
Một chủ: jig-svc-ssh. Chạy tuần tự (chung host_tmux.py, mac_tmux.py, sh.js, ssh_gitlab_login.py).
| Thứ tự | AC | Cỡ | Sau | Chỗ sửa (XÉT vòng 2) | Test |
|---|---|---|---|---|---|
| 1 | AC-674 | S | — | host_tmux.py:52-58, :96-97 (GITLAB_CODE_AWK, h() giữ dòng uric), sh.js:384-387; kiểm origin workspace.py:324-332, sh-lib.js:201-204 | ssh_gitlab_login.py AC-674 (uric đúng/lệch mã/evil/không có) |
| 2 | AC-672 | M | 674 | host_tmux.py:198,204 (bỏ k khi mở tab, giữ b), :168-171 công tắc, :176-184,207-216 W/Q/CLAUDE_NOT_STARTED; workspace.py:296-319; sh.js:267,271-278,484; mac_tmux.py:272,288-326 | ssh_gitlab_login.py AC-672; ssh_claude_nguy.py về khuôn AC-639; sửa nhóm AC-641/642/644 |
| 3 | AC-673 | M | 672 | sh.js:389-408 (nút), mac_tmux.py:350-376,402 (bấm → FR-90 → chạy lại lệnh tab có pha login + respawn) | ssh_gitlab_login.py AC-673 (gộp ca AC-643); AC-647 với token từ nút |
| 4 | AC-675 | M | 673 | man/ssh/tests/e2e_gitlab_login.sh | chính nó; đột biến tự login / bỏ mượn → đỏ |
Đường găng: 674 → 672 → 673 → 675. Mỗi AC phải xanh `env -u CLAUDECODE make test-man MAN=ssh` với dash VÀ bash 3.2 (`~/.local/opt/bash32`) trước khi commit.
Stack vòng 2: không đổi (`stack.md`).
