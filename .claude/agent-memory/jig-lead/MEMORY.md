# Trí nhớ jig-lead

## Câu Authority đã trả lời
- 2026-12-02 [argo-lo] Lô Argo: Sync/Restart pods/Reload secrets + Hard refresh mới; Delete pod, Delete Secret only, Restart one by one không theo lô.
- 2026-12-02 [argo-lo] Lô PROD tối đa 5 app; non-PROD không trần. Restart/Reload tuần tự dừng khi lỗi; Sync song song 3.
- 2026-12-02 [argo-lo] Gõ tên env một lần cho cả lô (lô = một env). Hard refresh không gõ env, không cần phiên PROD.
- 2026-12-02 [argo-lo] App nhiều ExternalSecret: bỏ qua và báo. Chọn xuyên Project trong workspace: cho.
- 2026-12-02 [argo-lo] Chấp nhận lệch prototype M-A12, với điều kiện thiết kế theo design system.
- 2026-12-02 [argo-lo] Hard refresh không ghi Activity. Q1 duyệt (14 AC: argo 319-328, vo 329-332).
- 2026-12-02 [argo-lo] Q2 duyệt. Trần 5 app chỉ env PROD (không PREPROD dù PREPROD uses PROD). mien_tru.json (mồ côi) giao Argo sửa ở AC-319.

## Ghi chú vận hành
- 2026-12-02 Worktree factory-agent-jig-sua thiếu thư mục nhớ của một số chủ so với thư mục chính factory-agent; giao chủ tự chép khi gọi.
- 2026-12-02 [argo-lo] Q-3: Hard refresh PROD từng cần phiên PROD. (2026-12-08 jig-svc-argo: token Argo PROD bền trong Keychain ARGO_PROD_TOKEN, id_token Azure ~1 giờ; không chỉ trong phiên.)

