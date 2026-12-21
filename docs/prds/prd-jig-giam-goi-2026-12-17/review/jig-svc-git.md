# Review mã 2.4.4 — jig-svc-git (màn Git, nguon/gitlab), 2026-12-21

Phạm vi: `git diff origin/main...release/2.4.4` trên `nguon/gitlab/{gl_cmd,client}.py`, `man/git/cau/{__init__,mr}.py`, `man/git/trang/git.js`
(AC-693, AC-694, AC-695, AC-716). Số dòng theo release/2.4.4. Chỉ đọc, không chạy test.

## Kết luận ngắn
- Mã khớp AC-693, AC-694, AC-695, AC-716 như plan. **Không thấy lỗi chặn phát hành 2.4.4 trong phần Git.**
- Một kẽ hở thật nhưng hẹp ở lõi (`runner.delete_buffer(starts=True)`): AC-716 chưa kín hoàn toàn (P1, chủ jig-svc-loi).
- E-G1 có một điểm dễ đỏ do cách định nghĩa phép đo (P2, nghi), không do mã.
- Không thấy rò token: lỗi đọc chỉ in `JIG_LOI <kiểu> <mã>`; lỗi ghi in `GitLab <mã>: <body GitLab ≤200>`; câu hết giờ chỉ có `cmd pid iid` (`client.py:54`).

## P1 — vừa, không chặn — kẽ hở cuối lượt: lượt mr-xem vừa xong mà chưa ghi đệm thì drop_details không thấy (chủ: jig-svc-loi)
- Chỗ: `cau/runner.py:624-631` (`_single_flight`: `finally` pop `_flights[fk]`, `f.done.set()`, return) rồi `:646` (`memo` gọi `_settle`, lấy `du_an.guard` ở `:691`).
  `delete_buffer(…, starts=True)` `:722-740` chỉ tăng thế hệ cho khoá có trong `memory` hoặc `_flights`; nhánh `starts` không `ks.add(own)`.
- Kịch bản: lượt `/git/mr/xem` của MR 1 (thế hệ g0) đọc GitLab trước khi Merge. Nó vừa ra khỏi `_single_flight` (khoá đã rời `_flights`, chưa vào `memory`) thì
  `merge_one` gọi `gl.drop_pages()` (`man/git/cau/mr.py:125`) → `drop_details` (`nguon/gitlab/client.py:112`) không thấy khoá `mr-xem-5-1`, không tăng thế hệ.
  `_settle` thấy `_gen(k) == g0` và ghi bản trước Merge vào đệm 60 s. Ngăn kéo mở lại trong 60 s hiện MR còn mở/pipeline cũ. Đúng thứ FR-318 muốn chặn.
- Cửa sổ chỉ vài micro giây (GIL đổi luồng giữa hai câu lệnh), nên hiếm; hậu quả ≤ 60 s, Refresh xoá được. Không chặn phát hành.
- Không sửa được trong phần Git: `drop_details` không biết khoá nào đang ở giữa `_single_flight` và `_settle`.
- AC đề xuất (lõi): «`delete_buffer(prefix, starts=True)` tăng thế hệ cả cho khoá có lượt đọc đã xong mà chưa `_settle`» (ví dụ: lưu thế hệ theo tiền tố, `_gen(k)` lấy max cả tiền tố khớp; hoặc giữ khoá trong một tập «đang settle» tới khi `_settle` xong).
- Falsifier: test bọc `runner._settle` để chờ 0,2 s trước khi gọi bản gốc; luồng A gọi `gl.mr_detail(5,1)`; khi A đang chờ trong bọc, gọi `gl.drop_details()`; sau đó `runner.memory` không được có khoá `…|mr-xem-5-1`, và `/git/mr/xem` lần sau phải gọi GitLab. Đỏ ở mã hiện tại. Cỡ S.

## P2 — vừa, có thể làm E-G1 đỏ (nghi) — `user_notes_count` không đếm note gắn vào commit
- Chỗ: `nguon/gitlab/gl_cmd.py:304-308` (`no_notes`), `:279-292` (bỏ discussions khi count = 0).
- Nghi (theo hiểu biết về GitLab, chưa đo): `user_notes_count` của API danh sách đếm note không phải system của **chính MR**. Còn `/merge_requests/:iid/discussions`
  trả cả note bình luận trên commit thuộc MR (noteable Commit). MR chỉ có bình luận commit thì count 0 nhưng discussions có note `system == false`.
- Ảnh hưởng tới mã: không. Note commit không resolvable và note MARK nằm trên MR, nên `thread`, `env` vẫn đúng.
- Ảnh hưởng tới E-G1: phép đo trong `prd.md:666` («count 0 thì discussions không có note `system == false`») sẽ **đỏ giả** trên repo có bình luận commit.
- Đề xuất (lead/QC sửa định nghĩa E-G1, không đổi mã): đo đúng thứ trang dùng. Với mọi MR count 0: `open_threads(ds) == 0` và `mark(ds) is None`; note `system == false` khác thì ghi lại kèm `noteable_type`, không coi là đỏ.
  Falsifier của phép đo: một MR có bình luận commit, không bình luận MR → script đo cũ báo đỏ, script mới báo xanh và vẫn liệt kê note đó. Cỡ S (chỉ script đo).
