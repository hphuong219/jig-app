# XÉT PRD v3 — jig-svc-git (màn Git), 2026-12-17, nhánh release/2.4.4

PRD: `../prd.md` (v3, caded02). Chỉ đọc, chưa sửa mã hay PRD. Mã `nguon/gitlab`, `man/git` không đổi giữa 02c6c6e và caded02, nên số dòng của XÉT v2 vẫn dùng được.

**Tóm tắt:** 2 CHẶN, 6 NÊN SỬA, 9 NHỎ.

## CHẶN

**C1. `drop_details` đi vòng qua AC-712, nên FR-318 và E-0.10 ý 3 không đúng cho ngăn kéo Git.**
- **Mã:** `nguon/gitlab/client.py:99-103` tự `runner.memory.pop(k)` theo tiền tố `mr-xem-`. Nó không gọi `delete_buffer`, nên không tăng thế hệ.
- **Hậu quả:** sau AC-712, một lượt `/git/mr/xem` đang chạy lúc Merge hay Close (ở Git hoặc ở Waiting, qua AC-697) vẫn ghi lại bản cũ vào đệm 60 s.
- **Khó hơn nữa:** lượt đọc đầu của một MR chưa có khoá trong `memory`, nên không thể liệt kê khoá rồi gọi `delete_buffer` từng khoá.
- **Chỉ có một chỗ trong mã chạy thật ghi thẳng `runner.memory` ngoài `cau/runner.py`:** chính chỗ này. Đã dò `man/`, `nguon/`, `cau/`; còn lại chỉ là test.
- **PRD đang nói gì:**
  - AC-712 liệt kê điểm bỏ đệm chỉ trong `runner.py`;
  - D-129 chỉ cấm «màn» ghi thẳng `runner.memory`, không nói tới `nguon/`;
  - AC-713 không kiểm việc ghi `runner.memory`;
  - B-2 hứa «Màn Git đọc lại ngay»;
  - AC-697 F2 chỉ kiểm khi không có lượt nào đang chạy.
- **Đề nghị:**
  1. AC-712 thêm hàm bỏ đệm theo tiền tố, ví dụ `delete_buffer(prefix, starts=True)`. Hàm tăng thế hệ cho mọi khoá khớp, gồm cả khoá đang có lượt đọc trong `_flights`.
  2. Thêm vào việc của Git (S, sau AC-712): `drop_details` gọi hàm đó.
  3. D-129 đổi «màn» thành «màn và nguon». AC-713 kiểm thêm việc ghi `runner.memory` ngoài `cau/runner.py` (miễn trừ cho test).
  4. Falsifier: lượt `mr-xem` chậm 1 s bắt đầu trước `drop_pages()`, về sau đó, mà lần mở ngăn kéo kế tiếp nhận bản cũ.

  Nếu Q1-1 = không thì ghi C1 vào giới hạn đã biết, cùng chỗ với cửa sổ 1–4 s.

**C2. Falsifier e2e của AC-695 đã đỏ sẵn, vì lý do khác.**
- `tests/e2e_git_midnight_wk.sh:94-102` và `tests/e2e_git_midnight_wk.js:38` vẫn chạy lượt Approve và bỏ approve.
- Approve đã gỡ khỏi `git.js` từ 2.4.2 (AC-686). Ba tệp e2e sửa lần cuối ở 148f643 (2.0.3).
- Vì vậy «`tests/e2e_git_midnight_gia.py` đỏ» không phân biệt được AC-695 làm đúng hay sai.
- §7 chỉ giao `e2e_git_midnight_gia.py`. `e2e_git_midnight_wk.sh` và `e2e_git_midnight_wk.js` cũng MỒ CÔI (`chu.py ai`) mà không ai nhận.
- **Đề nghị:**
  1. §7, Q1-7: giao cả ba tệp cho Git.
  2. Thêm một bước trước AC-695 (S, kèm AC-686): gỡ lượt Approve khỏi e2e; e2e xanh trên Mac ở mã hiện tại.
  3. Sau đó mới dùng e2e làm falsifier.
