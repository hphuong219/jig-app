# XÉT PRD — jig-svc-git (màn Git), 2026-12-17, nhánh release/2.4.4

PRD: `../prd.md`. Ở phiên này chỉ đọc mã, chưa sửa gì. Số dòng lấy theo HEAD 02c6c6e.

## 0. Tóm tắt
- **AC-693:** giữ, sửa falsifier. E-G1 đúng nên AC-693 không đổi hành vi (xem §2a). Có một bẫy cài đặt (E-G5).
- **AC-694:** **sửa cách làm.** Dùng thẳng `mr_rows(check=True)` thì đổi 3 câu lỗi, và `mr_dong.py` đỏ (E-G10). Đề xuất: chỉ đọc chi tiết (2 lời gọi).
- **AC-695:** giữ, thêm 4 edge: id GraphQL dạng gid, pool 4→5, kiểm `pl`, complexity. Đổi falsifier thời gian thành falsifier đếm vòng.
- **AC-696:** giữ nếu Q1-3 gật, nhưng sửa B-1 và sửa falsifier.
  - Falsifier hiện ghi sai đường: `/bang` không chung đệm, phải là `/jenkins/hang`.
  - «Gate lúc tạo tag» không tồn tại.
  - B-1 thiếu một thay đổi: mất `JIG_KIEM_LAI`.
