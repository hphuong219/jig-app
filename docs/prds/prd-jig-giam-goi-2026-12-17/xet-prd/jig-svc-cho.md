# XÉT PRD: jig-svc-cho (Waiting on me)

PRD: `../prd.md` (nhánh release/2.4.4). Ngày 2026-12-17. Chỉ đọc mã, không sửa.
AC của Waiting: AC-697, B-2, E-C2. Waiting là bên dùng của AC-506 (jig-svc-jenkins), AC-693/694 (jig-svc-git), AC-502/503 (Keychain).

## 1. AC-697 đối chiếu mã thật

### 1.1 Mã hiện tại
- `man/cho/cau/mr.py:51` Merge gọi `gl.mr_list(True)`. Hàm này chạy `jenkins_cfm.py mr-ds` (`nguon/gitlab/client.py:30-41`, `jenkins_cfm.py:469-505`), tức là đọc lạnh cả nhóm:
  - 1 GET danh sách cho mỗi nguồn;
  - mỗi MR mở thêm chi tiết và `/approvals` (`jenkins_cfm.py:449`), pool 6.
  - Với 30 MR: ≥ 61 lời gọi, chỉ để kiểm một MR. Trang gửi lô Merge **từng MR một** (`cho.js:481-487`), nên lô 5 MR tốn ≈ 305 lời gọi.
- `mr.py:74` sau Merge chỉ gọi `runner.delete_buffer("mr")` và `board.forget`. Merge **không** gọi `gl.drop_pages()`, nên còn sống:
  - đệm `mr-opened`: tươi 20 s, rồi trả bản cũ kèm `cu` tới 300 s (`client.py:76`, `runner.py:594-596`);
  - đệm ngăn kéo `mr-xem-*`: 60 s (`client.py:90-96`).
- `mr.py:38` Close **đã** gọi `gl.drop_pages()`, kể cả khi rc ≠ 0.
- **Waiting không có lệnh Approve MR.** `cho.js:5` ghi «MR không có nút Approve». `cho_duyet.py:524` khẳng định không có `/cho/mr/duyet` và không có `mr.approve`.

### 1.2 Sửa PRD
1. §4.3 «Approve, Merge» đổi thành **«Merge (thêm drop_pages), Close (đã có ở mr.py:38)»**. Bỏ chữ Approve ở B-2.
2. «gọi `gl.drop_pages()` khi thành công» đổi thành **«sau mọi lần gửi ghi, kể cả rc ≠ 0»**, giống Close và giống `delete_buffer("mr")` hiện tại.
   - Lý do: rc 124 (hết 90 s) hay lỗi `khong_ro` thì có thể GitLab đã merge rồi.
   - Nếu chỉ bỏ đệm khi thành công thì đúng ca mơ hồ nhất lại giữ đệm cũ.
   - Cách làm: thay `runner.delete_buffer("mr")` ở `mr.py:74` bằng `gl.drop_pages()`. `drop_pages` đã gồm khoá `mr`.
3. Câu B-2 «Trước»: viết lại thành «ngăn kéo Git hiện MR cũ tới 60 s; danh sách Open hiện MR cũ tới 20 s không có dấu, rồi bản cũ có `cu` tới 300 s». Bản PRD đang ghi «tới 60 s», thiếu phần danh sách.

### 1.3 Sửa ở đâu (đều thuộc jig-svc-cho)
- `man/cho/cau/mr.py:51-58`:
  - đổi thành `k = gl.mr_rows([(pid, iid)], check=True)`;
  - `m = next(...)` giữ nguyên, vì `mr_rows` trả cùng khoá `mr`;
  - nhánh `m.get("loi")` ở `:57` vẫn đứng trước mọi chỗ dùng `m["dich"]`. Đây là điều kiện bắt buộc, vì hàng lỗi của `mr_rows` chỉ có `{pid, iid, repo: "", loi}` (`gl_cmd.py:322`).
- `mr.py:74`: thay bằng `gl.drop_pages()`.
- `mr.py:3`: docstring («đọc lại danh sách MR») sửa theo.
- Test `man/cho/tests/cho_duyet.py:526-535`: phải đổi monkeypatch `mr.gl.mr_list` thành `mr.gl.mr_rows`. Nếu để nguyên, test sẽ gọi `gl_cmd` thật (tiến trình con) và đỏ hoặc treo.

