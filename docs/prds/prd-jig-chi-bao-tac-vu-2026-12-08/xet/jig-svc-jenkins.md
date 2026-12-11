# XÉT PRD chỉ báo tác vụ: phần màn Jenkins (jig-svc-jenkins), 2026-12-10

Worktree `jig-app-chi-bao` (7f9388d). Chỉ đọc mã, không sửa, không chạy app. AC của màn: **AC-478**. Hợp đồng dùng: `xet/jig-svc-loi.md` §5.1 (`child_run`, `cancelled()`, `classify` kiểu `huy`, rc 130/131), `xet/jig-svc-vo.md` (`JIG.task`, `t.post/get/fetch/tien`).

## 0. Kết luận
- **Đồng ý AC-478, nhưng phải sửa chữ.** Chữ chung của AC-477..484 không đo được ở màn Jenkins, vì thao tác dài nhất (lô Trigger) **không phải một request**: `POST /chay` trả ngay `{viec}` (`man/jenkins/cau/jenkins.py:284-290`), lô chạy trong luồng `owner.spawn` (`run_batch`, `:194-264`) rồi tới auto-approve (`limit=3900`, `:242`) và watch (`limit=7200`, `:252`). Tác vụ phải kết thúc ở **pha gửi** chứ không ở pha theo dõi 2 giờ. Chữ đề xuất ở §3.
- **Cỡ M**, không phải S như PRD §6 ghi «mỗi màn cỡ S»: 5 đường cầu phải học kiểu `huy` (không thì huỷ bị báo sai thành «Gate not passed» hay «the job rejected these params», xem §2), 2 client đổi sang `child_run`, 5 luồng trang.
- Không chạm stack. Chạm lõi: **cần thêm một điều** vào hợp đồng §5.1 (§4.1: tách luồng nền khỏi `id`). Chạm vo: `t.fetch` phải giữ header `X-Jig-Project` của màn (§4.2).

## 1. Thao tác dài của màn

| # | Thao tác (nút) | Trang `tệp:dòng` | Route, cầu `tệp:dòng` | Nhãn đề xuất | `nguon`, `han` | Huỷ thật? |
|---|---|---|---|---|---|---|
| T1 | Trigger drawer → «Check gate» (step2) | `man/jenkins/trang/jenkins.js:709-713` | `POST /ke-hoach` → `build_plan` `jenkins.py:130-174`: `gate` (mặc định `limit=300`, `:151`), mỗi repo `trigger` không `--yes` (in param, không gửi) và `state` (`:163`, `:168`) | «Checking the gate for N services» | Jenkins, GitLab · 120 | Có: chỉ đọc, `runner.run` → `child_run` (sau AC-474), killpg. Kế hoạch chưa lưu nên không còn gì |
| T2 | Trigger drawer → «Trigger N» | `jenkins.js:732-745` | `POST /chay` → `begin` `:267-290` → luồng `run_batch` `:194-264`: gate kiểm lại (`:207`), lặp `trigger --yes` (`:219-234`) | «Triggering N builds» (khớp prototype) | Jenkins · 120 | Có, **lô ở cầu**: giữa hai repo kiểm `runner.cancelled()`; repo đang gửi thì killpg = **ngừng chờ** (Q-L2) |
| T3 | Replay → «Approve replay…» → guard | `jenkins.js:397` (kế hoạch), `:418-421` (gửi) | `POST /jenkins/replay/ke-hoach` → `_replay_items` `:299-368` (`wf.details`, `wf.replay_view`); `POST /jenkins/replay` → `replay_begin` `:382-415` | «Reading the replay plan» / «Replaying N builds» | Jenkins · 90 / 120 | Kế hoạch: có (đọc). Gửi: **lô ở cầu, đồng bộ**: mỗi build `wf.replay_run` (ghi) rồi chờ số build tối đa 15 s (`FIND_WAIT`, `:296`, `:407-411`) |
| T4 | Retrigger Helm | `jenkins.js:439-443` | `POST /jenkins/helm/ke-hoach`, `POST /jenkins/helm` (cùng hàm, `kind="helm"`, `wf.restart_view`, `wf.restart_run`) | «Reading the Helm plan» / «Retriggering Helm» | Jenkins · 90 | Như T3, một build: ghi đơn → ngừng chờ |
| T5 | Rebuild → đọc param, rồi guard → «Rebuild» | `jenkins.js:448-450` (đọc), `:459-464` (gửi + `buildNo` 15 s, `:517-528`) | `GET /jenkins/rebuild/tham-so` → `rebuild_view` `:434-441`; `POST /jenkins/rebuild` → `rebuild` `:444-475` (bảng, `original_params`, `build_plan`, `begin` → `run_batch`) | «Reading the build parameters» / «Rebuilding <svc>» | Jenkins · 60 / 120 | Đọc: có. Gửi: trước `begin` thì chưa gửi gì; sau `begin` là T2 với 1 repo |

