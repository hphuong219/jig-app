# Phạm vi Project ở cầu: từng chỗ mở luồng, tiến trình con, bộ nhớ toàn cục (W19-2, AC-201)

Nguồn: rà bằng máy `cau/*.py` (không `cau/ssh/`) và tệp Python ở gốc mà cầu hay tiến trình con của cầu dùng. Phép thử «quét mã» ở `tests/pham_vi.py`
đọc lại mã và đỏ khi có chỗ mở luồng, tiến trình con, bộ nhớ toàn cục, `global` không có tên trong bảng này. Tên viết `tệp.tên`; chỗ mở luồng, tiến trình con viết `tệp.hàm()`.

**Luật.** Một yêu cầu HTTP chạy trong `du_an.scope(mã)` (header) hay `du_an.scope_selected()` (chưa có header: chụp Project đang dùng lúc bắt đầu). Một phạm vi giữ
nguyên một ảnh Project. Luồng nền mở bằng `owner.spawn` (bản sao `copy_context`, rồi `du_an.pin()`). Tiến trình con nhận `JIG_DU_AN` qua `owner.child_env`; mã lạ thì thoát.
Thứ thuộc một Project: khoá có mã Project (`runner.memory`), `owner.PerProject`, hay `owner.Plans`; `owner.forget(mã)` chỉ bỏ phần của Project đó.

**Đo (SM-W3).** `tests/pham_vi.py`, 25/11: 1 000 yêu cầu HTTP thật trên loopback, 32 luồng, hai Project trùng repo `svc`, trùng env UAT, khác tag AWS; khoảng 48 lượt đổi Project
giữa chừng, một job trigger chạy suốt, 50 kế hoạch gửi chéo, 252 yêu cầu không header, khoảng 326 tiến trình con: 0 lẫn. Đổi `ContextVar` thành biến toàn cục thì cùng lượt đo ra 212 lẫn.

**Chưa có header thì còn gì.** Từ đợt 2 (`REQUIRE_PROJECT_HEADER = True`) đường ghi thiếu header bị từ chối. Đường đọc thiếu header vẫn lấy Project đang dùng lúc nó tới; đổi Project giữa lúc đọc thì bỏ kết quả (`doi_du_an`) như 1.17.

