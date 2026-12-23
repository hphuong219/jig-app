# XÉT chậm — màn Git (jig-svc-git), 2026-12-17, nhánh release/2.4.4

Lời Authority: «review các tính năng của các màn gitlab,aws,argo,jenkins. hiện tại tôi thấy vẫn đang chậm».
Chỉ chẩn đoán, chưa sửa mã.

Đã làm ở đợt tăng tốc trước (không đề xuất lại): AC-345 (vẽ Open khi opened về), AC-346 (GraphQL lô cho pipeline, người duyệt, quyền; giữ kết nối trong một tiến trình, phien.py),
AC-347 (ngăn kéo đọc song song, đệm 60 s), AC-349 (đệm cũ ≤ 5 phút kèm làm mới nền), AC-504 (Merge chỉ đọc lại MR đã tick), AC-505 (Open qua GraphQL), AC-508 (đệm tags 60 s).

## Số đo (GitLab giả `man/git/tests/gia_gitlab.py`, cầu thật, gl_cmd thật, trên .203)

| Ca | Lời gọi GitLab | GL_TRE 0 | 0,15 s/lời gọi | 0,4 s/lời gọi |
|---|---|---|---|---|
| `do_toc.py open` Open 60 MR, Refresh (moi=1) | 63 (danh sách, /user, 1 GraphQL, **60 discussions**) | 0,13 s | 1,50 s | **3,76 s** (ngưỡng 1,8 s: HONG) |
| `do_toc.py merge` Merge 1 | 3 | 0,25 s | 0,61 s | 1,06 s |
| Open 30 MR moi=1 | 33 | — | 0,89 s (nap 98 ms, ds 151, gql 154, hang 457) | — |
| Open 30 MR, đệm | 0 | — | 0,00 s | — |
| Ngăn kéo /git/mr/xem lạnh | 5 (2 vòng) | — | 0,44 s | — |
| Ngăn kéo lần 2 (đệm) | 0 | — | 0,00 s | — |
| Close 1 MR | 4, **tuần tự** (chi tiết → approvals → discussions → PUT) + 2 tiến trình con | — | 0,86 s | ~2 s (SUY) |

Mạng thật tới GitLab (đo 2026-12-02, trước phien.py): 0,4–0,5 s/lời gọi khi mỗi lời gọi bắt tay TLS mới. Sau phien.py chưa đo lại trên Mac (SUY: 0,15–0,3 s/lời gọi khi dùng lại kết nối).
Không đo được trên Mac trong phiên này (token GitLab ở Keychain; chưa có đường ssh sẵn trong phiên XÉT).

## 1. Từng tính năng: request nào, tuần tự hay song song, đệm

**Mở màn** (`man/git/trang/git.js:183-190`, `readAll` `git.js:104-129`)
- Trang gửi song song 3 GET `/git/mr/ds?state=opened|merged|closed` (`git.js:125`); workspace nhiều Project: 3 × số Project (`git.js:99`).
- Cầu: `runner.memo("mr-<state>", 20/60/60 s, cu_toi_da=300)` (`nguon/gitlab/client.py:27,76`): còn hạn trả ngay; hết hạn ≤ 5 phút trả bản cũ + làm mới nền; quá 5 phút hoặc chưa có (mới mở app) thì **đọc lạnh đồng bộ**.
- Đọc lạnh, mỗi state một tiến trình con Python (`client.py:51`, nạp jenkins_cfm + skill ≈ 98 ms trên .203; Mac SUY): danh sách REST mỗi nguồn ∥ `/user` (`gl_cmd.py:251-253`) → GraphQL theo lô 6 project trên pool 2 ∥ **discussions từng MR mở, pool 8** (`gl_cmd.py:261-263`) → ghép hàng (`gl_cmd.py:273`). MR mở đang tính trạng thái merge thì đọc thêm chi tiết + approvals REST (`gl_cmd.py:206-214`).
- **N+1 còn lại: discussions mỗi MR mở** (`gl_cmd.py:262`), chỉ để đếm thread chưa xong và tìm note MARK của jig check (`gl_cmd.py:110-115`). 60 MR = 60 lời gọi = 8 vòng × độ trễ.
- `/user` gọi 3 lần (mỗi state một tiến trình), song song nên không cộng thời gian.
- Bảng Open vẽ khi opened về, Merged/Closed chỉ cập nhật đếm (`git.js:185-189`). Không có poll định kỳ ở màn Git.