- Phần `headPipeline.id` trong `e2e_git_midnight_gia.py:184` phải là `gid://gitlab/Ci::Pipeline/{iid*10}`, khớp REST `head_pipeline.id = iid*10` ở `:93`. Lệch thì e2e luôn rơi vào nhánh E-G6 (2 vòng) và không thử được đường mới.
- **Falsifier đúng:** e2e mở ngăn kéo MR có pipeline mà request không mang `pl=`, hoặc chặng không hiện.

## NÊN SỬA

**N1. Ngưỡng 0,6 s của AC-694 sát số dự kiến (trái D-124).**
- **Trước:** 4 lời gọi = 0,60 s, cộng 2 tiến trình con ≈ 0,26 s, ra 0,86 s (nhat-ky.md:3).
- **Sau:** 2 lời gọi = 0,30 s + 0,26 s ≈ 0,56 s. Chỉ cách ngưỡng 0,04 s, nên trên .203 dùng chung sẽ đỏ giả.
- Ngưỡng này do XÉT v2 của tôi đề xuất, giờ sửa lại.
- **Đề nghị:** làm cổng bằng «đúng 1 GET đọc và 1 PUT; không có GET nào bắt đầu sau GET đầu ≥ GL_TRE/2». Thời gian ghi vào `do.md`.

**N2. Falsifier đếm lời gọi phải chạy trong `make check`.**
- `man/git/tests/do_toc.py` không có trong `man/git/tests/TESTS`, nên không chạy trong check. Chính `do_toc.py:8` ghi «ngưỡng số lời gọi kiểm cả trong test receipt».
- **Đề nghị** ghi ở từng AC:
  - AC-693: ≤ 13 lời gọi, ca thiếu trường, MARK, thread → `gl_lenh.py`;
  - AC-694: số lời gọi và ca 5xx → `mr_dong.py`;
  - AC-695: đúng 5 lời gọi, t0, `pl` sai → `gl_lenh.py`;
  - `do_toc.py` chỉ dùng cho thời gian.

**N3. E-G1 chưa nói cách đo.**
- Token GitLab nằm trong Keychain, ssh không lấy được (thu.md:7, MEMORY.md:36).
- **Đề nghị** ghi rõ một trong hai cách:
  - (a) Qua cầu: thêm khoá `doc_gop.bo_ds` (số MR bỏ đọc discussions; chỉ thêm khoá). Rồi so `thread`/`env` từng MR của `/git/mr/ds?state=opened&moi=1` giữa bản cũ và bản mới trên cùng dữ liệu, kèm `/git/mr/xem` cho các MR có count 0.
  - (b) Người dùng tự đăng nhập `gitlab-login`, rồi đọc `merge_requests?state=opened` và `…/discussions` (chỉ đọc).
- Ghi phiên bản GitLab bằng `GET version`.

**N4. Edge đã nêu ở v2 bị ánh xạ sai hoặc rơi mất ở §5.9.**
- E-G9 của v2 (pool ngăn kéo 4 → 5) ánh xạ sang E-G6. Thật ra nội dung nằm ở «Việc» của AC-695.
- Ý «chi tiết không có head pipeline mà có `pl` thì không hiện job, `pipeline_url` rỗng» (E-G7 của v2) không còn chữ nào ở E-G6 hay E-G9 của v3.
- **Đề nghị:** thêm ý đó vào E-G6, và sửa dòng §5.9.

**N5. Hợp đồng `gl.mr_rows(check=True)` ở §5.8 thiếu một ca và không tự đủ.**
- «Đủ 12 khoá» không ghi là khoá nào. Danh sách chỉ có ở `xet-prd/jig-svc-cho.md:63`. Cần ghi thẳng vào §5.8: `pid, iid, loi, dich, sha, nhap, xung_dot, quyen_gop, gop, repo, nguon, url`, và nói rõ «ít nhất», vì AC-695 thêm `pipeline_id`.
- **Ca thiếu:** approvals lỗi thì hàng đủ khoá, `repo` có tên, kèm `loi` (`gl_cmd.py:102-104`, `:329-330`). Hàng rút gọn `repo: ""` chỉ có khi **chi tiết** lỗi.
- §5.8 cũng phải ghi: chạy lại `man/cho/tests/cho_duyet.py` sau AC-695 (review-lead dòng 239 có ghi, PRD không).

