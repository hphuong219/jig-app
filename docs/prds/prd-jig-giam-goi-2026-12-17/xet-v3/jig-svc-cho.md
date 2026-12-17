# XÉT PRD v3: jig-svc-cho (Waiting on me)

PRD: `../prd.md` v3 (commit caded02, release/2.4.4). Ngày 2026-12-17. Chỉ đọc mã, không sửa mã, không sửa prd.md.
Phạm vi: §4.3 AC-697; §4.7 AC-506 (phần Waiting dùng); §5.5 E-W*, E-JW*; §6 B-2..B-2d; Q1-5, Q1-6; §8 các dòng Waiting; §5.9 ánh xạ edge từ `xet-prd/jig-svc-cho.md`.

Tổng: **CHẶN 0 · NÊN SỬA 5 · NHỎ 7.**

## 1. Đối chiếu tệp:dòng

| PRD dẫn | Mã thật | Kết quả |
|---|---|---|
| `man/cho/cau/mr.py:3` docstring «đọc lại danh sách MR» | `mr.py:3` | Đúng |
| `mr.py:51-58` `gl.mr_list(True)` + nhánh `m.get("loi")` | `mr.py:51` gọi `mr_list`, `:57` nhánh `loi` đứng trước `:59` dùng `m["dich"]` | Đúng |
| `mr.py:74` `runner.delete_buffer("mr")` | `mr.py:74` | Đúng |
| `mr.py:38` Close đã có `drop_pages` | `mr.py:38` | Đúng |
| `cho_duyet.py:526-535` (giả `mr_list`) | `cho_duyet.py:526,531` giả `mr.gl.mr_list`; `:534-535` check AC-271 | Đúng |
| E-G5 `cho_duyet.py:538` (giả `mr_row`) | `cho_duyet.py:538` | Đúng |
| `nguon/gitlab/client.py:2` docstring «Waiting dùng hàm này» | `client.py:2` | Đúng |
| §5.8 hợp đồng `mr_rows(check=True)` | `gl_cmd.py:301-332`, `client.py:84-87` | Đúng, trừ một sắc thái 401 (N-3) |
| `drop_pages` gồm khoá `mr`, `mr-opened`, `mr-xem-*` | `client.py:106-111` | Đúng; nên thay `:74` bằng `drop_pages()` là đủ |
| AC-506 `waiting_read.py:68-171` | `read_jenkins` `:68-111`, `read_gitlab` `:114-133`, `unresolved` `:136-148`, `run_part` `:151-161`, `read` `:164-171` | Đúng |
| §8 `nguon/jenkins/client.py:7,199` (AC-603) | `client.py:7` docstring AC-603, `:199` `submit_overlays` | Đúng |

## 2. Falsifier của AC-697 trên mã hiện tại

| # | Đỏ trên mã hiện tại? | Ghi chú |
|---|---|---|
| F1 (đúng 1 `mr_rows([(7,3)], check=True)`, không `mr_list`/`mr-ds`) | **Đỏ** (gọi `mr_list`, `mr.py:51`) | Đúng là phải đỏ |
| F2 (`mr-opened`, `mr-xem-7-3` còn sau rc 0/1/124) | **Đỏ** (`mr.py:74` chỉ bỏ khoá `mr`) | Thiếu ca `khong_ro` của E-W2 (N-1). Lưu ý `cho_duyet.py:540` giả `drop_pages` thành no-op (N-2) |
| F3 (đệm Project khác bị bỏ) | Xanh, giữ xanh | Là chốt chống lùi, không phải falsifier đỏ; đúng vai |
| F4 (câu lỗi khác bản cũ trừ B-2b, B-2c) | Xanh trên bản cũ | **Mâu thuẫn với E-W1** ở ca 404 (S-1) |

Falsifier AC-506 kế thừa từ 12-10 (`prd-jig-tang-toc-2026-12-10/prd.md:64`): «cụm PROD lỗi 401 mà mất build nonprod», «JSON khác thứ tự», «`cho_duyet.py` đỏ» — đều đỏ được khi làm sai; trên mã hiện tại xanh vì chưa có pool (đúng: AC chưa làm thì falsifier thời gian > 1,5 s đỏ).

## 3. Edge v2 → v3 (§5.9)