**Quay lại màn** (`git.js:193` `show()`): `readAll(false)`, đi qua đệm như trên; không skeleton, vẽ lại khi về.

**Refresh** (`git.js:169-177`): skeleton cả bảng (`git.js:171`), `readAll(true)` **không có onState** nên chờ đủ 3 state (Merged lạnh là chậm nhất: 1,4–2,1 s trên classforme 2026-12-02) rồi mới vẽ. `moi=1` còn xoá toàn bộ đệm ngăn kéo (`man/git/cau/mr.py:326-327`).

**Ngăn kéo** (`git.js:484`, `mr.py:337`, `gl_cmd.py:376-418`): đệm 60 s theo MR (`client.py:94-96`). Lạnh: 1 tiến trình con; vòng 1 song song chi tiết ∥ approvals ∥ diffs ∥ discussions (`gl_cmd.py:389-395`), vòng 2 jobs pipeline (cần id pipeline từ chi tiết, `gl_cmd.py:397`). Approvals và discussions trùng với thứ danh sách đã đọc.

**Merge 1** (`mr.py:100-112`): kiểm trước bằng `gl.mr_rows(check)` (1 tiến trình con, chi tiết ∥ approvals, `gl_cmd.py:301-331`) → PUT merge (tiến trình con thứ 2, `client.py:118-121`) → `drop_pages()` xoá cả 3 đệm danh sách + đệm ngăn kéo (`client.py:106-111`). Trang cập nhật lạc quan, không đọc lại ngay (`git.js:374-392`).

**Merge nhiều** (`mr.py:118-149`): 1 tiến trình kiểm cho cả lô, rồi **mỗi MR một tiến trình con PUT, nối tiếp** (`mr.py:146`, `merge_one` `mr.py:173`). Nối tiếp là cố ý (dừng ở MR hỏng đầu tiên), chỉ tốn thêm khởi động Python mỗi MR.

**Close** (`git.js:405-406` gửi từng MR nối tiếp; `mr.py:367-379`): `current_mr` → `gl.mr_row` → `mr-mot <pid> <iid>` → `mr_one` → `row()` không có `pre` nên đọc **tuần tự** chi tiết → approvals → discussions (`gl_cmd.py:288-298`, `gl_cmd.py:101-112`), rồi tiến trình con thứ 2 PUT close. 4 vòng tuần tự cho một MR; Close N MR = 4N vòng.

**Sau mọi lệnh ghi**: `drop_pages()` xoá hẳn đệm (không để bản cũ), nên lần `show()`/mở màn kế tiếp đọc lạnh cả 3 state, kể cả Merged/Closed.

**Tab Tags**: `/git/repos` đọc cấu hình, không gọi GitLab (`mr.py:382`). Gợi ý tag `/tags` đệm 60 s (`mr.py:192-200`). **Build tag list** (`mr.py:224-269`): `jk.status_table(True, env thấp)` (`mr.py:234`) **ép đọc Jenkins lạnh** (bỏ đệm 8 s, kèm JIG_KIEM_LAI) rồi mới chạy `tag-xem` (tuần tự, cần sha SIT làm ref mặc định).

## 2. Điểm nghẽn, xếp theo ảnh hưởng tới cảm giác chậm