**Không khai (`JIG.task`) và lý do**, để falsifier không mơ hồ:
- Poll 10 s và Refresh (`jenkins.js:133`, `:553` qua `JIG.poller`), `/toi` (`:175`), `/jenkins/so-sanh`, `/cai-dat/trang-thai`: đọc nền, đã có `liveChip` (D-100: poll nền không khai). Refresh chỉ gọi `poll.now()`.
- Why? (`/jenkins/vi-sao`, `:299`), drawer log chảy (`/jenkins/log-tu`, `:373`), History (`/lich-su`, `/nhat-ky`): có chỗ hiện riêng trên màn, không chặn người dùng.
- `/tags?repo=` khi mở drawer Trigger (`:670`): route của git, đọc ngắn, drawer có trạng thái riêng.
- **Pha theo dõi của lô** (auto-approve `:240-248`, watch `:250-257`, tới 2 giờ): là theo dõi build, không phải «chờ trả lời». Khung theo dõi lô (`followBatch`, `:624-646`) và `jigBuildDo` đã báo. Khai nó thì dải luôn sang warn sau 135 s và Cancel sẽ hiểu sai (huỷ không dừng build trên Jenkins). Xem câu hỏi Q-J1.

**Thao tác ghi chỉ «ngừng chờ» (Q-L2, `khong_ro`):** `trigger --yes` đang gửi (T2, T5); `replay-chay`, `restart-chay` đang gửi (T3, T4). Lệnh ghi khác của màn (`autoapprove`) nằm ở pha theo dõi, không bị khai nên không bị huỷ.

## 2. Mã hôm nay hiểu sai kết quả huỷ (phải sửa trong AC-478)
Sau AC-474, lời gọi bị huỷ trả rc 131 (đang chạy) hoặc 130 (huỷ trước khi mở). Màn hôm nay coi mọi rc ≠ 0 là lỗi nghiệp vụ:
1. `build_plan` `jenkins.py:153-154`: gate rc ≠ 0 → «Gate not passed. Nothing is triggered…». Sai: phải là «Cancelled.».
2. `build_plan` `:165-166`: `trigger` (in param) rc ≠ 0 → «the job rejected these params». Sai.
3. `run_batch` `:209-211`: gate kiểm lại bị huỷ → «Could not recheck the gate. Cancelled.» với `trang_thai="loi"`. Gần đúng chữ, sai trạng thái.
4. `run_batch` `:226-233`: `classify(write=True)["kieu"]` sẽ là `huy` chứ không còn `khong_ro`, nên rơi vào nhánh «Batch stopped at X. Earlier repos were triggered» (`:230-231`). Phải có nhánh `huy`: chưa gửi repo k+1 nào, repo đang gửi «may have been triggered», `trang_thai="huy"`, `xong=k`, `tong=n`.
5. `activity.write_res` (`cau/activity.py:59-60`, của vo) chỉ biết `khong_ro`: rc 131 ghi nhật ký thành `loi`. Đề nghị vo (hoặc lõi trong AC-474) cho `write_res` trả `khong_ro` khi `classify` có `khong_ro: true`, kẻo Nhật ký thao tác ghi «failed» cho trigger có thể đã đi.
6. `replay_begin` `:396-415`: build sau build bị huỷ nhận rc 130 và vẫn được ghi vào `ket_qua` như lỗi từng dòng; trang toast đỏ từng build (`jenkins.js:431`). Phải dừng vòng khi `runner.cancelled()` và trả `{huy, xong, tong, ket_qua}`.
7. `_replay_items` `:314-316`, `:351-353`: `wf.details`/`replay_view` bị huỷ trả `loi` → toast đỏ «Jig could not build the plan». Phải nhận `huy`.
8. Trang `call()` `jenkins.js:31-37`: fetch bị abort rơi vào `catch` → `{loi:'Jig cannot be reached.'}` (toast đỏ). Phải trả `{huy:true}` khi tác vụ đã huỷ.
9. `load_jobs` `:60-62` và `TT_ST` (`jenkins.js:22`): chưa có trạng thái `huy` → khung lô hiện chữ thô. Thêm `huy: 'cancelled'`.

