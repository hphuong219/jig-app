# XÉT PRD chỉ báo tác vụ: màn Git (jig-svc-git), 2026-12-10

Worktree `jig-app-chi-bao`, nhánh `feat/chi-bao-tac-vu` (= main 7f9388d). Chỉ đọc mã. AC của màn: **AC-479**.
Dựa trên hợp đồng `xet/jig-svc-loi.md` §5.1 (`child_run`, `cancelled()`, rc 130/131, `classify` kiểu `huy`) và `xet/jig-svc-vo.md` §2 (`JIG.task`, `t.post/get/fetch/tien`).

## 0. Tóm tắt
- Màn Git có **9 thao tác dài do người dùng bấm**, trong đó **3 là lô chạy ở cầu** (một POST nhiều mục: Approve nhiều, Merge nhiều, Create tags) và **3 là lệnh ghi đơn** (Merge một, Close, Remove approval). Không có lô ở trang.
- Mọi lời gọi GitLab/Jenkins của màn đều ở tiến trình con (`runner.run` → `jenkins_cfm.py`, hoặc `nguon/gitlab/client.py:50` → `gl_cmd.py`). Sau AC-474 và một dòng đổi `client.py:50` sang `runner.child_run`, Cancel **dừng thật** ở mọi thao tác. Không cần `open_url`.
- Phần cầu của màn **không tự đúng sau AC-474**: bốn chỗ ghép câu sẽ dán «Nothing was approved/merged/…» sau câu huỷ, ba vòng lô không dừng có chủ đích và không trả `xong/tong`, `read_error` làm rơi cờ `huy`. Phần trang phải xét `huy` trước `loi` ở 7 chỗ.
- **Cỡ: M, không phải S** (PRD §6 ghi mỗi màn S). Không đổi stack. Chạm vo (2 việc nhỏ) và loi (1 điều cần chốt trong hợp đồng). Đụng thẳng AC-504/AC-519 của PRD tăng tốc 2026-12-10 (chưa code).

## 1. Thao tác dài của màn

Giới hạn cầu: `runner.run(..., limit=)` và `gl.run(..., limit=)`. `han` đề xuất = tổng giới hạn của các bước nối tiếp (để «No answer after N s» chỉ hiện khi cầu thật sự đã quá giờ). Nguồn luôn «GitLab» trừ Build tag list.

