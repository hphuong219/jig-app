# XÉT PRD tăng tốc Nhóm 2: màn Git (jig-svc-git, 2026-12-10)

Mã đọc: worktree `jig-app-tang-toc-2` (7f9388d, như XÉT gốc). Số dòng dưới đây là số hiện hành, trùng XÉT gốc trừ chỗ ghi rõ.
ĐO lại trên .203 bằng cầu thật và GitLab giả (`man/git/tests/gia_gitlab.py`, GL_TRE=0,15, 30 MR mở):
approve 1 = 65 lời gọi, 3,3 s; approve 20 = 141 lời gọi, 17,3 s; merge 1 = 62 lời gọi, 1,94 s; `mr-ds opened` n=60 = 182 lời gọi, 3,91 s.
Khởi động một tiến trình `gl_cmd` = 0,13 s; `mr-mot` một MR = 3 lời gọi **nối tiếp**, 0,59 s.

## AC-504 (Approve, Merge, Merge nhiều): ĐỒNG Ý hướng, SỬA falsifier. Cỡ M (thêm S nếu Q1-4 = có)

Tệp:dòng hiện hành:
- `man/git/cau/mr.py:71` (approved_mr), `:103` (merge_mr), `:130` (merge_many) gọi `gl.mr_list(True)`, tức `nguon/gitlab/client.py:29-40` chạy `jenkins_cfm mr-ds`: 2n+1 lời gọi cho cả nhóm.
- `mr.py:34-60` (approve_one_mr) và `:149-166` (merge_one) kiểm trên danh sách `k`. `mr.py:50` ghi `mr-duyet` mỗi MR một tiến trình con `jenkins_cfm`, nối tiếp.
- `mr.py:77-79` đọc lại từng MR bằng `gl.mr_row` (`client.py:78-80`), mỗi MR một tiến trình con, nối tiếp.
- `nguon/gitlab/gl_cmd.py:240-250` (one, mr_one), `:370-371` (lệnh `mr-mot` chỉ nhận một cặp), `:96-109` (row: chi tiết, rồi approvals, rồi discussions, nối tiếp).

Đếm lời gọi khi làm đúng hướng PRD, chỉ dùng REST:
- Kiểm trước chỉ cần chi tiết + approvals (2/MR). Discussions không dùng để kiểm, nên bỏ.
- Ghi: 1/MR.
- Đọc lại: 3/MR, vì trang thay cả hàng, gồm thread và env.
- approve 1 = 2 + 1 + 3 = **6** (ngưỡng ≤ 8 đạt).
- approve 20 = 40 + 20 + 60 = **120**. Ngưỡng PRD «approve 20 ≤ 70 lời gọi» **không đạt được bằng REST**. Muốn ≤ 70 thì cả kiểm trước lẫn đọc lại phải lấy hàng qua GraphQL (mở rộng truy vấn của AC-505 thêm diffHeadSha, draft, conflicts, detailedMergeStatus, state, targetBranch). Khi đó AC-504 phụ thuộc AC-505. Tôi **không** đề nghị đường này: kiểm ngay trước khi ghi (FR-36) nên đọc REST, vì đó là nguồn GitLab dùng khi chấp nhận lệnh ghi. Enum detailedMergeStatus của GraphQL viết hoa, khác chuỗi REST, nên còn phải ánh xạ thêm.

Thời gian ước tính (0,13 s/tiến trình, 0,15 s/lời gọi):
- approve 1: kiểm trước 0,28 + ghi qua jenkins_cfm ≈ 0,45 + đọc lại 0,28 ≈ **0,95–1,1 s**. Chỉ đạt khi chi tiết, approvals và discussions đọc **song song** trong một MR. Hiện `gl_cmd.py:96-109` đọc nối tiếp. Đồng thời `in_project` phải kiểm sau khi có chi tiết.
- approve 20, ghi nối tiếp (Q1-4 = không): ≈ 0,9 + 20 × 0,45 + 1,3 ≈ **11 s** (nay 17,3 s).
- approve 20, ghi song song pool 4 trong một tiến trình `gl_cmd` (Q1-4 = có): ≈ **3–4 s**.