**N6. §8 chưa ghi rõ các đề xuất Git đã bỏ.**
- Ba đề xuất ở XÉT đầu không còn trong PRD và không có ở §8 hay Q1-10:
  - AC-a: Refresh vẽ Open khi opened về;
  - AC-d: `cu_toi_da` 1800 s;
  - AC-e: làm mới nền sau ghi.
- AC-a không phải «hiện bản cũ»: dữ liệu vẫn tươi, chỉ vẽ sớm. Nhưng nó cũng không giảm thời gian gọi.
- **Đề nghị:** ghi vào §8 kèm lý do, để lần sau không bị đề xuất lại.

## NHỎ
1. **AC-695, danh sách tệp còn thiếu:**
   - `gl_cmd.py:106` (`row` thêm `pipeline_id`);
   - `gl_cmd.py:461-462` (`main` truyền `pl`);
   - `nguon/gitlab/client.py:94-96` (`mr_detail` nhận `pl`);
   - `man/git/tests/gia_gitlab.py:83` (`headPipeline` thêm `id` dạng gid);
   - `man/git/tests/mau_mr.cjs` (review C7).
2. **AC-694:**
   - `current_mr` (`mr.py:298-304`) có **3** câu, không phải 4. Câu thứ 4 (403) nằm ở `write_error` `mr.py:308-312`.
   - `mr_dong.py` chỉ dài 40 dòng: các ca ở `:17-38`, gồm ok, 403, đã đóng, 404. Ca 5xx chưa có, phải thêm.
3. **AC-694, E-G4 «khoá `mr` khi đã đóng giữ»:** khoá giữ, nhưng giá trị `nguoi_duyet`, `can`, `duoc` thành rỗng, vì không đọc approvals. Trang không đọc (`git.js:406-408`). Nên ghi một dòng để golden không đòi y giá trị.
4. **AC-693, docstring `client.py:2`:**
   - Nếu AC-693 vào trước AC-697 thì câu mới sai. Nên sửa docstring ở AC vào sau, hoặc gộp vào việc dọn.
   - Câu đúng: `mr_list` còn do `/mr` 1.22 của Git (`man/git/cau/__init__.py:33`) và `tests/pham_vi.py` dùng.
   - Cùng việc dọn: `nguon/gitlab/__init__.py:1`; `man/git/README.md:7,9` còn ghi `unapprove`, `mr-bo-duyet`, e2e có approve.
5. **AC-713:** danh sách miễn trừ phải có `nguon/gitlab/gl_cmd.py` (`ThreadPoolExecutor` ở `:250,312,389`, chạy trong tiến trình con, theo D-130). Nếu không, test đỏ trên mã đúng.
6. **AC-694, `mr-mot --dong 7 3` trên mã hiện tại:** rơi vào `gl_cmd.py:459-460`, `int("--dong")` ném ValueError. Lỗi này không bị bắt ở `:481`, nên ra traceback. PRD đã ghi «sửa thứ tự rẽ nhánh». Nên thêm falsifier: `mr-mot --dong` thiếu tham số mà không ra `JIG_LOI tu_choi 400`.
7. **E-G6, `pl` âm:** `_num` (`__init__.py:18-22`) trả 0 chỉ khi gặp ValueError. Số âm vẫn lọt qua, nên phải chặn `pl ≤ 0` ở `gl_cmd`, không trông vào `_num`.
8. **AC-695, ghi trong plan (không cần ở PRD):** helper mới trong `git.js` mà render dùng lúc nạp thì phải là `function`, không `const` (bẫy TDZ, bay.md:3).
9. **§5.9:** dòng git có 10 mã nguồn mà 9 đích (E-G13 và E-G14 chung một «bỏ»). Đúng, nhưng nên tách ra cho dễ đọc. Ý «Sửa E-G4 (fork)» của v2 nay là E-G9: thêm vào bảng.

