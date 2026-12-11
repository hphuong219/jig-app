# Plan màn Git (jig-svc-git): AC-479 — 2026-12-11

Mã đọc (chỉ đọc):
- `man/git/cau/mr.py`, `nguon/gitlab/client.py`: worktree `jig-app-chi-bao` (= main 7f9388d). PR #16 và PR #17 không đụng hai tệp này.
- `man/git/trang/git.js`: bản của `origin/perf/tang-toc-2026-12-08`, giống hệt bản của `origin/feat/bo-phien-prod-2026-12-08` (cùng mang AC-455). Mọi `git.js:n` dưới đây là số dòng **sau khi rebase** lên main đã có #16/#17.
- PRD tăng tốc Nhóm 2: `jig-app-tang-toc-2`, `docs/prds/prd-jig-tang-toc-2026-12-10/plan/jig-svc-git.md` (Q2 đã duyệt ở 487ba0c, chưa code).

Hợp đồng dùng: `xet/jig-svc-loi.md` §5.1 bản sửa (vòng 2), `xet/jig-svc-vo.md` vòng 2 (`JIG.task`, `t.get/post {du_an}`, `layDa/guiDa(…, t)`, `t.tien`, V3).
Lead đã chốt: Q-G2 (approve bị huỷ lúc gửi dùng câu chung Q-L2), Q-G3 (ngăn kéo **không** khai), Q1-h (Create tags bị huỷ thì Build lại, không resume). Nên màn còn **9 thao tác**, không phải 10.

---

## 0. Q-G1: thứ tự AC-479 và AC-504/AC-519 (lead xếp ở Plan)

**Đề nghị: AC-504 → AC-519 → AC-479** (đổi ý so với XÉT, phương án (b)).
- PRD tăng tốc Nhóm 2 đã qua Q2; AC-479 còn chờ AC-474 (lõi), AC-470, AC-476, AC-486 (khung). Thực tế AC-504/519 sẽ vào trước.
- Chi phí của (b) nằm trọn trong phần của mình: AC-479 thêm vào lệnh `gl_cmd mr-duyet` (do AC-519 tạo) hai dòng tiến độ có flush. Cầu đọc phần stdout đã có khi bị giết (lõi L3 đã nhận: `child_run` rc 131 trả phần đã đọc).
- Nếu lead chọn (a) (AC-479 trước): làm như §A.3 bản «vòng ở cầu» trong `xet/jig-svc-git.md` §2.1. Khi đó AC-519 phải tự giữ hợp đồng huỷ ở §A.2 (falsifier F2 phải còn xanh). Mọi phần khác của plan này không đổi.

Số dòng phần cầu dưới đây lấy trên mã hôm nay. Sau AC-504/519, tên hàm đổi như ghi trong ngoặc.

---

## AC-479 (FR-265, FR-263, D-102, D-103, FR-266): 9 thao tác khai `JIG.task`; Cancel dừng thật; lô ở cầu trả `huy/xong/tong`; câu huỷ không kèm «Nothing was …»

### Bảng thao tác (nhãn, `han`, `nguon`)
`han` = tổng `limit` của các bước nối tiếp ở cầu. Đặt hằng `HAN` ở đầu `git.js` để test đọc.

| # | Thao tác | git.js | Route | Nhãn | `han` | `nguon` | `lo` |
|---|---|---|---|---|---|---|---|
| 1 | Refresh | :179-188 | GET `/git/mr/ds?moi=1` ×3 state | `Refreshing merge requests` | 120 | GitLab | — |
| 2 | Approve một | :356-366 | POST `/mr/duyet` (1) | `Approving <repo> !<iid>` | 270 | GitLab | — |
| 3 | Remove approval | :356-366 | POST `/git/mr/bo-duyet` | `Removing approval from <repo> !<iid>` | 180 | GitLab | — |
| 4 | Approve selected | :388-403 | POST `/mr/duyet` (n) | `Approving <n> MRs` | 270 | GitLab | `{one:'MR',many:'MRs',done:'approved'}` |
| 5 | Merge một | :405-436 → :438 | POST `/mr/gop` | `Merging <repo> !<iid> into <dich>` | 180 | GitLab | — |
| 6 | Merge selected | :405-436 → :438 | POST `/mr/gop-nhieu` | `Merging <n> MRs` | 90 + n×90 | GitLab | `{one:'MR',many:'MRs',done:'merged'}` |
| 7 | Close | :460-478 | POST `/git/mr/dong` | `Closing <repo> !<iid>` | 120 | GitLab | — |
| 8 | Build tag list | :602-612 | POST `/tag/ke-hoach` | `Building tag list` | 210 | Jenkins and GitLab | — |
| 9 | Create tags | :620-641 | POST `/tag/chay` | `Creating <n> tags` | n×60 | GitLab | `{one:'tag',many:'tags',done:'created'}` |