### 1.4 Falsifier đo được, đỏ trên mã hiện tại
Đặt ở `man/cho/tests/cho_duyet.py`, khối AC-697. Không cần GitLab giả HTTP.

| # | Ca | Kiểm | Mã hiện tại |
|---|---|---|---|
| F1 | Merge 1 MR (nhóm 30 MR) | Đếm lời gọi: `gl.mr_rows` đúng 1 lần, đối số `[(7, 3)]` và `check=True`. `gl.mr_list` 0 lần. `runner.run("mr-ds")` 0 lần. Ở mức HTTP: `mr-mot --kiem 7:3` có đúng 2 GET (chi tiết, approvals), đã có ở `man/git/tests/mr_ngoai_nhom.py:115` | Đỏ: gọi `mr_list` |
| F2 | Nạp sẵn `runner.memory["<ma>\|mr-opened"]` và `["<ma>\|mr-xem-7-3"]`, rồi Merge với rc = 0, rc = 1 (409), rc = 124 | Sau mỗi ca, cả hai khoá đều mất | Đỏ: `mr-opened`, `mr-xem-*` còn |
| F3 | Đệm của Project khác (`<khac>\|mr-opened`) | Vẫn còn, vì `counter_lock` theo phạm vi | Xanh, giữ |
| F4 | Bảng câu lỗi ở §1.5, chạy trên hàng giả của `mr_rows` | Từng câu giống hệt bản cũ | Xanh trên bản cũ, phải giữ xanh |

Ở phiên LÀM, kiểm falsifier bằng cách hoàn lại `mr.py:51` hoặc `:74` thì F1 hoặc F2 phải đỏ.

### 1.5 Câu lỗi phải giữ (mr.py)
Mọi câu dưới đây giữ nguyên chữ:
- `:56` «This merge request is no longer open.». Đây cũng là ca E-C2: MR merged, closed hoặc locked thì `mr_rows` bỏ hàng (`gl_cmd.py:324`), MR 404 hay ngoài Project cũng bỏ hàng, nên ra cùng câu.
- `:58` «Jig could not read this merge request from GitLab, so nothing was merged.»
- `:60` «The target branch is now X, so nothing was merged. Review it again.»
- `:62` và `:81` «New commits arrived…»
- `:64` draft, `:66` conflicts, `:68` «GitLab does not let your account merge…»
- `:70` «GitLab cannot merge it yet. » + `MERGE_REASON`
- `:79` insufficient_scope; `:83` 405/406/422; `:85` 401/403
- `:87` classify + « Nothing was merged.»
- `read_error` `:24`: «<classify> Nothing was merged.» kèm `kieu`.

## 2. Đổi `gl.mr_list(True)` sang `gl.mr_rows(check=True)`: có mất trường không?

### 2.1 Trường Merge dùng
`pid, iid, loi, dich, sha, nhap, xung_dot, quyen_gop, gop, repo, nguon, url`. `row()` của `gl_cmd.py:81-117` có đủ cả 12 trường. Không trường nào mất.

### 2.2 Chỗ khác nhau giữa `jenkins_cfm.mr_one` (:442) và `gl_cmd.row` (:81)
Người dùng không thấy trừ chỗ ghi «→ §4».

1. **`nhap`**:
   - cũ: `draft`;
   - mới: `draft or work_in_progress` (`gl_cmd.py:98`).
   - GitLab rất cũ chỉ có `work_in_progress`. Trước đây, MR WIP đi tới `:70` với gop `draft_status` và ra câu «GitLab cannot merge it yet. It is a draft.». Nay ra câu `:64` «This merge request is a draft, so nothing was merged.». → B-2c.
2. **`repo`**:
   - cũ: với nguồn repo có link nằm ngoài nhóm, `r` là **tên service của Jig** (`jenkins_cfm.py:463`, `:444`);
   - mới: `repo_of(ct, "")` là **tên cuối của đường GitLab**.
   - Nếu hai tên khác nhau thì cột repo của `GOP-MR`/`merge-mr` trong Activity (`mr.py:72-73`) đổi chữ. Toast không đổi, vì trang dùng `mrKey(m)` của chính nó (`cho.js:486,505`). → B-2d.
3. **`sha`, `dich`**: cũ lấy từ phần tử danh sách, mới lấy từ chi tiết. Cùng giá trị.
4. **`gop`, `quyen_gop`**: cùng công thức, cùng nguồn (chi tiết).

### 2.3 Lỗi đọc: cùng dữ liệu GitLab, câu khác nhau