1. **Refresh chờ đủ 3 state, bảng trắng skeleton** (`git.js:171-176`). Mỗi lần người dùng bấm Refresh là thấy trắng bằng thời gian của Merged (chậm nhất), dù đang xem Open.
2. **Đọc lạnh lúc mở màn lần đầu / sau 5 phút nghỉ** (`client.py:76` cu_toi_da=300; không ai nạp trước). Lần mở đầu sau khi mở app luôn chờ đủ vòng GitLab.
3. **N+1 discussions của MR mở** (`gl_cmd.py:262`). Nhóm nhiều MR mở: 60 MR ≈ 3,8 s ở 0,4 s/lời gọi (đo). Nhóm classforme ít MR mở nên ít thấy.
4. **Close tuần tự 4 vòng + 2 tiến trình** (`mr.py:349`, `gl_cmd.py:295-298`): 0,86 s ở 0,15 s; Close nhiều nhân lên.
5. **Sau ghi xoá hẳn đệm** (`client.py:106-111`): quay lại màn sau Merge/Close là đọc lạnh.
6. **Ngăn kéo 2 vòng** (`gl_cmd.py:397`): vòng jobs chờ chi tiết.
7. **Build tag list ép Jenkins lạnh** (`mr.py:234`). SUY: vài giây tuỳ Jenkins.
8. **Mỗi lượt đọc là một tiến trình Python mới + TLS mới** (`client.py:51`): ≈ 0,1 s nạp + bắt tay mỗi luồng. Gốc kiến trúc; đổi là đổi lõi.

## 3. AC đề xuất

**AC-a (điểm 1) Refresh vẽ Open ngay khi opened về.** Refresh dùng cùng đường `early` như lúc mở màn: bảng Open vẽ khi `/git/mr/ds?state=opened&moi=1` trả về; Merged/Closed về sau chỉ cập nhật đếm và list của chúng; toast «read just now» vẫn chỉ hiện khi cả ba xong không lỗi.
- Falsifier: test DOM (git_midnight.test.cjs) cho opened trả ngay, merged treo 2 s; sau Refresh 100 ms bảng Open phải có hàng (không còn `.skel`). Bản hiện tại: còn skeleton → đỏ.
- Cỡ S. Chỉ `man/git/trang/git.js`. Không chạm lõi, chủ khác, stack.

**AC-b (điểm 3) Không đọc discussions của MR không có ghi chú.** MR mở có `user_notes_count == 0` trong danh sách REST thì thread = 0, env = None, không gọi `/discussions` (thread và note MARK đều là note người dùng).
- Falsifier: GitLab giả 60 MR, 50 MR `user_notes_count: 0` → `do_toc.py open` ≤ 13 lời gọi; ca MR có note MARK vẫn hiện env; ca MR có thread chưa xong vẫn khoá merge. Bản hiện tại: 63 lời gọi → đỏ.
- Cỡ S. `nguon/gitlab/gl_cmd.py:262` (và `mr_rows` `gl_cmd.py:317` khi không check). Không chạm lõi.
- Rủi ro cần Authority biết: GitLab cũ thiếu trường `user_notes_count` thì giữ đọc như cũ.

**AC-c (điểm 4) Close kiểm trước song song như Merge.** `current_mr` dùng `gl.mr_rows([(pid, iid)], check=True)` (chi tiết ∥ approvals, không discussions) thay `gl.mr_row`.
- Falsifier: ca mới `do_toc.py close`: ≤ 3 lời gọi, ≤ 0,6 s ở GL_TRE 0,15; MR ngoài Project vẫn «not in this project», MR đã đóng vẫn «no longer open» (mr_dong.py). Bản hiện tại: 4 lời gọi, 0,86 s → đỏ.
- Cỡ S. `man/git/cau/mr.py:347-357`. Không chạm lõi. (Close nhiều vẫn nối tiếp từ trang; gộp thành một lệnh lô là M, chưa đề xuất.)