## 1. Mở luồng, pool
| Chỗ | Thuộc | Xử lý | Phép thử giữ |
|---|---|---|---|
| `jenkins.begin()` | Project | `owner.spawn(run_batch)`: lô trigger giữ Project của yêu cầu, qua cả lúc đổi Project | job qua lúc đổi; quét mã |
| `sm.start_compare()` | Project | `owner.spawn(run_compare)` | Compare qua lúc đổi; quét mã |
| `xuat_nen.export_later()`, `xuat_nen._export_bg()` (AC-703; `sm` nạp lại tên) | Project | `owner.spawn` + `runner.task("")` sau khi nhả `sm_lock`: xuất DevOps nền sau Fetch, Save, Add missing; Cancel không giết; chống chồng ở `cau/export` (AC-715); không token, không value | `man/secret/tests/sm_xuat_nen.py` |
| `sm.run_compare()`, `sm._run_compare()` | cả Mac | `Timer` chỉ giết tiến trình con, không đọc Project | quét mã |
| `waiting.outside_pool`, `waiting.outside_start()` | từng Project | mỗi tác vụ một `copy_context()`, rồi `du_an.scope(mã của Project đang đọc)` | Waiting trong phạm vi khác; quét mã |
| `waiting.view()` | từng Project | như trên, pool của một lượt | như trên |
| `board.view()` (Waiting Midnight, `man/cho/cau/board.py`) | từng Project | pool của một lượt, mỗi tác vụ một `copy_context()` rồi `du_an.scope(mã của Project đang đọc)` | `man/cho/tests/cho_duyet.py`; quét mã |
| `runner._refresh()` | Project | `owner.spawn(go)`: làm mới nền khoá khai `cu_toi_da` (AC-349) giữ Project của yêu cầu; kết quả qua `_settle`, Project đổi repo thì bỏ; chạy trong `runner.task("")`: Cancel không giết lượt làm mới dùng chung (AC-474) | `tests/memo_gop.py`, `tests/tac_vu.py`; quét mã |
| `runner.submit()`, `runner.pmap()` | Project của nơi gọi | mỗi lần một `copy_context()`: mang Project và tác vụ (`X-Jig-Task`) của nơi gọi vào pool (D-102, AC-474) | `tests/tac_vu.py`; quét mã |
| `waiting_src.run()` (`nguon/jenkins/waiting_src.py`) | Project | tiến trình con `waiting_read.py` nhận `owner.child_env(project)`: Project nêu đích danh hay của phạm vi | quét mã |
| `prod_session.sign_in()` | cả Mac | `owner.spawn`: chỉ để dòng Activity ghi đúng Project lúc bấm | quét mã |
| `midnight._versions_bg()`, `midnight.check_all()` (Setup Midnight, `man/setup/cau/midnight.py`) | cả Mac | `owner.spawn` hỏi phiên bản công cụ ở nền (một lượt mỗi lúc, `_ver_busy`); `check_all` kiểm kết nối bằng pool của một lượt, mỗi đơn vị là token của cả Mac, không đọc Project | `man/setup/tests/setup_cau.py`; quét mã |
| `login.argo_login()` (FR-215: `nguon/argo/login.py`, trước là `argo.argo_login()`) | cả Mac | `owner.spawn`; xong thì bỏ đệm Argo ở mọi Project | đăng nhập Argo bỏ đệm mọi Project |
| `argo_xoa.run()` | Project | `owner.spawn`: việc xoá nền giữ Project của nơi gửi; mọi bước gọi `argo.child` (tiến trình con mang `JIG_DU_AN`) | `tests/argo_xoa.py` |
| `owner.spawn()` | — | nơi duy nhất gọi `threading.Thread` trong phần có Project | quét mã |
| `main.main()` | cả Mac | chuyển token, dò công cụ, cwd, mạng: không đọc Project | quét mã |
| `server` (mỗi yêu cầu một luồng của `ThreadingHTTPServer`) | Project | luồng mới không có phạm vi; `do_GET`, `do_POST` mở phạm vi | 1 000 yêu cầu |
| `cai_dat.install_aws()`, `cai_dat._start_install()`, `cai_dat.aws_login()`, `to_chuc.check()` | cả Mac | không đọc Project (`_start_install`: cài công cụ AWS, dựng lại venv sau khi chuyển thư mục, FR-140) | quét mã |
| `jenkins_cfm.mr_read()`, `jenkins_cfm.tag_commit()`, `doi_chieu_env.main()`, `doi_chieu_env.main_node()` | Project | pool trong tiến trình con: cả tiến trình chỉ có một Project (JIG_DU_AN) | 1 000 yêu cầu (tiến trình con) |
| `jenkins_cfm.table()` (AC-453) | Project | pool `TABLE_PAR` trong tiến trình con như `jenkins_cfm.mr_read()`: cả tiến trình chỉ có một Project (JIG_DU_AN); `set_pause` ghi lại rồi phát theo thứ tự env | `man/jenkins/tests/jenkins_bang_song_song.py` |
| `jenkins_cfm.plan_read()`, `jenkins_cfm.gate_par()` (AC-690) | Project | pool KE_HOACH_PAR / 6 trong tiến trình con ke-hoach-doc, gate: cả tiến trình một Project (JIG_DU_AN), một cụm (pin); client dựng một lần trước pool; stdout/stderr theo luồng | `man/jenkins/tests/ke_hoach_song_song.py` |
| `wf_cfm.cmd_replay_nhieu()`, `wf_cfm.replay_one()` (AC-692) | Project | pool `REPLAY_PAR` build × 3 GET trong tiến trình con `replay-xem-nhieu` của wf_cfm: cả tiến trình một Project (JIG_DU_AN), client theo cụm của từng URL; chỉ GET | `man/jenkins/tests/replay_song_song.py` |
| `waiting_read.read_jenkins()`, `waiting_read.read_cum()`, `waiting_read.read()` (AC-506) | Project | pool 2 cụm × `WAIT_PAR` build, Jenkins ∥ GitLab trong tiến trình con `waiting_read`: cả tiến trình một Project (JIG_DU_AN); `set_pause` ghi lại theo luồng rồi phát theo thứ tự cụm, build | `man/jenkins/tests/waiting_song_song.py` |
| `sm_boto.cmd_list()`, `sm_boto.cmd_get()` (AC-450: `nguon/aws/sm_boto.py`) | Project | pool `LUONG` trong tiến trình con chạy trong venv, mang `--project` của phạm vi: cả tiến trình chỉ có một Project | `man/secret/tests/sm_boto_song_song.py` |
| `sm_boto.cmd_so()` (AC-699: `nguon/aws/sm_boto.py`, gọi qua `sm_ds.plan_upload` → `sm_ds._run`) | Project | pool `LUONG` (GetSecretValue của dry-run Push) trong tiến trình con chạy trong venv: cả tiến trình một Project; nạp hàm skill ghim bằng importlib, client dựng một lần trước pool, SystemExit bắt trong luồng; plan ghi `plans/upload_plan.json` dưới `sm.plan_file` như skill | `man/secret/tests/sm_so_golden.py` |
| `connections.check_due()` (AC-460) | cả Mac | `owner.spawn` mỗi dịch vụ quá hạn rồi join; token của cả Mac, không đọc Project; lượt `setup_check` bị huỷ (tác vụ của Setup) không ghi `note`; luồng chờ ké nhận `huy` thì tự kiểm lại một lần (AC-486) | `tests/ket_noi.py`, `tests/khung_huy.py` |
| `gl_cmd.mr_list()` (PRD Jig Midnight FR-186: `nguon/gitlab/gl_cmd.py`) | Project | pool trong tiến trình con như `jenkins_cfm.mr_read()`: cả tiến trình chỉ có một Project (JIG_DU_AN); Open, Merged, Closed qua lô GraphQL (pool 2 riêng), discussions từng MR mở song song với GraphQL (AC-505) | `man/git/tests/gl_lenh.py` |
| `gl_cmd.mr_rows()` (AC-504 FR-272: `nguon/gitlab/gl_cmd.py`) | Project | pool trong tiến trình con đọc các MR đã tick (chi tiết, approvals, discussions song song): cả tiến trình chỉ có một Project (`JIG_DU_AN`) | `man/git/tests/gl_lenh.py` |
| `gl_cmd.mr_view()` (AC-347 FR-225, AC-695 FR-314: `nguon/gitlab/gl_cmd.py`) | Project | pool 5 luồng trong tiến trình con đọc chi tiết, approvals, tệp đổi, discussions và job theo `pl` (nếu có) song song; job đọc ở vòng 2 khi thiếu `pl` hay `pl` không khớp head pipeline: cả tiến trình chỉ có một Project (JIG_DU_AN) | `man/git/tests/gl_lenh.py`, `mr_nhan.py` |
| `prod_access._bat_dau()`, `prod_access._giam()` (PRD bỏ phiên PROD FR-233: `cau/prod_access.py`) | cả Mac, theo workspace truyền tường minh | `owner.spawn(_giam)` một lượt mỗi khoá (nguon, ws) (`_dang`); `_giam` `owner.spawn(_goi)` chạy phép kiểm của chủ nguồn rồi `join(TIMEOUT=10)`, quá giờ thì ghi loi/qua_gio, kết quả về muộn bị bỏ (thế hệ `_gen`); không đọc Project | quét mã; `man/setup/tests/prod_access.py` |