| # | Thao tác (nút) | Trang | Route → cầu | Bước ở cầu (giới hạn) | Nhãn đề xuất | `han` | Kiểu huỷ |
|---|---|---|---|---|---|---|---|
| 1 | Refresh (đầu màn) | git.js:180-186 → `readAll(true)` :114 → `readState` :106-110 | GET `/git/mr/ds?state=…&moi=1` ×3 state ×N Project | `gl.mr_page` client.py:67-75 → `gl_cmd mr-ds` (120 s) | `Refreshing merge requests` | 120 | Đọc, dừng thật (killpg `gl_cmd`). Huỷ thì bảng giữ bản cũ, không vẽ lỗi đỏ. |
| 2 | Mở ngăn kéo MR | git.js:512-531 | GET `/git/mr/xem` | client.py:87-89 → `gl_cmd mr-xem` (90 s); đo 2,4–3 s | `Loading <repo> !<iid>` | 90 | Đọc, dừng thật. Đóng ngăn kéo cũng nên huỷ (abort) — xem Q-G3. |
| 3 | Approve một MR | git.js:356-366 | POST `/mr/duyet` (1 mục) | mr.py:63-80: kiểm `gl.mr_list(True)` → `runner.run mr-ds` (90 s); ghi `runner.run mr-duyet` mr.py:50 (60 s); đọc lại `gl.mr_row` mr.py:79 (60 s) | `Approving <repo> !<iid>` | 210 | Kiểm: dừng thật, chưa gửi. Ghi: **ngừng chờ** (Q-L2, `khong_ro`). Đọc lại: approve **đã xong** → phải báo Approved, không báo Cancelled. |
| 4 | Remove approval | git.js:356-366 (`on=false`) | POST `/git/mr/bo-duyet` | mr.py:358-371: `current_mr` (60 s) → `gl.unapprove` client.py:107 (60 s) → `gl.mr_row` :371 (60 s) | `Removing approval from <repo> !<iid>` | 180 | Như #3. Ghi đơn: **ngừng chờ**. |
| 5 | Approve selected (≤20) | git.js:384-398 | POST `/mr/duyet` (n mục) — **lô ở cầu** | mr.py:71 kiểm một lần; vòng mr.py:75 gọi `approve_one_mr` lần lượt; đọc lại mr.py:77-79 | `Approving <n> MRs` | 90 + n×120 | Lô ở cầu: dừng phần chưa gửi, mục đang gửi `khong_ro`, trả `xong/tong`. |
| 6 | Merge (một) | git.js:399-430 → `mergeSend` :432-450 | POST `/mr/gop` | mr.py:97-111: `gl.mr_list(True)` (90 s) → `merge_one` mr.py:167-170: `runner.run mr-gop` hoặc `gl.accept_mr` client.py:115-118 (90 s) | `Merging <repo> !<iid> into <dich>` | 180 | Kiểm: dừng thật. Ghi đơn: **ngừng chờ** (`khong_ro`), không tự thử lại. |
| 7 | Merge selected (≤20) | git.js:432-450 | POST `/mr/gop-nhieu` — **lô ở cầu** | mr.py:115-147: kiểm một lần, vòng :138-145 merge lần lượt, dừng ở MR hỏng đầu | `Merging <n> MRs` | 90 + n×90 | Lô ở cầu, như #5. |
| 8 | Close MR | git.js:452-468 | POST `/git/mr/dong` | mr.py:374-387: `current_mr` (60 s) → `gl.close` client.py:111 (60 s) | `Closing <repo> !<iid>` | 120 | Ghi đơn: **ngừng chờ**. |
| 9 | Build tag list | git.js:587-598 | POST `/tag/ke-hoach` | mr.py:217-262: `jk.status_table(True)` mr.py:226 (Jenkins `bang`, 90 s, nguon/jenkins/client.py:50) → `runner.run tag-xem` mr.py:231 (120 s) | `Building tag list` | 210 | Đọc, dừng thật. Nguồn: «Jenkins and GitLab». |
| 10 | Create n tags | git.js:605-628 | POST `/tag/chay` — **lô ở cầu** | mr.py:264-292: vòng :283-288 `runner.run tao-tag` (60 s/tag) dưới `tag_lock` | `Creating <n> tags` | n×60 | Lô ở cầu: dừng phần chưa gửi. Kế hoạch đã bị `tag_plans.pop` ở mr.py:277 → muốn tạo phần còn lại phải Build lại. |

**Không khai** (đúng D-100): nạp màn lần đầu (git.js:200, `readAll(false)`), `show()` đọc nền (:203), `moMuc` từ Waiting (:637-645), GET `/git/repos` (:563, tức thì), GET `/tags` (route 1.22, trang Git Midnight không dùng).

**Chỉ «ngừng chờ» (Q-L2):** #4, #6, #8 và mục đang gửi trong #3, #5, #7, #10. Màn đã có sẵn đường cho kết quả không rõ: `unsure()` git.js:351 giữ câu kèm link MR trong khối ghi chú tới lần Refresh sau. Huỷ giữa lúc ghi dùng lại đường này, không thêm khái niệm mới.

## 2. Việc ở phần của mình (dự kiến cho Plan)

### 2.1 Cầu
- `nguon/gitlab/client.py:49-52`: `subprocess.run` → `runner.child_run(...)`, giữ câu 124. Bỏ `import subprocess` nếu hết dùng. (Đã có trong `xet/jig-svc-loi.md` §6.)
- `man/git/cau/mr.py`, xét `kieu == "huy"` **trước** khi ghép câu, ở 4 chỗ:
  - `approve_one_mr` :59-60, `merge_one` :184-186, `tag_error` :196-200, `write_error` :351-355.
  - Hôm nay các chỗ này ghép `k["loi"] + " Nothing was …"` cho mọi kiểu khác `khong_ro`. Với `huy` + `khong_ro` sẽ ra «Cancelled. Jig stopped waiting, but GitLab may already have done it… Nothing was approved.» — tự mâu thuẫn. Phải trả nguyên dict huỷ (`huy`, `khong_ro`/`chua_gui`, `loi`) kèm `url`.
