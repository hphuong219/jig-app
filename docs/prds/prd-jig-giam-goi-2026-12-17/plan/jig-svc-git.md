# Plan — jig-svc-git (màn Git), PRD giảm gọi v3.2, 2026-12-17

Nhánh release/2.4.4 (dbd6f7c). `nguon/gitlab`, `man/git`, ba tệp e2e Git không đổi từ ce2467a, nên số dòng dưới đây đúng với mã hiện tại.
AC của Git: AC-717, AC-694, AC-693, AC-695, AC-716. Không cần thứ gì ngoài `docs/stack.md` (chỉ stdlib Python, JS thuần, bash).

## 0. Thứ tự và phụ thuộc
1. **AC-717** trước tiên: e2e Git phải xanh trên Mac ở mã hiện tại, rồi mới dùng làm falsifier cho AC-695.
2. **AC-694**, rồi **AC-693**: cùng `gl_cmd.py` và `client.py`, làm nối tiếp, không song song.
3. **AC-695** sau AC-717 và AC-693 (cùng vùng `gl_cmd.py`, cùng `gl_lenh.py`).
4. **AC-716** sau khi lõi **AC-712** đã commit (`runner.delete_buffer(prefix, starts=True)`).

Tệp chung:
- `nguon/gitlab/client.py`: Git sửa ở AC-693 (docstring), AC-694 (hàm mới), AC-695 (`mr_detail` nhận `pl`), AC-716 (`drop_details`). Waiting AC-697 chỉ **gọi** (`mr_rows(check=True)`, `drop_pages`), không sửa. Nếu Waiting phải sửa thì xếp tuần tự và dùng `git add -p`.
- `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (của lead): AC-695 sửa đúng dòng 42 (pool `mr_view`).
- `.shield/units.toml`: mỗi AC một mục (§6).

## 1. AC-717 (S): e2e Git bỏ lượt Approve
**Tệp:dòng**
- `tests/e2e_git_midnight_wk.sh:5-8` (chú thích «Năm lượt», lượt 2 Approve), `:94-103` (lượt 2 và kiểm AC-280): xoá. Đánh lại số lượt (đọc, Merge, Close, Tags).
- `tests/e2e_git_midnight_wk.sh:23-48` (đồ giả): MR 1 hiện chỉ merge được vì lượt 2 đã approve (`need: 1`, `duyet` không có `"1"`). Bỏ lượt 2 mà không sửa thì lượt Merge đỏ («It still needs approval.»). Thêm `"1": ["thutt"]` vào `duyet` (`:45`).
- `tests/e2e_git_midnight_wk.js`:
  - `doc()` `:36` (đếm bộ lọc còn `me: '5'`; trang chỉ còn `open, mine, merged, closed` ở `git.js:79-84`), `:38-42` (D-05 nút Approve khoá, badge Yours): bỏ hay đổi theo test node «AC-686 FR-187 bỏ Approve» (`git_midnight.test.cjs:135`): hàng chỉ có Merge và Close.
  - `keo()` `:62` («Approved by Nobody yet» thành «Thu Tran» vì đồ giả mới), `:65` (bỏ nút Approve; Merge của MR 1 nay mở).
  - `bamKhoa5`, `khoa5`, `keo5` `:70-80`: bỏ phần Approve; giữ khẳng định tiêu đề HTML của ngăn kéo MR 5.
  - Khối lượt 2 (`hopApprove`, `daApprove`, `hopBo`, `daBo`, `thanh`, khoảng `:82-112`): xoá. Câu thanh chọn nhiều hiện nay là «N selected · X ready to merge · Y to close» (`git.js:317`); nếu muốn giữ một kiểm thanh chọn thì kiểm câu này ở lượt Merge.
  - Thêm một khẳng định ở lượt đọc: không có phần tử `[data-act=approve]`, `[data-act=unapprove]`, `[data-b=approve]`, `[data-d=approve]` (mã AC-717).
- `tests/e2e_git_midnight_gia.py:4-5` (chú thích), `:200-210` (nhánh ghi `approve`, `unapprove`): xoá, để một POST approve lạc vào thì GitLab giả trả 404 và ghi vào `ghi.jsonl`, lượt đọc kiểm «không ghi gì» sẽ đỏ.
- `man/git/README.md:5,7,8,10` (vẫn ghi Needs my approval, Approve, `mr-bo-duyet`, `mr_duyet.py`, e2e có approve): sửa câu E2E và danh sách test trong cùng commit (tệp của Git).

**Test đơn vị:** không có test đơn vị mới. Kiểm tại chỗ trên .203: `bash -n tests/e2e_git_midnight_wk.sh`, `node --check tests/e2e_git_midnight_wk.js`, `python3 -m py_compile tests/e2e_git_midnight_gia.py`. Không cần dòng `pham-vi.md`, không cần khai make check (e2e chỉ chạy trên Mac).

**E2e (Mac, Authority chạy, không PROD):** `env CONG=8632 RA=<ảnh> /bin/bash tests/e2e_thu.sh tests/e2e_git_midnight_wk.sh`, qua `python3 .sas-jig/shield/mac.py e2e tests/e2e_git_midnight_wk.sh`. Trước khi chạy kiểm `ps` trên Mac xem có e2e khác đang chạy không (thư mục `~/cfm-devops-console` dùng chung).
**Falsifier:** e2e đỏ ở mã hiện tại sau khi sửa; còn dòng AC-280; trang còn phần tử approve mà không HONG.
**Phụ thuộc:** không. **Cỡ:** S. **Stack:** không.

## 2. AC-694 (S): Close chỉ đọc chi tiết MR
**Tệp:dòng**
- `nguon/gitlab/gl_cmd.py:456-460`: thêm nhánh trước `:459`: `cmd == "mr-mot" and a[1:2] == ["--dong"]`. Đủ 2 số thì in `{"mr": row(gl, ct, "", ct, {"approvals": {}}, threads=False)}` với `ct = one(gl, pid, iid)`. Thiếu hay sai tham số thì `JIG_LOI tu_choi 400`, thoát 2 (hôm nay `int("--dong")` ra traceback, NHỎ 6). Hàm mới `mr_close_row(pid, iid)` cạnh `mr_one` (`:295-298`).
- `nguon/gitlab/client.py:79-81`: thêm `mr_close_row(pid, iid)` gọi `_read("mr-mot", "--dong", pid, iid, limit=60)`. `mr_row` giữ nguyên (Close ở Waiting `man/cho/cau/mr.py:29`, giả ở `cho_duyet.py:538`; E-G5). Thêm tên hàm vào docstring `:8`.
- `man/git/cau/mr.py:295-305`: `current_mr` nhận tham số chọn hàm đọc; `close_mr` (`:318`) dùng `gl.mr_close_row`. `merge_mr` vẫn qua `mr_rows` như cũ (không đổi). Ba câu của `current_mr` (`:300,301,304`) và câu 403 của `write_error` (`:308-312`) giữ nguyên (NHỎ 2).
- E-G4: khoá `mr` của câu «no longer open» vẫn có, nhưng `nguoi_duyet`, `can`, `duoc` rỗng vì không đọc approvals. Trang không đọc các khoá đó (`git.js:406-408`), nên golden không đòi y giá trị.

**Test đơn vị (cổng ở `man/git/tests/mr_dong.py`, đã có trong `man/git/tests/TESTS`, không cần khai thêm):**
- ca ok `:18-20`: thêm đúng 1 GET (`projects/5/merge_requests/1`) và 1 PUT trong `loi_goi(T)`, không `/approvals`, không `/discussions`;
- ca mới 5xx: chi tiết trả 500 thì câu kết thúc bằng «Nothing was closed.» và `ghi(T) == []`;
- ca 403, đã đóng, 404 (`:26-38`) giữ nguyên;
- trong `man/git/tests/gl_lenh.py` gần `:311-318`: `mr-mot --dong 5 1` cho khuôn `{mr: hàng}` với 1 GET; `mr-mot --dong` thiếu tham số ra `JIG_LOI tu_choi 400`;
- `do_toc.py`: thêm ca `close` (chỉ đo thời gian, ghi `do.md`).

**pham-vi.md:** không (không thêm luồng hay biến module). **E2e:** lượt Close của e2e Git (AC-717) chạy lại ở đợt Mac. **Phụ thuộc:** không. **Cỡ:** S. **Stack:** không.

## 3. AC-693 (S): bỏ đọc discussions của MR không có bình luận
**Tệp:dòng**
- `nguon/gitlab/gl_cmd.py:262-263`: chỉ `submit` discussions cho MR mở mà `user_notes_count` **không** là số nguyên 0. Phép so: `type(c) is int and c == 0`, để không bắt `False`, `None` hay khoá thiếu. MR thiếu trường thì đọc như cũ.
- `:267-272` (`one_row`): MR bị bỏ đọc thì `pre = {**(pre or {}), "discussions": []}`. Không truyền thì `row` (`:88-93`, `got`) tự gọi `gl.get` tuần tự (E-G2).
- `:280` (`doc_gop`): thêm khoá `bo_ds` = số MR bỏ đọc. Chỉ thêm khoá, trang không đọc.
- Không đụng `:317` (`mr_rows`, không `--kiem`) và nhánh `--kiem`.
- `nguon/gitlab/client.py:2` (docstring `mr_list`): sửa ở AC nào vào **sau** trong hai AC-693 và AC-697 (NHỎ 4). Câu đúng sau AC-697: `mr_list` còn do route `/mr` 1.22 của Git (`man/git/cau/__init__.py:33`) và `tests/pham_vi.py` dùng. Nếu AC-697 vào sau thì Waiting báo, Git sửa một dòng trong commit nhỏ mang mã AC-697.

**Test đơn vị (`man/git/tests/gl_lenh.py`, gần khối AC-505 `:131-160`):**
- `bang_mo` thêm tham số đặt `user_notes_count`: 0 cho 50 MR không có `NOTE_DS`, > 0 cho 10 MR có `NOTE_DS` (`i % 4 == 1` hiện ra 15 MR, nên chỉnh lại để còn đúng 10);
- cổng: `mr-ds opened` 60 MR, ≤ 13 lời gọi, đúng 10 GET discussions, `doc_gop.bo_ds == 50`;
- golden: hàng (`thread`, `env`, mọi trường) bằng hàng của cùng bảng khi bỏ trường `user_notes_count`;
- ca MARK: MR có note MARK vẫn có `env`; MR có thread chưa xong vẫn có `thread > 0`;
- ca thiếu trường: bảng `B60` hiện tại (`:151`) vẫn đọc 60 discussions, ≤ 65 lời gọi (đang xanh, giữ);
- ca `user_notes_count` là `"0"` (chuỗi) hay `False`: vẫn đọc;
- `mr-mot --kiem` ≤ 2 GET và gối nhau (`:331`, đang xanh, giữ);
- `man/git/tests/do_toc.py`: thêm ca `open-bo` (60 MR, 50 count 0) để ghi thời gian vào `do.md`; ca `open` cũ giữ.

**pham-vi.md:** không (không thêm pool; dòng 39 vẫn đúng). **E2e:** không cần e2e mới.
**Việc Authority thử thật (E-G1, chặn phát hành AC-693):** trên Mac, với bản cũ rồi bản mới, cùng dữ liệu: `curl /git/mr/ds?state=opened&moi=1`, so `thread`, `env` từng MR, đọc `doc_gop.bo_ds`; kèm `/git/mr/xem` cho các MR có count 0; ghi phiên bản GitLab (`GET version`). Script đo do Git viết (theo `thu.md`: lấy ws/project từ `/workspace`, gửi `X-Jig-Project`, `X-Jig-Workspace`).
**Phụ thuộc:** sau AC-694 (cùng tệp). **Cỡ:** S. **Stack:** không.

## 4. AC-695 (M): ngăn kéo đọc một vòng
**Tệp:dòng**
- `nguon/gitlab/gl_cmd.py:123`: `headPipeline {{ id status }}`.
- `:170-171`: `head_pipeline` của GraphQL thêm `id` đã tách số. Helper mới `pl_id(v)`: nhận số, chuỗi số, `gid://gitlab/Ci::Pipeline/123`; ≤ 0 hay không phải số thì `None` (E-G8). Không trông vào `_num` của route, vì số âm vẫn lọt qua (NHỎ 7).
- `:106` (`row`): thêm khoá `pipeline_id = pl_id((ct.get("head_pipeline") or {}).get("id"))`. Hàng của `mr-ds`, `mr-mot`, `mr_rows` đều có khoá này, nên AC-505 golden (GraphQL = REST, `gl_lenh.py:159`) phải giữ xanh.
- `:376-418` (`mr_view(pid, iid, pl=0)`): pool `ThreadPoolExecutor(5)` (`:389`). Nếu `pl > 0` thì gửi `…/pipelines/{pl}/jobs` ở vòng 1 cùng 4 việc kia. Khi có chi tiết:
  - `head_pipeline.id == pl`: dùng kết quả vòng 1;
  - khác: bỏ kết quả `pl`, kể cả lỗi (lỗi đó không thành `loi_phan.chang`), rồi đọc jobs đúng id ở vòng 2 như cũ (`:397`);
  - chi tiết không có head pipeline: không hiện job, `pipeline_url` rỗng (E-G6).
  MR ngoài Project vẫn báo 404, phần đọc song song bị bỏ (`:379`).