## 2. Tiến trình con
| Chỗ | Thuộc | Xử lý | Phép thử giữ |
|---|---|---|---|
| `wf.run()` (`nguon/jenkins/wf.py`), `wf_cfm.cmd_buoc()` (tiến trình con, pool đọc wfapi của nhiều build) | Project | `wf.run` gọi `wf_cfm.py` với `owner.child_env("")`: tiến trình con mang Project của phạm vi, token của đúng cụm chỉ ở tiến trình con; `cmd_buoc` chạy trong tiến trình con đó, không có trạng thái Project riêng | `man/jenkins/tests/jenkins_hang.py`; quét mã |
| `midnight._ask_version()` (Setup Midnight) | cả Mac | hỏi `<công cụ> --version` với PATH, HOME, LANG tối thiểu; không đọc Project, không token | quét mã |
| `midnight.argo_prod_login()`, `midnight._run_argo_prod()` (Setup Midnight, D-43) | cả Mac | Sign in to Argo của phần PROD: `owner.spawn` chạy một luồng nền mỗi lúc (`_argo_prod_lock`), luồng mở tiến trình con `argo_sso.py` với `owner.child_env(JIG_ARGO_CUM="prod")`; token đọc từ ống, vào Keychain `ARGO_PROD_TOKEN` qua chốt chung với ô dán token (D-18); không đọc Project | quét mã |
| `runner.run()` | Project | `owner.child_env`; lệnh ghi ngoài phạm vi thì dừng khi `REQUIRE_PROJECT_HEADER`; qua `child_run`: nhóm riêng, đăng ký theo `id` tác vụ, Cancel thì `killpg` (AC-474) | JIG_DU_AN của mọi tiến trình con; `tests/tac_vu.py` |
| `runner.child_run()` | Project | `env=None` → `owner.child_env()`; người gọi truyền `env` thì phải dựng từ `child_env`; stdin `/dev/null` trừ khi có `input`; nhóm tiến trình riêng, đăng ký theo `id` tác vụ; tác vụ đã huỷ → rc 130 không mở con, bị Cancel giết → rc 131 kèm phần đã đọc (D-102, AC-474) | `tests/tac_vu.py`; quét mã |
| `client.run()` (PRD Jig Midnight FR-186 đến FR-190: `nguon/gitlab/client.py`, chạy `nguon/gitlab/gl_cmd.py`) | Project | như `runner.run()`: `owner.child_env`; lệnh ghi (mr-dong, mr-gop) ngoài phạm vi thì dừng; đệm danh sách qua `runner.memo` theo Project | `man/git/tests/mr_dong.py` |
| `client.run_sm()` (FR-215: `nguon/aws/client.py`, trước là `sm.run_sm()`) | Project | `owner.child_env`, kèm `--project` là tag của phạm vi | như trên |
| `sm_ds._run()` (PRD Jig Midnight FR-202, FR-204: `nguon/aws/sm_ds.py`, chạy `nguon/aws/sm_boto.py` trong venv) | Project | `owner.child_env`, kèm `--project` là tag của phạm vi; đệm danh sách qua `runner.memo` theo Project và profile | như trên |
| `sm.run_compare()`, `sm._run_compare()` | Project | `owner.child_env`: `doi_chieu_env.py` đọc `SERVICES` theo JIG_DU_AN | như trên |
| `argo.argo_list()`, `argo.child()` | Project | `owner.child_env` qua `child_env`; tag, env, repo lấy từ phạm vi | như trên |
| `cum.prod_ready()` (AC-379: `nguon/argo/cum.py`, đăng ký `prod_access`) | cả Mac | tiến trình con `argo_token.py san-sang` (một GET userinfo, hết giờ 7 s, không in token); địa chỉ và token Argo PROD là toàn cục; chưa có URL Argo PROD thì không chạy tiến trình con; Project đầu chỉ dùng để đặt JIG_DU_AN (AC-413, D-80) | `man/argo/tests/argo_prod.py` |
| `anh.rollout()` | Project | `owner.child_env` qua `child_env` của nguon/argo/anh.py (cột Argo của màn Jenkins); tag, env, repo lấy từ phạm vi | như trên |
| `argo._list_guard`, `argo._list_locks` | Project | khoá theo `runner.counter_lock("argo-app")` bọc `runner.memo`: lời gọi đồng thời lúc đệm lạnh chờ rồi trúng đệm, một app-ds | `tests/argo_sync.py` (AC-322) |
| `argo_log.lines()` | Project | `owner.child_env` qua `argo.child_env`; app, pod, container đã chốt thuộc app của bảng Project (Why?) | `tests/argo_log.py` |
| `argo_log.follow()` | Project | Jig Midnight FR-198 Live tail: tiến trình con `argo_token.py log … follow` mang `owner.child_env` qua `argo.child_env`; luồng đọc ống mở bằng `owner.spawn`; pod đã chốt thuộc app của bảng Project (Why?); trang huỷ thì giết tiến trình con | `man/argo/tests/argo_cau_midnight.py` |
| `midnight._locate()`, `midnight._locate_one()` (Secrets Midnight, `man/secret/cau/midnight.py`, D-76) | Project | dò profile AWS có secret của từng env bằng `locate` của skill (`sm.sm_measure`): `owner.spawn` mỗi env một luồng mang phạm vi Project của yêu cầu, ghi `aws.measured` (PerProject); một env chỉ một luồng mỗi lúc (`_loc_run`), đệm 10 phút (`_loc_at`); chỉ tên profile, không token, không value | `man/secret/tests/sm_midnight.py` |
| `argo_log.reveal()` | cả Mac | `open -R` một tệp trong ~/Downloads cầu vừa ghi, không đọc Project | quét mã |
| `midnight.show_in_finder()` (Secrets › Files on Mac, `man/secret/cau/midnight.py`) | Project | `open -R` một tệp `aws_secrets_*` trong thư mục resources của Project của phạm vi; tên không có đường | `man/secret/tests/sm_repo_dung.py` |
| `argo_hoi.open_terminal()` | cả Mac | osascript mở Terminal gắn vào phiên tmux của Ask Claude (không có tmux thì chạy `claude` thẳng); lệnh chỉ có đường tmux, claude và tên phiên đã quote, không đọc Project | `tests/argo_hoi.py` |
| `argo_hoi.start_claude()` | cả Mac | tmux socket riêng `fa-cau-hoi` dựng phiên tách rời chạy `claude` ở thư mục cố định `~/.config/fa-cau/ask-claude`; không đọc Project, Terminal đóng thì phiên tự huỷ | `tests/argo_hoi.py` |
| `argo_hoi.tm()` | cả Mac | tmux trên socket `fa-cau-hoi`: chờ ô nhập của Claude, dán câu hỏi (dựng trong phạm vi Project của yêu cầu) bằng bracketed paste rồi xoá bộ đệm, tắt phiên khi Terminal không mở được | `tests/argo_hoi.py` |
| `login.run_argo_login()` (FR-215: `nguon/argo/login.py`), `prod_session._argo_part()` | cả Mac | `owner.child_env` (vô hại) | quét mã |
| `argo_hoi.to_clipboard()` | cả Mac | `pbcopy` chép câu hỏi đã che; không đọc Project (FR-215: trước dùng `ask.to_clipboard` của màn SSH) | `tests/argo_hoi.py` |
| `project.searched()`, `export._mot_luot()` (AC-715: gọi từ `run_export`, `_xuat_cho`) | Project, cả Mac | `owner.child_env` | quét mã |
| `project.scan()`, `runner.live()`, `jenkins_cfm.find_project()`, `jenkins_cfm.wide_search()` | Project | Find của form workspace (M-ST15): `owner.spawn` quét mã song song với Jenkins; `live` chạy con trong nhóm tiến trình riêng với `owner.child_env` để Cancel giết hết; `live` đăng ký theo `id` tác vụ, Cancel của tác vụ → rc 131 (AC-474) | `man/setup/tests/tim_du_an.py` |
| `project.scan_code()` | Project | `owner.child_env`: `quet_kha_nang.py --gitlab` chỉ nhận đường GitLab của các repo, không đọc Project (FR-141, 1.21) | quét mã |
| `prod_session._run()` | cả Mac | gọi AWS CLI, không phải mã của Jig | quét mã |
| `cai_dat._run_install()`, `cai_dat._run_login()`, `cai_dat.aws_list()`, `do_may.check()`, `do_may.chrome_app()`, `do_may.has_clt()`, `do_may.shell_path()`, `keychain._run()`, `argo_sso.open_chrome()`, `jig_check.head_sha()`, `jig_check.remote_name()` | cả Mac | công cụ hệ thống, không đọc Project | quét mã |
| `sso.start()`, `sso._run()`, `sso._version()` (PRD Jig Midnight FR-201: `nguon/aws/sso.py`, `aws sso login`, PKCE khi CLI ≥ 2.22, `--use-device-code` khi CLI cũ hơn — FR-229, AC-357; `start()` gọi `_version()` chạy `aws --version` trần 5 s, nhớ theo tệp aws — AC-705) | cả Mac | phiên SSO là của máy, không đọc Project; `Timer` chỉ giết tiến trình con khi quá 300 giây | quét mã |
| `sso.sts()` (PRD bỏ phiên PROD FR-228: `nguon/aws/sso.py`, `aws sts get-caller-identity --profile P`, timeout 8 s) | cả Mac | phiên SSO là của máy, không đọc Project; chỉ giữ Arn, Account; bỏ stderr | quét mã |