`han` của #2, #4 sau AC-504/519: kiểm `mr_rows` 90 + ghi `approve_many` 90 + đọc lại `mr_rows` 90. Nếu `limit` của AC-504/519 khác 90 thì phiên LÀM tính lại theo luật trên.
**Không khai** (D-100, Q-G3): nạp màn (:200), `show()` (:203), `moMuc` từ Waiting, ngăn kéo `/git/mr/xem` (:543), `/git/repos` (:578).
Hộp xác nhận (approveBox, hộp Merge, hộp Close, hộp TAG) nằm **ngoài** `JIG.task` (D-105): chỉ bọc lượt gọi cầu.

### A. Phần cầu

**A.1 `nguon/gitlab/client.py`**
- `:14` bỏ `import subprocess`.
- `:49-53` `run()`: `rc, out, err = runner.child_run([sys.executable, GL_PY, *params], limit, cwd=str(config.ROOT), env=owner.child_env(project))`.
  - rc 124 giữ câu «Not finished after {limit} s: …» (`:52`).
  - rc 130/131 trả `(rc, out + err)` (phần đã đọc), không qua `trim_guide`.
  - Docstring `:1-8`: ghi «tiến trình con qua `runner.child_run`, huỷ theo tác vụ».
- `approve_many` (AC-519 tạo): khi rc ≠ 0, đọc các dòng `JIG_MR` đã in để giữ kết quả của MR đã xong. Mục có `JIG_GUI` mà chưa có `JIG_MR` thì nhận `(131, "")` nếu rc 131, hoặc `(124, …)` nếu rc 124. Mục chưa có `JIG_GUI` thì nhận `(130, "")`, tức là chưa gửi.

**A.2 `nguon/gitlab/gl_cmd.py`, lệnh `mr-duyet` (AC-519 tạo)**
- Mỗi mục in `JIG_GUI pid:iid` **trước** POST và `JIG_MR {"k":"pid:iid","rc":…,"out":…}` **sau** POST. In bằng `print(..., flush=True)` dưới một `threading.Lock`, để dòng không xen nhau.
- Dòng cuối `{"kq": …}` giữ như AC-519. Pool 4 giữ nguyên.
- Lý do: `killpg` làm mất bộ đệm khối của con (lõi L3 đã thử). Không flush thì cầu không biết MR nào đã approve.

**A.3 `man/git/cau/mr.py`**: xét `huy` **trước** mọi luật ghép câu
- `read_error` `:29-31`: `k.get("huy")` thì trả `{"huy": True, "kieu": "huy", "chua_gui": True, "loi": "Cancelled. Nothing was sent."}`. Không ghép «Nothing was approved/merged». Chỗ dùng: `:72`, `:104`, `:131`.
- `approve_one_mr` `:50-60` (sau AC-519 là `approve_result`): ngay sau `if rc == 0`, thêm: `classify(...)["kieu"] == "huy"` thì trả nguyên dict huỷ (`huy`, `khong_ro`/`chua_gui`, `loi`) kèm `url`. Đặt trước nhánh `insufficient_scope` và `409`, vì `out` cụt có thể chứa chữ bất kỳ.
- `approved_mr` `:71-80`:
  - Mục chưa gửi (rc 130 từ `approve_many`, hoặc `runner.cancelled()` trước khi gửi) thì trả `{"bo": True, "huy": True, "chua_gui": True, "loi": "Not sent, because you cancelled."}`. Không gọi `log_event`/`log_action`.
  - Đọc lại `:76-79` (sau AC-504 là một `gl.mr_rows`): `runner.cancelled()` thì bỏ qua. Mục `ok` vẫn `ok`, chỉ thiếu `mr`; trang đã có nhánh thiếu `mr` ở `git.js:376-377`.
  - Có mục `huy` thì trả `{"kq": res, "huy": True, "kieu": "huy", "loi": "Cancelled.", "xong": <số ok>, "tong": n, "khong_ro_n": <số khong_ro>}`.
  - Huỷ tới lúc đang đọc lại (mọi ghi đã xong) thì **không** có `huy` ở đầu (FR-266, «Cancel tới muộn»).