- `:461-462` (`main`): `mr-xem <pid> <iid> [pl]`; `pl` không phải số thì 0.
- `nguon/gitlab/client.py:94-96`: `mr_detail(pid, iid, new=False, pl=0)` truyền `pl`. Khoá đệm giữ `mr-xem-<pid>-<iid>`, không gồm `pl`: kết quả không phụ thuộc `pl` (đúng nhờ phép so head pipeline), nên request đến sau mang `pl` khác gộp vào lượt đang chạy vẫn đúng.
- `man/git/cau/mr.py:285-287`: `mr_detail(pid, iid, pl=0)`; vẫn chép bản đệm trước khi sửa (bẫy AC-347).
- `man/git/cau/__init__.py:42`: route truyền `_num(q, "pl")`.
- `man/git/trang/git.js:39-45` (`toMr`): thêm `pl: r.pipeline_id || 0`. `:484`: thêm `&pl=` khi `m.pl > 0`. Helper mới mà render dùng lúc nạp phải là `function`, không `const` (bẫy TDZ, bay.md).
- `man/git/tests/gia_gitlab.py:83`: `headPipeline` thêm `id` dạng gid; `mr()` `:130` có `head_pipeline.id` dạng số để REST và GraphQL cùng có id.
- `man/git/tests/mau_mr.cjs`: MR mẫu có `pipeline_id` (một MR có id, một MR `null`).
- `tests/e2e_git_midnight_gia.py:184`: `headPipeline.id = gid://gitlab/Ci::Pipeline/{iid*10}`, khớp REST `:93`. Lệch thì e2e luôn đi nhánh 2 vòng của E-G6.
- `tests/e2e_git_midnight_wk.js`: bọc `window.fetch` ở đầu tệp (nạp ở atDocumentStart) để ghi URL; lượt đọc khẳng định request `/git/mr/xem` của MR 1 có `pl=10` và chặng vẫn hiện (mã AC-695).