- `read_error` :29-31: hôm nay chỉ giữ `loi` và `kieu`. Bước kiểm bị huỷ phải giữ `huy`, `chua_gui` và không ghép «Nothing was approved» sau «Nothing was sent».
- Lô ở cầu, ba vòng:
  - `approved_mr` :75 (list comprehension): đổi thành vòng, `if runner.cancelled(): break` trước mỗi mục. Mục còn lại: `{"bo": True, "huy": True, "loi": "Not sent, because you cancelled."}`. Trả `{"kq": [...], "huy": True, "xong": <số ok>, "tong": n}` khi đã huỷ.
    Đọc lại :77-79: đã huỷ thì bỏ qua đọc lại (không thì mỗi mục trả rc 130 tức thì, `x["mr"] = None` — vô hại nhưng thừa).
  - `merge_many` :137-146: phân biệt huỷ với «an earlier merge failed». Mục chưa gửi do huỷ: «Not sent, because you cancelled.». Trả `huy/xong/tong`.
  - `run_tag` :282-288: như trên; `found` thêm hàng `bo` cho tag chưa gửi; `tag_lock` vẫn nhả ở `finally` (đã đúng).
- Nhật ký thao tác: mr.py:51-52, :171-172, :285-286, :364-365, :380-381 ghi `log_action` cho mọi rc. rc 130 (chưa mở tiến trình, chưa gửi gì) **không ghi** — không có gì ra GitLab. rc 131 phải ghi `khong_ro` — xem §4 (vo).

### 2.2 Trang (`man/git/trang/git.js`)
- `C.post/C.get` (:16-17) đi qua `guiDa/layDa` khi workspace gộp nhiều Project (`ui/chung.js:251-252`): fetch thô, **không** mang `X-Jig-Task` và `signal`. Cần `t.post/t.get` nhận Project (xem §4, vo). Có sẵn `t.fetch(url, opts)` thì Git tự gắn `daDau(ma)` cũng được, nhưng phải tự `.json()` và tự đổi AbortError thành `{huy:true}`.
- Bọc 10 thao tác ở §1 bằng `JIG.task`; xét `huy` trước `loi` ở: `approve` :363-364, `settleApprove` :369-373, `approveMany` :391 (hôm nay `r.loi` ⇒ coi là lỗi cả lô: một toast đỏ và trả mọi hàng — sai khi lô bị huỷ giữa chừng, các MR đã approve phải hiện đã approve), `mergeSend` :435-447, `closeMr` :460, Build tag :597, Create tags :611-618.
- Lô #5, #7, #10: `lo = {one:'MR', many:'MRs', done:'approved'|'merged'}`, `{one:'tag', many:'tags', done:'created'}`; gọi `t.tien(r.xong, r.tong)` trước khi trả để `JIG.task` dựng câu. Toast từng hàng `err` **không** hiện cho mục `bo`+`huy`. Mục đang gửi (`khong_ro`) vẫn vào `unsure()`.
- `writing()` :349 đã giảm trong `finally`, nên huỷ không kẹt `STATE.writing`.

### 2.3 Test
- `man/git/tests/mr_duyet.py`, `mr_gop.py`, `mr_dong.py`, `tag.py`: GitLab giả (`gia_gitlab.py`, `GL_TRE`) + `runner.task(id)` + huỷ từ luồng khác.
  Lưu ý `KY_GIA http()` không ngủ `GL_TRE` cho lệnh ghi (trí nhớ AC-519) — muốn huỷ *giữa lúc ghi* phải thêm trễ cho lệnh ghi ở GitLab giả.
- `man/git/tests/git_midnight.test.cjs`: cầu giả trễ, đồng hồ giả, đọc `jigTasks()`.
- Không e2e (đúng PRD).

## 3. AC-479: đúng, đủ, đo được?