Chữ AC đề xuất:
> **AC-504** (FR-272, M): Approve, Merge, Merge nhiều kiểm trước và đọc lại **đúng các MR đã tick**. Mỗi bước (kiểm trước, đọc lại) chạy trong **một** tiến trình `gl_cmd`, theo dạng `mr-mot` nhận nhiều cặp pid:iid. Các MR đọc song song, và các phần của một MR (chi tiết, approvals, discussions) cũng đọc song song. Kiểm trước không đọc discussions. Merge vẫn gửi **lần lượt** và dừng ở MR hỏng đầu tiên (`mr.py:117`, «Not sent, because an earlier merge failed.»). `gl.mr_list` giữ nguyên cho Waiting (`man/cho/cau/mr.py:60,72`). Câu lỗi và khuôn JSON `{kq:[{ten,pid,iid,ok|loi,mr}]}` giữ nguyên.
> - Falsifier (30 MR mở, GL_TRE 0,15, .203):
>   - approve 1 > 7 lời gọi hoặc > 1,2 s;
>   - merge 1 > 4 lời gọi hoặc > 0,8 s;
>   - approve 20 > 125 lời gọi, hoặc > 12 s (ghi nối tiếp) / > 5 s (nếu Q1-4 = có);
>   - `mr_duyet.py`, `mr_gop.py`, `gl_lenh.py` đỏ.
> - Falsifier câu lỗi, mỗi ca 0 lời gọi ghi:
>   - MR đã merge giữa lúc xem và lúc bấm (đọc thấy `state` khác `opened`), hoặc 404 / ngoài Project → «This merge request is no longer open.»;
>   - đọc chi tiết hay approvals lỗi 500 → «Jig could not read this merge request from GitLab, so nothing was approved.»;
>   - token hỏng làm cả tiến trình `gl_cmd` lỗi → `read_error` («… Nothing was approved.»).

Chồng nhánh:
- Nhóm 1 AC-455 chỉ sửa `man/git/trang/git.js` (leaveAll). AC-504 chỉ sửa phía cầu, khuôn JSON không đổi, nên **không xung đột**. Hai việc cộng dồn tác dụng.
- Nhánh bỏ phiên PROD chứa sẵn commit AC-455 (9b1090d). Ngoài commit đó, nhánh này không đụng `man/git` hay `nguon/gitlab`. Nó sửa `jenkins_cfm.py` ở `me()` và `table()`, không đụng `mr-duyet`, `mr-ds`. Không xung đột.

Chủ khác, lõi, stack:
- Không chạm lõi, không đổi stack.
- Nếu Q1-4 = có: chuyển lệnh ghi approve sang `gl_cmd` (thêm `mr-duyet` nhiều mục, pool trong tiến trình con, giống `mr-gop` đã có), không mở luồng trong cầu. Như vậy không cần `jenkins_cfm` (của jig-svc-jenkins) và không cần `copy_context` ở `man/git/cau`. `jenkins_cfm mr-duyet` giữ nguyên cho Waiting.

Cần khai thêm trong `pham-vi.md`:
- (a) một dòng `gl_cmd.mr_rows()` (tên tạm): pool trong tiến trình con đọc nhiều MR, cả tiến trình chỉ có một Project (JIG_DU_AN), test `man/git/tests/mr_duyet.py`.
- (b) nếu Q1-4 = có: dòng `client.run()` (`pham-vi.md:45`) thêm `mr-duyet` vào danh sách lệnh ghi `owner.need_scope`, và một dòng cho pool ghi trong `gl_cmd`.

## AC-505 (Open qua lô GraphQL): ĐỒNG Ý, thêm hai điều. Cỡ S–M

Tệp:dòng hiện hành:
- `gl_cmd.py:223`: `({}, "") if state == "opened" else batch(...)`. Open bỏ qua lô GraphQL.
- `gl_cmd.py:174-189` (batch), `:119-120` (GQL đã có pipeline, approvedBy, approvalsRequired, canApprove, canMerge).
- `row` (`:96-105`) lấy `detailed_merge_status`, `has_conflicts`, `squash` từ `ct`. Với hàng đi qua lô thì `ct` là item của danh sách REST, vốn có sẵn các trường này. Nên sửa chính chỉ là bỏ điều kiện ở `:223`.

Đếm (n=60, một project): danh sách 1 + /user 1 + GQL 1 + discussions 60 = **63** (ngưỡng ≤ 65 đạt, nhưng sát). Thời gian ≈ 0,13 + 0,15 + 0,15 + 60/8 × 0,15 ≈ 1,55 s. Discussions chạy song song với GQL thì ≈ 1,4 s (ngưỡng 1,8 s đạt).

Thêm vào AC:
- (1) Hàng mà `detailed_merge_status` của danh sách là `checking`, `unchecked`, `preparing` hay `approvals_syncing` thì vẫn đọc chi tiết REST. Đây là rủi ro XÉT gốc đã nêu: danh sách GitLab thật có thể trả trạng thái cũ.
  - Falsifier: danh sách trả `checking`, chi tiết trả `mergeable`, mà hàng ra `gop` ≠ `mergeable`.
- (2) Discussions bắt đầu song song với GQL, không chờ GQL xong.
- Giữ nguyên các falsifier PRD đã ghi: «bảng khác bản cũ trên dữ liệu giả» (so JSON `mr` bỏ `doc_gop`) và `GL_GQL=0` vẫn ra đúng bảng bằng REST.
- Thêm: phải đo lại `doc_gop.mr` trên GitLab thật (Mac) để chắc canApprove/canMerge của Open khớp REST. Phiên e2e làm, không chặn LÀM trên .203.

