# XÉT của jig-svc-cho (Waiting on me): AC-477

Đọc trên `feat/chi-bao-tac-vu` (7f9388d). Dòng dẫn là dòng ở nhánh này, trừ khi có ghi khác. Không sửa mã, không chạy app.

## 1. Thao tác dài của màn Waiting

Mọi lô của Waiting chạy **ở cầu, trong một POST**. Trang không có vòng gọi từng mục.

| # | Nút (trang) | Route | Cầu | Nhãn đề xuất | `nguon`, `han` | Huỷ thật được không |
|---|---|---|---|---|---|---|
| W1 | Approve N trên thanh lô, tab Jenkins (`cho.js:388-414`, POST ở `:400`) | `POST /cho/duyet/nhieu` có `hanh_dong:proceed` | `approve.answer_waiting` (`approve.py:171-208`): đọc lại Jenkins (`:189`), rồi `send_answer` từng mục (`:195-205`, `runner.run("answer")` ở `:212`, 60 s mỗi mục) | «Approving 3 builds on UAT» | Jenkins; `han = 120 + 60·n` (sau AC-518 có pool 4: `120 + 60·⌈n/4⌉`) | Lần đọc lại: chưa huỷ được, vì `waiting_src.run` (`nguon/jenkins/waiting_src.py:25`) gọi `subprocess.run` thẳng (jenkins đổi sang `child_run`). Lệnh `answer` đi qua `runner.run`, nên sau AC-474 huỷ được. Phần chưa gửi dừng thật. Mục đang gửi thì chỉ «ngừng chờ» (`khong_ro`). |
| W2 | Reject N (cùng hàm, `approve=false`) | như W1, `hanh_dong:abort` | như W1 | «Rejecting 2 builds on PROD» | như W1 | như W1 |
| W3 | Approve N selected, hoặc Approve của một dòng, tab GitLab (`cho.js:461-474`, POST ở `:465`) | `POST /cho/mr/duyet` | `mr.approve` (`mr.py:294-306`): `gl.mr_list(True)` (`runner.run("mr-ds")`), rồi `approve_one` từng mục (`runner.run("mr-duyet")` ở `:281`) | «Approving 3 MRs» (một mục: «Approving cfm-api !12») | GitLab; `han = 90 + 60·n` | Có, ngay sau AC-474: cả hai bước đều đi qua `runner.run`. |
| W4 | Merge của một dòng, tab GitLab (`cho.js:441-457`, POST ở `:451`) | `POST /cho/mr/gop` | `mr.merge` (`mr.py:309-347`): đọc lại (`:311`), rồi `runner.run("mr-gop")` 90 s (`:331`) | «Merging cfm-api !12» | GitLab; `han = 180` | Đọc lại: huỷ được, chưa gửi gì. Đang `mr-gop`: **chỉ ngừng chờ** (Q-L2), báo `khong_ro`. |
| W5 | Refresh (`cho.js:292-302`, qua `poll.now()` → `refreshJk` → `JIG.get('/cho/doc?moi=1')` ở `:230`) | `GET /cho/doc?moi=1` | `board.view` (`board.py:89-106`): pool 4 theo Project, `waiting_src.read`; `waiting.outside_start` cho Project ngoài workspace (`waiting.py:88-93`) | «Reading GitLab and Jenkins» | «GitLab and Jenkins»; `han = 120` | Phần trong workspace: chỉ sau khi jenkins đổi `waiting_src.py:25`. Phần ngoài workspace: có sau AC-474 (`waiting.py:79`, `runner.run`). Có bẫy đệm, xem §3.3. |