AC chung AC-477..484 đúng hướng nhưng với Git còn thiếu, và falsifier «rail không có nhãn đúng» đo không được trong test DOM của màn: `git_midnight.test.cjs` chạy git.js trên DOM giả, không có shell và rail. Đề xuất chữ AC-479:

> **AC-479 (git, FR-265, FR-263, D-102, Q-L2).** Mười thao tác ở bảng §1 của `xet/jig-svc-git.md` khai `JIG.task` với nhãn, `han`, `nguon` như bảng. Cancel dừng thật: không lệnh ghi nào tới GitLab sau khi huỷ, trừ lệnh đang gửi. Lô ở cầu (Approve selected, Merge selected, Create tags) trả `{huy, xong, tong, kq}`; mục đã xong hiện như xong, mục chưa gửi về như cũ không toast đỏ, mục đang gửi vào khối ghi chú «may already have done it» kèm link. Lệnh ghi đơn bị huỷ không bao giờ báo «Nothing was …». `nguon/gitlab/client.py` không còn `subprocess.run`.

Falsifier (unit + DOM, không e2e):
1. DOM, cầu giả trễ 5 s, đồng hồ giả: trong lúc chờ `/mr/duyet` mà `jigTasks()` không có phần tử `nhan === 'Approving payments !12'` (tương tự cho 10 thao tác) thì sai.
2. Python, GitLab giả, lô Approve 5 MR, huỷ sau khi GitLab giả ghi nhận approve thứ 2: GitLab giả nhận approve cho MR thứ 4 hoặc 5 thì sai; kết quả không có `huy:true, xong:2, tong:5` (hay `xong:3` nếu mục 3 đã kịp gửi — test chốt bằng trễ ghi) thì sai.
3. Như 2 với Merge selected và Create tags: có lệnh `mr-gop`/`tao-tag` sau huỷ thì sai; mục chưa gửi mang câu «an earlier merge failed» thì sai.
4. Python, huỷ giữa lệnh ghi đơn (`mr-gop` treo): kết quả không có `khong_ro:true`, hoặc chữ có «Nothing was merged» thì sai. Huỷ trong bước kiểm (`mr-ds` treo): GitLab giả nhận lệnh ghi nào thì sai, kết quả không có `chua_gui:true` thì sai.
5. Python, approve một MR, huỷ trong lúc **đọc lại sau ghi** (`mr-mot` treo): kết quả không phải `{ok:true}` của MR đó thì sai (approve đã xong, không được báo Cancelled).
6. DOM: lô Approve 5 bị huỷ, cầu giả trả `huy, xong:2, kq` → hai hàng đầu không hiện đã approve, hoặc có toast `err` cho mục `bo`, hoặc toast cuối không phải «Cancelled. 2 of 5 MRs were already approved.» thì sai.
7. Python: huỷ trước khi mở tiến trình (rc 130) mà Nhật ký thao tác có dòng `approve-mr`/`merge-mr` thì sai.
8. Test tĩnh (đã có kiểu này ở `tests/pham_vi.py`, của loi): `nguon/gitlab/client.py` còn `subprocess.run` thì sai.

## 4. Cỡ, chạm lõi, chủ khác, stack

- **Cỡ M.** Cầu: 1 dòng `client.py` + 4 chỗ câu + 3 vòng lô + `read_error` + log. Trang: 10 chỗ bọc, 7 chỗ xét `huy`, lô hoà giải theo `kq`. Test: 5 tệp. Đề nghị lead hoặc ghi AC-479 là M, hoặc tách AC-479a (cầu, §2.1) và AC-479b (trang, §2.2), mỗi phần S.
- **Stack:** không đổi.
- **Lõi (jig-svc-loi), cần chốt trong §5.1 trước Plan:**
  - L-G1: `child_run` bị huỷ (rc 131) có trả **phần stdout đã đọc** không? Không cần cho AC-479 nếu lô vẫn là vòng ở cầu (một tiến trình mỗi mục). **Cần** nếu AC-519 (approve song song ≤4 trong một `gl_cmd`) vào trước — xem §5.
  - L-G2: `classify` kiểu `huy` có trả `khong_ro`/`chua_gui` theo rc như §1.2 — màn dựa vào hai cờ này, xin giữ đúng tên.