Chồng nhánh, chủ khác:
- Không chồng Nhóm 1 hay nhánh PROD.
- Không chạm lõi, chủ khác hay stack.
- `pham-vi.md`: không cần dòng mới, vì pool đã có ở `gl_cmd.mr_list()` (`pham-vi.md:35`). Chỉ sửa chữ dòng đó: «Open cũng qua lô GraphQL, discussions từng MR».

## AC-508, phần `/tags` của màn Git: ĐỒNG Ý, cần thêm hai điều. Cỡ S

Tệp:dòng hiện hành:
- `man/git/cau/__init__.py:34` (route `/tags`).
- `man/git/cau/mr.py:189-193` (suggest_tag): `runner.run("tags", …)` mỗi lần, không đệm.
- `mr.py:283-287` (run_tag tạo tag).

Lỗ trước khi đệm: `suggest_tag` **bỏ qua rc**. GitLab lỗi hay hết giờ thì trả `{"tag": []}`, không có `loi`. `runner.memo` chỉ không đệm khi có `loi` (`cau/runner.py` `_settle`). Vì vậy nếu đệm thẳng, một lần lỗi sẽ thành «repo không có tag» suốt 60 s mà không có câu báo.

Chữ đề xuất cho phần Git:
> `/tags` đệm 60 s qua `runner.memo` khoá `tags-<repo>` (theo Project). rc ≠ 0 thì trả `{"tag": [], **runner.classify(rc, out, "GitLab")}` (có `loi`, không đệm). Trang Jenkins đã xử lý `{loi}` (`man/jenkins/tests/jenkins_midnight.test.cjs:507,530`). `/tag/chay` tạo tag xong thì bỏ đệm `tags-<repo>` của các repo vừa tag. `/tag/ke-hoach` (`tag-xem`) vẫn đọc lạnh, vì đó là bước kiểm trước khi ghi.
> - Falsifier:
>   - hai GET `/tags?repo=svc` trong 60 s mà chạy > 1 tiến trình con;
>   - `tags` lỗi (rc ≠ 0) mà trả không có `loi`, hoặc lần sau trả từ đệm;
>   - sau `/tag/chay` ok mà `/tags` cùng repo trả bản cũ;
>   - hai Project trùng tên repo mà dùng chung bản đệm.

Ghi chú khác:
- Falsifier của PRD («mở drawer Trigger lần hai… > 0 lần `/tags`») là phần trang Jenkins (`man/jenkins/trang/jenkins.js:667-670`, chủ jig-svc-jenkins).
- Đệm ở trang Jenkins không biết tag vừa tạo ở màn Git (khung khác), nên có thể cũ tới 60 s. PRD nên ghi rõ đây là chấp nhận được.
- Không chạm lõi, không đổi stack.
- `pham-vi.md`: không cần dòng mới, vì khoá nằm trong `runner.memory` (`pham-vi.md:83`).

## Q1-4: ý kiến
- **Approve: nên cho song song**, pool ≤ 4, trong **một** tiến trình `gl_cmd` (không mở luồng ở cầu). Các lần approve độc lập với nhau, mỗi MR vẫn gửi kèm đúng sha đã xem (GitLab trả 409 nếu lệch), và kết quả đã báo riêng từng MR. Dòng Activity ghi sau khi có đủ kết quả, theo thứ tự đã tick, để nhật ký không xen thứ tự.
- **Merge: không song song**. Merge cùng nhánh đích làm đổi trạng thái merge của MR sau (need_rebase, conflict). Luật hiện hành là dừng ở MR hỏng đầu tiên. Đề nghị Q1-4 ghi rõ chỉ áp dụng cho Approve/Reject.
- Waiting (`man/cho/cau/mr.py`) là phần của jig-svc-cho. Nó vẫn đọc `gl.mr_list`, nên AC-504 không làm Approve ở Waiting nhanh hơn. PRD đừng hứa điều đó.

## Lead cần sửa trong PRD
1. AC-504: thay «approve 20 > 70 lời gọi» bằng ≤ 125 kèm ngưỡng thời gian theo Q1-4 (hoặc giữ ≤ 70 nhưng ghi AC-504 phụ thuộc AC-505 và kiểm trước bằng GraphQL; tôi không khuyên). Ngưỡng approve 1 nên là ≤ 7 lời gọi, ≤ 1,2 s. Ghi rõ Merge vẫn gửi lần lượt.
2. AC-505: thêm ca `checking` đọc chi tiết, và discussions chạy song song với GQL.
3. AC-508: thêm «`/tags` lỗi trả `loi`, không đệm» và «`/tag/chay` bỏ đệm repo vừa tag».
4. Q1-4: tách Approve (song song) với Merge (lần lượt).

Script đo (ngoài repo, tạm): `/tmp/claude-1005/s/774504533134/scratchpad/do-git/do.py`, `khoi.py`. Khi LÀM sẽ đưa vào `man/git/tests/` theo D-110.