| Ca | Cũ (`mr-ds`) | Mới (`mr-mot --kiem`) |
|---|---|---|
| Token bị từ chối (401) | `read()` nuốt lỗi vào `loi_repo`, danh sách rỗng, ra «This merge request is no longer open.» (sai) | `mr_rows` ném lại 401 (`gl_cmd.py:320`), ra `read_error`: «<câu token bị từ chối> Nothing was merged.» |
| GET danh sách nhóm 403/5xx/timeout từng nguồn | «…no longer open.» (sai) | Không còn GET danh sách. Chi tiết 5xx thì ra hàng `loi`, câu `:58` |
| MR nằm ngoài 100 MR mới nhất của một nguồn (`MR_MAX`, `jenkins_cfm.py:438`) | «…no longer open.» (sai, không merge được) | Merge được |
| MR vừa bị xoá giữa list và chi tiết (404) | Câu `:58` | Câu `:56` |
| Thiếu `GITLAB_PAT` (`need()` thoát) | rc ≠ 0, `trim_guide`, classify | Như cũ (`client.py:54` cùng `trim_guide`, cùng câu) |

Ba dòng đầu là **sửa lỗi**, nhưng là đổi hành vi. Falsifier «câu lỗi khác bản cũ» của PRD sẽ đỏ ở các ca này nếu không loại trừ. → §4, B-2b.

### 2.4 Khác về cơ chế (không đổi hành vi, chỉ ghi lại)
- `gl.run` dùng `subprocess.run` (`client.py:51`), còn `runner.run` dùng `child_run` có nhóm tiến trình và Cancel (`runner.py:193`). Merge ở Waiting không chạy trong tác vụ Cancel được, nên không ảnh hưởng.
- Hết giờ đọc: cả hai đều 90 s.
- `mr_list(True)` gộp với lượt `mr-ds` đang chạy (`single_flight`). `mr_rows` không gộp. Hai Merge cùng lúc thì mỗi Merge 2 GET, vẫn rẻ hơn.
- Phạm vi Project: POST `/cho/mr/gop` là `project_post` (`__init__.py:43`), cả `runner.run` lẫn `gl.run` đều dùng `owner.child_env("")`. E-0.3 giữ.

### 2.5 Việc của jig-svc-git (không chặn)
- `nguon/gitlab/client.py:2` ghi «mr_list … Waiting dùng hàm này». Sau AC-697 câu này sai. Waiting không còn gọi `mr_list`; còn `/mr` 1.22 của Git (`man/git/cau/__init__.py:33`) gọi, nên giữ hàm, chỉ sửa docstring.
- Hợp đồng `mr_rows(check=True)` mà Waiting dựa vào. Ghi vào E-0.12:
  - MR không mở, 404 hay ngoài Project thì không có hàng;
  - lỗi khác thì hàng `{pid, iid, repo: "", loi}`;
  - 401 làm cả lệnh lỗi;
  - đủ 12 khoá ở §2.1;
  - 2 GET song song, không đọc discussions.

## 3. AC-506 và AC-693/694 có làm Waiting vỡ không

### 3.1 AC-693 (`gl_cmd.py:262`, `:317`)
- Danh sách Waiting **không** dùng `gl_cmd`: đọc MR qua `waiting_read.read_gitlab` → `jenkins_cfm.mr_read` (`waiting_read.py:113-133`). Vậy phần `:262` không chạm Waiting.
- `:317` nằm trong `mr_rows`, nhánh `check=False`. Waiting (sau AC-697) gọi `check=True`.
- Rủi ro: nếu AC-693 dựng lại `mr_rows` theo kiểu đợi chi tiết (để biết `user_notes_count`) rồi mới gửi approvals, thì nhánh `check=True` thêm một vòng nối tiếp.
- **Yêu cầu thêm vào AC-693:** nhánh `check=True` giữ nguyên: chi tiết ∥ approvals, không discussions, đủ khoá ở §2.1. Falsifier: `mr-mot --kiem p:i` có > 2 GET, hoặc 2 GET không gối nhau trên GitLab giả trễ 0,15 s.

### 3.2 AC-694 (`man/git/cau/mr.py:347-357`)
Chỉ đổi `current_mr` của màn Git. Không chạm Waiting.
Lưu ý: Close của Waiting (`man/cho/cau/mr.py:29`) vẫn dùng `gl.mr_row`, tức 3 GET nối tiếp gồm discussions (`gl_cmd.py:295-298`, `:101-112`). Xem §4, E-C5.