- **Khung (jig-svc-vo):**
  - V-G1: `t.post(path, body, {du_an})` / `t.get(path, {du_an})` gắn `X-Jig-Project` như `guiDa/layDa` (`ui/chung.js:251-252`). Không có thì workspace gộp nhiều Project mất huỷ ở màn Git (và mọi màn dùng `guiDa`).
  - V-G2: `cau/activity.py:59-60` `write_res`: rc 131 / `huy`+`khong_ro` phải ra `"khong_ro"`, không ra `"loi"`. Một dòng; dùng chung mọi màn.
- **Waiting (jig-svc-cho):** không chạm. Lưu ý: `gl.mr_list` dùng chung đệm `mr` với Waiting qua `runner.memo`; lượt đọc đầu bị huỷ thì người theo sau phải tự đọc lại — việc của loi (`single_flight`, đã nêu trong XÉT loi §1.2).

## 5. Chồng nhánh

- **PR #16 và PR #17** đều mang commit `9b1090d` AC-455: sửa `git.js` `settleApprove`/`approveMany`/`mergeSend`/`leaveAll` (:365-480) — đúng các hàm AC-479 bọc. Không xung đột ý, chỉ xung đột chữ: AC-479 phải rebase sau khi #16/#17 vào main. Hai nhánh không đụng `man/git/cau`, `nguon/gitlab`.
- **PRD tăng tốc 2026-12-10 (chưa code; plan ở worktree `jig-app-tang-toc-2`, `plan/jig-svc-git.md`)** đụng thẳng phần cầu:
  - AC-504 đổi kiểm trước và đọc lại sang `gl.mr_rows` trong một `gl_cmd` (mr.py:71, :103, :130, :76-79) — cùng chỗ §2.1. Hợp được, chỉ là thứ tự.
  - **AC-519: approve lô song song ≤4 trong một tiến trình `gl_cmd`.** Khi đó lô không còn là vòng ở cầu: huỷ = killpg cả lô, cầu không biết MR nào đã approve trừ khi `gl_cmd` in kết quả từng MR (dòng `JIG_TIEN`) và cầu đọc được stdout trước khi giết (L-G1). Với ≤4 lệnh đang bay, «mục đang gửi» thành tối đa 4 mục `khong_ro`. AC-479 phần Approve lô lớn thêm (đọc dòng theo `runner.run_live`/`child_run` có stdout từng phần).

## 6. Câu hỏi mới

- **Q-G1 (lead/Authority): thứ tự AC-519 và AC-479.** (a) AC-479 trước: lô approve giữ vòng ở cầu, AC-519 sau đó phải tự giữ hợp đồng huỷ (`JIG_TIEN` từng MR, `xong/tong`). (b) AC-519 trước: AC-479 làm thêm đọc tiến độ từ `gl_cmd`. Đề xuất (a): huỷ dễ chứng minh hơn trên vòng nối tiếp, và AC-519 biết sẵn đích. Dù chọn bên nào, falsifier 2 của §3 phải đứng.
- **Q-G2 (Authority): Approve một MR bị huỷ lúc đang gửi**, câu báo dùng câu chung của Q-L2 («Cancelled. Jig stopped waiting, but GitLab may already have done it. Check GitLab before trying again.») kèm link MR trong khối ghi chú như hôm nay với `khong_ro`? Đề xuất: có, không câu riêng.
- **Q-G3 (lead): ngăn kéo (#2)** có khai `JIG.task` không? Đọc 2,4–3 s, thường không tới 8 s nên chỉ thấy vòng ở rail. Đề xuất: có khai (nhất quán «người dùng bấm thì khai»), và đóng ngăn kéo thì gọi huỷ để không còn vòng ở rail cho thứ đã đóng.
- **Q-G4 (lead): Create tags bị huỷ giữa chừng** thì kế hoạch đã dùng (mr.py:277 `tag_plans.pop`) — người dùng Build lại để tạo phần còn lại; Build lại sẽ thấy tag đã tạo («Commit already tagged…») nên an toàn. Đồng ý giữ, không thêm «resume»?