- `merge_many` `:137-146`: trước mỗi `merge_one`, `runner.cancelled()` thì mục và các mục sau là `bo/huy/chua_gui` «Not sent, because you cancelled.». Không dùng «an earlier merge failed». Mục bị huỷ lúc gửi (`khong_ro`) cũng làm các mục sau là `huy`. Đầu kết quả thêm `huy/kieu/loi/xong/tong/khong_ro_n` như trên.
- `merge_one` `:175-186`: ngay sau `if rc == 0`, `kieu == "huy"` thì trả dict huỷ kèm `url`. Activity giữ như cũ: `write_res` của AC-486 cho 131 ra `khong_ro`, 130 ra `huy`.
- `tag_error` `:196-200`: `kieu == "huy"` thì trả nguyên câu huỷ (không thêm «The tag was not created.»).
- `build_tag` `:226-228`: `k.get("huy")` thì trả `{"huy": True, "kieu": "huy", "loi": "Cancelled."}` (không phải «Could not read builds from Jenkins»). `:231-233`: rc 130/131 thì trả như trên (không phải «Could not read GitLab»).
- `run_tag` `:283-288`: trước mỗi `tao-tag`, `runner.cancelled()` thì thêm hàng `{"repo", "ten", "sha", "ok": False, "huy": True, "chua_gui": True, "loi": "Not sent, because you cancelled."}`, không log. rc 131 thì hàng mang `huy`, `khong_ro`. Đầu kết quả thêm `huy/xong/tong/khong_ro_n`. `tag_lock` vẫn nhả ở `finally` `:289-290`. Kế hoạch đã `pop` ở `:277`, nên muốn tạo phần còn lại thì Build lại (Q1-h).
- `current_mr` `:340-344`: `k.get("huy")` thì trả lỗi huỷ `chua_gui`, không «Nothing was changed/closed».
- `write_error` `:351-355`: `kieu == "huy"` đứng trước `insufficient_scope`; trả dict huỷ kèm `url`.
- `unapprove_mr` `:371`: `runner.cancelled()` thì trả `{"ok": True}` không đọc lại.
- `mr_page` `:315-321`: không sửa. `gl.mr_page` trả `{"mr": [], huy, loi}`, và `runner.memo` không đệm vì có `loi`.

### B. Phần trang `man/git/trang/git.js`
- `:16-17` `C.get(ma, p, t)` / `C.post(ma, p, b, t)`:
  - có `ma` thì `layDa(ma, p, t)` / `guiDa(ma, p, b, t)` (AC-470);
  - không có `ma` mà có `t` thì `t.get(p)` / `t.post(p, b)`;
  - không có `t` thì như cũ. Ngăn kéo và đọc nền không truyền `t`.
