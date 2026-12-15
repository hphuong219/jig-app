---
name: fork
description: Bản --fork (jig-fork.app): dữ liệu tách, cách dựng lại, bẫy
metadata:
  type: project
---

- 2026-12-11 `build-app.sh --fork` tách đủ dữ liệu: ~/.config/jig-fork (cả ssh/may-id → tiền tố tmux trên Host khác, TMUX_TMPDIR riêng), Logs/jig-fork.*, Keychain service vn.jig.fork từ AC-464 (trước là vn.classforme.jig.fork; keychain.test_store trả None → Keychain thật, mục riêng). Còn chung theo thiết kế: ~/.ssh/config, ~/.aws (sso cache), cổng callback Argo SSO 8085, đọc cookie Chrome.
- 2026-12-11 Nhánh v2.2.0 (9b05708) VERSION vẫn 2.1.2 → fork hiện 2.1.2; muốn hiện 2.2.0 thì `JIG_PHIEN_BAN=2.2.0 ./build-app.sh --fork`. Fork cài tay ở ~/Applications/jig-fork.app (--cai sẽ chép vào /Applications/jig-fork.app).
- 2026-12-11 tmux fork KHÔNG chung với Jig thật dù cùng `-L fa-cau` và tên phiên web-<host>: TMUX_TMPDIR (LSEnvironment) đặt socket ở ~/.config/jig-fork/tmux/tmux-501/fa-cau, Jig thật ở /private/tmp/tmux-501/fa-cau; trên Host tiền tố jig-<may-id> khác (may-id = SSH_CONTROL_DIR.parent/may-id, host_tmux.py:39). Kiểm bằng `lsof -p <pid tmux> | grep unix`, đừng nhìn ps.
- 2026-12-11 Dựng lại fork khi nó đang chạy: mv bản cũ ra scratchpad, mv build/jig-fork.app vào ~/Applications, lsregister -f; người dùng Cmd+Q rồi mở lại. Cầu fork cũ đọc tệp trang theo đường nên trước khi thoát có thể nạp JS mới lẫn Python cũ.
- 2026-12-11 [AC-393] Fork an toàn với setup.json: midnight.py ghi CAU_SETUP_TEP, đọc cờ cũ ở config.CODE_FILE.parent (CAU_MA_TEP) — cả hai là ~/.config/jig-fork. Dựng lại: diff 4124e27..HEAD tìm đường cứng mới (.config, fa-cau, Library/) trước khi thay.
- 2026-12-11 [AC-464] Fork dựng từ e874ead (build 20261211140419) có bundle id vn.jig.fork: mất token Keychain cũ, WebKit/localStorage, TCC; ~/.config/jig-fork + App Support/jig-fork giữ. Rác: ~/Library/{WebKit,Caches,HTTPStorages}/vn.classforme.jig.fork, Preferences/vn.classforme.jig.fork.plist, mục Keychain vn.classforme.jig.fork.
- 2026-12-11 Setup chỉ có Import jig-org.json (địa chỉ tổ chức), không có Export; fork phải nhập lại token.
- 2026-12-11 [D-110] Fork dựng lại từ 285954f (build 20261211144753): D-110/D-100/AC-380 không thêm biến môi trường hay đường cứng mới (CAU_PYC_THU_MUC không có trong mã; .pyc tắt bằng PYTHONDONTWRITEBYTECODE ở main.swift). Lần sau kiểm nhanh: git diff <cũ>..HEAD trên mã chạy, grep environ|config|Library|expanduser.
- 2026-12-11 [AC-410..426] Fork dựng lại từ 64e6ee2 (build 20261211163705, JIG_PHIEN_BAN=2.2.0 vì VERSION vẫn 2.1.2). Kiểm nhanh đường mới: git diff --name-only <cũ>..HEAD | grep -v test, rồi grep environ|.config|Library|HOME ở các tệp đó.
- 2026-12-11 [AC-554..557] Fork dựng lại từ 53c796c (build 20261211170039, JIG_PHIEN_BAN=2.2.0); diff chỉ cau/project.py, jenkins_cfm.py, không đường mới. Bản cũ xoá luôn sau mv (không giữ).
- 2026-12-13 [AC-422,AC-550] Fork dựng lại từ b177f70 (build 20261213130050, JIG_PHIEN_BAN=2.2.0). du-an.json nằm ở DEVOPS_TOOL_HOME (fork: App Support/jig-fork/devops); AC-422 chỉ lọc PROD lúc đọc, không migrate, ghi chỉ khi người dùng đổi Project.
- 2026-12-13 [AC-616,AC-617] Fork dựng lại từ d384e7b (build 20261213203239, JIG_PHIEN_BAN=2.2.0); từ AC-363 LSEnvironment không còn CAU_PHIEN_PROD_TEP, bundle không còn cau/prod_session.py.
- 2026-12-13 [AC-32,AC-619] Fork dựng lại từ worktree scratchpad/v220 (788cfc2 + sửa chưa commit sm.py), build 20261213211523; kiểm mã mới bằng diff tệp trong Contents/Resources/cau với worktree.
- 2026-12-14 [AC-32] Worktree scratchpad/v220 biến mất (git worktree list: prunable) → mất sửa dở sm.py + argo_prod.py. sm.py AC-32 còn trong ~/Applications/jig-fork.app/Contents/Resources/cau/man/secret/cau/sm.py (diff 3 dòng quanh PUSH_FAIL). Sửa dở phải lên nhánh; scratchpad bị dọn. Hook guard_commit chặn cả heredoc có chữ "commit".
- 2026-12-11 XÉT «cài lại mất config»: dữ liệu Jig thật trên máy này SINH 12-07 13:10–13:11 (stat -f %SB), dmg 2.1.2 cài 15:35 không xoá → «mất khi cài dmg» nhiều khả năng là chuyển sang Mac mới, chưa có bằng chứng mã xoá. Dùng `stat -f '%SB|%Sm'` (birth) chứ không ls -T.
- 2026-12-11 Mỗi lần mở app ghi lại theo thiết kế: cau-app.khoa (codes.py make_app_key), cắt trắng CAU_LOI_TEP (main.swift createFile). Không phải mất cấu hình.
- 2026-12-11 Chrome Safe Storage đọc bằng SecItemCopyMatching TRONG binary Jig (main.swift matKhauChrome) → mỗi bản dựng ad-hoc hỏi lại; token Jig qua /usr/bin/security thì không hỏi.
- 2026-12-11 jig_move (FR-140) có thể làm dữ liệu «biến mất»: Documents bị TCC chặn → dùng NEW rỗng, lần sau được phép thì NEW dời sang devops-truoc-chuyen-<giờ>. Máy này không có ~/Documents/devops-tool-skill nên không áp dụng.
- 2026-12-14 [AC-32] Dựng dmg Jig thật 2.2.0 KHÔNG phát hành: worktree v220 (788cfc2 + sm.py), `JIG_PHIEN_BAN=2.2.0 zsh build-app.sh` rồi lặp tay đoạn kiểm + hdiutil của phat-hanh.sh (bỏ goi/ký/CHANGELOG/xoa-cu). Ra /Users/phuonglh/jig-app/build/dmg-2.2.0/Jig-2.2.0.dmg (build 20261214080231, build/ đã ignore). Bản dmg mới có SUFeedURL GitHub; /Applications/Jig.app 2.1.2 trên máy này KHÔNG có SUFeedURL.
- 2026-12-14 [AC-405] PR #24 release/2.2.0 (commit e750ce5 có chữ mốc `: phát hành Jig 2.2.0`). tests/bat_bien.py AC-405 trước đòi câu 2.1.1/2.1.2 nằm trong [Unreleased] → đỏ khi dời [Unreleased]; đã cho nhận [2.2.0]. Mỗi lần phát hành: chạy `python3 tests/bat_bien.py` sau khi sửa CHANGELOG.
- 2026-12-14 macOS không có lệnh `timeout` (coreutils GNU) → đừng bọc test bằng timeout.
- 2026-12-14 Phát hành 2.2.0 xong: tag v2.2.0 dời về 98e0da8, Release id 481023912 «Jig 2.2.0» Latest, 4 tệp (build 20261214092533). Mốc cổng bản sau = `: phát hành Jig 2.2.0` (e750ce5).
- 2026-12-14 Bẫy: xoá tag có Release published → Release đó thành nháp; push tag lại thì release.yml TẠO NHÁP MỚI (verify-tag qua). `gh release upload <tag>` vào nháp mới → sửa/publish theo id qua `gh api -X PATCH releases/<id>`, đừng theo tag. Nháp cũ rỗng «Release-V2.2.0» (id 481014237) còn đó.
- 2026-12-14 zsh không tách từ trong biến: đừng gói `git -c ...` vào $G; viết thẳng lệnh.
- 2026-12-15 [D-91] XÉT «thông báo khi có bản mới»: hiện KHÔNG có báo nào (Sparkle chỉ start khi bấm menu, main.swift:171,188-192). Làm = lật D-91 (Authority chốt 2026-12-10), sửa bat_bien ac37/ac400 + falsifier AC-37 units.toml. Phương án rẻ: kiểm nền Sparkle, hộp chuẩn, không đụng shell.
