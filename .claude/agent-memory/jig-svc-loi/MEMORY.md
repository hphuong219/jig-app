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

## Bỏ phiên PROD (PRD prd-jig-bo-phien-prod-2026-12-08, XÉT 2026-12-08)
- 2026-12-08 [AC-362] `.sas-jig/shield/mac.py:34` LOI = build-app.sh, app/main.swift, devops_cau.py, cau/server.py, cau/config.py: chỉ các tệp này làm lệch e2e MỌI đơn vị; cau/core.py KHÔNG thuộc LOI. Đổi server.py/build-app.sh gộp một commit, đi đầu đợt.
- 2026-12-08 [AC-362] Route /phien-prod* nằm ở cau/core.py (của lõi), không ở server.py; PROD_WRITE nằm ở cau/prod_session.py (của jig-svc-setup). Đề xuất tách 362a (server.py) / 362b (core.py, ngay trước AC-363 xoá prod_session.py).
- 2026-12-08 [AC-378] Token Argo PROD hiện chỉ sống trong phiên (argo_sso.py prod → prod_session._secret → argo_env, dùng ở man/argo/cau/argo.py:67, nguon/argo/cum.py:34); bỏ phiên phải chốt nguồn Keychain ARGO_PROD_TOKEN.
- 2026-12-08 Công cụ tra chủ: `python3 ../factory-agent/shield/chu.py ai --goc . <tệp>` (không có ../shield/chu.py). Test phiên PROD ở tests/ đều MỒ CÔI dù có trong tests/LOI.
- 2026-12-08 tests/e2e_dong_phien* là phiên SSH (AC-180), không dính PROD.
- 2026-12-08 [AC-390] chay_test.run chạy MỌI dòng .py của tests/LOI không tham số (chỉ .py và .test.cjs; .sh chỉ để khai chủ) → e2e .py cần argv (e2e_prod_kho.py) phải có chế độ không tham số mới đưa vào LOI.
- 2026-12-08 [AC-390] Câu rg của AC-390 quét cả tests/: test mới không viết nguyên chuỗi phien-prod, can_phien_prod, prod_session, PROD_WRITE, Sign in to PROD (kể cả chú thích); falsifier route dùng phép AC-202 có sẵn ở pham_vi.py (MAC_GET, tiền tố MAC_POST).
- 2026-12-08 [AC-362] Xong ở 14e32a0. Lead đổi receipt AC-266 thành tests/bo_vai.py (tests/prod_session.py:261 đỏ là chấp nhận). Khối ép `_ps.refuse_write/refusal/gate` trong tests/xac_nhan.py phải gỡ cùng AC-390-lõi, trước AC-367.
- 2026-12-08 [AC-362] make check/shield check đang ĐỎ sẵn: P-FIT-J-DO chặn vì AC đợt bỏ phiên PROD khai trước khi có test; argo_log (tên tệp theo phút, trùng ranh phút) và ssh_giu AC-114 chập chờn, chạy riêng thì xanh. make check ~6 phút, chạy nền.
- 2026-12-08 [AC-363] Bỏ CAU_PHIEN_PROD_TEP ở build-app.sh:71 vô hại: mặc định CODE_FILE.parent/phien-prod.json = $F/phien-prod.json ở fork. Route mac_get mới (/setup/prod, /setup/nghi) phải thêm vào MAC_GET ở tests/pham_vi.py cùng commit.
- 2026-12-08 [AC-391] sj_dau.e2e_cua chỉ dò tests/e2e_* (không man/*/tests) có nhắc mã; mac.py chỉ chạy .sh; phat-hanh chỉ gác đơn vị nhắc trong commit sau mốc. Repo jig-app nhánh docs/bo-phien-prod không có commit «phát hành Jig» → phải --tu.
- 2026-12-08 Plan lõi của PRD bỏ phiên PROD: docs/prds/prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-loi.md (thứ tự 362 → màn → 390-lõi → 363 → 367 → 391).
