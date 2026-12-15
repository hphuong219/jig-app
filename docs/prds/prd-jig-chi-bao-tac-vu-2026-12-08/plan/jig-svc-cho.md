# Plan phần Waiting (jig-svc-cho): PRD chỉ báo tác vụ, 2026-12-11

Đọc trên worktree `feat/chi-bao-tac-vu` (7f9388d). Số dòng:
- `cho.js`, `board.py`, `waiting.py`: theo `origin/perf/tang-toc-2026-12-08` (PR #16). PR #17 có cùng diff ở `man/cho` (AC-459).
- `approve.py`, `mr.py`: theo main. PR #16 và PR #17 trên origin chưa đổi hai tệp này.
  - `approve.py` sẽ đổi ở AC-378 và AC-377 (PRD bỏ phiên PROD), rồi ở AC-507 và AC-518 (tăng tốc Nhóm 2).
  - Phiên LÀM phải dò lại số dòng sau khi rebase.
- **Sửa số dòng của `xet/jig-svc-cho.md`:** bản XÉT dẫn `approve.py:171-212` và `mr.py:281-347`, nhưng hai tệp chỉ dài 194 và 108 dòng. Đúng là:
  - `answer_waiting` ở `approve.py:126-163`, `send_answer` ở `:166-177`;
  - `approve_one` ở `mr.py:28-52`, `approve` ở `:55-67`, `merge` ở `:70-108`.

**AC của cho:** AC-477, gồm W1–W5 (Refresh gộp vào theo Q-C1). **Cỡ M** (cầu khoảng 45 dòng, trang khoảng 50 dòng, test khoảng 220 dòng). **Stack:** không đổi. **Lõi:** không sửa, chỉ dùng API của AC-474.

---

## AC-477: Waiting khai `JIG.task`, huỷ đúng, lô báo ba nhóm

### Điều phải đúng (chốt từ XÉT §2, Q-C1, Q1-g, Q-L1)
- (a) Khai `JIG.task` cho năm thao tác. Tác vụ chỉ bắt đầu **sau khi** hộp xác nhận đóng:
  - W1 Approve N build: nhãn «Approving N builds on <ENV>»;
  - W2 Reject N build: «Rejecting N builds on <ENV>»;
  - W3 Approve MR: «Approving N MRs», một mục thì «Approving <repo> !<iid>»;
  - W4 Merge: «Merging <repo> !<iid>»;
  - W5 Refresh: «Reading GitLab and Jenkins».

  Không khai poll 30 s, đọc nền 60 s (`?nen=1`), `/cho/xu-ly`, `/ma/nho`, ngăn kéo Log.
- (b) Cầu: mục chưa gửi nhận `{huy:true, chua_gui:true}`. Không gọi lệnh ghi, không ghi Activity.
  - Mục bị giết lúc đang gửi nhận `{huy:true, khong_ro:true, loi}`. Activity ghi `khong_ro`.
  - Lô bị huỷ trả `{kq, huy:true, kieu:"huy", loi:"Cancelled.", xong, tong, khong_ro:bool}`.
  - Huỷ lúc đọc lại (trước khi gửi gì) trả `{huy:true, kieu:"huy", chua_gui:true, loi:"Cancelled. Nothing was approved|rejected|merged."}`.
- (c) Trang xét `huy` trước `loi`, toast `info`, không bao giờ `err`:
  - lô: «Cancelled. 2 of 5 builds were already approved on UAT. 1 may have been approved — check Jenkins.»;
  - lô MR: như trên, với «MRs» và «check GitLab»;
  - Merge: câu `loi` của cầu (Q-L2).

  Mục `ok` rời danh sách như hôm nay. Mục `khong_ro` ở lại, và trang **đọc lại ngay một lần** (Q1-g). Mục `chua_gui` vẫn được tích.
- (d) Refresh bị huỷ:
  - không ghi `board.cache`;
  - không giết lượt đọc dùng chung của Project ngoài workspace;
  - trang giữ dữ liệu cũ, không có callout hay toast đỏ, không có «Read … just now».
- (e) Cancel tới muộn mà cầu đã xong thật: kết quả thường, không có toast «Cancelled» (theo kết quả, V3 của vo).

### Tệp và dòng sẽ sửa

**Cầu, `man/cho/cau/approve.py`** (dò lại sau AC-378, AC-377, AC-507, AC-518):
- `:144-147`, đọc lại (sau AC-507 là `waiting_src.read_urls`): `k["kieu"] == "huy"` thì trả bia mộ `{huy, kieu:"huy", chua_gui, loi:"Cancelled. Nothing was approved|rejected."}`.
- `:166-177` `send_answer`, sau AC-518 là `finish_answer(b, action, reason, rc, out)`:
  - đầu hàm: `rc == runner.HUY_TRUOC` thì `return {"huy": True, "chua_gui": True}`. Không gọi `log_event`/`log_action`.
  - `rc == runner.HUY_DO`: vẫn ghi Activity (`write_res` của AC-486 ra `khong_ro`), trả `{"huy": True, "khong_ro": True, "loi": "Cancelled. Jig stopped waiting, but Jenkins may already have done it. Check Jenkins before trying again."}`.
- Vòng gửi `:149-160`, sau AC-518 là pool:
  - đổi `contextvars.copy_context().run` (của AC-518) thành `runner.submit(ex, _post_in, code, b, action)`.
  - Mục chưa tới lượt khi đã huỷ thì `runner.run` tự trả 130, nên không cần vòng kiểm riêng. Thêm `if runner.cancelled()` trước `submit` để khỏi xếp hàng vô ích.
- `:161-163`: giữ `delete_buffer` và `board.forget`, vì mục `khong_ro` có thể đã đổi trạng thái.
  - Nếu có mục `huy` thì trả thêm `huy, kieu, loi:"Cancelled.", xong (số ok), tong (len(pairs)), khong_ro (có mục khong_ro)`.
  - Hàm nhỏ `cancelled_batch(res, tong)`, dùng chung với `mr.approve`: đặt ở `approve.py`, `mr.py` import.

**Cầu, `man/cho/cau/mr.py`:**
- `:24-25` `read_error`: `k.get("kieu") == "huy"` thì thêm `huy:true, chua_gui:true`. Câu giữ «Cancelled. Nothing was …». Dùng cho `approve` `:61-62` và `merge` `:73-74`.
- `:42-44` `approve_one`: `rc == runner.HUY_TRUOC` thì trả `{"huy": True, "chua_gui": True}` **trước** `log_event`/`log_action`. `rc == runner.HUY_DO` thì ghi Activity rồi trả `khong_ro`, câu «… GitLab may already have approved it …».
- `:64` vòng `approve`: `runner.cancelled()` trước mỗi `approve_one`, nếu true thì gắn `{huy, chua_gui}` cho mục đó. Không để các phép kiểm sha/draft sinh câu lỗi cho mục không gửi.
- `:65-67`: như `answer_waiting`, thêm khoá lô khi có huỷ.
- `:92-98` `merge`: `rc == runner.HUY_DO` thì Activity `khong_ro`. Giữ `delete_buffer`/`forget`. Trả `{huy, kieu:"huy", khong_ro:true, loi:"Cancelled. Jig stopped waiting, but GitLab may already have merged it. Check GitLab before trying again."}`. `rc == HUY_TRUOC` trả bia mộ «Nothing was merged».

**Cầu, `man/cho/cau/board.py`** (W5):
- `_read_once` `:79-92`: sau `waiting_src.read` (`:80`), nếu `k.get("rc") in (runner.HUY_TRUOC, runner.HUY_DO)` thì trả phần rỗng kèm `"huy": True`, **không** ghi `cache`/`have`.
  - Lượt đến sau (`flight`, `:68-71`) sẽ tự đọc lại vì đệm không đổi. Không dùng chung kết quả huỷ.
- `view` `:104-111`: `any(e.get("huy") for e in each)` thì trả `{"huy": True, "kieu": "huy", "loi": "Cancelled."}`.
  - Pool `:104-105` giữ `copy_context()`, nên `id` đi theo và Cancel giết được. Có thể đổi sang `runner.pmap`, không bắt buộc.

**Cầu, `man/cho/cau/waiting.py`** (bẫy `outside_running`):
- `outside_start` `:93` và `outside_peek` `:122`: tác vụ pool chạy `_detached(p, new)`, tức `with runner.task(""): return read_project(p, new)`.
  - Lý do: future trong `outside_running` dùng chung giữa các request. Refresh bị huỷ không được giết nó, không được để request khác nhận kết quả huỷ (D-104).

**Trang, `man/cho/trang/cho.js`:**
- `:28-31` `getP`/`postP`: thêm tham số cuối `t`. Có `t` thì gọi `t.get(path, {du_an:p})` hay `t.post(path, body, {du_an:p})` (V2 của vo: giữ `X-Jig-Project`, abort trả kết quả huỷ, không ném). Không có `t` thì như cũ.
- Hàm nhỏ `huyMsg(k, n, noun, done, nguon, env)`: dựng câu ba nhóm từ `k.kq`, đếm `ok`, `khong_ro`, tổng. Đặt cạnh `bkey` `:34`.
- `answer` `:389-415`: bọc `:401-406` (sau `JIG.guard`) bằng `JIG.task(nhãn, (t) => postP(…, list[0].du_an, t), {nguon:'Jenkins', han: 120 + 60*ceil(n/4), baoHuy:false})`.
  - `:407`: `k.huy && !Array.isArray(k.kq)` thì toast info `k.loi`, return.
  - `k.huy` có `kq` thì: mục ok rời như cũ (`:408-411`), toast info `huyMsg`. Lỗi thật khác `chua_gui`/`khong_ro` vẫn `err` (`:414`). Có `khong_ro` thì `C.moi = true; poll.now()`.
- Merge `:449-458`: bọc `:451` bằng `JIG.task('Merging …', …, {nguon:'GitLab', han:180, baoHuy:false})`.
  - `:453`: `k.huy` thì toast info `k.loi`. Có `khong_ro` thì `C.moi = true; poll.now()`, rồi return. Không xoá hàng.
- `glApprove` `:462-475`: bọc `:466` (`nguon:'GitLab'`, `han: 90 + 60*n`, `baoHuy:false`). Ở `:468` xử lý như `answer`, noun «MRs», «check GitLab».
- Refresh `:293-303`: bọc `poll.now()` bằng `JIG.task('Reading GitLab and Jenkins', async (t) => { C.t = t; try { await poll.now(); } finally { C.t = null; } }, {nguon:'GitLab and Jenkins', han:120})`. `baoHuy` mặc định, tức toast «Cancelled.» của vo.
  - Bị huỷ (`C.huy`) thì bỏ toast «Read … just now» và toast lỗi `:300-302`.
- `refreshJk` `:228-236`:
  - `const t = C.t` lấy **lúc vào hàm**; `:230` gọi `t ? t.get(path) : JIG.get(path)`.
  - `k && k.huy` thì `C.huy = true` và return trước `:232`. Không đặt `C.fail`, không callout, giữ `DATA`.
  - Poll 30 s (`:277`) và đọc nền (`:280-287`) không có `C.t`, nên không mang `X-Jig-Task`.

Không sửa `__init__.py`, `cho.html`, `cho.css`. Dải, rail và Cancel là của khung (vo).

### Test receipt (chuỗi `AC-477` trong tên ca hay `check`)

**`man/cho/tests/cho_duyet.py`** (unit, sau khối AC-518). Dùng `runner` thật của AC-474: `runner.task`, `runner.cancel`, `runner.child_run`. `runner.run` giả cho `answer`, `mr-duyet`, `mr-gop` gọi `runner.child_run([sys.executable, "-c", <ngủ 0,5 s rồi ghi một dòng vào tệp>, url], 60)`, nên huỷ đi đúng đường `killpg`. Luồng phụ gọi `runner.cancel(id)` sau X giây. `id` dạng `cho-test0001` (khuôn L7).
1. Lô 5 build, huỷ ở 0,7 s:
   - lời gọi trả trong ≤ 2 s từ lúc huỷ;
   - số dòng tệp ghi = số mục `ok` = `xong`;
   - `tong == 5`, `huy` true;
   - mục chưa gửi có `chua_gui` và **không** có dòng `tt.jsonl`;
   - mục bị giết có `khong_ro` và dòng Activity `khong_ro`, không phải `loi`.
2. Huỷ trước POST (`cancel(id)` rồi mới `answer_waiting` trong `task(id)`): tệp ghi không có dòng nào, kết quả có `chua_gui`, `huy`, «Nothing was approved».
3. Đọc lại bị huỷ (`waiting_src.read`/`read_urls` giả trả `rc 130`): không gửi gì, có bia mộ `chua_gui`.
4. `mr.approve` 3 MR, huỷ giữa chừng: cùng các khẳng định như ca 1, câu có «GitLab». `merge` huỷ lúc `mr-gop` đang ngủ 5 s: trả ≤ 2 s, có `khong_ro`, không có «Nothing was merged», `board.cache` mất phần `gitlab`.
5. W5: `waiting_src.run` giả qua `child_run` ngủ 5 s.
   - `board.view(True)` trong `task(id)`, huỷ ở 0,3 s → `{huy:true}` ≤ 2 s, `board.cache` không có Project đó.
   - Ngay sau, `board.view()` không có tác vụ: kết quả thường, `loi` không có `kieu=="huy"`.
6. W5: Project ngoài workspace đang đọc qua `outside_peek` (child ngủ 1 s), Refresh bị huỷ → future `outside_running` vẫn xong với `rc 0`, đệm ngoài có dữ liệu.
7. Cancel tới muộn (sau khi `answer_waiting` đã trả): kết quả không có `huy`.

Lệnh (phiên LÀM chỉ chạy test hẹp này): `python3 man/cho/tests/cho_duyet.py`.

**`man/cho/tests/cho_midnight.test.cjs`** (DOM, đồng hồ giả). Dùng `tests/tac_vu_gia.cjs` (vo, AC-470), hoặc fetch giả sẵn có (`:44`) có ghi header. Tên ca bắt đầu bằng `AC-477`:
1. Approve 3 UAT, xác nhận. 1,5 s sau, `window.jigTasks()` có phần tử nhãn «Approving 3 builds on UAT», nguồn Jenkins.
   - POST `/cho/duyet/nhieu` mang cả `X-Jig-Task` lẫn `X-Jig-Project: cfm`.
   - Lúc hộp còn mở thì `jigTasks()` rỗng.
2. Cầu giả trả `{kq:[ok, ok, {huy, chua_gui}], huy, xong:2, tong:3}` → toast `info` có «2 of 3» và «UAT», không có toast `err`. Hai hàng ok rời, hàng `chua_gui` còn và vẫn tích.
3. Có một mục `khong_ro` → câu có «1 may have been approved — check Jenkins», hàng còn, có đúng một lượt `GET /cho/doc?moi=1` ngay sau.
4. Bia mộ `{huy, chua_gui, loi:'Cancelled. Nothing was approved.'}` → toast `info`, không có `err`, không hàng nào rời.
5. Merge trả `{huy, khong_ro, loi}` → toast `info` có «GitLab may already have merged», hàng còn. Approve MR lô bị huỷ → câu «MRs», «check GitLab».
6. Refresh: cầu giả `/cho/doc?moi=1` trả `{huy, kieu:'huy', loi:'Cancelled.'}` → không có `.callout.err`, không toast `err`, không «Read GitLab and Jenkins just now», danh sách cũ còn nguyên.
7. Poll 30 s và đọc nền 60 s: fetch không mang `X-Jig-Task`, `jigTasks()` rỗng suốt lượt.
8. Bấm Cancel (`window.jigTaskHuy(id)`) lúc cầu giả đã trả kết quả thường → không có toast «Cancelled».

`receipt_cmd`: `python3 tools/bien_lai.py AC-477 man/cho/tests/cho_duyet.py man/cho/tests/cho_midnight.test.cjs`

### e2e (phiên khác chạy; phiên LÀM chỉ viết nếu lead giao tệp)
- `tests/e2e_cho_midnight_wk.sh` và skill giả `tests/e2e_cho_midnight_gia.py` (mồ côi theo Q-P3 của PRD bỏ phiên PROD; lead giao). Thêm biến `E2E_CHO_TRE=20` cho lệnh `answer` ngủ 20 s.
- Kịch bản:
  1. Approve 3 build UAT, xác nhận;
  2. sau 8 s, topbar có dải «Approving 3 builds on UAT · waiting for Jenkins», rail Waiting có `.chay`;
  3. bấm Cancel. Trong 2 s dải mất, toast `info` «Cancelled. 0 of 3 … 1 may have been approved — check Jenkins.»;
  4. `E2E_CHO_LOG` có đúng 1 dòng `answer` (pool 4 thì tối đa 3: ba mục đầu cùng đang gửi), không có dòng nào sau lúc huỷ;
  5. Activity có dòng `khong_ro`, không có `loi`.

### Phụ thuộc và thứ tự
- **Cần có trước (chặn):**
  - loi **AC-474**: `runner.task/cancel/cancelled/submit/child_run`, `HUY_TRUOC/HUY_DO`, `classify` kiểu `huy`, route `/tac-vu/huy`, header `X-Jig-Task`.
  - vo **AC-470**: `JIG.task`, `t.get/post {du_an}`, `W.jigTasks()` không cần shell, `tests/tac_vu_gia.cjs`, dừng đồng hồ khi có hộp.
  - vo **AC-476**: thứ tự huỷ cầu trước, abort sau 1,5 s, abort trả Response huỷ.
  - vo **AC-486**: `write_res` rc 131 ra `khong_ro`.
- **Cùng vùng `approve.py`, LÀM sau:** AC-378, AC-377 (PRD bỏ phiên PROD), AC-507 (phần cho), AC-518 (tăng tốc Nhóm 2). Viết vòng gửi một lần, trên bản pool 4.
  - Nếu AC-518 có trước AC-474, AC-477 đổi `copy_context().run` của AC-518 sang `runner.submit`.
  - Nếu AC-474 có trước AC-518, AC-518 nên dùng ngay `runner.submit` (báo phiên plan tăng tốc).
- **Cùng vùng `cho.js`:** AC-376 (hàng PROD, `JIG.prodGate`, PRD bỏ phiên PROD) sửa quanh `answer`/thanh lô. AC-477 sau AC-376.
- **PR #16, #17:** AC-459 (`board.py`, `waiting.py`, `cho.js:280-287`). Số dòng ở trên đã theo bản đó.
- **Không chặn, nhưng cần để W5 và lần đọc lại của W1 dừng trong 2 s:** jenkins đổi `nguon/jenkins/waiting_src.py:25` sang `runner.child_run` (L8, nằm trong AC-478 hay đơn vị riêng của jenkins). Thiếu bước này:
  - test của cho vẫn xanh, vì test thay `waiting_src.run`;
  - nhưng trên app, huỷ Refresh hay huỷ lúc đọc lại chỉ có hiệu lực khi lượt đọc (tới 120 s) xong.

  Đề nghị lead: `after` mềm, hoặc tách bước `waiting_src.py:25` thành đơn vị S của jenkins, làm trước AC-477.
- git, argo, secret, api, setup, ssh: không cần.
- **Cỡ: M.**

### Khai đơn vị (`.shield/units.toml`, lead thêm)
```toml
[[unit]]
id = "AC-477"
type = "AC"
fr = ["FR-265", "FR-263", "FR-266"]
chu = "jig-svc-cho"
title = "Waiting: Approve/Reject build, Approve MR, Merge, Refresh khai JIG.task; huỷ dừng phần chưa gửi, lô báo ok/khong_ro/chua_gui; Refresh huỷ không vào đệm"
scope = ["man/cho/cau/approve.py", "man/cho/cau/mr.py", "man/cho/cau/board.py", "man/cho/cau/waiting.py", "man/cho/trang/cho.js", "man/cho/tests/cho_duyet.py", "man/cho/tests/cho_midnight.test.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-477 man/cho/tests/cho_duyet.py man/cho/tests/cho_midnight.test.cjs"
falsifier = "Lô 5 build (answer giả qua child_run ngủ 0,5 s), huỷ ở 0,7 s: POST chưa trả sau 2 s, xong khác số lệnh đã ghi, mục chưa gửi có dòng Activity, mục bị giết ghi Activity loi; trang hiện toast err hay không có «k of n» cho kết quả huỷ; Refresh huỷ ghi board.cache hay hiện callout đỏ; poll mang X-Jig-Task"
after = ["AC-474", "AC-470", "AC-476", "AC-486", "AC-376", "AC-377", "AC-378", "AC-507", "AC-518"]
```
Nếu `tests/e2e_cho_midnight_wk.sh` và `tests/e2e_cho_midnight_gia.py` được giao cho cho thì thêm vào `scope` và `needs = ["machine"]` cho phần e2e. Không thì lead giao riêng.

### `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
- §1, dòng `waiting.outside_pool, waiting.outside_start()` (`:21`): sửa cột Chỗ thành `waiting.outside_pool`, `waiting.outside_start()`, `waiting.outside_peek()`. Cột Xử lý thêm:
  > mỗi tác vụ chạy trong `runner.task("")` (rời tác vụ của yêu cầu, AC-477): Cancel một Refresh không giết lượt đọc dùng chung trong `outside_running`
- §1, dòng `board.view()` (`:23`): thêm vào Xử lý:
  > `copy_context()` mang cả `id` tác vụ (`X-Jig-Task`): Cancel Refresh giết lượt đọc của chính nó; lượt bị huỷ không ghi `board.cache`
- §1, dòng `approve.answer_waiting()` của AC-518 (plan tăng tốc Nhóm 2): `copy_context()` đổi thành `runner.submit` (mang tác vụ). Thêm vào Xử lý:
  > mục chưa gửi khi đã huỷ không chạy, không ghi Activity
- §3, dòng `board.cache`, `board.board_lock` (`:106` bản perf): thêm vào Xử lý:
  > kết quả huỷ (rc 130/131) không ghi đệm; lượt đến sau qua `board.flight` tự đọc lại
- Không có biến module mới.

### Đổi stack
Không. Chỉ dùng `JIG.task` (vo), `runner` (loi), thư viện chuẩn và `node:test`.

### Câu hỏi cho lead
1. Bước `waiting_src.py:25` sang `child_run` của jenkins: tách đơn vị S làm trước AC-477, hay chấp nhận W5 chỉ dừng thật sau AC-478?
2. Hai tệp e2e mồ côi: giao cho cho trong AC-477, hay để một đơn vị e2e chung?
3. Toast của W1–W4 do màn tự viết (`baoHuy:false`), vì câu cần env và nhóm `khong_ro` có đếm. Nếu vo muốn `lo` của `JIG.task` lo cả ba nhóm thì cho đổi sang dùng, không đổi hành vi.