**Test đơn vị:**
- `man/git/tests/gl_lenh.py` (cổng theo `t0` của `gia_gitlab.py:57`): GL_TRE 0,4. Có `pl` đúng thì đúng 5 lời gọi và `|t0_jobs − t0_chi_tiết| < 0,2`. `pl` cũ hay của MR khác thì job đọc theo id của chi tiết, không hiện job của `pl`. `pl` của project khác trả 404 thì không có `loi_phan.chang`. Thiếu `pl` thì như cũ, không lỗi. `pl ≤ 0` và `pl` chữ coi như thiếu. Chi tiết không pipeline mà có `pl` thì `chang == []`, `pipeline_url == ""`. `pl_id` cho gid, số, chuỗi số, chuỗi hỏng. Hàng `mr-ds` (GraphQL và REST) có `pipeline_id` bằng nhau.
- `man/git/tests/mr_nhan.py:71`: kiểm cũ «5 lời gọi … thành 2 lượt» chạy không `pl` nên vẫn đúng. Thêm ca có `pl` qua cầu: một lượt, `< 2 × TRE`.
- `man/git/tests/git_midnight.test.cjs`: test mới mang mã AC-695: request `/git/mr/xem` có `pl=` khi hàng có `pipeline_id`, không có khi `null`.
- Chạy lại (E-0.12): `man/cho/tests/cho_duyet.py` (hàng `mr_rows` thêm `pipeline_id`), `man/git/tests/mr_gop.py`, `tag.py`.
- `do_toc.py`: thêm ca `xem` (ngăn kéo có `pl`) để ghi thời gian vào `do.md`.
- Mọi tệp trên đã có trong `man/git/tests/TESTS`, không cần khai thêm ở Makefile.