### 3.3 AC-506 (`waiting_read.py:68-111`, `:164-171`; Waiting không sửa mã)
Khuôn đầu ra mà Waiting đọc:
- `board.split` đọc theo khoá (`board.py:53-67`), nên thứ tự khoá trong `loi`, `cum_loi` không ảnh hưởng. Test golden nên so dict bằng `sort_keys` và so list theo đúng thứ tự.
- `approve.answer_waiting` dựng `builds` theo `(url, id)` (`approve.py:159-164`), nên không phụ thuộc thứ tự.

Những chỗ có thể vỡ, cần ghi thành edge của AC-506:
- **E-C1a, hoà `cho_tu`:**
  - `run_part` sắp build theo `cho_tu` (`waiting_read.py:160`), `board.view` sắp lại (`board.py:123`). Cả hai là sắp ổn định.
  - Hai build cùng `cho_tu` (hay cùng rơi về `timestamp`) giữ thứ tự gom. Bản cũ là `sorted(J.running)` theo từng cụm, nonprod trước prod.
  - Nếu pool append theo thứ tự xong thì hàng đổi chỗ giữa các lượt poll 45 s.
  - Yêu cầu: gom kết quả theo thứ tự URL đã sắp rồi mới append.
- **E-C1b, lỗi một build trong cụm:**
  - Bản cũ: một GET build lỗi làm dừng vòng của cụm, đặt `loi.jenkins` cho nonprod (hay `cum_loi.prod`), và giữ các build **đứng trước** trong `sorted(running)`.
  - Waiting dựa vào `loi.jenkins` ở hai chỗ:
    - trang hiện dòng lỗi và số «?» (`board.py:122,132`);
    - Approve từ chối cả lô (`approve.py:160-162`).
  - Nếu AC-506 đổi sang «bỏ build lỗi, im lặng» thì: mất dòng lỗi, số không còn «?», và Approve build đó ra «no longer waiting» thay cho câu lỗi đọc.
  - Yêu cầu AC-506 chốt một trong hai và ghi golden:
    - (a) giữ y cũ: tập build là tiền tố đến build lỗi đầu tiên theo thứ tự URL, kèm `loi`;
    - (b) giữ mọi build đọc được, kèm `loi`. Phương án (b) là đổi hành vi, phải vào §6.
- **E-C1c, `SystemExit` trong luồng:** `need()` của skill gọi `sys.exit` trong luồng của pool. `future.result()` ném lại `SystemExit` ở luồng chính, nên nó phải được bắt ở cùng chỗ như `:106` và `:156`. Một build không được làm chết cả cụm khác. Falsifier: cụm PROD `SystemExit` thì nonprod vẫn đủ build và `cum_loi.prod` đúng `prod_state`.
- **E-C1d, `unresolved()`:** `waiting_read.py:136-148` đọc discussions **nối tiếp** cho từng MR có `discussions_not_resolved`, sau `mr_read`. AC-506 không nhắc tới. Có thể song song (pool 8) cùng trong AC-506; khoá `threads` (None khi lỗi) giữ như cũ. Đề nghị thêm hoặc ghi rõ «không làm».
- **AC-506 có ích cho Approve:** `approve.py:159` đọc lại **toàn bộ** Jenkins mỗi POST Approve/Reject, nên AC-506 tự làm Approve nhanh hơn. Nhưng xem câu hỏi Q-C1 ở §5 về AC-507/AC-520.

### 3.4 AC-502/503 (Keychain)
Waiting chỉ đọc token qua tiến trình con (`waiting_read`, `jenkins_cfm`, `gl_cmd`). B-9 (token xoá ngoài Jig vẫn «có» tới 20 s) không đổi gì ở Waiting: tiến trình con vẫn gặp 401 thật, rồi ra dòng lỗi nguồn như cũ. Không cần edge riêng.

## 4. Edge case và thay đổi hành vi còn thiếu