| v2 (`xet-prd/jig-svc-cho.md`) | v3 | Kết quả |
|---|---|---|
| E-C1a hoà `cho_tu` | E-JW3 | Đúng, nhưng chỉ nói «trong cụm»; 12-10 cho hai cụm song song (N-5) |
| E-C1b lỗi một build | E-JW4 (phương án a, giữ y cũ) | Đúng |
| E-C1c `SystemExit` trong luồng | E-JW5 | Đúng |
| E-C1d `unresolved()` | «không làm» (§4.7 «không song song `unresolved()`») | Đúng |
| E-C2, E-C3, E-C4 | E-W1, E-W2, E-W3 | Đúng; nhưng ca 404 của E-W1 không có trong ngoại lệ F4 (S-1) |
| E-C5, E-C6 | §8 dòng 711, 712 | Đúng |
| **E-C7** (đổi monkeypatch `cho_duyet.py:526-535`) | Không có dòng ánh xạ | Chỉ ngầm qua «Tệp» của AC-697 (N-4) |
| §2.3 v2: 404 giữa list và chi tiết, câu `:58` → `:56` | Có trong E-W1, không có ở §6 hay F4 | S-1 |
| B-2b' (ngoài 100 MR mới nhất) | Gộp vào B-2b | Đúng |
| Q-C1, Q-C2, Q-C3 | Q1-6, Q1-5, §8 | Đúng |
| v2 §3.1: AC-693 giữ `check=True` 2 GET song song | §4.2 AC-693 ý 3 + falsifier `mr-mot --kiem` | Đúng |

## 4. NÊN SỬA

**S-1 · F4 mâu thuẫn E-W1 ở ca 404.**
- Bản cũ: MR bị xoá (404) giữa GET danh sách và GET chi tiết thì `jenkins_cfm.mr_one` (`jenkins_cfm.py:449-452`) trả hàng `loi`, ra câu `mr.py:58` «Jig could not read…».
- Bản mới: `mr_rows` bỏ hàng 404 (`gl_cmd.py:321-325`), ra `mr.py:56` «…no longer open.» — đúng như E-W1 đòi.
- F4 chỉ trừ B-2b, B-2c, nên ca này làm F4 đỏ trong khi E-W1 bắt buộc nó.
- Sửa: F4 «trừ các ca B-2b, B-2c và ca 404 của E-W1»; thêm vế 404 vào B-2b («MR vừa bị xoá: «could not read» → «no longer open»»).

**S-2 · AC-697 thiếu cặp số đo, AC-711 sẽ đỏ.**
- AC-711 falsifier: «một AC không có cặp số đo». AC-693/694 có dòng «Trước (ĐO)», AC-697 không có.
- Sửa: thêm «Trước: Merge 1 MR trong nhóm N MR mở = 1 GET danh sách mỗi nguồn + 2N GET (pool 6), N = 30 ≥ 61 lời gọi (SUY từ `jenkins_cfm.py:469-505`). Sau: 2 GET song song (`mr-mot --kiem`)». Đo bằng GitLab giả trễ 0,15 s; cổng là số lời gọi (F1), thời gian ghi `do.md`.

**S-3 · Q1-5 = «giữ tên service» (đề xuất của lead) nhưng AC-697 không ghi cách làm và falsifier.**
- `mr.py:72-73` ghi `m["repo"]` vào `GOP-MR` và `merge-mr`; `mr.py:77` trả `ten` (trang không dùng, `cho.js:486,505` dùng `mrKey`).
- Hàng của `gl_cmd.row` không có `references.full`; chỉ có `url` đã lọc qua `under()` (`gl_cmd.py:43,95`), có thể rỗng. Tra ngược bằng `du_an.gitlab(repo)` (`du_an.py:507`) phải dựa vào `url`, hoặc phải nhờ jig-svc-git thêm khoá đường GitLab vào hàng (chạm chủ khác).
- Sửa: AC-697 thêm nhánh «Nếu Q1-5 = giữ: `mr.py` tra ngược tên service từ `du_an.gitlab()` theo đường trong `url`; không khớp thì dùng tên GitLab» + falsifier «repo có link ngoài nhóm, service `svc-a`, đường `…/alpha`: Activity `merge-mr` có `repo == "svc-a"`». Nếu Q1-5 = đổi thì giữ B-2d như nay. Cỡ vẫn S.

