---
name: fork
description: Bản --fork (jig-fork.app): dữ liệu tách, cách dựng lại, bẫy
metadata:
  type: project
---
- 2026-12-11 [AC-464] Fork tách: ~/.config/jig-fork, App Support/jig-fork (du-an.json ở devops/), Logs/jig-fork.*, Keychain vn.jig.fork, bundle id vn.jig.fork.
- 2026-12-11 Còn chung theo thiết kế: ~/.ssh/config, ~/.aws (sso cache), cổng callback Argo SSO 8085, đọc cookie Chrome.
- 2026-12-11 tmux fork KHÔNG chung Jig thật: TMUX_TMPDIR riêng; trên Host tiền tố jig-<may-id> khác. Kiểm bằng `lsof -p <pid tmux> | grep unix`.
- 2026-12-11 Fork cài tay ở ~/Applications/jig-fork.app (--cai chép vào /Applications). Số hiện = VERSION, hoặc đặt JIG_PHIEN_BAN.
- 2026-12-11 Dựng lại khi fork đang chạy: mv bản cũ ra, mv build/jig-fork.app vào, lsregister -f; người dùng Cmd+Q rồi mở lại.
- 2026-12-11 Cầu fork cũ đọc tệp trang theo đường → trước khi thoát có thể nạp JS mới lẫn Python cũ.
- 2026-12-11 Trước khi thay: `git diff --name-only <cũ>..HEAD | grep -v test`, rồi grep environ|.config|Library|HOME tìm đường cứng mới.
- 2026-12-11 [AC-464] Rác sau đổi bundle id: ~/Library/{WebKit,Caches,HTTPStorages}/vn.classforme.jig.fork, Preferences plist, Keychain cũ.
- 2026-12-11 Setup chỉ có Import jig-org.json, không Export: fork phải nhập lại token.
- 2026-12-13 [AC-422] du-an.json chỉ lọc PROD lúc đọc, không migrate; ghi khi người dùng đổi Project.