### 4.1 Edge thêm vào §5.7
- **E-C2 (có sẵn), làm rõ:** MR merged, closed, locked hoặc bị xoá (404) giữa lúc mở Waiting và lúc bấm thì ra «This merge request is no longer open.».
- **E-C3:** Merge rc 124 hoặc `khong_ro` thì vẫn `drop_pages` và vẫn `board.forget`.
- **E-C4:** Merge ở Waiting không bỏ đệm của Project khác (`counter_lock`). Lô chỉ một Project (`cho.js:456`).
- **E-C5 (ngoài AC-697, chỉ ghi lại):** Close ở Waiting vẫn 3 GET nối tiếp (`gl.mr_row`).
  - Nếu muốn đổi sang `mr_rows(check=True)` thì câu đổi: MR ngoài Project hay 404 hiện ra «<classify 404> Nothing was closed.», sau khi đổi sẽ ra «This merge request is no longer open.».
  - Đề nghị **không** gộp vào AC-697. Nếu làm thì tách thành AC riêng, kèm dòng §6.
- **E-C6 (chiều ngược, không thuộc PRD):** Merge/Close ở màn Git **không** gọi `board.forget(…, "gitlab")` của Waiting (`man/git/cau/mr.py:125,324` chỉ gọi `drop_pages`). Hậu quả:
  - Waiting còn hiện MR đã merge tới `GITLAB_TTL` = 300 s (`board.py:30`, `waiting.py:19`);
  - bấm Merge thì ra «no longer open».
  - Sửa cần một móc ở `nguon/gitlab` hay ở lõi (màn không gọi mã của màn khác), nên chạm chủ khác. Đề nghị ghi vào §8 «Ngoài phạm vi», hoặc làm AC riêng.
- **E-C7:** test `cho_duyet.py:526-535` phải đổi monkeypatch (§1.3). Thiếu bước này thì `make test-man MAN=cho` gọi `gl_cmd` thật.

### 4.2 Thay đổi hành vi chưa có ở §6

| Mã | AC | Trước | Sau | Ai quyết |
|---|---|---|---|---|
| B-2 (sửa) | AC-697 | Merge ở Waiting xong: ngăn kéo Git cũ tới 60 s, danh sách Open cũ tới 20 s (rồi bản cũ có dấu tới 300 s). Bỏ chữ «Approve» | Màn Git đọc lại ngay | Sửa lỗi |
| B-2b | AC-697 | Token bị từ chối, hay GitLab lỗi khi đọc danh sách nhóm: Merge ở Waiting báo «This merge request is no longer open.» | Báo đúng lỗi: «<câu token> Nothing was merged.» hoặc «Jig could not read this merge request from GitLab, so nothing was merged.» | Sửa lỗi, ghi chú |
| B-2b' | AC-697 | MR nằm ngoài 100 MR mới nhất của nhóm: Waiting báo «no longer open», không merge được | Merge được | Sửa lỗi |
| B-2c | AC-697 | MR WIP trên GitLab rất cũ (chỉ có `work_in_progress`): «GitLab cannot merge it yet. It is a draft.» | «This merge request is a draft, so nothing was merged.» | Ghi chú |
| B-2d | AC-697 | Activity `merge-mr` ghi repo là tên service Jig (repo có link ngoài nhóm) | Ghi tên cuối đường GitLab; chỉ khác khi hai tên khác nhau | Ghi chú, hoặc Authority muốn giữ tên service (thêm tra ngược ở mr.py, S) |

Falsifier thứ ba của AC-697 phải viết lại thành: «câu lỗi Merge ở Waiting khác bản cũ, **trừ** các ca B-2b/b'/c».

## 5. Câu hỏi cho jig-lead
- **Q-C1:** D-127 kế thừa AC-506 nhưng **không** kế thừa AC-507/AC-520 của PRD 12-10. Hiện mỗi POST Approve/Reject ở Waiting vẫn đọc lại toàn bộ Jenkins hai cụm (`approve.py:159`); `waiting_src.read_urls` chưa có. Bỏ có chủ ý, hay sót?
- **Q-C2:** B-2d giữ tên service (thêm tra ngược) hay chấp nhận tên GitLab?
- **Q-C3:** E-C6 (Git ghi mà Waiting còn MR cũ tới 300 s): đưa vào đợt này, hay ghi ngoài phạm vi?

## 6. Cỡ, stack
- AC-697: **S**. Chỉ `man/cho/cau/mr.py` và `man/cho/tests/cho_duyet.py`.
- Không chạm lõi, không cần đổi stack.
- jig-svc-git chỉ sửa docstring `client.py:2`, và giữ hợp đồng `mr_rows(check=True)` khi làm AC-693.
- Không phụ thuộc thứ tự với AC-693/694. Nếu AC-693 sửa `mr_rows` thì chạy lại `cho_duyet.py` (E-0.12).