## 1. Đối chiếu tệp:dòng của PRD với mã
| PRD dẫn | Mã | Kết luận |
|---|---|---|
| `gl_cmd.py:262-272`, không đụng `:317` | `ds` ở `:262-263`, `one_row` ở `:267-272`; `:317` là nhánh discussions khi `check=False` | Đúng |
| `client.py:2` | docstring «Waiting dùng hàm này» | Đúng (xem NHỎ 4) |
| `jig_mr.py:94` (MARK) | — | Không đọc lại; v2 đã kiểm |
| `mr.py:295-327`, `:298-304`, `:315-327` | `current_mr` `:295-305`, `close_mr` `:315-327` | Đúng (3 câu, NHỎ 2) |
| `gl_cmd.py:456-460` | rẽ nhánh `mr-mot` | Đúng |
| `mr_dong.py:17-44` | tệp dài 40 dòng; ca ở `:17-38` | Lệch (NHỎ 2) |
| `gl_cmd.py:123`, `:170-171`, `:389-397` | `GQL`, `st`/`ct`, pool 4 và jobs | Đúng; thiếu `:106`, `:461-462` |
| `mr.py:285-292`, `__init__.py:42` | `mr_detail`, route `/git/mr/xem` | Đúng |
| `git.js:39-45`, `:484` | `toMr`, URL ngăn kéo | Đúng |
| `cho/cau/mr.py:29`, `cho_duyet.py:538` (E-G5) | Close Waiting gọi `gl.mr_row`; test giả nó | Đúng |
| D-126 «GitLab danh sách 8 + 2» | `POOL=8`, `GQL_POOL=2` (`:36,207`) | Đúng |

## 2. Falsifier trên mã hiện tại
«Đỏ» = AC chưa làm (đúng là phải đỏ). «Canh» = đang xanh, sau AC phải giữ xanh.

| AC | Falsifier | Mã hiện tại |
|---|---|---|
| 693 | > 13 lời gọi hoặc > 1,0 s (60 MR, 50 có count 0) | **Đỏ**: 63 lời gọi, 1,50 s. Sau AC dự kiến ≈ 0,6 s, đủ xa ngưỡng |
| 693 | MARK mất env; thread mất badge; thiếu trường bị bỏ đọc hoặc > 65 | Canh (63 ≤ 65) |
| 693 | bỏ đọc mà `row()` vẫn tự gọi | Chưa áp dụng (hôm nay không bỏ MR nào) |
| 693 | `mr-mot --kiem` > 2 GET hoặc không gối nhau | Canh (`:316-317`) |
| 694 | > 2 lời gọi hoặc > 0,6 s | **Đỏ**: 4 lời gọi, 0,86 s. Phần 0,6 s sẽ đỏ giả sau khi làm đúng (N1) |
| 694 | câu `current_mr`, ca `mr_dong.py`, 5xx không PUT | Canh (ca 5xx phải thêm) |
| 695 | `|t0_jobs − t0_chi_tiết| ≥ GL_TRE/2` hoặc ≠ 5 lời gọi | **Đỏ**: jobs gửi sau khi chi tiết về (`:394-397`) |
| 695 | `pl` sai mà hiện job; thiếu `pl` mà lỗi | Canh (hôm nay `pl` bị bỏ qua) |
| 695 | `git_midnight.test.cjs` khẳng định `pl=` | **Đỏ** (chưa có) |
| 695 | e2e đỏ | **Đỏ sẵn vì lượt Approve** (C2): falsifier vô hiệu |