## 3. AC-478: chữ đề xuất

**AC-478 (jenkins, FR-265, FR-263).** T1..T5 ở §1 chạy trong `JIG.task` với đúng nhãn, `nguon`, `han` của bảng; mọi fetch của tác vụ mang `X-Jig-Task` (giữ `X-Jig-Project` khi màn gộp nhiều Project). Lô Trigger (T2, T5) khai tác vụ từ lúc POST tới khi cầu báo hết pha gửi (`/viec/<id>` có `gui_xong:true`, hoặc `trang_thai` khác `dang_chay`), báo `t.tien(xong, tong)`; pha auto-approve và watch không thuộc tác vụ. Cancel:
- (a) T1, đọc của T3, T4, T5: không gửi gì, màn hiện «Cancelled.» (info), không callout đỏ;
- (b) T2, T5 giữa lô: repo chưa gửi không được gửi; khung lô và toast nói «Cancelled. k of n builds were already triggered.», cộng «<repo> may have been triggered. Check Jenkins.» nếu đang gửi dở; `trang_thai` của lô là `huy`;
- (c) T3, T4: build chưa gửi không được gửi; toast «Cancelled. k of n builds were already replayed.»;
- (d) `nguon/jenkins/wf.py:41` và `nguon/jenkins/waiting_src.py:25` chạy con qua `runner.child_run` (huỷ được, và Waiting của cho hưởng theo).

**Falsifier** (unit Python với `CAU_JENKINS_PY` giả như `man/jenkins/tests/gia_jenkins.py`, DOM giả `jenkins_midnight.test.cjs` với cầu giả trễ 5 s; không E2E). Mỗi dòng xảy ra thì AC sai:
1. DOM: bấm «Trigger 3», ở 2 s `jigTasks()` không có phần tử `{man:'jenkins', nhan:'Triggering 3 builds', nguon:'Jenkins'}`; hay cầu giả trả `/viec` với `gui_xong:true` mà 1,5 s sau `jigTasks()` còn tác vụ đó.
2. DOM: cầu giả cho `/viec` ở `dang_chay` 30 s sau `gui_xong:true` (đang watch) mà `jigTasks()` vẫn có tác vụ Jenkins.
3. DOM: huỷ lúc T1 đang chờ mà drawer hiện `.callout.err`, hay toast lớp `err`.
4. DOM: lô ở cầu giả trả `{trang_thai:'huy', xong:2, tong:5}` mà toast hay khung lô không chứa «2 of 5».
5. Python: `run_batch` 3 repo, `trigger` giả ngủ 5 s; huỷ `id` khi repo 2 đang gửi: tệp đánh dấu của repo 3 được ghi; hay `jobs[..]["trang_thai"] != "huy"`; hay log không có «1 of 3» và «may have been triggered».
6. Python: huỷ trong `build_plan` (gate giả ngủ 5 s): kết quả có `chan` hay chữ «Gate not passed», «rejected these params»; hoặc thiếu `huy:true`.
7. Python: `replay_begin` 3 build, huỷ khi build 2 đang gửi: `replay-chay` giả được gọi cho build 3; hay trả không có `xong:1, tong:3`.
8. Python: huỷ sau khi `run_batch` đã sang auto-approve: tiến trình `autoapprove` giả chết (luồng nền phải đã rời `id`, §4.1).
9. Python: `wf.run` và `waiting_src.run` với lệnh giả có con cháu `sleep 60`; huỷ; sau 2 s nhóm còn sống (`os.killpg(pgid, 0)` không ném).

