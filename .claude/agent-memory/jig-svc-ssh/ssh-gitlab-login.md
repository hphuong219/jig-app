# gitlab-login trong phiên SSH (đang XÉT)
- 2026-12-15 [ssh-gitlab-login] Shell phiên Host do tmux server sinh (new-session -d không lệnh): không kế thừa env của sh ngoài.
- 2026-12-15 [ssh-gitlab-login] Đường đưa token vào không qua argv: -g update-environment. Attach từ client thiếu biến sẽ gỡ biến khỏi phiên.
- 2026-12-15 [ssh-gitlab-login] /proc/<pid>/environ chỉ giữ env lúc exec, export về sau không hiện: không mượn token từ đó được.
- 2026-12-15 [ssh-gitlab-login] OSC 2 trong tmux Host không tới Mac (set-titles off): mốc chỉ phát được ở sh ngoài, trước attach.
- 2026-12-15 [ssh-gitlab-login] Server `-L jig` chung mọi Mac cùng account (→ hop-dong.md): set-environment -g lộ token sang người khác.
