# Trí nhớ jig-svc-loi (Lõi cầu và app Mac)

## Phát hành
- 2026-12-01 Quy ước: PR GitHub `jig-<x> → main` (như #26) + gộp tay `--no-ff` vào v2 ("Gộp jig-… vào v2"); không dùng tag; không có CHANGELOG, ghi chú nằm ở message commit phát hành và báo cáo PRD.
- 2026-12-01 Cổng `sj_dau.py phat-hanh` lấy mốc commit có chữ `: phát hành Jig X.Y.Z`; commit 2.0.0 (5ed67fd) THIẾU chữ này → phát hành 2.0.x phải `--tu 1b8ac09`. Commit bump bản sau phải ghi đúng chữ mốc.
- 2026-12-01 Cổng chỉ chấm id có trong units.toml (chỉ AC-*); commit chỉ mang FR/D thì cổng không thấy. Khai AC trước khi phát hành.
- 2026-12-01 Bản cài `.sas-jig/` trong dự án có thể cũ (không có lệnh phat-hanh): `python3 sas-jig/cai.py kiem cfm-devops-console` trước, lệch thì `cai.py dung`.
- 2026-12-01 VERSION không vào `ma_nguon` của mac.py (chỉ các dòng cp của build-app.sh): bump không xoá biên bản e2e/giao.
- 2026-12-01 Trên Mac: khoá ký ở ~/.config/jig/capnhat-ed25519.{key,pub}; gói ra ~/Downloads/Jig-X.Y.Z.{jigupdate,dmg}; lùi bản = DMG cũ (Sparkle không hạ bản); lệ giữ bản lùi `Jig-backup-X.dmg`.
- 2026-12-01 deploy.sh, phat-hanh.sh, mac.py e2e cùng rsync vào ~/cfm-devops-console trên Mac → các phiên chạy song song giẫm nhau; đóng băng rồi quét tuần tự.
- 2026-12-01 Plan 2.0.1 (XÉT): /tmp/claude-1005/-home-lab-cfm-projects-phuonglh-factory-agent-cfm-devops-console/a13b476b-c812-468d-81fd-59bb72570ff9/scratchpad/plan-release-2.0.1.md (scratchpad, có thể mất).
- 2026-12-02 [AC-343..351] Mốc cổng cho 2.0.4: commit a6035384 (`: phát hành Jig 2.0.3`, chỉ VERSION). 2.0.3 dựng dmg+jigupdate ở ~/Downloads Mac (số 20261202162019), Authority vượt cổng giao/ky, không PR, không gửi. 2.0.2 mốc cũ 03c822ee.
- 2026-12-02 [AC-343] Hook guard_commit không đọc được message qua `-F -`/heredoc → luôn dùng `-m` (nhiều `-m` cho dòng Co-Authored-By).
- 2026-12-03 [D-GH-4] Authority đổi số giữa chừng 2.0.4 → 2.1.0 (bản sync jig-app PR #5–#7); ~/Downloads Mac có Jig-2.1.0.{dmg,jigupdate}; mốc cổng bản sau = commit `: phát hành Jig 2.1.0`. Bump xong đừng chạy ngay nếu lead còn có thể đổi số.
- 2026-12-02 [AC-343] phat-hanh.sh xong thì build/Jig.app trên Mac đã bị dọn; kiểm Info.plist/codesign bằng cách hdiutil attach dmg rồi đọc Jig.app trong đó.
- 2026-12-02 [AC-342] Bump bản chỉ cần sửa VERSION (build-app.sh, phat-hanh.sh đọc từ đó); chuỗi 2.0.x trong tests/ là dữ liệu giả tag, không phải phiên bản app. phat-hanh.sh chạy ~vài phút, vừa timeout 580s.
- 2026-12-01 `phat-hanh` của sj_dau không có `--khong-chay` thì chạy lại MỌI receipt_cmd của các AC trong khoảng — lâu, và đụng Mac; muốn chỉ chấm thì thêm `--khong-chay`.
- 2026-12-01 Commit cài/cập nhật SAS-Jig (`cai.py dung`): đừng nhắc mã P-* trong message (shield hiểu nhầm là mã đơn vị).
- 2026-12-01 scope trong units.toml cho thư mục màn (vd `man/setup/`) phải viết glob `man/setup/**`, không thì không khớp tệp con.
- 2026-12-01 `~/cfm-devops-console` trên Mac có tệp test rác của các phiên trước → chạy `shield.py check` trong bản sao sạch (rsync --delete vào thư mục tạm), đừng tin check ở thư mục chung.
- 2026-12-01 Authority (người dùng) quyết phát hành 2.0.1 KHÔNG chờ ký và không đủ check/e2e («oke phát hành đi»); AC-170 lỗi test đã biết; ô đếm Argo chưa xác nhận dữ liệu thật. 2.0.2 phải đóng các nợ này.
- 2026-12-01 Hook guard_commit đòi mã đơn vị cả ở commit trí nhớ → ghi mã AC của đợt.
- 2026-12-01 `gh` trên .203 chưa đăng nhập (không có ~/.config/gh) → `gh pr create` hỏng; người dùng phải `gh auth login` hoặc tạo PR trên web. git push qua libsecret vẫn chạy.

- 2026-12-02 [AC-342] Jig-2.0.1.{dmg,jigupdate} đã có ở ~/Downloads Mac (1/12, bản 400ba201); phat-hanh.sh từ chối khi jigupdate cùng số đã có → dựng dmg mới phải bump VERSION. Không có appcast trên mạng: cập nhật = gửi tay .jigupdate (feed là 127.0.0.1 nội bộ); ký ad-hoc `codesign -s -`, không notarize.

## Route và người gọi
- 2026-12-02 Quét chuỗi route trong JS/HTML để tìm route chết là báo nhầm: Swift gọi `/phien-ban` (main.swift kiemCau/choCau, mọi e2e *.sh dò cổng) và `/ma/touch-id` (main.swift TouchIdNhan, appendingPathComponent("ma/touch-id")). Trang gọi Touch ID qua webkit.messageHandlers.touchId, không qua URL.
- 2026-12-02 `POST /phien-prod/ve-thap` (core.py) chết từ b0353b1d (Setup Midnight): Setup Save gọi thẳng prod_session.set_idle_return trong man/setup/cau/midnight.py. Chức năng không mất; route chỉ còn tests/prod_session.py:218 đọc chữ. Gỡ là việc lõi cỡ S, chưa được duyệt.

## Hiệu năng (đo 2026-12-02, XÉT «git rất chậm»)
- 2026-12-02 Nhật ký request của cầu trên Mac: ~/Library/Logs/fa-devops-console.err (stderr, mỗi dòng "GET /đường"); đếm theo đường để xem trang nào dồn request.
- 2026-12-02 Mốc đo: trang màn 130–230 KB, 2–4 ms (no-store, không nén, ổn vì nội bộ); ThreadingHTTPServer nên đọc GitLab 3 s không chặn /phien-prod, /git (2–3 ms song song); RSS cầu ~65 MB, CPU ~0. Chậm nằm ở đọc nguồn (GitLab /git/mr/ds 2–4 s lạnh), không ở lõi.
- 2026-12-02 Shell giữ mỗi màn một iframe, nạp một lần (shell.html napKhung); chuyển màn không nạp lại trang, chỉ gọi khiMo của màn.
- 2026-12-02 [AC-348] runner.memo gộp lượt đọc trùng qua `single_flight(k, version, func)` (khoá = khoá đệm + phiên bản Project); trả giá trị thô, mỗi request tự `_settle` (kiểm Project, ghi/bỏ đệm). AC-349 (bản cũ + làm mới nền) gọi single_flight từ luồng nền để gộp với lượt người dùng.
- 2026-12-02 [AC-348] Thêm biến module ở cau/*.py thì tests/pham_vi.py (quét mã) đỏ nếu thiếu dòng ở docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md (tệp mồ côi, ngoài scope) — thêm dòng cùng commit, báo lead.
- 2026-12-02 bo-skill/jenkins/scripts/jenkins.py thuộc jig-svc-jenkins: http() dùng urllib, mỗi lời gọi mở TLS mới (~0,4–0,5 s). Giữ kết nối thì làm bằng http.client theo luồng (thư viện chuẩn, không đổi stack); việc của chủ đó.
- 2026-12-02 Waiting đọc GitLab qua khoá đệm "mr" (nguon/jenkins/client.py:29), Git dùng "mr-<state>": cùng dữ liệu bị đọc hai lần.
- 2026-12-02 [AC-349] memo(..., cu_toi_da=N): đệm hết hạn ≤ N s trả bản chép {**cũ, doc_luc, cu: True} + làm mới nền (owner.spawn, một luồng/khoá qua `_refreshing`); nền lỗi/ngoại lệ thì bỏ bản cũ khỏi đệm → lần sau đọc đồng bộ, báo lỗi. Chỉ bật ở nguon/gitlab/client.py mr_page (khoá mr-<state>, 300 s); khoá "mr" (Waiting, kiểm trước ghi) KHÔNG bật. Mở rộng màn khác cần Authority.
- 2026-12-02 [AC-349] Thêm test vào make check thì tests/ranh_gioi.py đỏ nếu tệp không có trong man/*/tests/TESTS, nguon/*/TESTS hay tests/LOI (tests/LOI mồ côi, ngoài scope đơn vị) — khai cùng commit, báo lead. tests/LOI cho phép chú thích `#` cuối dòng (ranh_gioi.read_list cắt).
- 2026-12-03 [D-GH-4] bo_do.TEP_DO nhận cả `man/<màn>/tests/…` (sj_dau.tep_test dùng chung regex). Kiểm «nhắc mã» đòi dấu nháy ngay trước mã (`'AC-n`), nên tên test kiểu `'FR-192 (AC-285) …'` bị báo dù bien_lai.py chạy được; 45 chỗ như vậy + 16 chỗ thật không nhắc mã (AC-170/171/184/199/263 setup, 196 cho, 197/205-207 git, 287/288/292 argo, 317, 333) — chờ lead quyết.
- 2026-12-03 Thử bo_do.do_phep_do nhanh: goc scratch có `.shield/units.toml` + tệp test, gọi `bo_do.do_phep_do(Path(goc))`; do.py chỉ in 20 dòng đầu mỗi luật.
- 2026-12-03 [AC-352..354] Phát hành 2.1.1 (commit a08db75c, chỉ VERSION; mốc cổng bản sau = `: phát hành Jig 2.1.1`); Jig-2.1.1.{dmg,jigupdate} ở ~/Downloads Mac (build 20261203102630), vượt cổng, không gửi/PR/push.

## Máy mới (2026-12-07)
- 2026-12-07 Repo nay ở /Users/phuonglh/jig-app trên MacBook-Pro-cua-Le (GitHub hphuong219/jig-app, gh đã đăng nhập). Máy thiếu biome/esbuild → make check dựa CI của PR.
- 2026-12-07 [AC-37] Authority duyệt ĐỔI KHOÁ KÝ Sparkle ở 2.1.2 (khoá cũ mất). Khoá mới ở ~/.config/jig/capnhat-ed25519.{key,pub} máy này (sinh kiểu tests/e2e_capnhat.sh: openssl brew genpkey ed25519, 32 byte seed base64). 2.1.1 không nhận .jigupdate 2.1.2, phải cài dmg. PR #13. Mất khoá này lần nữa = lại phải cài dmg.
- 2026-12-07 git push trên máy này không có credential helper → `git -c 'credential.helper=!gh auth git-credential' push`. guard_commit chặn cả lệnh nên `git add` trong cùng lệnh bị chặn cũng không chạy.
- 2026-12-07 Kiểm .jigupdate chỉ bằng khoá công khai: SPKI = 302a300506032b6570032100 + 32 byte pub, `openssl pkeyutl -verify -pubin -rawin`; khoá cũ phải ra Failure.
- 2026-12-08 [FR-108] Repo hphuong219/jig-app PUBLIC, main không branch protection. Tự cập nhật qua mạng đụng FR-25 (prd-cfm-devops-console prd.md:200) + AC-37; lối mở là FR-108/Q-D3. XÉT khuyên feed GitHub Releases latest, ký trên Mac; chưa duyệt. Bẫy: CapNhat.don() không xoá `feed`.
- 2026-12-08 ../shield/chu.py không có trên máy này → không tra được chủ tệp ngoài danh sách.
- 2026-12-07 Quy trình nay theo CONTRIBUTING.md §5: PR chore/release-X.Y.Z (VERSION + CHANGELOG [Unreleased]→[X.Y.Z]), merge, tag vX.Y.Z (release.yml tạo nháp), phat-hanh.sh, gh release upload. Các dòng «không tag, không CHANGELOG» ở trên là quy ước cũ trước 2.1.0.

## Dữ liệu qua các lần cài (XÉT 2026-12-08)
- 2026-12-08 Cài dmg đè cùng Mac KHÔNG xoá dữ liệu: ~/.config/fa-cau, App Support/Jig/devops, localStorage ~/Library/WebKit/vn.classforme.jig (theo bundle id + cổng 8301) đều còn. Token Keychain có ACL chỉ /usr/bin/security (keychain.py gọi `security`) nên cdhash đổi không sao.
- 2026-12-08 Thứ mất mỗi bản dựng: TCC (Full Disk Access cho cookie Chrome/Argo, Documents, Downloads) và «Always Allow» Chrome Safe Storage, vì ký ad-hoc (DR = cdhash). Sparkle không chữa; chữa = chứng chỉ tự ký cố định. Đề xuất, chưa duyệt.
- 2026-12-08 main.swift createFile(log, nil) cắt trắng fa-devops-console.err mỗi lần mở app: log không có mốc giờ, không dùng làm bằng chứng lịch sử.
- 2026-12-08 KHÔNG dump Keychain khi XÉT (bị gắn cờ); ACL token đã biết là chỉ /usr/bin/security do keychain.py gọi `security`.
- 2026-12-08 dmg và .jigupdate chứa CÙNG build/Jig.app (phat-hanh.sh dựng một lần); dmg chỉ có app + symlink + Read first, không script. Mã không có bước «cài mới thì dọn». Người dùng nói cài dmg mất data, update không mất: chưa tái hiện; 2.1.2 cài dmg 12-07 15:35 trên máy này giữ nguyên ~/.config/fa-cau. Mount dmg kiểm: `hdiutil attach -readonly -nobrowse -mountpoint <scratch>`.
- 2026-12-08 Lead cấm đọc/dump Keychain (kể cả ACL, Chrome Safe Storage) khi XÉT — bị gắn cờ Credential Exploration. Chỉ đọc mã và metadata tệp.

## Bản fork chạy song song (2026-12-11)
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

## Ký chứng chỉ (XÉT 2026-12-14, prd-jig-ky-chung-chi)
- 2026-12-14 [AC-362] Có cả nhánh lẫn tag tên v2.2.0 → dùng `refs/tags/v2.2.0`. main (7f9388d) CŨ hơn tag v2.2.0; v2.2.1 không đổi build-app/phat-hanh/app so với tag.
- 2026-12-14 [AC-362] Sparkle 2.10.1 + SUVerifyUpdateBeforeExtraction: EdDSA đúng thì không so DR/chứng chỉ (SUUpdateValidator.m:60-69,170-235) → ad-hoc nhận bản ký chứng chỉ tự ký, không cần bản chuyển tiếp. Nguồn Sparkle đọc trên GitHub tag 2.10.1 (không vendored).
- 2026-12-14 [AC-363] Bẫy: chứng chỉ có Team ID (OU) → SUCodeSigningVerifier validateConnection đòi anchor apple → B→B2 hỏng (A→B vẫn chạy). Không hardened runtime (library validation không Team ID).
- 2026-12-14 [AC-365] Nghi: Keychain partition của app không Team ID là cdhash → Chrome Safe Storage vẫn hỏi lại mỗi bản dù DR ổn định; TCC thì giữ. Chưa đo.
- 2026-12-14 [AC-405] Phát hành 2.2.1: PR #25 squash → main f551223 (tag v2.2.1), Release id 481058473 Latest, build 20261214101518. Release commit nhánh 83e644b.
- 2026-12-14 Bẫy: squash PR lấy message = tiêu đề + body PR, MẤT chữ mốc `: phát hành Jig X.Y.Z` của commit release nhánh (98e0da8, f551223 đều thiếu). Mốc cổng bản sau = 83e644b (không nằm trên main) → dùng `--tu f551223`, hoặc ghi chữ mốc vào tiêu đề PR trước khi squash.
- 2026-12-14 Lúc 2.2.1, main cục bộ ở repo gốc đứng ở 7f9388d (sau origin/main nhiều commit); làm việc từ origin/main hay worktree, đừng tin main cục bộ.
- 2026-12-14 [AC-626] Đo: codesign KÝ ĐƯỢC bằng chứng chỉ tự ký CHƯA tin cậy (CSSMERR_TP_NOT_TRUSTED), không hộp thoại, không cần add-trusted-cert. DR = `identifier "<id>" and certificate leaf = H"<sha1>"`; app + Sparkle.framework, Autoupdate, Updater.app, Downloader/Installer.xpc cùng Authority, TeamIdentifier=not set, flags=0x0 (--force --deep bỏ runtime/Team ID của Sparkle tải về).
- 2026-12-14 [AC-626] Bẫy: `codesign --keychain K` KHÔNG tìm được identity nếu K không nằm trong `security list-keychains -d user` ("The specified item could not be found"). build-app.sh tự thêm JIG_KY_KEYCHAIN vào danh sách và trả lại bằng trap EXIT. Kịch bản đo: keychain tạm + p12 -legacy + import -T /usr/bin/codesign + set-key-partition-list.
- 2026-12-14 [AC-626] Từ AC-626, `zsh build-app.sh` (không --kiem/--fork) exit 1 nếu thiếu JIG_KY và ~/.config/jig/ky-ten → tests/e2e_capnhat_mang.sh:69,73 (dựng bản phát hành) và phat-hanh.sh phải có identity; máy này chưa có ky-ten.
- 2026-12-14 [AC-626] sj_dau báo `prd ✗ FR không có mục trong PRD: FR-293, FR-297` dù prd.md có dòng `- FR-293 …` (định dạng PRD của lead). make check đỏ vì thiếu biome (đã biết).
- 2026-12-14 [AC-628] tools/bien_lai.py nay chạy tệp `.sh` bằng `/bin/bash` với CA=<số mã> (trước đó chạy python trên .sh → hỏng). e2e_capnhat_mang.sh: CA=628 hoặc 625 chạy khối ký chứng chỉ (A v2.2.0 → B → B2, ca k2); keychain thử tạo ở đầu tệp cho mọi ca (ca 400 dựng bản phát hành cần JIG_KY).
- 2026-12-14 [AC-628] Đo: A (v2.2.0 ad-hoc) → B (chứng chỉ thử) và B→B2 đều qua Sparkle; k2 ra `LOI 4005`. `codesign -d -r-` ad-hoc in `# designated => cdhash …` (có `# `); DR in sha1 chữ thường, openssl fingerprint chữ hoa. `security find-certificate -a -c X` trả 0 cả khi không thấy → so chuỗi rỗng.
- 2026-12-14 [AC-628] Đừng chạy hai lượt e2e_capnhat_mang.sh cùng lúc (chung $X, rm -rf đầu tệp, xoá keychain của nhau). Ca 628 chạy ~45 s.
- 2026-12-14 [AC-627] `codesign -d -r-` của app ad-hoc in `# designated => cdhash …` (có `# ` đầu dòng) → grep 'designated =>' không neo ^. Chứng chỉ tự ký có OU vẫn ra TeamIdentifier=not set (đo trên máy này).
- 2026-12-14 [AC-627] Thử bước kiểm ký nhanh: `./phat-hanh.sh --kiem-ky <app> [sha1]` (không dựng, không mở keychain). Bẫy: `tr A-F a-f` chỉ hạ A–F (CHUA_CO thành cHUa_cO, H" giữ nguyên).
- 2026-12-14 [AC-627] phat-hanh.sh mở keychain bằng `security unlock-keychain` không -p (hỏi trên tty) → nhánh .203 dùng `ssh -t`; không thử được tự động phần mở khoá. Không có biến môi trường nào thay vân tay ghim (bat_bien chặn `JIG_*SHA`).
- 2026-12-14 [AC-629] `security find-identity -v -p codesigning` in «0 valid identities» với chứng chỉ tự ký (lọc tin cậy) → tài liệu dùng không -v (thấy dòng kèm CSSMERR_TP_NOT_TRUSTED). Đừng add-trusted-cert.
- 2026-12-14 [AC-629] e2e_capnhat_mang.sh GIU=1 giữ bản thử ở ~/.cache/pt-promote/capnhat-giu (B ở run/ có kiem-env JIG_HIEN=1, B2, feed B2, keychain thử + mat-khau-thu, don.sh có tccutil reset). Lượt không GIU để nguyên bản giữ cũ, chỉ nhắc. pkill trong don.sh không được khớp chính nó.
- 2026-12-14 [AC-629] bat_bien AC-405 trước lấy mục ĐẦU có «Check for Updates» trong [Unreleased]/[2.2.0] → đỏ khi [Unreleased] mới nhắc Check for Updates; đã đổi sang any().
- 2026-12-14 [AC-390] P-FIT-J-DO (bo_do.do_phep_do) chỉ cần mã đơn vị xuất hiện ở bất kỳ đâu trong mỗi tệp test của receipt (chú thích cũng được, không cần dấu nháy); khác kiểm «nhắc mã» của bien_lai.
- 2026-12-14 [AC-405] PR #29 release/2.2.2 (74de3df, tiêu đề có «phát hành Jig 2.2.2» để squash giữ mốc). bat_bien AC-629 đã nhận [2.2.2] sẵn → chỉ sửa VERSION+CHANGELOG. f551223..02a6dd1 không có đổi người dùng thấy ngoài ký chứng chỉ.
- 2026-12-15 [AC-633] Sparkle 2.10.1: checkForUpdatesInBackground tôn trọng Skip, không làm gì khi sessionInProgress (hộp cũ còn mở); hộp nền dùng gentle reminder, Jig không ở trước thì có thể hoãn tới khi kích hoạt. Header ở ~/.cache/jig/sparkle-2.10.1/Sparkle.framework/Headers.
- 2026-12-15 [AC-633] Bẫy: --kiem dùng DriverThu (luôn .install), e2e không thấy hộp chuẩn; bản phát hành feed cứng GitHub → hộp thật chỉ thử tay. Fork không SUFeedURL: đừng startUpdater lúc mở (có thể hiện hộp cấu hình sai).
- 2026-12-15 [AC-637] Hợp đồng bat_bien cho AC-633: khối `// MARK: moc-kiem` … `// MARK: het-moc-kiem` (được thụt lề) chứa `8, 0` `12, 0` `17, 30`, chữ `Timer`, và là chỗ DUY NHẤT có checkForUpdatesInBackground; mọi hàm gọi batDau() không chứa `updater.checkForUpdates()` phải có `"SUFeedURL"` trước batDau() (cần ≥1 hàm như thế); JIG_MOC, JIG_KIEM_NEN phải có và chỉ ở nhánh `#if KIEM` (không #else). ac37 cho đọc `infoDictionary?["SUFeedURL"]`/`object(forInfoDictionaryKey:)`, cấm đặt.
- 2026-12-15 [AC-637] Bản giả main.swift đúng hợp đồng (xanh cả 3 ca) ở scratchpad f637/good.swift (có thể mất); make check đỏ tới khi AC-633 xong vì bat_bien chạy đủ ca.
- 2026-12-15 [AC-633,AC-634] bat_bien ac637: MỌI chữ `batDau()` (kể cả trong chú thích) ngoài `func batDau()` bị coi là lối khởi động → chú thích đừng viết `batDau()`; cũng đừng viết chữ SUFeedURL/JIG_MOC/JIG_KIEM_NEN trong chú thích ngoài chỗ được phép.
- 2026-12-15 [AC-634] tools/bien_lai.py nhận `.swift`: dòng `// GHEP: <tệp> <khối>` thay bằng khối MARK cắt từ tệp đó, swiftc rồi chạy (tests/moc_kiem.swift ghép moc-kiem vào lớp giả CapNhat). Typecheck nhanh app: `swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 [-DKIEM] -F ~/.cache/jig/sparkle-2.10.1 app/main.swift`.
- 2026-12-15 [AC-634] bo_do TEP_DO (.sas-jig, không phải của mình) không nhận `.swift` → P-FIT-J-DO đỏ cho AC-634 (receipt chỉ có moc_kiem.swift), make check đỏ; đã báo lead.
- 2026-12-15 [AC-633] e2e ca 633/634: gieo `defaults write $ID JigKiemNenCuoi -date "<Y-m-d H:M:S %z>"`; kiem-log có `NEN <vi> lan=n` và `NEN-XONG <mã>` (1001 = không có bản). Feed rỗng tới khi AC-635 cho DriverThu .dismiss lượt nền.
- 2026-12-15 [AC-635] DriverThu.showUpdateFound: lượt nền (!state.userInitiated) ghi `BAO <số>` + .dismiss; bấm tay giữ THAY/.install. Chữ `BAO ` trùng tiền tố thongBao (KIEM_AN) → e2e so `^BAO 200$` đúng dòng. Ca 633 nay dùng feed có b200 (phat-hanh.sh --goi, thư mục ra633), chờ 60 s sau mốc 2, rồi SIGUSR1 (Quit Jig) + open lại run/Jig.app.