- `:352` `unsure`: nhận `x.khong_ro || x.kieu === 'khong_ro'`. Cầu trả `kieu:'huy'` kèm `khong_ro`, nên điều kiện cũ bỏ sót.
- `:106-110` `readState(state, fresh, t)` và `:114` `readAll(fresh, onState, t)`: truyền `t`. Trong `take`, phần có `k.huy` thì giữ phần cũ của `DATA[s]` (không ghi `mr: []`, không vẽ «Could not read merge requests»).
- `:179-188` Refresh: `JIG.task('Refreshing merge requests', (t) => readAll(true, null, t), {han: 120, nguon: 'GitLab'})`. Bị huỷ thì vẽ lại bản cũ và không toast «read from GitLab just now».
- `:356-366` `approve`: bọc đoạn từ `C.post` tới `settleApprove`.
- `:369-373` `settleApprove`: `x.huy` đứng trước `x.loi`. Trả hàng về như cũ, không toast `err`, rồi `unsure(x, m)`. Toast «Cancelled…» do `JIG.task` hiện.
- `:388-403` `approveMany`:
  - `r.huy && !r.kq` (huỷ lúc kiểm) thì trả mọi hàng, không toast `err`;
  - `r.loi && !r.huy` là đường cũ;
  - có `kq` thì trước khi trả `t.tien(r.xong, r.tong)`. Mục `ok` đi `settleApprove` như thường (hàng rời hay thay). Mục `huy`+`chua_gui` thì trả hàng, im lặng. Mục `khong_ro` thì vào `unsure`.