**S-4 · Đệm riêng của Waiting (`board.cache`) không có thế hệ: E-0.10 ý 3 không giữ được ở AC-697.**
- `board.py:36-39,47-50,85-103`: đệm và single-flight riêng của Waiting, không qua `runner.memo`, nên AC-712 không phủ.
- Ca: lượt `_read_once` đang đọc (vài giây) thì Merge chạy `board.forget(…, "gitlab")` (`mr.py:75`); lượt đó về sau và ghi lại phần GitLab cũ với hạn `GITLAB_TTL` 300 s (`board.py:101-103`). Trang tự lọc MR vừa merge (`cho.js:491`), nhưng lượt poll kế lấy lại MR cũ từ đệm.
- Có sẵn từ trước, không do PRD gây ra; nhưng E-0.10 nói «mọi đường ghi… lượt đọc đang chạy không ghi lại bản cũ», áp cho mọi AC.
- Sửa (chọn một): (a) thêm E-W4 + ý vào AC-697: `board.forget` tăng thế hệ theo (Project, nguồn), `_read_once` không ghi phần của nguồn đã đổi thế hệ; tệp `man/cho/cau/board.py` (của cho), cỡ vẫn S; falsifier: lượt đọc chậm bắt đầu trước `forget`, về sau, mà `view()` kế tiếp còn MR đó. (b) ghi vào §8 là giới hạn đã biết của Waiting.

**S-5 · §4.7 AC-506 không chặn việc kiểm quyền submit trong pool (D-112 của 12-10 đã bị AC-603 thay).**
- 12-10 D-112 (`prd-jig-tang-toc-2026-12-10/prd.md:19`): «kiểm theo build/job thì trong cùng pool song song của AC-506».
- Nay quyền submit PROD do cầu đắp từ đệm (`waiting_src.py:56-57`, `client.submit_overlays` `client.py:199`), kiểm lại lúc POST (`waiting_src.check_submit` `:70`). D-128 chỉ nói «ràng buộc thứ tự» của AC-374 hết hiệu lực, không nói D-112 phần pool hết hiệu lực.
- Rủi ro: người làm AC-506 đọc 12-10 rồi gọi `quyen-duyet` trong pool, trái Q-A/AC-603 («lượt poll không gọi Jenkins cho quyền», quyền null = BẬT kèm «Permission not checked»).
- Sửa: thêm ý vào §4.7 AC-506: «không kiểm quyền submit trong `waiting_read`; quyền đến từ `client.submit_overlays` (AC-603). Khuôn build giữ khoá `cum`, `duoc`; không thêm `quyen`».

## 5. NHỎ

- **N-1** F2 thêm ca `khong_ro` (E-W2 có, F2 chỉ có rc 0/1/124) và khoá `mr` (đệm 1.22, vẫn phải mất).
- **N-2** `cho_duyet.py:540` đặt `mr.gl.drop_pages = lambda: None` cho ca Close. Khối F2 phải đặt trước dòng đó hoặc trả lại hàm thật; nếu không F2 đỏ cả trên mã đã sửa (đệm không bị bỏ), tức đỏ giả. Ghi một câu vào «Tệp» của AC-697.
- **N-3** Hợp đồng §5.8 «401 làm cả lệnh lỗi» chỉ đúng khi GET **chi tiết** 401 (`gl_cmd.py:322`). Approvals 401 mà chi tiết 200 thì `row` bắt lỗi và trả hàng `loi: 401` (`gl_cmd.py:100-102`), Merge ra câu `mr.py:58`. Thực tế token hỏng thì cả hai 401, nên không đổi hành vi; chỉ cần chép đúng vào §5.8.
- **N-4** §5.9 thiếu dòng E-C7 (đổi monkeypatch). Thêm «cho E-C7 → AC-697 Tệp `cho_duyet.py:526-535`» cho đủ.
- **N-5** E-JW3 chỉ nói thứ tự trong cụm. 12-10 AC-506 cho **hai cụm song song** và Jenkins ∥ GitLab. Bản cũ append nonprod trước prod (`waiting_read.py:72` `sorted(by.items())`); hoà `cho_tu` giữa hai cụm sẽ đổi chỗ nếu append theo thứ tự xong. Thêm vào E-JW3 «và theo thứ tự cụm đã sắp». `chua_dat` cũng append theo cụm, nhưng `board.view` dùng set rồi sắp (`board.py:121`), không ảnh hưởng.
- **N-6** Hai cụm song song đổi một ca: bản cũ lỗi lạ (không phải `HttpError`/`OSError`/`SystemExit`, vd `ValueError`) ở nonprod làm `run_part` dừng cả `read_jenkins`, cụm prod không đọc (`waiting_read.py:155-157`). Bản song song thì prod vẫn có. Có lợi, nhưng golden D-124 sẽ khác; ghi vào E-JW5 hoặc §6.
- **N-7** AC-697 có thể bỏ luôn dòng thừa `runner.delete_buffer("mr")` ở Close (`mr.py:39`), vì `drop_pages()` ở `:38` đã gồm. Không bắt buộc.

## 6. Đối chiếu trí nhớ jig-svc-cho