## Cặp màn hay đổi cùng nhau
- 2026-12-02 [argo-lo] vo + cho: test AC-332 (.selbar) bám token .ch-bar của Waiting; Waiting đổi .ch-bar thì test khung đỏ.
- 2026-12-02 [argo-lo] Argo + vo: action trên PROD của Argo dựa vào ui/chung.js (ppTuChoi, ppKiemNghi) và JIG.toast; Argo cố ý im khi can_phien_prod → lỗi phải sửa ở vo.
- 2026-12-02 [argo-lo] Đăng ký đơn vị vào units.toml lúc lập Plan làm P-FIT-J-DO (shield check) đỏ cho tới khi test của từng AC chấm mã; báo trước cho phiên LÀM. shield check chạy ~4-5 phút.
- 2026-12-02 [secret-prod] ClassForMe không có PROD ở Secrets: khoá vòng Setup (chỉ vẽ env Project) ↔ Secrets (cần gán PROD). Authority chọn B (Setup luôn có hàng PROD, AC-334) + AC-333 (Hold to reveal luôn phản hồi); không làm A (Secrets luôn có PROD).
- 2026-12-02 Authority: chạy test trên Mac, không trên .203. shield check --cmd "bash mac-check.sh <chủ-AC>" (rsync worktree → Mac ~/jig-check/<nhãn>, zsh -lc make check; Mac có node 26, python 3.14 qua login shell). Script đang ở scratchpad phiên 2acffa04 — nên đưa vào tools/ (chủ jig-svc-loi) cho bền.
- 2026-12-02 make check trên Mac dừng ở tests/do_may.py (mồ côi, ca AC-170 «không có brew» hỏng vì Mac có brew thật) → chưa dùng Mac làm cổng shield check; test lẻ và e2e thì chạy Mac.
- 2026-12-02 tests/do_may.py:225 (ca AC-170 «không có brew») trên Mac gọi install_aws thật → pip thật (python Homebrew không có boto3); trên .203 xanh nhờ dict giả. Đề xuất sửa cỡ S (giả has_boto3, _start_install, fresh không aws); tệp mồ côi, chờ Authority chọn chủ (gần Setup).
- 2026-12-02 Nhiều chủ cùng worktree: shield check của chủ này thấy test dở của chủ kia (vd AC-334 thấy argo_lo AC-320 đang viết đỏ). Lần sau cân nhắc worktree riêng mỗi chủ khi chạy song song.
- 2026-12-02 [test-mac] Authority gật sửa tests/do_may.py (AC-335, giao jig-svc-setup dù tệp mồ côi).
- 2026-12-02 [test-mac] AC-335 xong (7474bc3c): make -k check trên Mac sạch ngoài P-FIT-J-DO đơn vị chưa làm → từ AC-322 cổng shield check chạy Mac qua --cmd mac-check.sh. do_1_1_mac và mac.py tự ssh, chạy thẳng từ .203.
- 2026-12-02 [ssh-cong] Authority «có làm luôn đi»: duyệt PRD+Plan+Stack Ports SSH cùng lúc (AC-336..338, gồm số cổng trên hàng tab M-S14).
- 2026-12-02 Test chập chờn gặp trong make check: tests/ssh_giu.py (AC-114), tests/argo_log.py (AC-259, tên tệp log theo phút) — chạy lẻ xanh; chưa mở AC sửa.
- 2026-12-02 [ssh-cong] AC-338: trang hỏi /ssh/cong kiem=1 mỗi 15 giây khi Host có tunnel → tunnel «Every time» tự mở lại ~3 giây sau khi master chết (trước chỉ khi Phiên nối lại). Báo Authority.
- 2026-12-02 [argo-lo] Ghi chú cho vo (chưa mở AC): toast Sign in đã đóng còn trong DOM 220 ms (lớp out), ppToast coi như còn hiện → lần từ chối mới trong khoảng đó không có toast.
- 2026-12-02 Phiên LÀM để lại vòng chờ `until ! pgrep -f "<lệnh>"` tự khớp chính nó → lặp mãi (5 cái, ~3 giờ). Cuối đợt dọn; dặn chủ dùng run_in_background thay vòng pgrep.
- 2026-12-02 [đóng] 20 AC (319..338) xong, shield check Mac xanh, chu kiem sạch, deploy xong; còn giao/ky chờ Authority thử thật; chưa push.
- 2026-12-02 [secret-loc] Lọc env Secrets: Authority chọn áp cả Secrets+Matrix+Files, chọn MỘT env (không chip nhiều); duyệt PRD+Plan+Stack cùng lúc. AC-339..341, M-SM12 (từ 03/12 là M-SM15).
- 2026-12-02 Mac có 2 ws chứa Project classforme: e1c39cf9 «CFM» (PROD=aeh-prod-saas) và cc346573 «ACN» (chưa gán PROD). Người dùng hay nhầm ws vì Secrets chỉ ghi tên Project.
- 2026-12-02 [tool] .sas-jig/shield/mac.py e2e chỉ nhận tests/e2e_*; e2e của màn ở man/*/tests/ không ghi biên bản được. mac.py MỒ CÔI (không chủ) — chờ Authority giao (đề xuất jig-svc-loi).
- 2026-12-02 [jk-tag] Authority «làm luôn. không cần test» cho AC-342: bỏ e2e, đo 1:1, shield check cả cây; chỉ biên lai. «làm xong tôi tự test luôn». Push nhánh jig-2.0.1 tới 5b7ef325 theo lời Authority.
- 2026-12-02 [route-mo-coi] Quét route cầu mất người gọi sau Midnight (so 80ccd900^ với HEAD): 14 nghi, 1 hồi quy thật (/tags Jenkins → AC-342); còn lại chủ ý (FR-176, Q-M3, Q-M8, M-ST4). Route chết: /phien-prod/ve-thap (loi), /thay-doi + bí danh /cho-duyet,/duyet* (cho). Bộ quét chuỗi bỏ sót ui/chung.js nạp qua __CHUNG__ và Swift appendingPathComponent.
- 2026-12-02 [2.0.2] Authority «oke build»: bump 2.0.2 (03c822ee), dmg ~/Downloads/Jig-2.0.2.dmg trên Mac, vượt cổng phat-hanh (thiếu giao/ky, Authority tự test). Không PR, không gửi .jigupdate. Hook guard_chu không tính câu trả lời qua AskUserQuestion là duyệt → hỏi duyệt LÀM bằng lời thường.
- 2026-12-02 [jk-rebuild] Authority «làm hết đi»: Rebuild giữ param gốc (AC-343) + sửa param trong hộp (AC-344). Không phải hồi quy Midnight; FR-184 thiết kế Rebuild như Trigger cùng tag.
- 2026-12-02 [hieu-nang] Authority «làm cả phần hiệu năng đi» (AC-345..349). Q2 không trả lời rõ → lead chọn AC-349 chỉ bật cho khoá tự khai (MR Git), màn khác giữ cũ. Nghẽn là GitLab N+1 + moi=1, không phải cầu.
- 2026-12-02 [hieu-nang] Nhiều chủ cùng worktree: `git commit -- <tệp>` lấy CẢ tệp → loi (AC-349) gói nhầm hunk AC-347 của git trong nguon/gitlab/client.py (9febbb88). Khi hai chủ có thể cùng chạm một tệp, xếp tuần tự hoặc dặn `git add -p`.
- 2026-12-02 [tool] .sas-jig/shield/bo_do.py:113 TEP_DO chỉ bắt receipt `tests/…` đứng đầu/ sau khoảng trắng → receipt `man/<màn>/tests/x.py` bị P-FIT-J-DO báo "không chạy tệp test nào" (lọt nếu tên có chữ `.test.`). Gặp ở AC-346/347. bo_do.py, mac.py MỒ CÔI → chờ Authority giao (đề xuất jig-svc-loi).
- 2026-12-02 [hieu-nang] Lỗ cho jig-svc-cho: approve từ Waiting (man/cho/cau/mr.py:65) chỉ xoá đệm "mr", không gl.drop_pages() → ngăn kéo Git cũ tới 60 s. Chưa mở AC.
- 2026-12-02 [sm-them] Authority: hộp Add missing fields hiện THẲNG giá trị nguồn, đọc NGAY khi mở hộp (chấp nhận N dòng reveal trong Activity). AC-350, AC-351 (gộp lỗi data-i).
- 2026-12-02 [2.0.3] Authority «phát hành đi»: 2.0.3 (a6035384), dmg ~/Downloads/Jig-2.0.3.dmg trên Mac, vượt cổng như 2.0.2. Không PR.
- 2026-12-02 PR #27 jig-2.0.1 → v2 (2.0.2 + 2.0.3, 75 commit). Remote là GitHub, base v2 (2.0.1 đã ở v2). Không tự merge.
- 2026-12-03 [jig-app] Mã §9 trùng với PR của khoalevan → bên mình đổi: M-J12→M-J13 (ô tag), M-SM12→M-SM15 (lọc env), M-ST15 AC-334 → bỏ hẳn (form PR #5 thay). Bản nội bộ cũng đã đổi theo (đem về 03/12).
- 2026-12-03 [jig-app] Authority: hàng PROD form workspace liệt kê mọi profile; bỏ Hold to reveal (AC-333) theo PR #7; giữ bộ chọn env có All (AC-339..341); /sm/so-env ghi một dòng Activity mỗi lần so. Để SAU: chốt PROD cho chép field thường từ PROD (sm.py:588) và /sm/truong (sm.py:503); test Rebuild UAT chờ duyệt (jenkins).
- 2026-12-03 [jig-app] Danh tính: commit cho jig-app dùng hphuong219 <77042020+hphuong219@users.noreply.github.com> (đặt ở .git/config của jig-app); global máy là người khác, factory-agent là email nội bộ — không để lọt. Hook guard_commit chặn cả `git merge` không có -m mã đơn vị.
- 2026-12-03 [jig-app] PR #8 sync-2.0.3 → main (2.0.3 + PR #5–#7, đóng #6 #7 khi merge). e2e_sm_hold_wk/e2e_sm_loc_wk chưa viết lại (đỏ); hook guard_twin chặn Edit trong jig-app/ — classifier không cho lead ghi dòng twin vào context/DECISIONS.md; Authority tự ghi hoặc dời jig-app ra ngoài. filter-branch: dùng `-- nhánh ^main`, đừng dùng khoảng có main (mất chữ ký, đổi hash).
- 2026-12-03 [2.1.0] Authority «phát hành 2.1.0»: eda3b3c4, dmg ~/Downloads/Jig-2.1.0.dmg trên Mac, vượt cổng giao/ky như 2.0.2. jig-app: PR #8 Authority squash 148f643 lúc 02:23 (trước khi lead đẩy thêm) → phần còn lại ở PR #9 (nhánh jig-2.1.0). Trước khi đẩy thêm vào PR, kiểm PR còn mở không.
- 2026-12-08 [bo-phien-prod] Ở jig-app không có ../shield/chu.py; dùng ../factory-agent/shield/chu.py --goc . (ai/kiem). cau/prod_session.py và cau/confirm.py thuộc jig-svc-setup (không phải loi). Mọi test phiên PROD ở tests/ mồ côi.
- 2026-12-08 [bo-phien-prod] Q-A: token sẵn sàng mà không đọc được quyền theo mục → nút BẬT kèm «Permission not checked», học từ 403 đầu (tắt mục đó + Activity).
- 2026-12-08 [bo-phien-prod] Q-B: KHÔNG spike PROD. Phiên lead chỉ implement + review code, «không chạy gì»; Authority tự chạy thử ở TEST ở phiên khác. Plan phải có mục việc Authority cần thử thật.
- 2026-12-08 [bo-phien-prod] Q-C API: chỉ tắt request dùng Keycloak; mã nhớ/Touch ID thay gõ mã PROD (gõ PROD vẫn bắt); luồng toàn GET ở PROD vẫn hỏi.
- 2026-12-08 [bo-phien-prod] Q-D: field thường PROD chép được sau khi Show; bỏ trang Secrets 1.22 /secret?cu=1 (AC-392).
- 2026-12-08 [bo-phien-prod] Q-E: PREPROD trên cụm PROD không trần 5 app («để full»), dù gõ «PROD» và kiểm token PROD.
- 2026-12-08 [bo-phien-prod] Q-F: route duyệt cũ /duyet* (Waiting) từ chối build PROD.
- 2026-12-08 [bo-phien-prod] Q-G: về env thấp mặc định BẬT 15 phút; chu.toml thêm cau/prod_access.py (setup), nguon/api/** (api). Test giao chủ qua man/*/tests/TESTS và tests/LOI, không qua chu.toml (tests/** ở ngoai). Q1 DUYỆT.
- 2026-12-08 [bo-phien-prod] Phiên song song cfm-devops-console-4d làm hiệu năng (11 AC) ở worktree jig-app-tang-toc, nhánh perf/tang-toc-2026-12-08 từ main 7f9388d; trùng tệp sm_boto, midnight(secret), jenkins_cfm, board/cho.js, connections, activity, shell.html, setup.js, api.js. Đã hẹn: họ merge trước, lead rebase trước LÀM.
- 2026-12-08 [AC-362..394] Plan bỏ phiên PROD gộp 8/8; units AC-355..394 đã khai (có khóa `after`); AC-367a→AC-393, Fill tách AC-394; đường găng là chuỗi Secrets 9 AC tuần tự.
- 2026-12-08 [AC-364] Lead chốt hợp đồng prod_access: register(nguon, fn, nen=True, quen=None), fn(ws), thêm peek(); kiem_lai giữ trạng thái cũ; Jenkins→Waiting dùng cum_loi.prod; Refresh giữ mục học từ 403 10 phút.
- 2026-12-08 [plan] Chủ hay đoán tên khóa của chủ khác (cho đoán loi["jenkins_prod"]); lúc gộp phải đối chiếu bên phát.
- 2026-12-08 [Q2] Authority duyệt Plan + Stack bỏ phiên PROD; phiên LÀM được chạy test đơn vị cục bộ (make check, node --test, test Python giả), không chạy app/e2e/hệ thật.
- 2026-12-08 [Q2-2] Waiting: build PROD quyền null được tick sẵn khi «chọn tất cả» (403 thì học).
- 2026-12-08 [Q2-3] Argo: không thêm cột quyền (lệch prototype có chủ ý), lý do hiện cạnh nút.
- 2026-12-08 [Q2-4] Authority chọn b2 «không chặn gì»: bỏ chốt D-79 phần Secrets không chép/gợi ý value PROD; chỉ giữ che mặc định + Show. AC-385 viết lại.
- 2026-12-08 [Q2-5] Fill PROD giữ «skipped: same value already»: route so value ở cầu (AC-394), value không về trang.