- `:435` (trong `mergeFlow` :405-437): bọc `writing(() => mergeSend(...))` trong `JIG.task` (#5 hay #6).
- `:438-458` `mergeSend`:
  - `:442`: `r.huy && !r.kq` thì mọi mục là `{huy, bo}`;
  - `:448`: mục `y.huy` không toast `err`; `khong_ro` thì `unsure`;
  - lô thì `t.tien(r.xong, r.tong)`.
- `:460-478` `closeMr`: bọc `C.post`. `r.huy` thì bỏ `gl-busy`, không toast `err`, rồi `unsure`.
- `:610-612` Build tag list: `plan.huy` thì xoá skeleton, để trống vùng kết quả, không callout đỏ.
- `:625-641` Create tags:
  - `r.huy && !r.dong` thì trả ô về `note(p)`;
  - có `dong`: hàng `ok` hiện «Created»; hàng `chua_gui` hiện chữ trung tính «Not sent»; hàng `khong_ro` hiện warn «May have been created. Check GitLab.»;
  - «Failed tags: n» không đếm hàng `huy`;
  - `go.remove()` như cũ; thêm `faint` «Build the list again to create the rest.».
- Câu phần `khong_ro` của D-103 («1 may have been approved — check GitLab.»): xem câu hỏi V-G3 ở cuối.

### Test receipt (tệp chứa chuỗi `AC-479`)
- **`man/git/tests/huy.py` (mới)**: cầu thật trên loopback như `mr_duyet.py`, header `X-Jig-Task`, `POST /tac-vu/huy` từ luồng khác. Thêm vào `man/git/tests/TESTS`.
  - F2. Lô Approve 5 MR (sau AC-519, pool 4), GitLab giả treo mỗi POST approve 0,5 s. Huỷ khi nhật ký có 2 POST xong. Sai khi:
    - GitLab giả nhận POST approve nào **bắt đầu** sau lúc huỷ;
    - kết quả thiếu `huy:true`, `tong:5`;
    - `xong` khác số dòng `JIG_MR` rc 0;
    - `xong + khong_ro_n + số chua_gui ≠ 5`.
  - F3a. Merge selected 3 MR, `mr-gop` của MR 2 treo, huỷ: có PUT merge cho MR 3 thì sai; MR 3 mang câu «an earlier merge failed» thì sai; MR 2 thiếu `khong_ro` thì sai.
  - F3b. Create 3 tags, `tao-tag` thứ 2 treo, huỷ: có lệnh tạo tag 3 thì sai; `tag_lock` còn giữ (POST `/tag/chay` mới báo «already running») thì sai.
  - F4a. Merge một, `mr-gop` treo, huỷ: thiếu `khong_ro:true`, hoặc chữ có «Nothing was merged», thì sai.
  - F4b. Close, `mr-dong` treo, huỷ: như F4a, với «Nothing was closed».
  - F4c. Remove approval, `mr-bo-duyet` treo, huỷ: như F4a, với «Nothing was changed».
  - F4d. Huỷ lúc kiểm (đọc `mr-mot`/`mr-ds` treo) ở Approve, Merge, Close: GitLab giả nhận lệnh ghi nào thì sai; thiếu `chua_gui:true` hoặc có «Nothing was approved/merged» thì sai.
  - F5. Approve 1 MR, đọc lại sau ghi treo, huỷ: kết quả không phải `{kq:[{ok:true}]}` hoặc có `huy` ở đầu thì sai.
  - F7. Huỷ trước khi gửi: lô có Activity `approve-mr`/`merge-mr`/`tag` cho mục chưa gửi thì sai. Ghi đơn rc 131 mà Activity không phải `khong_ro` thì sai (dựa AC-486).
  - F8. Đọc tĩnh: `nguon/gitlab/client.py` còn `subprocess.` thì sai.
  - F9. Build tag list, `bang` (Jenkins giả) treo, huỷ: chữ «Could not read builds from Jenkins» thì sai, thiếu `huy` thì sai.
  - F10. Refresh: `mr-ds` treo, huỷ: lượt GET sau **không** `moi=1` mà trả bản `huy` từ đệm thì sai, tức là đệm đã lưu kết quả huỷ.
  - Cần cho GitLab giả: `man/git/tests/gia_gitlab.py` thêm `GL_TREO` (JSON `{mẫu đường: giây}`) để treo đúng một lệnh ghi hay đọc. `GL_TRE` của AC-519 không đủ, vì cần treo **một** mục.
- **`man/git/tests/git_midnight.test.cjs`**, test tên có `AC-479`; dùng `tests/tac_vu_gia.cjs` (AC-470) và đồng hồ giả:
  - F1. Với 9 thao tác: trong lúc cầu giả trễ, `jigTasks()` không có phần tử `nhan` đúng chữ bảng trên (ví dụ `Approving payments !12`), hoặc request không mang `X-Jig-Task`, thì sai. Workspace gộp 2 Project: request thiếu `X-Jig-Project` thì sai.
  - F1b. Mở ngăn kéo hoặc nạp màn mà `jigTasks()` khác rỗng thì sai (Q-G3, D-100).
  - F6. Lô Approve 5, cầu giả trả `{huy, xong:2, tong:5, kq}` sau Cancel. Sai khi:
    - hai hàng ok không hiện đã approve;
    - có toast `err` cho mục `chua_gui`;
    - toast cuối không chứa «2 of 5 MRs were already approved»;
    - mục `khong_ro` không vào khối ghi chú kèm link.
  - F6b. Merge selected, Create tags: như F6 với «merged» và «created»; bảng tag không có «Failed tags».
  - F6c. Refresh bị huỷ: bảng giữ MR cũ, không có «Could not read merge requests».
  - F6d. Approve, Close, Merge một bị huỷ (`khong_ro`): không có toast `err`; khối ghi chú có câu «may already have done it» kèm link MR.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-479 man/git/tests/huy.py man/git/tests/git_midnight.test.cjs`
- Hồi quy, trong vòng sửa: `make test-man MAN=git` (chạy cả `tests/gop.py` qua `nguon/gitlab/TESTS`). Chạy thêm `python3 tests/cai_dat.py`: không dự kiến sửa, vì đường không huỷ không đổi. Đỏ thì dừng, báo lead (tệp MỒ CÔI).

### e2e
Không viết e2e mới (PRD: falsifier unit và DOM). Phiên khác chạy lại `tests/e2e_git_midnight_gia.py` (Mac, GitLab giả) sau AC-479, để chắc không vỡ đường thường. Tuỳ chọn cho phiên e2e: một ca Cancel lô Approve trên GitLab giả có `GL_TREO`, xem dải và toast.

### Phụ thuộc, thứ tự, cỡ
- **Phải có trước:**
  - AC-474 (lõi): `child_run` trả phần đã đọc, `cancelled()`, `task()`, `classify` kiểu `huy`, `/tac-vu/huy`, rc 130/131.
  - AC-486 (vo): `write_res` 130 → `huy`, 131 → `khong_ro`.
  - AC-470 (vo): `JIG.task`, `t.get/post {du_an}`, `layDa/guiDa(…, t)`, `jigTasks`, `tests/tac_vu_gia.cjs`.
  - AC-476 (vo): Cancel gửi POST trước, abort sau 1,5 s. Không có thì kết quả `{kq, xong}` của lô mất.
- **Không cần** AC-475: Git không gọi urllib trong cầu.
- **PR #16, #17:** rebase sau khi cả hai vào main (AC-455 sửa `git.js` :369-480). PRD bỏ phiên PROD không có AC nào khác chạm Git.
- **Tăng tốc Nhóm 2:**
  - AC-504, AC-519 làm **trước** (§0).
  - AC-505 không chồng.
  - AC-508 thêm `delete_buffer` vào cùng vòng `run_tag` `:283-288`. Chỉ xung đột chữ, làm trước hay sau đều được. Nếu AC-508 vào trước thì mục `chua_gui` không bỏ đệm `tags-<repo>`.
- **Cỡ: M.** Cầu khoảng 70 dòng, trang khoảng 60 dòng, test khoảng 300 dòng.
  - Nếu lead muốn tách như AC-480a/b: **AC-479a** (cầu, §A, M−) cần AC-474, AC-486, AC-519; **AC-479b** (trang, §B, S+) cần AC-470, AC-476 và AC-479a.

### Đơn vị (`.shield/units.toml`)
```
id = "AC-479"; type = "AC"; chu = "jig-svc-git"; fr = ["FR-265", "FR-263", "FR-266"]
title = "Git: 9 thao tác khai JIG.task; Cancel dừng thật; lô Approve/Merge/Tag ở cầu trả huy/xong/tong; câu huỷ không kèm «Nothing was …»"
scope = ["man/git/trang/**", "man/git/cau/**", "man/git/tests/**", "nguon/gitlab/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-479 man/git/tests/huy.py man/git/tests/git_midnight.test.cjs"
falsifier = "jigTasks() thiếu nhãn đúng hay request thiếu X-Jig-Task (9 thao tác); ngăn kéo khai tác vụ; GitLab giả nhận lệnh ghi bắt đầu sau Cancel; lô thiếu huy/xong/tong hay xong lệch số đã ghi; ghi đơn bị huỷ có «Nothing was …» hay thiếu khong_ro; huỷ lúc đọc lại sau approve báo Cancelled; mục chưa gửi có Activity; client.py còn subprocess"
needs = []
```
Nếu tách: 479a `scope = ["man/git/cau/**", "man/git/tests/**", "nguon/gitlab/**"]`, receipt `… AC-479a man/git/tests/huy.py`; 479b `scope = ["man/git/trang/**", "man/git/tests/**"]`, receipt `… AC-479b man/git/tests/git_midnight.test.cjs`.

### `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
- Dòng `client.run()` (`pham-vi.md:45`): «như `runner.run()`: `owner.child_env`» đổi thành «qua `runner.child_run` (nhóm tiến trình riêng, gắn tác vụ `X-Jig-Task`, Cancel = `killpg`), `env=owner.child_env(project)`». Cột test thêm `man/git/tests/huy.py`.
- Dòng `gl_cmd mr-duyet` (AC-519 thêm), cột cách làm, thêm: «in `JIG_GUI`/`JIG_MR` từng MR có flush, để cầu đếm phần đã ghi khi bị huỷ (AC-479)».
- Không thêm dòng mới: không có luồng, đệm hay bộ nhớ mới. Vòng lô vẫn ở luồng của request.

### Stack
Không đổi.

---

## Câu hỏi cho lead
- **Q-G1**: chọn (b) AC-504 → AC-519 → AC-479 như §0? Chọn (a) thì phiên LÀM AC-519 phải mang hợp đồng §A.2.
- **V-G3 (vo, AC-470)**: câu D-103 phần `khong_ro` («1 may have been approved — check GitLab.»). `JIG.task` lấy số này từ đâu? Đề nghị `t.tien(n, tong, khongRo)`, hoặc `JIG.task` đọc `r.khong_ro_n` của kết quả `fn`. Khi chưa có, Git vẫn đưa mục `khong_ro` vào khối ghi chú kèm link (`unsure`), nên không mất thông tin.
- Tách AC-479 thành 479a/479b? Đề nghị tách, vì phụ thuộc của hai phần khác nhau (lõi và AC-519 cho cầu, khung cho trang).