| Nguồn | Điều đã ghi | PRD v3 nói gì | Đã xử lý? | Đề nghị |
|---|---|---|---|---|
| hop-dong.md:2, MEMORY.md:4,20 | Đọc Jenkins của Waiting (`waiting_read`, `waiting_src`, `client`) thuộc jig-svc-jenkins | AC-506 giao jig-svc-jenkins, «Waiting không sửa mã» | Có | — |
| hop-dong.md:3, MEMORY.md:21 | Luật submitter của input; Q-W1 chưa rõ API lộ submitter | Không chạm | Không áp | — |
| hop-dong.md:4 | `mr_rows(check=True)`: không mở/404/ngoài Project không hàng; lỗi khác hàng `{pid,iid,repo:"",loi}`; 401 cả lệnh lỗi | §5.8 chép đủ | Có | Sắc thái 401 chỉ ở GET chi tiết (N-3) |
| hop-dong.md:5 | E-C6: Git ghi không gọi `board.forget` của Waiting, Waiting cũ tới 300 s | §8 dòng 712 | Có (ngoài phạm vi) | — |
| bay.md:2, MEMORY.md:5,22 | Waiting không có Approve theo dòng; checkbox + thanh lô | AC-697 «Waiting không có Approve MR»; §8 «Approve ở Waiting chỉ đọc build đã tick» (Jenkins, đúng nghĩa) | Có | — |
| bay.md:3, MEMORY.md:24 | Số AC đánh lại ở PRD bỏ phiên PROD | Không chạm | Không áp | — |
| bay.md:4, MEMORY.md:28 | `trang_thai.cjs` phải có prod `san_sang` + `quyen.submit` | E-0.11 nhắc `trang_thai.cjs`; AC-697 không đổi chuỗi request trang | Không áp | — |
| bay.md:5 | Đổi đường đọc ở `mr.py` thì đổi monkeypatch `cho_duyet.py:526` | AC-697 «Tệp» có `cho_duyet.py:526-535` | Có, ngầm | Nêu rõ, và lưu ý `:540` giả `drop_pages` (N-2, N-4) |
| bay.md:6 | Danh sách Waiting đọc MR qua `jenkins_cfm.mr_read`, không qua `gl_cmd` | AC-693 sửa docstring `client.py:2`; không AC nào đổi `mr_read` | Có | review-lead.md:239 nói AC-695 «thêm `pipeline_id` vào hàng Waiting nhận»: chỉ đúng với hàng `mr_rows` của Merge (thêm khoá, vô hại), không đúng với danh sách Waiting. Không cần sửa PRD |
| quyet-dinh.md:2, MEMORY.md:6,23 (Q-F) | Route cũ `/duyet*` từ chối build env PROD | Không chạm | Không áp | — |
| quyet-dinh.md:3, MEMORY.md:26 (Q-A) | `quyen` null = BẬT kèm «Permission not checked», học từ 403 | Bất biến §1 «kiểm PROD (quyền submit) giữ nguyên»; AC-506 không nói gì về quyền trong pool | **Thiếu** | S-5 |
| quyet-dinh.md:4, MEMORY.md:7,27 | «Dòng PROD» = `b.cum == 'prod'` | AC-506 golden giữ khuôn JSON | Có, ngầm | S-5 ghi rõ giữ khoá `cum` |
| MEMORY.md:25 | `tests/prod_session.py` khẳng định gate của `approve.answer_build` | Không chạm | Không áp | — |
| MEMORY.md:31 (AC-685, D-F2) | Nhịp 45 s cả mở lẫn nền | Không đổi nhịp | Có | — |
| MEMORY.md:34 | `board.JENKINS_TTL` 25 < nhịp trang 45 | Không đổi TTL | Có | — |
| MEMORY.md:8,29; thu.md:2 | Phiên plan/implement không chạy test/app/e2e (2026-12-08) | AC-711, D-124: chủ viết script đo, ghi cặp số | Lệch nhẹ | Không phải lỗi PRD: phiên LÀM chạy test hẹp theo khuôn; Authority chạy e2e Mac. Lead xác nhận ai đo cặp số AC-697 (S-2) |
| MEMORY.md:33 | `make test-man MAN=cho`; commit kèm `-- <tệp>` | AC-711 test màn khai ở `man/cho/tests/TESTS`; `cho_duyet.py` đã có trong TESTS | Có | — |

## 7. Cỡ, chủ khác, stack
- AC-697 vẫn **S**, chỉ `man/cho/cau/mr.py`, `man/cho/tests/cho_duyet.py` (thêm `board.py` nếu chọn S-4a).
- Chạm chủ khác: chỉ khi Q1-5 = giữ mà muốn khoá đường GitLab trong hàng `mr_rows` (jig-svc-git). Không chạm lõi, không cần đổi stack.