## 3. Bộ nhớ của tiến trình cầu
| Chỗ | Thuộc | Xử lý | Phép thử giữ |
|---|---|---|---|
| `jenkins.replay_plans` (Midnight: Replay, Retrigger Helm, Rebuild) | Project | `owner.Plans`: kế hoạch mang Project, gửi từ Project khác là 409; bỏ khi đặt lại mã | `tests/pham_vi.py` AC-203; `man/jenkins/tests/jenkins_replay.py` |
| `wf._done`, `wf._names`, `wf._tried`, `wf._lock` (`nguon/jenkins/wf.py`) | từng Project | khoá có tiền tố mã Project (`_k`: «Project\|url», «Project\|job»): chi tiết build đã xong, tên stage của job, hạn hỏi lại; khoá chỉ bọc đọc/ghi dict | `man/jenkins/tests/jenkins_hang.py` |
| `client._prod`, `client._prod_lock` (`nguon/jenkins/client.py`, AC-373) | cả Mac | dòng C-PROD-1 gần nhất của Jenkins PROD theo địa chỉ máy (san_sang 5 phút, lỗi 30 s; không token); `forget_prod` xoá hết; khoá chỉ bọc đọc/ghi dict | `man/jenkins/tests/jenkins_san_sang.py` |
| `client._rights`, `client._rights_lock`, `client._hoc`, `client._bay`, `client._hoi`, `client._queue_submit()` (`nguon/jenkins/client.py`, AC-603) | cả Mac | quyền submit build PROD theo (địa chỉ PROD, id user Jenkins, url, id input), không token (D-111); 10 phút, quá 60 s kiểm nền `quyen-duyet` một luồng mỗi (địa chỉ, user), Context rỗng, Project nêu đích danh; `_hoc` học 403 10 phút, Refresh không xoá | `man/jenkins/tests/waiting_quyen.py` |
| `client._queue_job()` (`nguon/jenkins/client.py`, AC-605) | cả Mac | quyền Build/Replay theo job ở màn Jenkins, khoá (địa chỉ PROD, id user, "job", Project, env) trong `_rights`/`_bay`/`_hoi` của AC-603, không token (D-111); quá 60 s kiểm nền `quyen <env>` một luồng mỗi khoá, Context rỗng, Project nêu đích danh; học 403 trong `_hoc` 10 phút, Refresh không xoá | `man/jenkins/tests/jenkins_quyen.py` |
| `quyen_doc.quyen_job_B()` (`nguon/jenkins/quyen_doc.py`, AC-602) | tiến trình con | pool đọc trang HTML job PROD (đường B), trong tiến trình con `quyen`; `set_pause` có `_PAUSE_LOCK` | `man/jenkins/tests/jenkins_quyen.py` |
| `sm_ds._quyen`, `sm_ds._quyen_khoa`, `sm_ds._quyen_chay`, `sm_ds.check_later()` (`nguon/aws/sm_ds.py`, AC-383) | cả Mac | quyền đọc/ghi từng secret PROD theo profile (role đổi thì bỏ cả kết quả simulate lẫn điều đã học); chỉ tên, ARN, cờ, lý do, không value; 10 phút; `check_later` chạy `quyen` ở nền qua `owner.spawn`, một lượt mỗi profile; AccessDenied thật ghi đè ngay; Sign in lại (`moi`) xoá | `man/secret/tests/sm_midnight.py` |
| `midnight.push_plan()`, `sm_ds._quyen_bay`, `sm_ds._quyen_the_he` (AC-700) | cả Mac (bản nhớ theo profile); luồng mang Project của request | `push_plan` PROD `owner.spawn` kiểm quyền ghi song song với dry-run; `permissions` một lượt `quyen` mỗi (profile, role), người đến sau chờ Event không giữ `_quyen_khoa`; `forget()` tăng thế hệ: lượt cũ không ghi, request sau không gộp; chỉ ARN, cờ, lý do, không value | `man/secret/tests/sm_quyen_song_song.py` |
| `sm_ds._ten_khoa`, `sm_ds._ten_khoa_lock` (AC-702: `nguon/aws/sm_ds.py`) | cả Mac (bản nhớ theo profile) | tên key đã đọc của secret theo profile, gửi `sm_boto list --nho -` qua stdin: mốc đổi khớp thì không GetSecretValue lại; chỉ ARN, mốc đổi, tên key, không value, không `doc`; secret bị từ chối không nhớ; trần 4 000 mục mỗi profile, 32 profile; `forget()` (Refresh) bỏ, lượt list bắt đầu trước `forget` không ghi (thế hệ AC-700) | `man/secret/tests/sm_ds_nho.py` |
| `prod._moi` (`nguon/aws/prod.py`, AC-382) | cả Mac | thời điểm `forget_prod` gần nhất (một số, không token); trong 20 s lần kiểm nền chạy sts | `man/secret/tests/sm_midnight.py` |
| `midnight._memo`, `midnight._lock`, `midnight._versions`, `midnight._ver_busy` (Setup Midnight) | cả Mac | kết quả kiểm gần nhất theo đơn vị kết nối (tên người, phạm vi; không token) và phiên bản công cụ theo đường; một lượt hỏi phiên bản mỗi lúc | `man/setup/tests/setup_cau.py` |
| `midnight._argo_prod`, `midnight._argo_prod_child`, `midnight._argo_prod_lock` (Setup Midnight, D-43) | cả Mac | trạng thái đăng nhập Argo PROD đang chờ (cờ đang chờ, câu báo, cờ huỷ; không token) và tiến trình con đang mở để Cancel giết được; một lượt mỗi lúc | `man/setup/tests/setup_cau.py` |
| `env_profile._lock` (`nguon/aws/env_profile.py`) | cả Mac | bọc đọc-gộp-ghi tệp `aws-env.json` (profile AWS theo env của từng workspace); không token | `man/secret/tests/sm_midnight.py` |
| `midnight._loc_at`, `midnight._loc_run`, `midnight._loc_err`, `midnight._loc_again`, `midnight._loc_lock` (Secrets Midnight, D-76) | Project | lúc `locate` xong, cờ đang dò, câu lỗi của lần dò gần nhất (S3) và cờ dò thêm một lượt khi Refresh đến lúc đang dò (S2) theo env, PerProject (Project này không thấy của Project kia); khoá bọc kiểm-rồi-đặt cờ; chỉ tên env và câu lỗi đã che account id | `man/secret/tests/sm_midnight.py` |
| `du_an._base`, `du_an._switches` | cả Mac | Project đang dùng: gán nguyên ảnh mới, đọc nguyên ảnh | đua đổi Project |
| `du_an._scope` | yêu cầu, luồng | `ContextVar` | 400 tác vụ ở 16 luồng |
| `workspaces._asked` | yêu cầu, luồng | `ContextVar`: workspace của cửa sổ gửi yêu cầu (header, `?ws=`); không nêu thì theo `workspace.json` | hai cửa sổ hai workspace (`tests/gop.py`) |
| `du_an._versions` | Project | số bản định nghĩa: phạm vi cũ biết mình cũ (`outdated`) | sửa repo giữa lúc đọc |
| `du_an.guard` | cả Mac | khoá đọc-sửa-ghi `du-an.json`, loại trừ xoá/sửa Project với giữ khoá job | xoá Project đang có job |
| `owner._drops`, `owner.plan_stores`, `owner._jobs` | cả Mac | danh sách hàm bỏ phần của một Project, kho kế hoạch (đặt lại mã thì bỏ hết), khoá job; chỉ thêm lúc nạp module | after_project_switch chỉ của một Project |
| `runner.memory`, `runner.read_ok` | Project | khoá `mã|…`; bỏ theo Project | bộ đệm hai Project |
| `argo` khoá `argo-tv` (`runner.memory`, AC-511) | Project | ánh xạ app → (repo, env), mỗi mục sống 10 phút; không bị `delete_buffer` của việc ghi xoá; `drop_memory` bỏ khi Project đổi | `man/argo/tests/argo_cau_midnight.py` |
| `argo.tim()` khoá `argo-tim:<cụm>` (`runner.memo`, 20 s) | Project | danh sách gọn của cụm (tên, sync, health, revision, ảnh rút gọn, cua_du_an/goi_y/vao_bang theo tag và repo của Project), không token; chỉ `tim()` đọc, `find_app`/`read_target` không đọc; `owner.on_change` bỏ khi Project đổi repo | `man/argo/tests/argo_tim.py` (AC-550) |
| `argo` khoá `argo-ngoai` (`runner.memory`, ghi dưới `du_an.guard`) | Project | app → (env, lúc thấy): chỉ `tim()` nạp đúng dòng vừa trả cho trang, sống 10 phút, trần 200; chỉ `read_target_doc` đọc (đường đọc vi-sao, log, log/song, log/tai, hoi); đường ghi không đọc | `man/argo/tests/argo_tim.py` (AC-552) |
| `argo` khoá `argo-logdich:<app>` (`runner.memo`, AC-512) | Project | `{pod: (luc, ns, containers)}` 60 s mỗi pod, không token; `argo_xoa.work` bỏ đệm của app | `tests/argo_log.py` |
| `runner._flights`, `runner._flights_lock` | Project | lượt đọc đang chạy theo (khoá `mã|…`, phiên bản Project, thế hệ) (FR-226, AC-348, AC-712): request trùng khoá chờ lượt đó; Project đổi repo hay đệm vừa bị bỏ thì không gộp vào lượt cũ; khoá đệm ở vị trí 0; mỗi request tự kiểm Project rồi ghi đệm | `tests/memo_gop.py`, `tests/dem_the_he.py` |
| `runner._the_he`, `runner._xoa_het`, `runner._dem` | Project (khoá `mã|…`); `_xoa_het` cả Mac | thế hệ của khoá đệm (AC-712): mọi đường xoá khỏi `runner.memory` gán số mới từ bộ đếm chỉ tăng `_dem`, `clear` gán `_xoa_het`; không bao giờ dọn; đọc và tăng dưới `du_an.guard` | `tests/dem_the_he.py` |
| `runner._refreshing` | Project | khoá `mã|…` đang làm mới nền (AC-349): một khoá một luồng nền; xong hay lỗi thì gỡ | `tests/memo_gop.py` |
| `runner._task` | yêu cầu, luồng | `ContextVar`: `id` tác vụ từ header `X-Jig-Task` (`routes.open_scope`, D-102); `owner.spawn`, `runner.submit`/`pmap` mang theo; `runner.task("")` rời tác vụ | `tests/tac_vu.py` |
| `runner._live`, `runner._huy`, `runner._tasks_lock` | cả Mac | Popen đang mở theo `id` tác vụ (Cancel `killpg`), cả socket HTTP của `runner.open_url` (AC-475; huỷ = `shutdown`), bia mộ `id` đã huỷ 30 phút tối đa 512 mục; không token, không Project; không tách theo Project để Cancel (`POST /tac-vu/huy`, `mac_post`) dừng được tác vụ của Project đã đổi đi (AC-474) | `tests/tac_vu.py`, `tests/tac_vu_http.py` |
| `jenkins.plans`, `mr.tag_plans` (FR-215: `man/git/cau/mr.py`), `sm.push_plans`, `argo.sync_plans` | Project | `owner.Plans`, mỗi kế hoạch có `du_an`; gửi từ Project khác là 409 | kế hoạch A gửi từ B |
| `jenkins.jobs` | Project | mỗi job có `du_an`; `/lich-su` lọc, `/viec/` của Project khác là 409 khi yêu cầu nêu Project | job của A xem từ B |
| `jenkins.job_lock`, `mr.tag_lock`, `sm.sm_lock`, `sm.compare_lock` | cả Mac | một việc mỗi lúc như cũ; `owner.JobLock` nhớ Project đang giữ, không chặn đổi Project | câu báo nêu Project; `dang_chay` |
| `sm.plan_locks` | từng tệp | mỗi tệp kế hoạch của skill một khoá: lập (skill ghi, cầu đọc) và chạy không chen nhau | dry-run của B chen giữa lúc A đẩy |
| `client.measured` (FR-215: `nguon/aws/client.py`, trước là `sm.measured`) | Project | `owner.PerProject`; `project.sm_done` không ghi khi bị huỷ (AC-486) | profile chứng minh ở A không dùng ở B, `tests/khung_huy.py` |
| `sm.compare_running` | cả Mac, mang `du_an` | tiến độ chỉ hiện ở Project đang so | Compare của A không hiện ở B |
| `project.finds`, `project.finds_lock` | cả Mac | lượt Find theo mã ngẫu nhiên của trang (tối đa 8): tiến độ, tiến trình con để Cancel; không token; bảng kết quả vẫn ở `last_scan` theo Project; `Find._scan` (`owner.spawn`) bọc `runner.task("")`: quét mã của Project đã lưu chạy nốt khi Cancel tác vụ; quét chưa lưu dừng qua `/du-an/tim/huy` (AC-486) | `man/setup/tests/tim_du_an.py`, `tests/khung_huy.py`, `man/setup/tests/tim_du_an.py` |
| `project.last_scan`, `project.last_group` | Project | `owner.PerProject`; lưu repo xong vẫn giữ, xoá Project thì bỏ | bảng quét của A |
| `argo.sync_running` | Project | `owner.PerProject` | tiến độ sync của A hỏi từ B |
| `login.argo_lock`, `login.argo_children`, `login.argo_reports`, `login.argo_app`, `login.argo_app_lock` (FR-215: `nguon/argo/login.py`) | cả Mac | một phiên đăng nhập Argo | quét mã |
| `argo.commit_memo` | Project | khoá (mã Project, repo, tag); `owner.on_change` bỏ phần của Project đổi repo hay bị xoá | commit A không trả cho B (`tests/argo_commit.py`) |
| `argo.revision_memo`, `argo.memo_lock` | cả Mac | revision theo tên app Argo (duy nhất trên Argo), `find_app` của Project đang chọn chốt trước khi tra đệm; khoá chỉ bọc đọc/ghi dict | `tests/argo_why.py` |
| `argo_xoa.delete_plans` | Project | `owner.Plans`, mỗi kế hoạch có `du_an`; gửi từ Project khác là 409 (`_foreign_plan`) | `tests/argo_xoa.py` |
| `argo_xoa.jobs`, `argo_xoa.running`, `argo_xoa.jobs_lock` | Project | mỗi việc mang `du_an`, tiến độ chỉ đọc được từ đúng Project; `running` khoá (mã Project, app): một việc mỗi app | `tests/argo_xoa.py` |
| `argo_log.written`, `argo_log.written_lock` | cả Mac | tên tệp Download cầu đã ghi trong phiên, để Show in Finder chỉ mở đúng tệp đó; không có nội dung log | `tests/argo_log.py` |
| `argo_log.streams`, `argo_log.streams_lock` | cả Mac | Jig Midnight FR-198: tiến trình con Live tail đang mở theo mã cửa sổ (tối đa 4, mỗi cửa sổ một luồng); không có nội dung log, không Project nào đọc được luồng của cửa sổ khác | `man/argo/tests/argo_cau_midnight.py` |
| `waiting.cache`, `waiting.last_ok`, `waiting.outside_running`, `waiting.lock` | từng Project | khoá là mã Project; Project đổi thì bỏ, lượt đang đọc không ghi lại | sửa repo giữa lúc đọc |
| `board.cache`, `board.board_lock` (Waiting Midnight) | từng Project | khoá là mã Project rồi nguồn (Jenkins, GitLab); `owner.on_change` bỏ phần của Project đổi repo hay bị xoá; lượt đọc mà Project đổi giữa chừng không ghi lại | `man/cho/tests/cho_duyet.py` |
| `activity.memory_mark` | yêu cầu | `threading.local`: cờ mã nhớ của luồng; lô nền nhận qua `ma_nho` của kế hoạch | `tests/ma_nho.py` |
| `codes.code_lock`, `codes.wrong_streak`, `codes.lock_until`, `codes.remembered_until` | cả Mac | mã xác nhận của máy | `tests/ma_nho.py` |
| `matrix.state_lock`, `request.lock`, `workspaces.lock` | cả Mac | khoá đọc-sửa-ghi tệp | 1 000 yêu cầu |
| `tools.slots` | cả Mac | chỗ giữ đường của từng công cụ (FR-83); màn, nguồn ghi một lần lúc nạp module (FR-215) | quét mã |
| `connections.state`, `connections.checked_at`, `connections.lock` | cả Mac | trạng thái kết nối; không đổi khi lượt kiểm bị huỷ (AC-486) | quét mã, `tests/khung_huy.py` |
| `connections.busy`, `connections.busy_lock` (AC-460) | cả Mac | lượt kiểm đang chạy theo dịch vụ; người gọi sau chờ và nhận bản sao kết quả | `tests/ket_noi.py` |
| `board.flight` (AC-459, Waiting Midnight) | từng Project | khoá single-flight theo mã Project; chỉ giữ Lock, không giữ dữ liệu | `man/cho/tests/cho_duyet.py` |
| `board.gen` (AC-697, Waiting Midnight) | từng Project | khoá (mã Project, nguồn); `forget` tăng dưới `board_lock`; `_read_once` chụp cùng khối với `have` và không ghi nguồn đã đổi thế hệ; `drop()` không xoá | `man/cho/tests/cho_duyet.py` |
| `prod_session._lock`, `prod_session._session`, `prod_session._secret`, `prod_session._flags`, `prod_session._job`, `prod_session._child` | cả Mac | phiên PROD của máy | `tests/prod_session.py` |
| `codes.APP_KEY` (FR-215: trước là `setup.APP_KEY`) | cả Mac | khoá của app | `tests/cai_dat.py` |
| `jenkins_cfm.PAUSE` (tiến trình con) | cả Mac | bật ở lệnh đọc nền (`bang`, `toi`, `cho-duyet`, `cho-toi`, Waiting) lúc khởi động: cụm Jenkins vừa từ chối token (401, 403) thì không gọi lại trong 15 phút; trạng thái ở `jenkins-tam-ngung.json` theo địa chỉ cụm, không thuộc Project | `man/jenkins/tests/jenkins_prod_tu_choi.py` |
| `jenkins_cfm._Luong` (AC-690) | tiến trình con | threading.local giữ argv, đầu ra, chỉ số của luồng trong pool ke-hoach-doc, gate | `man/jenkins/tests/ke_hoach_song_song.py` |
| `jenkins_cfm._PAUSE_REC`, `jenkins_cfm.recorded()` (AC-506) | tiến trình con | threading.local: bộ ghi tạm ngừng theo luồng (`set_pause` chỉ ghi lại khi luồng có log), luồng chính phát lại bằng `replay()` | `man/jenkins/tests/waiting_song_song.py` |
| `codes.request` (FR-171, Midnight) | một yêu cầu (threading.local của luồng đang phục vụ) | đường đang chạy có cần mã không, server đã kiểm mã chưa; xoá ở cuối yêu cầu (`codes.route_end`) | `tests/xac_nhan.py` |
| `goi_api.kc_card`, `goi_api.run_vars`, `goi_api.lock` | Project | khoá `(mã, env)` sẵn có; mã lấy từ phạm vi | 1 000 yêu cầu |
| `goi_api.kc_state` | Project | khoá `(mã, "PROD")`; xoá khi lưu Settings, Fetch lại secret PROD hay Check again (AC-387) | một dòng mỗi Project |
| `cai_dat.env_lock`, `cai_dat.settings_lock`, `cai_dat.aws_lock`, `cai_dat.install_report`, `cai_dat.aws_report`, `cai_dat.aws_children`, `cai_dat.migration_report`, `cai_dat.last_items`, `to_chuc._lock`, `do_may._lock`, `do_may._shell_path`, `do_may._clt` | cả Mac | công cụ, AWS, địa chỉ của máy | quét mã |
| `sso.login`, `sso._child`, `sso._lock` (PRD Jig Midnight FR-201: `nguon/aws/sso.py`) | cả Mac | một lượt đăng nhập SSO mỗi lúc; chỉ giữ pha và mã thiết bị trong bộ nhớ, không token, không output | quét mã |
| `sso._sts_memo`, `sso._sts_lock` (PRD bỏ phiên PROD FR-228: `nguon/aws/sso.py`) | cả Mac | nhớ kết quả sts 60 giây theo profile (rc, arn, account, luc), không token | quét mã |
| `sso._ver_nho`, `sso._ver_lock` (PRD giảm gọi FR-316, AC-705: `nguon/aws/sso.py`) | cả Mac | nhớ phiên bản AWS CLI của Sign in theo (đường thật, mtime, cỡ tệp `aws`), một mục; chỉ đường, mtime, cỡ và cặp phiên bản, không token | quét mã |
| `prod_access._dang_ky`, `prod_access._cache`, `prod_access._dang`, `prod_access._gen`, `prod_access._lock` (PRD bỏ phiên PROD FR-233: `cau/prod_access.py`) | cả Mac, khoá theo (nguon, workspace) | sổ phép kiểm C-PROD-1 và hàm co («đã cấu hình», FR-242) của 4 chủ nguồn; bộ đệm dòng C-PROD-1 (60 s khi tốt, 15 s khi lỗi), chỉ giữ khoá C-PROD-1, không token, không value; forget() xoá và tăng thế hệ | quét mã; `man/setup/tests/prod_access.py` |
| `export._dk`, `export._dang`, `export._them`, `export._luot`, `export._kq` (AC-715) | cả Mac | một lượt devops_xuat tại một lúc; lượt nền gộp «chạy thêm», setup_export chờ đúng lượt của mình; tắt chia sẻ chờ lượt đang chạy rồi mới gỡ tệp | `man/setup/tests/xuat_khoa.py` |
| `keychain._nho`, `keychain._gen`, `keychain._khoa` (AC-502) | cả Mac | cờ có/không và exp theo tên token, TTL 20 s đồng hồ tường có chặn lùi; không value (D-111); thế hệ theo tên, chỉ ghi khi khớp; put/delete/forget/Check everything bỏ | `man/setup/tests/keychain_dem.py` |