- **AC-697 (của cho, dùng `gl.mr_rows`):** khuôn hàng tương thích. Sửa chữ «Approve»: approve đã gỡ ở 2.4.2 (AC-686).
- **Không** cần lõi hay stack. Chủ khác: jig-svc-cho (AC-697; Close của Waiting nếu muốn nhanh như AC-694). `tests/e2e_git_midnight_gia.py` (tests/**, dùng chung) nên thêm `headPipeline.id`.

## 1. Đối chiếu từng AC

### AC-693: bỏ discussions khi `user_notes_count == 0`
- **Chỗ sửa:**
  - `nguon/gitlab/gl_cmd.py:262-263`: lọc MR mở có `m.get("user_notes_count") == 0`;
  - `gl_cmd.py:267-272` (`one_row`): MR bị bỏ phải nhận `pre["discussions"] = []`.
- **`gl_cmd.py:317` (mr_rows): sửa thành «không đổi».**
  - Nhánh discussions của mr_rows chỉ chạy khi `check=False`.
  - Không bên nào gọi `check=False`: `man/git/cau/mr.py:54,81` và AC-697 đều dùng `check=True`.
  - Đổi ở đó là mở rộng phạm vi mà không được gì.
- **Sửa falsifier «MR có thread chưa giải quyết mà không còn khoá Merge» thành:** «MR có thread chưa giải quyết (`user_notes_count > 0`) mà mất `thread` = N. Trang mất badge «N threads» và lý do «N unresolved threads».»
  - Lý do: khoá Merge trên trang đến từ `gop`/`quyen_gop` (`git.js:58-71`); `threads` chỉ là câu lý do ở `git.js:68`.
  - Khoá thật nằm ở `merge_one` (`mr.py:116`), đọc tươi `detailed_merge_status=discussions_not_resolved`.
- **Thêm falsifier thời gian:** `do_toc.py open`, 60 MR, 50 có `user_notes_count: 0`, GL_TRE 0,15: > 1,0 s là đỏ. Bản cũ đo được 1,50 s.
- **Ca `open 60` cũ** (≤ 65 lời gọi): giữ, đổi tên thành «thiếu trường». `mr()` của `gia_gitlab.py:128-133` không có `user_notes_count`. Đó chính là falsifier «thiếu trường mà bị bỏ đọc».
- **Đỏ trên mã hiện tại:** có. Hiện tại 60 MR cho 63 lời gọi, ngưỡng ≤ 13.

### AC-694: Close kiểm trước nhanh hơn
- **Sửa dẫn dòng:** `man/git/cau/mr.py:347-357` không tồn tại. Đúng là `mr.py:295-305` (`current_mr`) và `mr.py:315-327` (`close_mr`). Đọc qua `nguon/gitlab/client.py:79-81`, rồi `gl_cmd.py:295-298` (`mr_one`) và `row` với threads mặc định True: chi tiết, rồi approvals, rồi discussions, tuần tự.
- **Sửa cách làm.** `gl.mr_rows([(pid,iid)], check=True)` làm mất phân biệt, vì `gl_cmd.py:321-328` bỏ im ba loại MR:
  - MR 404;
  - MR ngoài Project;
  - MR đã đóng.

  Đọc chi tiết lỗi 5xx hay timeout thì cho hàng `{pid,iid,repo:"",loi}` không có `trang_thai`. Hậu quả với `current_mr` nếu thay thẳng:

  | Ca | Hôm nay | Nếu thay thẳng bằng mr_rows |
  |---|---|---|
  | 404 / ngoài Project | «This merge request is not in this project.» (`mr_dong.py:42-44`) | «no longer open» |
  | Chi tiết 5xx / timeout | «<câu lỗi đọc> Nothing was closed.» | «no longer open» |
  | MR đã đóng | lỗi kèm khoá `mr` (hàng) | mất khoá `mr` (trang không dùng; vi phạm «chỉ thêm khoá») |

- **Đề xuất (cỡ vẫn S):**
  - Close chỉ cần chi tiết: `repo`, `sha`, `url`, `nguon`, `trang_thai` (`mr.py:322-323`). Approvals và discussions đọc rồi bỏ.
  - Thêm dạng `mr-mot --dong <pid> <iid>` (hoặc tên khác) trong `gl_cmd.py:456-460`: `one()` + `row(..., threads=False)` với `pre={"approvals": {}}`.
  - Thêm hàm mới ở client, ví dụ `gl.mr_check(pid, iid)`.
  - Kết quả: Close còn 2 lời gọi (GET chi tiết + PUT), 1 vòng đọc. Giữ đúng 404, ngoài Project, 5xx, và khoá `mr` khi đã đóng.
  - Không đổi `gl.mr_row`: Close của Waiting (`man/cho/cau/mr.py:29`) và test `man/cho/tests/cho_duyet.py:538` dựa vào nó.
  - Lỗi phân tích: dạng đơn hiện rơi vào `mr_one(int(a[1]))` khi `a[1]` là cờ, nên phải sửa thứ tự rẽ nhánh ở `gl_cmd.py:456`.
- **Sửa falsifier:** > 2 lời gọi hoặc > 0,6 s là đỏ (thay cho > 3). Thêm:
  - chi tiết trả 500: câu vẫn là «… Nothing was closed.», kiểu `loi`, không PUT;
  - approvals trả 500 mà Close bị chặn (hôm nay không chặn: lỗi nằm trong hàng, `current_mr` chỉ xem `loi` ở mức trên).
- **Thêm vào `do_toc.py`:** ca `close` (chưa có; `do_toc.py:47` chỉ có `merge`, `open`).
- **Đổi hành vi:** không, nếu làm theo đề xuất. Làm theo bản PRD hiện tại thì có: 3 câu lỗi đổi (xem bảng trên).

### AC-695: ngăn kéo một vòng
- **Sửa dẫn dòng:** `mr.py:337` thành `mr.py:285-292`, cộng `client.py:94-96`. Cần thêm đọc `pl` ở route `man/git/cau/__init__.py:42` (`_num(q,"pl")`).
- **Chỗ sửa:**
  - `gl_cmd.py:123` thêm `headPipeline { id status }`;
  - `gl_cmd.py:170-171` đưa id vào `head_pipeline`;
  - `row` thêm khoá mới (ví dụ `pipeline_id`; chỉ thêm khoá);
  - `git.js:39-45` (`toMr`) mang id;
  - `git.js:484` thêm `&pl=` khi có id;
  - `gl_cmd.py:389-397` gửi jobs ở vòng 1.
- **Falsifier thời gian «lạnh > 0,3 s»:** sửa thành «jobs GET bắt đầu cùng vòng với chi tiết: `|t0_jobs − t0_chi_tiết| < GL_TRE/2`, dùng t0 đã có ở `gia_gitlab.py` KY_GIA; đúng 5 lời gọi».
  - Lý do: 0,3 s sát quá. 1 vòng 0,15 s + tiến trình con ≈ 0,1 s + nạp, trên .203 dùng chung sẽ chập chờn.
  - Thời gian để ghi `do.md`, không làm cổng.
- **Đổi hành vi:** không, nếu có E-G7.

### AC-696: Build tag list dùng đệm bảng
- **Sửa dẫn dòng:** `mr.py:234` thành `mr.py:182`.
- **Sửa falsifier «vừa đọc `/bang` env thấp»** thành «vừa đọc `/jenkins/hang?env=SIT`».
  - `/bang` (`man/jenkins/cau/__init__.py:49`) gọi `status_table(new)` không env, khoá đệm `bang`.
  - `/jenkins/hang` (`bang.py:129`) dùng khoá `bang:SIT`, đúng khoá mà `status_table(False, low[0])` sẽ trúng (`nguon/jenkins/client.py:72`, TTL 8 s).
- **Bỏ falsifier «gate UAT không còn kiểm thật lúc tạo tag».**
  - `run_tag` (`mr.py:220-247`) không đọc Jenkins. Không có gate lúc tạo tag.
  - «Not the latest SIT build» (`mr.py:208-211`) chỉ là cảnh báo.
  - Gate thật ở Trigger UAT (màn Jenkins).
- **Thay bằng:** «Build tag list đọc ngay sau một build SIT mới xong (bảng đệm có sha cũ < 8 s) thì cảnh báo có thể sai tối đa 8 s; quá 8 s phải đọc lại».
- **Sửa B-1, thiếu một thay đổi:**
  - `status_table(True, …)` hiện gửi `JIG_KIEM_LAI=1` (`nguon/jenkins/client.py:58-61,67`), tức thử Jenkins dù cụm đang tạm ngừng vì vừa từ chối token.
  - Đổi sang False thì Build tag list sẽ báo «Could not read builds from Jenkins: …» trong lúc tạm ngừng, thay vì thử lại.
  - Thêm nữa: Build tag list hôm nay ghi bảng tươi vào đệm `bang:SIT` (màn Jenkins được hưởng). Sau khi đổi thì không còn.

## 2. Trả lời câu hỏi

**(a) E-G1: `user_notes_count` có đếm note MARK và note resolvable không?**
- Có. Trên GitLab, `user_notes_count` đếm note `system = false` của MR.
- **Note MARK:** jig check đăng bằng `POST …/merge_requests/:iid/notes` (`jig_mr.py:94`, sửa bằng PUT `:99`). Đó là note người dùng hoặc bot, `system = false`, nên được đếm.
- **Note resolvable:** chỉ note của người dùng trên MR (DiffNote, DiscussionNote) là resolvable. Note hệ thống không bao giờ resolvable.
- Khi `user_notes_count == 0`, discussions chỉ còn note hệ thống («added 1 commit», «approved»…):
  - `open_threads` (`gl_cmd.py:73-74`) ra 0, vì cần `resolvable`;
  - `mark` (`gl_cmd.py:62-70`) ra None, vì note hệ thống không chứa MARK.

  Kết quả y hệt bản đọc discussions.
- Hai ca biên đều an toàn:
  - **Note nội bộ** mà người xem không thấy: count > 0 thì vẫn đọc như cũ (hướng thừa, không thiếu).
  - **Note trên commit của MR:** không resolvable, không mang MARK.
- **Còn phải làm khi LÀM:** ghi phiên bản GitLab thật. Đối chiếu trên classforme: mọi MR mở có `user_notes_count == 0` thì discussions không có note `system == false`.
  - Phải đo trên Mac qua cầu: token nằm ở Keychain, không lấy được từ .203.
  - Đáp giả `gia_gitlab.py` hiện không có trường này, nên phải thêm ca.
- **Discussions còn dùng vào việc gì khác ngoài thread và env?**
  - Ở bảng (`mr-ds`): không. Chỉ có `thread`, `env`, và `loi_thread` khi đọc lỗi (`gl_cmd.py:110-115`).
  - Trang không đọc `loi_thread` (không có trong `git.js`).
  - Ngăn kéo (`mr_view`, `gl_cmd.py:393`) tự đọc discussions riêng để hiện callout env (`git.js:497`), không bị AC-693 chạm.

**(b) AC-694 / E-G3: Close có dùng discussions để chặn hay ghi nhật ký không?**
- Không. `close_mr` (`mr.py:315-327`) chỉ dùng `repo`, `sha`, `url`, `nguon`, `trang_thai`. Activity và nhật ký sự kiện ở `mr.py:322-323` không có `thread` hay `env`.
- Close MR có thread chưa giải quyết: hôm nay **không chặn**, sau AC-694 cũng không chặn.
- Đổi sang `mr_rows(check)` không mất gì về discussions, nhưng mất phân biệt 404, ngoài Project, 5xx, đã đóng (xem AC-694). Vì vậy đề xuất đọc chỉ chi tiết.

**(c) AC-695: có bên nào khác gọi `/git/mr/xem` không có `pl` không?**
- Không có ở mã chạy: chỉ `git.js:484` gọi. Waiting không có ngăn kéo MR. Ngăn kéo của Waiting (`man/cho/trang`) là của build, không gọi `/git/mr/xem`.
- Bên gọi không có `pl`:
  - test `man/git/tests/mr_nhan.py:43-103`;
  - `git_midnight.test.cjs:42,324,329,335` (khớp bằng `startsWith` hoặc tách `?`, thêm `&pl=` không làm vỡ);
  - trang cũ còn trong WKWebView khi sửa nóng cầu.
- Vẫn phải giữ đường đọc 2 vòng khi thiếu `pl`. Hàng không có id cũng đi đường này: hàng lỗi `loi`, và hàng GraphQL thiếu `headPipeline`.

## 3. Edge case thêm (đề xuất đưa vào §5.3)
- **E-G5 (AC-693):** MR bị bỏ đọc phải mang `pre["discussions"] = []` vào `row`.
  - Nếu không, `got()` ở `gl_cmd.py:88-93,112` tự gọi `gl.get(…/discussions)` tuần tự trong `one_row`: số lời gọi y cũ nhưng chậm hơn (mất song song).
  - So bằng `== 0` (int), không dùng `not m.get(...)`, để None hoặc thiếu trường vẫn đọc.
- **E-G6 (AC-693):** MR đang tính merge (`MERGE_CHUA_XONG`, `gl_cmd.py:206,210-214`) đọc chi tiết REST vẫn quyết định theo `user_notes_count` của **danh sách**, không phải của chi tiết. Ghi rõ để hai chỗ không lệch.
- **E-G7 (AC-695):** chỉ dùng job của `pl` khi `pl == head_pipeline.id` của chi tiết đọc ở cùng vòng.
  - Lệch (có push mới, hoặc danh sách cũ ≤ 5 phút do AC-349 `client.py:76`) thì bỏ kết quả `pl`, **kể cả khi nó lỗi**, rồi đọc jobs đúng id ở vòng 2.
  - Chi tiết không có head pipeline thì không hiện job nào.
  - `pl` của project khác trả 404: không được thành `loi_phan.chang`.
  - `pl` ≤ 0 hoặc không phải số thì coi như thiếu (`_num` trả 0).
- **E-G8 (AC-695):** GraphQL `headPipeline.id` là chuỗi `gid://gitlab/Ci::Pipeline/123`, không phải số. Phải tách số. Đường REST (MR đang tính merge, GraphQL lỗi) có `head_pipeline.id` là số. Test cả hai.
- **E-G9 (AC-695):** `mr_view` hiện dùng `ThreadPoolExecutor(4)` (`gl_cmd.py:389`). Thêm jobs là 5 việc, nên một việc xếp hàng và lại thành 2 vòng. Pool phải ≥ 5, vẫn ≤ 8 (D-125).
- **E-G10 (AC-694):** giữ nguyên 4 câu của `current_mr` (`mr.py:298-304`) và 4 ca của `mr_dong.py:17-44`: 404 hay ngoài Project, đã đóng, 5xx, 403 lúc PUT.
- **E-G11 (AC-694):** không đổi nghĩa `gl.mr_row`. Bên dùng là Waiting Close (`man/cho/cau/mr.py:29`) và cách giả của `cho_duyet.py:538`.
- **E-G12 (AC-695):** thêm `id` làm tăng complexity GraphQL (giới hạn 250; `gl_cmd.py:140`, hiện ≈ 35 mỗi project × 6).
  - Đo trên GitLab thật xem có chạm chia đôi không. Chia đôi vẫn đúng (`gl_cmd.py:153-156`) nhưng thêm một vòng cho bảng Merged/Closed.
  - Ghi số vào `do.md`.
- **E-G13 (AC-696):** cụm Jenkins đang tạm ngừng vì token bị từ chối: Build tag list hôm nay thử lại (`JIG_KIEM_LAI`), sau AC-696 thì báo lỗi. Thuộc B-1.
- **E-G14 (AC-696):** workspace nhiều Project: Build tag list chạy theo `ui.tagProj` (`git.js:515-516`). Đệm `bang:SIT` theo `du_an.code()` (`cau/runner.py:526-527`), nên chỉ trúng khi màn Jenkins vừa đọc **cùng Project**. Không lỗi, chỉ không nhanh hơn.
- **Sửa E-G4:** giữ, thêm một ý. MR từ fork có head pipeline chạy ở project nguồn (fork). Hôm nay `projects/{pid}/pipelines/{id}/jobs` lấy pid của project đích, nên đã có thể 404 thành `loi_phan.chang` (`gl_cmd.py:397`). Đây là lỗi sẵn có: AC-695 giữ y vậy, không «sửa luôn».
- **E-0.6 / D-125, thêm ghi chú: mâu thuẫn với mã sẵn có.**
  - `mr_list` đã chạy pool 8 cộng GQL_POOL 2 = 10 luồng mỗi tiến trình con (`gl_cmd.py:207,250`).
  - Trang mở 3 state song song (`git.js:125`), tức 3 tiến trình con, ≤ 30 kết nối GitLab.
  - Đề nghị D-125 ghi «≤ 8 mỗi pool», hoặc ghi rõ AC-505 là ngoại lệ đã duyệt. Nếu không, E-0.6 làm đỏ mã đang chạy.

## 4. Thay đổi hành vi chưa có ở §6, hoặc AC ghi «không đổi» mà thật ra đổi
- **AC-694** ghi «không», nhưng thật ra **đổi** nếu dùng `mr_rows` như PRD viết:
  - 404 và ngoài Project thành «no longer open»;
  - 5xx thành «no longer open»;
  - mất khoá `mr`.

  Theo đề xuất (chỉ đọc chi tiết) thì không đổi.
- **B-1 thiếu hai ý:** mất thử lại khi cụm Jenkins tạm ngừng (E-G13), và mất việc làm tươi đệm `bang:SIT` cho màn Jenkins. Q1-3 nên hỏi kèm hai ý này.
- **B-2 / AC-697: sửa chữ.**
  - Approve MR đã gỡ ở Git và Waiting từ 2.4.2 (AC-686). Đúng là «Merge ở Waiting».
  - Close ở Waiting đã gọi `gl.drop_pages()` (`man/cho/cau/mr.py:38`); Merge ở Waiting thì chưa (`man/cho/cau/mr.py:74-75`).
- **AC-695** thêm khoá `pipeline_id` vào hàng của `/git/mr/ds` và của `mr_rows`. Waiting cũng nhận khoá này qua AC-697. Chỉ thêm khoá, hợp bất biến.
- **AC-693:** không đổi (E-G1 đúng). Một độ trễ nhỏ: note thêm trong khoảng giữa lúc đọc danh sách và lúc đọc discussions trước đây có thể lọt vào bảng, nay chờ lượt đọc sau. Đệm 20 s đã lớn hơn khoảng này. Không cần mục B.

## 5. Bên gọi, test, đáp giả bị chạm («sửa chỗ này chết chỗ khác»)
| Thay đổi | Bên hoặc test bị chạm | Việc |
|---|---|---|
| AC-693 | `man/git/tests/do_toc.py:39-44` | thêm ca có `user_notes_count`, giữ ca thiếu trường |
| AC-693 | `gl_lenh.py`, `mr_ngoai_nhom.py` (bảng GL không có trường) | không đổi: vẫn đọc như cũ (chứng minh nhánh «thiếu trường») |
| AC-694 | `mr_dong.py:39-44`; `gl_lenh.py:317` (khuôn `{mr: hàng}` của dạng đơn) | phải xanh y nguyên; thêm ca 5xx |
| AC-694 | `tests/gop.py:69` (gl giả cho `mr-mot`, dùng chung) | không gọi `/git/mr/dong`, nên không chạm. Nếu dùng cờ mới thì gl giả không cần đổi |
| AC-695 | `gia_gitlab.py:83` (`headPipeline` chỉ có status) | thêm `id` dạng gid |
| AC-695 | `tests/e2e_git_midnight_gia.py:184` (tests/**, dùng chung) | thiếu `id` thì e2e chỉ chạy đường 2 vòng. Nên thêm để e2e có cả đường mới |
| AC-695 | `git_midnight.test.cjs:324` | `startsWith` nên vẫn xanh. Thêm khẳng định có `pl=` khi hàng có id, không có khi null |
| AC-695 | `mau_mr.cjs` (MR mẫu) | thêm `pipeline_id` cho mẫu có pipeline |
| AC-696 | `man/git/tests/tag.py:69` (đếm đúng một lệnh `bang SIT` mỗi lần Build tag list) | các lần Build tag list cách nhau < 8 s trong cùng tiến trình cầu sẽ trúng đệm, không gọi `bang`. Phải xoá đệm hay đặt lại bộ đếm giữa các ca; thêm ca «lần 2 trong 8 s: 0 lệnh bang» |
| AC-697 (cho) | `gl.mr_rows`: khuôn hàng là bộ chứa (superset) khuôn `jenkins_cfm.mr_one` (`jenkins_cfm.py:442-456`) | tương thích. Khác: `nhap` tính cả `work_in_progress`; MR ngoài Project hay 404 ra «no longer open», giống bản cũ |

E-0.11: trang Git chỉ thêm query `pl` cho `/git/mr/xem`. Đáp giả DOM khớp theo đường (`git_midnight.test.cjs:46` tách `?`), nên không cần thêm đáp vào `so_dom.cjs` hay `trang_thai.cjs`. `make do-1-1 MAN=git` chạy lại để chứng minh.

## 6. Chủ khác, lõi, stack
- **Lõi:** không. **Stack:** không; chỉ dùng `concurrent.futures`, đã có.
- **jig-svc-cho:**
  - AC-697 như PRD, sửa chữ Approve.
  - Tuỳ chọn: Close của Waiting dùng hàm đọc chi tiết mới của AC-694 (`man/cho/cau/mr.py:29`, hiện 4 lời gọi tuần tự). Nếu nhận thì phải sửa cách giả ở `cho_duyet.py:538`.
- **jig-svc-jenkins:** không phải sửa. `status_table` giữ chữ ký. Chỉ cần biết B-1: Build tag list thôi ép `JIG_KIEM_LAI`.
- **tests/** (dùng chung, ngoài phần của chủ nào):** `tests/e2e_git_midnight_gia.py:184` thêm `headPipeline.id`. Lead quyết ai sửa.