- Cũng nghi, nhẹ: internal note (GitLab Premium) có trong count nhưng có thể ẩn khỏi discussions với người không đủ quyền. Hướng này chỉ làm đọc thừa, không sai.

## P3 — nhẹ, không chặn — pl lệch head pipeline: vẫn chờ lượt jobs thừa
- Chỗ: `gl_cmd.py:431-441`. Khi `pl` có mà `hid != pl` (bảng cũ ≤ 5 phút, `cu_toi_da=300` ở `client.py:77`) hoặc `hid is None`, `f_pl` vẫn chạy đến hết.
  Kết quả bị bỏ đúng (không vào `loi_phan`), nhưng khối `with ThreadPoolExecutor` chờ nó xong mới trả. Nên tốn 1 GET thừa, và nếu `pl` chậm/treo thì ngăn kéo chậm theo, tối đa tới timeout của skill.
- Đúng với plan (E-G6), chỉ tốn thêm. AC đề xuất (tuỳ chọn): `f_pl.cancel()` khi lệch; nếu đã chạy thì không chờ (`tp.shutdown(wait=False)` hay tách pool). Falsifier: GL_TRE riêng cho `/pipelines/{pl}/jobs` = 2 s, `pl` lệch → `mr-xem` phải xong < 2 s. Cỡ S.

## P4 — nhẹ — kiểm lại các điểm đã yêu cầu, không thấy lỗi
- **Bản cũ ghi lại sau khi ghi (AC-716):** lượt mr-xem bắt đầu trước lệnh ghi và **còn chạy** lúc `drop_pages` → khoá trong `_flights` → tăng thế hệ → `_settle` không ghi (`runner.py:697-701`). Lượt xong trước `drop_pages` → mục đệm bị pop. Request đến sau drop có thế hệ mới, không gộp vào lượt cũ (`runner.py:595,603`). Chỉ còn kẽ P1.
- **Lượt nền với ghi:** `mr_page` có `cu_toi_da=300` (`client.py:77`); `drop_pages` gọi `delete_buffer("mr-<state>")` khoá chính xác (`:118`), luôn tăng thế hệ (`runner.py:738-739`), nên `_refresh` không ghi đè bản cũ. Ngăn kéo không có làm mới nền.
- **Waiting:** `man/cho/cau/mr.py:38,87` nay gọi `gl.drop_pages()` sau Close/Merge, nên đệm ngăn kéo Git cũng được bỏ (việc treo AC-347 đã xong).
- **Khoá đệm không gồm pl (`client.py:104-105`):** đúng. Kết quả `mr_view` không phụ thuộc `pl`: job luôn của `hid`, `f_pl` chỉ dùng khi `hid == pl`.
- **Close (AC-694):** `mr_close_row` chỉ có 1 GET (`gl_cmd.py:329-333`); `row(..., {"approvals": {}}, threads=False)` không gọi thêm gì. Lỗi 5xx → `JIG_LOI` (READS gồm `mr-mot`, `:525-533`) → «… Nothing was closed.» (`mr.py:302`). Tham số hỏng → `tu_choi 400` (`:503-506`).
- **N+1:** `mr-ds opened` = danh sách + GraphQL theo lô + discussions cho từng MR **có** note. Phần này vẫn là N lời gọi, nhưng có từ trước và AC-693 đã giảm. Đường REST dự phòng khi GraphQL lỗi vẫn là chi tiết + approvals từng MR (`row`, `:101-103`); đó là lỗi cũ, không mới ở 2.4.4.
- **GraphQL complexity (E-G7):** thêm `id` vào `headPipeline` (`:184`) làm tăng khoảng 1 điểm mỗi MR node. Khi vượt trần đã có cơ chế chia đôi khi lỗi. Vẫn cần Authority đo `doc_gop.loi` rỗng trên GitLab thật như plan.
- **Trang:** `toMr` (`git.js:45`) và URL ngăn kéo (`:485`) không có helper mới (không có bẫy TDZ). Ngăn kéo mở từ nguồn không có `pl` thì `undefined > 0` là false, nên URL không mang `pl`.
- **Token:** không có đường nào mới in header hay URL kèm token. `_send` (`:465-478`) chỉ in mã và body GitLab.

## Ghi chú cho QC (không phải lỗi mã)
- Đồ giả e2e (`tests/e2e_git_midnight_gia.py`) và `man/git/tests/gia_gitlab.py` không đặt `user_notes_count`, nên e2e luôn đi nhánh «thiếu trường → vẫn đọc». Đường bỏ discussions của AC-693 chỉ có test đơn vị phủ (`gl_lenh.py`). Nếu muốn e2e phủ thì cho MR không có note `user_notes_count: 0`, và giữ MR có MARK ở > 0.
- Khẳng định AC-695 trong e2e (`tests/e2e_git_midnight_wk.js:71`) đòi **mọi** request `/git/mr/xem` của MR 1 mang `pl=10`. Nếu kịch bản sau này mở ngăn kéo MR 1 qua đường không có hàng bảng (deep link), dòng này sẽ đỏ dù mã đúng.

## Cần chủ khác
- jig-svc-loi: P1 (`cau/runner.py` `delete_buffer` nhánh `starts`).
- jig-lead / jig-svc-qc: P2, định nghĩa phép đo E-G1 (`prd.md:666`) và script đo.
