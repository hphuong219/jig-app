# Review mã 2.4.4: jig-svc-cho (Waiting on me)

Ngày 2026-12-21. So `origin/main...release/2.4.4` trên `man/cho/cau/{board,mr}.py` (commit 02388a1, AC-697). Chỉ đọc, không chạy test.
Cây làm việc trùng `release/2.4.4` ở hai tệp này. Số dòng dưới đây là của `release/2.4.4`.

## Kết luận
- **Mã khớp AC-697** (F1, F2/E-W2, E-W3, E-W4, F4, F5/F5b). Không thấy lỗi nặng, **không có gì chặn phát hành 2.4.4**.
- **Lỗ cũ «ghi từ Waiting không gọi gl.drop_pages() nên ngăn kéo Git cũ tới 60 s» đã được sửa.** Phía Waiting chỉ có Merge và Close MR, không có Approve MR (đã gỡ từ 2.4.2):
  - Merge: `mr.py:87` gọi `gl.drop_pages()`, trước mọi `return`, nên phủ cả rc 0, 1, 124 và `khong_ro`.
  - `drop_pages` (`nguon/gitlab/client.py:115-120`) bỏ các khoá `mr-opened`, `mr-merged`, `mr-closed`, `mr` và `mr-xem-*` (qua `starts=True`, AC-716). Mọi khoá đều theo Project của request (`X-Jig-Project`, `man/cho/cau/__init__.py:31,43`).
  - Close đã có `drop_pages` từ trước (`mr.py:38`).
  - Lượt Git đang chạy dở không ghi lại bản cũ: `delete_buffer` tăng thế hệ (AC-712, lõi).
- **Approve build từ Waiting** (`approve.py:184-185`): chỉ bỏ đệm `cho-duyet` và gọi `board.forget(…, "jenkins")`, không chạm đệm Git. Như vậy là đúng, vì duyệt build không đổi MR.

## Đối chiếu từng mục AC-697
| Mục | Chỗ | Nhận xét |
|---|---|---|
| F1 | `mr.py:63` | Gọi `gl.mr_rows([(pid, iid)], check=True)`, tức `gl_cmd.py mr-mot --kiem`. Lệnh này gửi 2 GET song song (chi tiết và approvals, không đọc discussions; `gl_cmd.py:335-359`). Không còn `mr_list` hay `mr-ds`. Khớp. |
| E-W1 | `mr.py:66-68` | MR trả 404, nằm ngoài Project, hoặc không còn `opened` thì không có hàng nào, và Waiting báo «This merge request is no longer open.». 401 làm cả lệnh lỗi, Waiting báo qua `read_error` «… Nothing was merged.». Nhánh `m.get("loi")` (`:69`) đứng trước chỗ dùng `m["dich"]` (`:71`). Khớp. |
| F2, E-W2, E-W3 | `mr.py:87-88` | `drop_pages()`, rồi `board.forget(du_an.code(), "gitlab")` với mã Project, không phải pid. Khớp. |
| E-W4 | `board.py:40,52,92,107-108` | `gen` nằm ở dict riêng nên `drop()` không xoá được. `forget` tăng `gen` trong `board_lock`, kể cả khi Project chưa có đệm. `g0` được chụp cùng khối khoá với `have`, trước `waiting_src.read`. Bước ghi lọc theo từng nguồn, nên phần Jenkins của cùng lượt vẫn được ghi. Single-flight (`:82-85`): lượt chờ sau lượt cũ vào `_read_once` khi GitLab đã vắng trong đệm, nên đọc mới. Khớp. |
| F5, F5b | `mr.py:49-58,84-86` | Cùng luật «ngoài nhóm» với `jenkins_cfm.mr_sources` (`jenkins_cfm.py:752-756`) và cùng thứ tự `SERVICES`, nên trùng tên với hàng Waiting (`mr_read` giữ MR trùng đầu tiên). So đuôi đường có ranh giới «/». Khớp, xem thêm phát hiện 3. |

## Phát hiện

### 1. (vừa, nghi) Trang Waiting hiện lại MR vừa merge hay đóng tới 45 s
- **Chỗ:** `man/cho/trang/cho.js:480-493` (`glSend`), `:101-115` (`apply`), `:301` (poller), `:306-312` (đọc nền).
- **Kịch bản:**
  1. Lượt `/cho/doc` (chu kỳ 45 s hoặc `?nen=1`) bắt đầu khi `mr-gop` đang chạy.
  2. Ở cầu, `board.py:109` vẫn trả `have` cũ cho lượt này. Đây là chủ ý: E-W4 chỉ chặn việc ghi vào đệm.
  3. `glSend` lọc `DATA.mr` (`:491`), nhưng chỉ lọc một lần, không có tập «đã xong» giữ lại như `DONE` của build.
  4. Lượt cũ về sau đó, `apply(k)` thay `DATA`, rồi `drawGlIf` vẽ lại. MR đã merge hiện lại cho tới lượt đọc sau, tức 45 s.