**pham-vi.md (dòng 42, lead cho phép sửa đúng dòng này):** «pool 5 luồng … chi tiết, approvals, tệp đổi, discussions và job theo `pl` (nếu có) song song; job đọc lại ở vòng 2 khi `pl` không khớp head pipeline».
**E2e (Mac, sau AC-717):** `tests/e2e_git_midnight_wk.sh` xanh, có dòng ok AC-695.
**Việc Authority thử thật:** E-G7 (complexity GraphQL tăng vì thêm `id`): Merged và Closed `moi=1` trên GitLab thật, `doc_gop.loi` rỗng, `doc_gop.mr` như trước.
**Phụ thuộc:** AC-717 (e2e), AC-693 (cùng tệp). **Cỡ:** M. **Stack:** không.

## 5. AC-716 (S): ngăn kéo Git không ghi lại bản cũ sau ghi
**Tệp:dòng**
- `nguon/gitlab/client.py:99-103`: thân `drop_details` thành `runner.delete_buffer(DETAIL, starts=True)`. Bỏ vòng `runner.memory.pop`: đây là chỗ duy nhất trong mã chạy thật ngoài `cau/runner.py` pop thẳng `runner.memory`. Lõi tự gắn tiền tố Project qua `counter_lock`. Chữ ký đúng lấy theo commit AC-712; nếu lõi đặt tên khác thì theo lõi.
- `drop_pages` (`:106-111`) không đổi.