## 4. Cần chủ khác
### 4.1 Lõi (jig-svc-loi), bổ sung hợp đồng §5.1
- **Luồng nền rời tác vụ.** `run_batch` mang `id` của request `POST /chay` (nhờ `copy_context` của `owner.spawn`). Hết pha gửi, nó phải chạy auto-approve, watch **ngoài** tác vụ, kẻo Cancel tới muộn (đua giữa dải và `gui_xong`) giết `autoapprove` đang duyệt dở. Cần `runner.task("")` (hoặc `runner.detach()`) được phép dùng trong luồng nền như `_refresh` (§1.2 của lõi). Xin lõi ghi rõ vào §5.1 và có ca test.
- `classify` của rc 130/131 phải chạy được với `write=True` của màn (`jenkins.py:226`): trả `kieu:"huy"` kèm `khong_ro`/`chua_gui`, không đổi thành `khong_ro` (dòng `cau/runner.py:137-138` hôm nay đổi `qua_gio` → `khong_ro`; đừng để rc 131 rơi vào `qua_gio`).
- **Lệch khuôn `id` giữa vo và lõi**: vo đề xuất `/^[a-z-]+-[0-9a-z]{6,}$/` (có gạch, `xet/jig-svc-vo.md:33`), lõi đòi `^[a-z0-9]{8,40}$` và trả 400 nếu sai (`xet/jig-svc-loi.md` §5.1). Nếu không chốt một khuôn, mọi POST của màn trong tác vụ bị 400. Lead chốt.
### 4.2 Khung (jig-svc-vo)
- `t.fetch` phải **gộp** header của màn (`X-Jig-Project` khi gộp nhiều Project, `jenkins.js:32`) chứ không thay. Màn sẽ đưa `t` vào `call(path, body, da, t)` và giữ `busyCall('<câu>', '/x', …)` để regex của `tests/post_trang.test.cjs:20` vẫn bắt `/ke-hoach`, `/chay`, `/jenkins/replay*` (`:38` đòi `/chay`). Nếu vo muốn màn gọi thẳng `t.post('/x'…)` thì `post_trang.test.cjs` phải học khuôn đó (tệp không phải của jenkins).
- `activity.write_res` (§2 dòng 5).
### 4.3 Waiting (jig-svc-cho)
- (d) đổi `waiting_src.run` sang `child_run` là việc của jenkins (tệp `nguon/jenkins`), nhưng chỉ có ích cho Approve/Reject của Waiting khi cho bọc `JIG.task` (AC-477). Không phải chờ nhau.

## 5. Chồng nhánh
- `origin/perf/tang-toc-2026-12-08` (PR #16) và `feat/bo-phien-prod-2026-12-08` (PR #17, nhánh này mang cùng 8 tệp của PR #16): sửa `nguon/jenkins/wf.py:76-90` (`details`, `log_neu`), `wf_cfm.py`, `jenkins_cfm.py`, `bang.py`, test. **Không đụng** `wf.py:36-45` (`run`), `waiting_src.py`, `man/jenkins/cau/jenkins.py`, `jenkins.js`. Xung đột chữ: không.
- PRD bỏ phiên PROD: `rebuild` còn gọi `prod_session.gate` (`jenkins.py:448`, `:455`) trên main; nhánh PROD sẽ gỡ. Rebase AC-478 sau nhánh đó, đường Rebuild phải đọc lại.
- Worktree `jig-app-tang-toc-2` (PRD tăng tốc Nhóm 2, AC-506/507, đã có plan, chưa làm): sẽ sửa `waiting_src` (`read_urls`, `doc-url`) và `jenkins_cfm.py`. Ai vào sau thì giữ `child_run` ở `waiting_src.run`. Ghi chú cho lead khi xếp thứ tự.

## 6. Câu hỏi cho Authority
- **Q-J1.** Lô Trigger theo dõi build tới 2 giờ (auto-approve rồi watch). Đề xuất: chỉ pha gửi (gate kiểm lại + POST từng repo) là tác vụ có dải và Cancel; pha theo dõi chỉ hiện ở khung «Builds» của màn như hôm nay, không lên rail. Đồng ý? (Nếu muốn rail báo cả pha theo dõi thì cần một kiểu «đang theo dõi» không có `han`/warn, và Cancel phải là «Stop watching», không dừng build: ngoài PRD này.)
- **Q-J2.** Cancel giữa lô Trigger khi repo k đang được POST: Jig thôi chờ, báo «may have been triggered», **không** gửi repo sau. Đúng như Q-L2 đã chốt; chỉ xin xác nhận câu toast đọc «Cancelled. 2 of 5 builds were already triggered. auth-service may have been triggered — check Jenkins.».

## 7. Cỡ và thứ tự
- **M**: cầu khoảng 40 dòng (`jenkins.py` nhánh `huy` ở 5 chỗ, `gui_xong`/`xong`/`tong`, rời tác vụ), 2 dòng mỗi client (`wf.py:41`, `waiting_src.py:25`), trang khoảng 50 dòng (5 luồng, `call` nhận `t`, `TT_ST`), test Python mới khoảng 120 dòng và 4 ca DOM.
- Phải sau AC-474 (`child_run`, `cancelled()`, `classify` `huy`, tách luồng) và AC-470 (`JIG.task`). Không cần thứ ngoài `docs/stack.md`.