## 3. Trí nhớ jig-svc-git so với PRD v3
| Nguồn | Điều đã ghi | PRD nói gì | Đã xử lý? | Đề nghị |
|---|---|---|---|---|
| bay.md:3 | TDZ: helper render dùng phải là `function` | không nhắc | Không cần ở PRD | Ghi vào plan AC-695 (NHỎ 8) |
| bay.md:4 | `mr_detail` chép bản đệm trước khi sửa | AC-695 chỉ thêm `pl` | Không chạm | — |
| bay.md:5-6 | không sed tệp chung để thử falsifier | — | Cách làm | — |
| bay.md:7 | GraphQL complexity 250, `GQL_PROJ=6`, chia đôi | E-G7 | Đã xử lý | — |
| bay.md:8 | `phien.giu` chỉ thay `J.http` khi có `_OPENER`; skill giả vẫn đi `GitLab.get` giả | t0 đo qua KY_GIA | Đã xử lý (t0 có sẵn ở `gia_gitlab.py:57`) | — |
| bay.md:9 | urllib để nguyên TimeoutError | — | Không chạm | — |
| bay.md:10 | `mr_rows` cho Close đổi câu | AC-694 không dùng `mr_rows` | Đã xử lý | — |
| bay.md:11 | bỏ đọc phải mang `pre["discussions"]=[]` | E-G2 | Đã xử lý | — |
| bay.md:12 | pool 4 → 5; gid và số | AC-695 «Việc», E-G8 | Đã xử lý; §5.9 ánh xạ sai | N4 |
| hop-dong.md:3 | ngăn kéo đệm 60 s; `drop_pages` xoá cả đệm ngăn kéo (`drop_details`) | AC-697 dùng `drop_pages`; AC-712 không biết `drop_details` | **Bỏ sót** | C1 |
| hop-dong.md:4 | Waiting có đệm riêng, GitLab bị đọc 2 lần | §8: Git ghi không báo Waiting | Đã xử lý (ngoài phạm vi) | — |
| hop-dong.md:5 | `gl.mr_row` giữ nghĩa | E-G5 | Đã xử lý | — |
| hop-dong.md:6 | `status_table` của AC-696, `JIG_KIEM_LAI` | AC-696 bỏ (§8) | Đã xử lý | — |
| MEMORY.md:18 | AC-697 Merge Waiting thiếu `drop_pages` | AC-697 | Đã xử lý | — |
| MEMORY.md:24,34 | số đo thật: ~0,4 s/lời gọi; merged 1,4–2,1 s | §4.8, AC-711 | Đã xử lý | — |
| MEMORY.md:27 | `moMuc` dùng bản đệm (có thể cũ ≤ 300 s) | E-G6 | Đã xử lý | — |
| MEMORY.md:30 | lỗ Approve ở Waiting | Approve đã gỡ | Hết hiệu lực | Xoá khỏi não |
| MEMORY.md:33 | `doc_gop` để chẩn đoán | — | Có thể dùng cho E-G1 | N3 (a) |
| MEMORY.md:36, thu.md:7 | token không lấy được qua ssh; chẩn đoán qua cầu | E-G1 «đo trên Mac» | **Thiếu cách** | N3 |
| MEMORY.md:37 | gỡ Approve 2.4.2 (AC-686) | PRD không còn Approve MR | PRD đúng; e2e chưa theo | C2 |
| nhat-ky.md:2 | 63 lời gọi, 1,50 s | AC-693 «Trước» | Đúng | — |
| nhat-ky.md:3 | Close 0,86 s; Refresh chờ đủ 3 state | AC-694 «Trước»; Refresh không có | Một phần | N1; N6 (AC-a) |
| thu.md:5 | e2e Mac dùng chung thư mục, kiểm `ps` | — | Cách làm | — |
| thu.md:6 | GL_TRE 0,4, ngưỡng 4× | D-124 dùng 0,15 | Không trái | — |

## 4. Chủ khác, lõi, stack
- **jig-svc-loi:** C1. AC-712 thêm hàm bỏ đệm theo tiền tố có thế hệ; AC-713 kiểm việc ghi `runner.memory`.
- **jig-svc-cho:** chạy lại `cho_duyet.py` sau AC-695 (N5).
- **Lead:** giao ba tệp e2e Git mồ côi (C2).
- **Stack:** không cần gì ngoài stdlib.