Không khai `JIG.task`:
- poll 30 s (`cho.js:277`), đọc nền 60 s (`:280-287`, `?nen=1` của PR #16), `/cho/xu-ly` (`:256`): đây là đọc nền, đúng D-100;
- `/ma/nho` (`:390`): nhanh, chạy trước hộp xác nhận;
- ngăn kéo Log (`cho.js:372-386`, `GET /cho/log`, 60 s): ngăn kéo có chữ «Reading log…» riêng, đóng ngăn kéo là bỏ. Nếu lead muốn rail báo cả việc này thì thêm W6 «Reading log of cfm-api #101», Jenkins, `han 60`, huỷ được sau AC-474 (`approve.py:236`).

Tác vụ chỉ bắt đầu **sau khi** người dùng bấm xác nhận ở hộp (`JIG.guard`, `JIG.confirm`). Thời gian hộp đang mở không được tính.

Thao tác ghi chỉ «ngừng chờ» (Q-L2): W4 khi đang ở `mr-gop`, và mục đang gửi dở của W1, W2, W3 (trước AC-518 là một mục; sau AC-518 tối đa 4 mục build).

## 2. AC-477 trong PRD: đúng, đủ, đo được không

Dòng chung AC-477..484 **chưa đủ cho Waiting**, vì 4 lý do.

1. **Lô ở cầu cần nhận được câu trả lời sau khi huỷ.** `JIG.task` của vo (xet/jig-svc-vo.md §2) huỷ theo thứ tự: `ctrl.abort()` trước, rồi `POST /tac-vu/huy`. Fetch bị abort thì trang **không bao giờ nhận** `{kq, huy, xong, tong}` của POST lô. Vậy câu «2 of 5 were already approved» không dựng được, và trang cũng không biết mục nào đã đi để rút khỏi danh sách. Waiting cần một chế độ khác: gửi `/tac-vu/huy`, **giữ fetch** để đợi cầu trả (cầu trả trong ≤ 2 s sau `killpg`), chỉ abort nếu quá khoảng 3 s. Việc này là của **vo**. Jenkins (`jenkins.py:219-231`) và Argo cũng chạy lô ở cầu, nên chắc cũng cần.
2. **Ba nhóm kết quả, không phải hai.** Lô bị huỷ có: mục đã xong (`ok`); mục đang gửi bị giết (`khong_ro`, có thể đã có hiệu lực ở Jenkins hay GitLab); mục chưa gửi (`chua_gui`). Sau AC-518 (pool 4) có tới 4 mục `khong_ro`. Câu «k of n were already approved» mà gộp `khong_ro` vào «chưa xong» là nói sai.
3. **Trang hiện coi mọi thứ không có `kq` là lỗi đỏ.** `cho.js:406`, `:452`, `:467`: `!k.kq` hay `!k.ok` thì `JIG.toast(k.loi,'err')`. Bia mộ của cầu (`{huy, chua_gui, loi}`) và kết quả huỷ của Merge sẽ hiện thành lỗi đỏ, trái FR-263. `getP`/`postP` (`cho.js:28-31`) bắt mọi lỗi fetch thành «Jig cannot be reached.», nên AbortError cũng thành lỗi đỏ. Hai hàm này gọi `W.fetch` thô để gắn `X-Jig-Project` của mục (M-W4), không qua `JIG.post`. Vì thế `t.fetch` của vo phải **gộp** header (giữ `X-Jig-Project`), không thay.
4. **Falsifier «cầu giả trễ 5 s, rail có nhãn đúng»** chỉ thử được ở DOM. Phần cầu của Waiting (dừng lô, không ghi Activity cho mục chưa gửi, không đệm kết quả huỷ) cần falsifier unit Python riêng, đo trên `runner` thật của AC-474 với script giả.

### AC-477 đề xuất (thay dòng chung cho Waiting)

**AC-477 (cho, FR-265, FR-263): Waiting khai tác vụ và huỷ đúng.** Điều phải đúng:
- (a) W1–W4 (và W5 nếu lead giữ, xem Q-C1) khai `JIG.task` sau khi hộp xác nhận đóng, với nhãn, `nguon`, `han` như bảng §1. Poll, đọc nền, `/cho/xu-ly` không khai.
- (b) Cầu, `answer_waiting` và `mr.approve`: kiểm `runner.cancelled()` trước mỗi mục. Từ lúc bị huỷ, mục còn lại nhận `{chua_gui:true}`, **không** gọi `runner.run` và **không** ghi Activity. Trả `{kq, huy:true, xong, tong, khong_ro}` (`xong` = số `ok`, `khong_ro` = số mục bị giết lúc đang gửi). Huỷ trong lúc đọc lại (trước mục đầu) thì trả `{huy:true, chua_gui:true, loi:"Cancelled. Nothing was approved|rejected|merged."}`.
- (c) Mục bị giết lúc đang gửi: Activity ghi `khong_ro`, không ghi `loi`.
- (d) Trang xét `huy` trước `loi`. Bị huỷ thì hiện toast `info`, không `err`:
  - «Cancelled. 2 of 5 builds were already approved on UAT.»;
  - có `khong_ro` thì thêm «1 was sent but Jig stopped waiting — check Jenkins.»;
  - Merge: «Cancelled. Jig stopped waiting, but GitLab may already have merged it. Check GitLab before trying again.».

  Mục `ok` rời danh sách như hôm nay. Mục `khong_ro` ở lại và được đọc lại ngay (`poll.now()`), không bị gắn «Approved elsewhere».
- (e) Refresh bị huỷ (nếu có W5): không ghi «Cancelled» vào đệm `board.cache` hay đệm của `waiting.py`. Lượt poll sau vẫn thấy dữ liệu cũ, không thấy callout đỏ.

Falsifier. Mỗi dòng dưới đây xảy ra thì AC sai.
- DOM (`cho_midnight.test.cjs`, đồng hồ giả, cầu giả trễ 5 s):
  1. Bấm Approve 3, xác nhận, 1,5 s sau `top.jigTasks()` không có tác vụ màn `cho` nhãn «Approving 3 builds on UAT».
  2. Fetch POST không mang `X-Jig-Task` hoặc mất `X-Jig-Project`.
  3. Cầu giả trả `{kq:[ok,ok,chua_gui], huy:true, xong:2, tong:3}` mà toast `err`, hoặc chữ không có «2 of 3».
  4. Trả `{huy:true, chua_gui:true, loi}` mà có toast `err`.
  5. Mục `ok` còn trên danh sách, hoặc mục `khong_ro` bị coi là đã xong.
- Unit (`cho_duyet.py`, `runner` thật của AC-474, script `answer` giả ngủ 0,5 s và ghi tệp mỗi lần chạy):
  6. Lô 5 mục, huỷ sau 0,7 s. Lời gọi chưa trả sau 2 s; tệp ghi có hơn 2 dòng; `xong` khác số dòng của mục đã ghi xong; Activity có dòng cho mục chưa gửi.
  7. Huỷ trước POST, mà script được gọi lần nào.
  8. (W5) Huỷ `/cho/doc?moi=1` rồi gọi `board.view()` không huỷ, mà kết quả có `loi` kiểu `huy`.

Cỡ **S** nếu chỉ W1–W4 (cầu khoảng 25 dòng, trang khoảng 35 dòng, test khoảng 100 dòng). Thêm W5 thì thành **M**.

## 3. Chạm lõi, chủ khác, stack

Stack: không đổi.

### 3.1 Cần có trước (theo thứ tự)
- **loi AC-474**: `runner.cancelled()`, rc 130 và 131, `classify` kiểu `huy`. Waiting chỉ dùng `runner.run`, nên không phải tự đổi `subprocess`. Waiting **không có** `subprocess.run` nào trong `man/cho` để đổi sang `child_run`.
- **vo**, cùng AC-470 và AC-476:
  - `t.fetch` gộp header;
  - chế độ huỷ «gửi `/tac-vu/huy` rồi đợi câu trả lời của POST lô» (§2 ý 1), ví dụ `opts.loCau:true` hay `abortSau:3000`;
  - `JIG.task` đọc `xong`/`tong`/`khong_ro` từ kết quả.
- **vo**, `cau/activity.py:59-60`: `write_res` hiện chỉ trả `khong_ro` khi `kieu=="khong_ro"`. Với `classify` mới, rc 131 ra `kieu:"huy", khong_ro:true`, nên Activity sẽ ghi `loi` cho một lệnh có thể đã có hiệu lực. Sửa: xét cả cờ `khong_ro`. Việc này chạm mọi màn ghi.

### 3.2 Chủ khác, không chặn W3–W4
- **jenkins**: `nguon/jenkins/waiting_src.py:25` (`run`) đổi sang `child_run`. Thiếu bước này thì W1/W2 bị huỷ lúc đang đọc lại vẫn đợi đọc xong (tới 120 s) rồi mới dừng, vì `cancelled()` chặn trước khi gửi. Đúng là «không gửi», nhưng trượt 2 s của FR-263. W5 cũng phụ thuộc bước này.
- **git**: không cần. `gl.mr_list` đi qua `runner.run` (`nguon/gitlab/client.py:32`).

### 3.3 Bẫy riêng của Waiting (ghi vào plan)
- `board._read_project` (`board.py:76-84`) giữ lỗi đọc trong `board.cache` 20 s (ERROR_HOLD) và vẽ thành callout đỏ. Một Refresh bị huỷ sẽ hiện «Cancelled. Last read at…» đỏ cho cả lượt poll sau. Phải bỏ qua phần có `kieu=="huy"`.
- `waiting.outside_running` (`waiting.py:88-93`) dùng chung future theo Project giữa các request. Refresh bị huỷ giết tiến trình của future đó, nên request khác (poll, không huỷ) có thể nhận kết quả huỷ. Bẫy này giống follower của `single_flight` mà Lõi đã nêu, nhưng nằm ở mã của Waiting.
- `ThreadPoolExecutor` không tự mang `ContextVar`. `board.py:96` và `waiting.py:93`, `:121` đã dùng `copy_context()`, nên `id` tác vụ đi theo. AC-518 (pool 4 của lô) **phải** giữ `copy_context` như plan đã ghi, không thì huỷ không tới luồng gửi.

### 3.4 Chồng nhánh
- PR #16 và PR #17 có **cùng** diff ở `man/cho`:
  - `cho.js:280-287`: `?nen=1`;
  - `__init__.py:28`;
  - `board.py`, `waiting.py`, test.

  Không trùng dòng nào ở §1. Chỉ `cho_duyet.py` và `cho_midnight.test.cjs` sẽ cùng được thêm ca, xung đột chữ dễ gỡ.
- Phần chưa lên origin của PRD bỏ phiên PROD (AC-376..378) sửa `approve.py:93,186` (bỏ `prod_session.gate`) và hàng PROD ở `cho.js`. PRD tăng tốc Nhóm 2 (worktree `jig-app-tang-toc-2`, chưa vào main) sửa đúng `answer_waiting`:
  - AC-507: `read_urls` thay `waiting_src.read` ở `:189`;
  - AC-518: gửi song song pool 4 ở `:195-205`.

  Vậy **LÀM AC-477 phải sau AC-378, AC-507, AC-518**, nếu không thì sẽ viết lại vòng gửi hai lần. Với AC-518, kiểm `cancelled()` đặt **trước khi submit** mỗi mục vào pool. Activity vẫn ghi ở luồng chính.

## 4. Câu hỏi
- **Q-C1 (lead):** Refresh (W5) có khai `JIG.task` không? Nút do người dùng bấm, đọc có thể lâu (đo 5,2 s cho 6+2 build, tới 120 s khi Jenkins chậm). Nhưng nó chạy qua `JIG.poller`, và D-100 nói poll không khai. Đề xuất: khai, nhưng tách thành AC riêng (S), sau bước `waiting_src.py:25` của jenkins.
- **Q-C2 (vo, lead):** chế độ huỷ cho lô ở cầu (§2 ý 1). Nếu vo không làm thì Waiting chỉ báo được «Cancelled.» chung chung. Trang sẽ phải đọc lại toàn bộ để biết mục nào đã đi, và không phân biệt được `khong_ro`.
- **Q-C3 (Authority, nhỏ):** sau khi huỷ, mục `khong_ro` có nên tự đọc lại ngay để cập nhật (đề xuất: có, một lần), hay chỉ để người dùng bấm Refresh?