## 4. Tệp trên đĩa hai Project có thể cùng ghi
| Tệp | Trước | Nay | Phép thử giữ |
|---|---|---|---|
| `du-an.json` | đọc-sửa-ghi không khoá | trong `du_an.guard` | đua đổi Project |
| `doi-chieu/<env>.<chế độ>.json` | chung mọi Project | ClassForMe chỗ cũ, Project khác ở `doi-chieu/<mã>/` | kết quả Compare hai Project |
| `sm-state.json` (chưa push, đã push, giờ Fetch) | chung mọi Project | ClassForMe tên cũ, Project khác `sm-state.<mã>.json`. Dấu cũ của Project khác không chuyển sang (không biết của ai), Fetch hay Save lần sau ghi lại | trạng thái Secrets hai Project |
| `yeu-cau.json` | việc `sm|repo|env` của hai Project trùng nhau ra chung một REQ | dòng có `du_an`; dòng cũ là của ClassForMe; `build|<URL>` vẫn chung vì URL là của đúng một job | REQ hai Project |
| `.jig/ignore.json` | Project nào cũng ghi được | chỉ Project có Compare with code (ClassForMe) | Ignore từ Project khác |
| `plans/upload_plan.json` | chung mọi Project: dry-run của B giữa lúc A đẩy là A chạy kế hoạch của B | kế hoạch giữ trong cầu (`push_plans`), ghi lại ngay trước khi chạy, dưới cùng một khoá với dry-run | dry-run của B chen giữa lúc A đẩy |
| `plans/<tag>/<env>/fetch_plan.json` | hai lượt lập cùng tag, env đè nhau | như trên | Fetch sau khi lượt khác đè tệp |
| `resources/<tag>/…` | theo tag | theo tag của phạm vi; hai Project cùng tag là cùng một bộ secret | 1 000 yêu cầu |
| `viec/<job>.json` | không ghi Project | có `du_an`; tệp cũ suy từ URL build, không suy được thì ClassForMe | job cũ |