**AC-d (điểm 2) Bản cũ của danh sách giữ lâu hơn khi mở màn.** `cu_toi_da` của `mr-opened|merged|closed` từ 300 s lên 1800 s: mở màn sau 5–30 phút nghỉ vẽ ngay bản cũ (trang đã hiện `doc_luc`), làm mới nền rồi `show`/upd vẽ lại.
- Falsifier: test cầu: đệm đặt cách 10 phút → `/git/mr/ds?state=opened` trả `cu: true` không gọi GitLab đồng bộ (< 50 ms). Bản hiện tại: đọc lạnh → đỏ.
- Cỡ S. `nguon/gitlab/client.py:76`. Không chạm lõi. **Cần Authority quyết**: chấp nhận hiện bản cũ tới 30 phút (có dòng «Last successful read at»), kiểm trước ghi vẫn đọc tươi nên Merge/Close không bị ảnh hưởng.
- Phần «nạp trước lúc mở app/đổi Project» (không ai nạp đệm Git trước lần mở đầu): cần móc ở cầu hoặc shell → chạm jig-svc-loi/jig-svc-vo, cỡ M, chưa đề xuất ở đây.

**AC-e (điểm 5) Sau ghi đọc lại nền thay vì để trống.** Sau `drop_pages()` ở Merge/Close, cầu khởi một lượt làm mới nền `mr-opened` (single-flight sẵn có) để lần `show()` kế tiếp có đệm tươi.
- Falsifier: Merge 1 MR rồi GET `/git/mr/ds?state=opened` sau 1 s (GL_TRE 0,15): trả < 50 ms, không có MR vừa merge. Bản hiện tại: đọc lạnh ~0,9 s → đỏ.
- Cỡ S–M. `nguon/gitlab/client.py:106-111` dùng `runner._refresh`/`owner.spawn` (hàm lõi có sẵn, chỉ gọi, không sửa; nếu cần công khai `_refresh` thì chạm lõi → báo lại).

**AC-f (điểm 6) Ngăn kéo một vòng.** GraphQL danh sách lấy thêm `headPipeline { id }`; trang gửi `pl=<id>` kèm `/git/mr/xem`; gl_cmd đọc jobs ngay vòng 1 (vẫn kiểm pipeline thuộc MR qua chi tiết trước khi trả).
- Falsifier: `/git/mr/xem?pid&iid&pl` lạnh ở GL_TRE 0,15 ≤ 0,3 s (1 vòng); `pl` sai MR thì bỏ chặng, không hiện job của pipeline khác. Bản hiện tại 0,44 s → đỏ.
- Cỡ M (gl_cmd + mr.py + git.js + test). Không chạm lõi.

**AC-g (điểm 7) Build tag list dùng đệm Jenkins.** `jk.status_table(False, low[0])` thay `True` (`mr.py:234`): dùng đệm 8 s của bảng Jenkins.
- Falsifier: test tag.py: gọi `/bang` env thấp rồi Build tag list trong 8 s → Jenkins không bị gọi lần 2. Bản hiện tại gọi lại → đỏ.
- Cỡ S. Gain nhỏ (đệm chỉ 8 s); cảnh báo «Not the latest SIT build» có thể cũ ≤ 8 s, gate UAT vẫn kiểm thật. Hàm của jig-svc-jenkins chỉ được gọi, không sửa.

**Điểm 8 (tiến trình con mỗi lượt đọc)**: muốn bỏ phải có tiến trình GitLab sống lâu hoặc đọc trong cầu với token trong bộ nhớ cầu → trái nguyên tắc «token chỉ ở tiến trình con» (`client.py:1`), chạm lõi, cỡ L. Không đề xuất trong đợt này.

## Cần chủ khác
- **jig-svc-cho**: Merge từ Waiting (`man/cho/cau/mr.py:51`) gọi `gl.mr_list(True)` = đọc lạnh cả nhóm qua `jenkins_cfm mr-ds` (chi tiết + approvals từng MR, đường 1.22) chỉ để kiểm một MR. Đề nghị dùng `gl.mr_rows([(pid, iid)], check=True)` như AC-504 (S). Lỗ cũ còn mở: lệnh ghi ở Waiting không gọi `gl.drop_pages()` → ngăn kéo Git cũ ≤ 60 s.
- Mở màn lần đầu nạp trước (AC-d phần sau): jig-svc-loi hoặc jig-svc-vo.

## Ưu tiên gợi ý
AC-a, AC-c, AC-b (cùng S, không chạm ai) → AC-d (chờ Authority) → AC-e → AC-f, AC-g.