**Test đơn vị (`man/git/tests/mr_nhan.py`, sau khối AC-347 `:90`; cầu chạy trong tiến trình test, `gia_gitlab.py:146`):**
- GL_TRE khoảng 0,3. Luồng A gọi `/git/mr/xem` của MR 1. Sau 0,1 s gọi thẳng `gl.drop_pages()`, rồi đổi tiêu đề MR 1 trong GitLab giả. Chờ A xong, gọi lại `/git/mr/xem`: phải có lời gọi GitLab mới và tiêu đề mới. Đỏ trên mã có AC-712 mà chưa có AC-716, xanh sau AC-716.
- Kiểm tĩnh: `client.py` không còn `runner.memory` (AC-713 cũng bắt).

**pham-vi.md:** không (không thêm biến module). **E2e:** không cần. **Phụ thuộc:** lõi AC-712 đã commit. **Cỡ:** S. **Stack:** không.

## 6. Đề xuất cho `.shield/units.toml`
```
[[unit]] id = "AC-717"  chu = "jig-svc-git"  scope = ["tests/e2e_git_midnight_wk.sh", "tests/e2e_git_midnight_wk.js", "tests/e2e_git_midnight_gia.py", "man/git/README.md"]  needs = ["machine"]  receipt_cmd = "python3 .sas-jig/shield/mac.py e2e tests/e2e_git_midnight_wk.sh"
[[unit]] id = "AC-694"  chu = "jig-svc-git"  scope = ["nguon/gitlab/**", "man/git/cau/**", "man/git/tests/**"]  receipt_cmd = "python3 tools/bien_lai.py AC-694 man/git/tests/mr_dong.py man/git/tests/gl_lenh.py"
[[unit]] id = "AC-693"  chu = "jig-svc-git"  scope = ["nguon/gitlab/**", "man/git/tests/**"]  receipt_cmd = "python3 tools/bien_lai.py AC-693 man/git/tests/gl_lenh.py"
[[unit]] id = "AC-695"  chu = "jig-svc-git"  scope = ["nguon/gitlab/**", "man/git/**", "tests/e2e_git_midnight_gia.py", "tests/e2e_git_midnight_wk.js", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]  after = ["AC-717", "AC-693"]  receipt_cmd = "python3 tools/bien_lai.py AC-695 man/git/tests/gl_lenh.py man/git/tests/git_midnight.test.cjs && python3 man/cho/tests/cho_duyet.py"
[[unit]] id = "AC-716"  chu = "jig-svc-git"  scope = ["nguon/gitlab/client.py", "man/git/tests/mr_nhan.py"]  after = ["AC-712"]  receipt_cmd = "python3 tools/bien_lai.py AC-716 man/git/tests/mr_nhan.py"
```
Ghi chú: `bien_lai.py` chạy `.sh` bằng `/bin/bash` trần (thiếu `E2E_URL` của `e2e_thu.sh`), nên receipt của AC-717 đi qua `mac.py e2e`. Lead chọn dạng nào hợp `sj_dau.py`.