- **Vì sao dễ xảy ra:** poller không dừng khi gửi MR, vì `paused` chỉ xét `C.sending`, mà `glMerge` không thêm gì vào đó. Cửa sổ là khoảng `mr_rows` + `mr-gop` (vài giây, tối đa 90 s) chồng lên lượt đọc của các Project.
- **Hậu quả:** chỉ là hiển thị sai. Bấm Merge lại thì cầu báo «no longer open», không ghi gì.
- **Hồi quy?** Không. Trước 2.4.4 cũng hở như vậy, và còn tệ hơn vì bản cũ được ghi lại vào đệm.
- **Chặn 2.4.4?** Không.
- **AC đề xuất:** MR đã merge hoặc đóng ở Waiting nằm trong một tập «đã xong» theo `mrKey`. `apply` lọc tập này khỏi `k.mr`, cho tới khi có một lượt đọc bắt đầu sau lúc gửi mà không còn MR đó. Poller tạm dừng khi đang gửi MR (`C.sending`).
  - Falsifier (cjs, giả cầu): `/cho/doc` chậm trả danh sách có MR !3 về sau khi `/cho/mr/gop` trả ok, mà hàng !3 hiện lại.
- **Cỡ:** S. Chỉ chạm `man/cho/trang/cho.js` (của tôi).

### 2. (vừa, nghi) Bước 1 của e2e Waiting Merge có thể đỏ do màn Git, không do Waiting
- **Chỗ:** `man/git/trang/git.js:194`. `show()` bỏ qua `readAll` khi trong document còn `.drawer-wrap` (ngăn kéo đang mở) hoặc khi `STATE.writing`.
- **Kịch bản:**
  1. Bước 1 của Authority: mở ngăn kéo một MR ở màn Git.
  2. Sang Waiting và Merge MR đó.
  3. Quay về màn Git. Nếu ngăn kéo vẫn còn trong DOM (ngăn kéo không tự đóng khi đổi màn: nghi, chưa xác minh), Git không đọc lại: bảng Open còn MR, ngăn kéo vẫn hiện bản cũ.
- **Phía cầu đã đúng:** đệm đã bị bỏ, nên chỉ cần trang đọc lại là ra bản mới.
- **Chủ:** jig-svc-git.
- **Chặn 2.4.4?** Không, trừ khi Authority coi bước 1 là cổng. Cách tránh khi thử: **đóng ngăn kéo trước khi sang Waiting**, hoặc bấm Refresh khi quay về Git.
- **AC đề xuất (cho git):** về lại màn Git sau một lần ghi ở màn khác thì bảng Open đọc lại, và ngăn kéo đang mở đọc lại MR của nó.
  - Falsifier: ngăn kéo mở, cầu giả bỏ `mr-opened` và `mr-xem-7-3`, gọi `show()`, mà không có GET `/git/mr/ds` hay `/git/mr/xem`.
- **Cỡ:** S.

### 3. (nhẹ, nghi) Bước 2 của e2e (tên service trong Activity) đỏ khi link MR không nằm dưới `GITLAB_URL`
- **Chỗ:** `mr.py:52`. `_service` lấy đường từ `m["url"]`, mà `url` đã đi qua `gl_cmd.under()` (`gl_cmd.py:44-46`). Hàm này trả `""` khi `web_url` không bắt đầu bằng `GITLAB_URL` của Setup.
- **Kịch bản:** Setup đặt `http://` trong khi GitLab trả `https://`, hoặc dùng host bí danh. Khi đó `url = ""`, `_service` rơi về `m["repo"]`, và Activity ghi tên cuối đường thay cho `svc-a`.
- **Mức:** chỉ ảnh hưởng nhãn Activity.
- **Chặn 2.4.4?** Không.
- **AC đề xuất:** `_service` so trên đường project, lấy từ `references.full` hoặc `web_url` thô.
  - Việc này cần `mr-mot --kiem` trả thêm trường đường project, tức chạm `nguon/gitlab/gl_cmd.py:96` của jig-svc-git.
  - Falsifier: `GITLAB_URL` khác scheme với `web_url`, repo ngoài nhóm, mà Activity không ghi `svc-a`.
- **Cỡ:** S, chạm git.

