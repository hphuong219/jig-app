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
- Chi tiết: [fork.md](fork.md) — dựng/thay jig-fork.app, dữ liệu tách, bẫy tmux/Keychain/bundle id
## Ký chứng chỉ (XÉT 2026-12-14, prd-jig-ky-chung-chi)
- Chi tiết: [ky-chung-chi.md](ky-chung-chi.md) — ký chứng chỉ tự ký, Sparkle DR, e2e ca 628/627/629, phát hành 2.2.x

## Kiểm nền (FR-299)
- Chi tiết: [kiem-nen.md](kiem-nen.md) — hợp đồng bat_bien ac637/ac638/ac636, e2e ca 633/634/636/638, móc JIG_*