## 7. Việc Authority cần thử thật (Q-B), chỉ nonprod
| Mã | AC | Việc | Mong đợi |
|---|---|---|---|
| e2e Git | 717, rồi 695 | `mac.py e2e tests/e2e_git_midnight_wk.sh` | `XANH e2e_git_midnight_wk`, có dòng AC-717, AC-695 |
| E-G1 | 693 | So `/git/mr/ds?state=opened&moi=1` bản cũ và mới, `/git/mr/xem` các MR count 0, `GET version` | `thread`, `env` y nhau; `doc_gop.bo_ds` > 0 |
| E-G7 | 695 | Merged, Closed `moi=1` trên GitLab thật | `doc_gop.loi` rỗng; thời gian như trước (1,4–2,1 s merged) |
| đo | 693, 694, 695 | Thời gian thật mở bảng Open, Close, mở ngăn kéo | Ghi cặp trước và sau vào `do.md` |

## 8. Việc cho chủ khác hay lead (không chặn)
- Lead: `pham-vi.md:40,41,53` còn nhắc `mr_duyet.py`, `approve_many`, `mr-duyet`, `mr-bo-duyet` (đã gỡ ở 2.4.2). Dòng 41 nên xoá, dòng 40 và 53 bỏ tên đã gỡ, khi giao AC-695.
- Lõi (AC-713): miễn trừ `nguon/gitlab/gl_cmd.py` (pool trong tiến trình con, `:250,312,389`). PRD đã loại theo danh sách tệp con.
- Waiting: chạy lại `cho_duyet.py` sau AC-695 (receipt của AC-695 đã gồm).
- `tests/trang_thai.cjs` (đo 1:1) còn trạng thái `loc-me`, `duyet-nhieu` (README `:11`): chủ của tệp đó dọn, ngoài đợt này.