### 4. (nhẹ) Merge ở màn Git không làm Waiting quên MR
- **Chỗ:** `man/git/cau/*.py` không gọi `board.forget(…, "gitlab")` (grep không thấy). Đệm GitLab của Waiting sống tới `GITLAB_TTL = waiting.CYCLE`, mặc định 300 s, tối thiểu 60 s (`waiting.py:19`).
- **Kịch bản:** merge ở màn Git rồi sang Waiting thì MR còn hiện tới 5 phút. Bấm Merge thì cầu báo «no longer open».
- **Hồi quy?** Không.
- **Chặn 2.4.4?** Không.
- **AC đề xuất:** sau ghi MR ở màn Git (merge, merge nhiều, đóng) thì Waiting quên nguồn `gitlab` của Project đó.
  - Falsifier: merge ở Git, rồi `board.view()` kế tiếp không gọi `waiting_src.read` cho gitlab.
- **Cỡ:** S. Chạm jig-svc-git: nó gọi `board.forget`, hoặc lõi tạo một móc sau ghi GitLab dùng chung.

### 5. (nhẹ) Close ở Waiting còn đọc lại MR bằng lệnh đầy đủ
- **Chỗ:** `mr.py:29`. Close dùng `gl.mr_row`, tức `mr-mot` đầy đủ gồm chi tiết, approvals và discussions, trong khi đã có `gl.mr_close_row` (AC-694, một GET).
- **Thừa:** `mr.py:39` gọi `runner.delete_buffer("mr")`, việc mà `drop_pages` đã làm (N-7).
- Plan đã ghi tách Close sang AC sau (§8 PRD).
- **Chặn 2.4.4?** Không.
- **AC đề xuất:** Close của Waiting dùng `mr_close_row`.
  - Falsifier: Close gọi `mr-mot` không có `--dong`, hoặc có GET `/approvals` hay `/discussions`.
- **Cỡ:** S, chỉ trong `man/cho/**`.

### 6. (nhẹ) Docstring cũ ở client.py
- **Chỗ:** `nguon/gitlab/client.py:3` vẫn ghi «Waiting dùng [mr_list] tới khi AC-697 chuyển sang mr_rows», trong khi AC-697 đã vào.
- **Chủ:** jig-svc-git (AC-693 đã nhận sửa dòng `:2`).
- **Chặn 2.4.4?** Không.

### 7. (nhẹ, nghi) Đọc approvals lỗi thì chặn Merge
- **Chỗ:** `gl_cmd.py:101-105`. Khi `/approvals` trả 403 hoặc 404 (ví dụ GitLab không bật approvals cho project), cả hàng mang `loi`, và Waiting báo «Jig could not read this merge request» (`mr.py:69-70`), dù Merge không cần approvals.
- **Hồi quy?** Chưa rõ: đường `mr-ds` cũ cũng đọc qua `row()`, nên có lẽ hành vi giống trước.
- **Chặn 2.4.4?** Không.
- **Chủ:** jig-svc-git, nếu muốn nới.

## Race nền và hành động (board)
- **Lượt bắt đầu trước `forget`:** không ghi lại nguồn gitlab. Đúng.
- **Lượt bắt đầu sau `mr-gop` nhưng trước `forget`:** bị bỏ, tốn thêm một lần đọc, vô hại.
- **`drop()` (đổi chủ hoặc Project) giữa lượt:** `gen` vẫn còn; `old` rỗng nên chỉ ghi các nguồn chưa đổi thế hệ. Đúng.
- **`approve.py:216`** đọc `board.cache` không giữ khoá. Đây là chỗ 3c đã biết, chỉ đọc nên không đua ghi.
- **`gen` không bao giờ dọn:** mỗi cặp (Project, nguồn) một số nguyên, không đáng kể.

## Điểm làm e2e «Waiting 4 bước Merge» dễ đỏ (plan §5)
| Bước | Rủi ro | Cách tránh khi thử |
|---|---|---|
| 1. Git: MR rời Open, ngăn kéo đọc lại | Phát hiện 2 (`git.js:194` không đọc lại khi ngăn kéo còn mở) | Đóng ngăn kéo trước khi sang Waiting, hoặc bấm Refresh ở Git |
| 1'. Waiting sau Merge | Phát hiện 1 (MR hiện lại tới 45 s nếu lượt đọc chen vào) | Đừng coi MR hiện lại ở Waiting là đỏ, nếu bấm Merge lại cầu báo «no longer open» |
| 2. Activity ghi tên service | Phát hiện 3 (`GITLAB_URL` khác scheme hay host với `web_url`) | Kiểm tra `GITLAB_URL` ở Setup trùng tiền tố `web_url` |
| 3. MR đã merge hay đóng trên web | Màn Git merge trước đó thì Waiting còn hiện MR tới 5 phút (phát hiện 4), nhưng câu lỗi vẫn đúng | Không cần |
| 4. Đo thời gian `/cho/mr/gop` | `detailed_merge_status` là `checking` hay `unchecked` ngay sau push thì cầu từ chối «still checking» | Đợi pipeline xong rồi mới Merge |
