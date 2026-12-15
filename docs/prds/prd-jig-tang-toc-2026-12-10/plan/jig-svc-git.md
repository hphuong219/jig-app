# Plan màn Git (jig-svc-git): AC-504, AC-505, AC-508, AC-519 — 2026-12-10

Mã đọc: worktree `jig-app-tang-toc-2` (7b71290). Nhóm 1 (`origin/perf/tang-toc-2026-12-08`) chỉ đổi `man/git/trang/git.js` và
`man/git/tests/git_midnight.test.cjs` (AC-455). Bốn AC dưới đây chỉ sửa phía cầu và tiến trình con, nên số dòng ở đây vẫn đúng sau khi rebase.
Nhánh bỏ phiên PROD không đụng `man/git`, `nguon/gitlab`, `cau/runner.py`.

Số đo trước, đo lại hôm nay trên .203 (GitLab giả `man/git/tests/gia_gitlab.py`, GL_TRE=0,15, 30 MR mở):
approve 1 = 65 lời gọi, 2,55 s; approve 20 = 141 lời gọi, 16,4 s; merge 1 = 62 lời gọi, 1,95 s; `mr-ds opened` n=60 = 182 lời gọi, 3,9 s.

Script đo (D-110): chép script tạm của XÉT vào **`man/git/tests/do_toc.py`** (tạo mới ở AC-504, các AC sau thêm ca).
Chạy bằng `python3 man/git/tests/do_toc.py [approve|merge|open|tags]`. Mỗi dòng in: ca, số lời gọi, giây, ngưỡng, ok/HONG; ra mã 1 nếu vượt ngưỡng.
Số trước và sau ghi vào `do.md` (AC-517).
Ngưỡng **số lời gọi** kiểm cả trong test receipt, vì nó tất định. Ngưỡng **giây** chỉ kiểm ở `do_toc.py`: .203 dùng chung nên thời gian chập chờn, và để trong receipt thì receipt đỏ oan.

---

## AC-504 (FR-272, M): Approve, Merge, Merge nhiều chỉ kiểm và đọc lại đúng các MR đã tick

### Sửa
- `nguon/gitlab/gl_cmd.py`
  - `:240-250` (`one`, `mr_one`): thêm `mr_rows(pairs, check)`, chạy pool `POOL` trong tiến trình con. Với mỗi MR:
    - đọc chi tiết, approvals và (khi `check` = False) discussions **song song**;
    - `in_project` kiểm sau khi có chi tiết. Đọc approvals trước đó chỉ là đọc, kết quả bị bỏ nếu MR ngoài Project, giống `mr_view`.
  - Kết quả mỗi MR là một trong ba:
    - hàng `row()` như cũ (khuôn không đổi);
    - **bỏ qua**, khi 404, ngoài Project, hoặc `state` ≠ `opened`;
    - hàng rút gọn `{pid, iid, repo:"", loi: mã}`, khi đọc chi tiết lỗi khác 404.
  - In `{"mr": [...], "loi_repo": {...}}`, tức đúng khuôn `k` mà `approve_one_mr` và `merge_one` (`man/git/cau/mr.py:34-60`, `:149-166`) đang đọc. Nhờ vậy các câu lỗi giữ nguyên mà không phải viết lại phần kiểm.
  - `:96-109` (`row`): `pre` đã nhận approvals và discussions, nên dùng lại. Kiểm trước (`check`) thì không đọc discussions.
  - `:370-371`, `main`: `mr-mot` nhận thêm dạng `mr-mot [--kiem] pid:iid …`. Dạng cũ `mr-mot pid iid` giữ nguyên khuôn, vì `current_mr`, `unapprove_mr`, `close_mr` (`mr.py:338-386`) vẫn dùng nó.
- `nguon/gitlab/client.py:78-80`: thêm `mr_rows(pairs, check=True)`, gọi `_read("mr-mot", "--kiem"?, "p:i"…)`. Docstring đầu tệp (`:1-8`) sửa theo.
- `man/git/cau/mr.py`
  - `:71`, `:103`, `:130`: `gl.mr_list(True)` → `gl.mr_rows(<các cặp đã tick>)`.
  - `:76-79`: đọc lại bằng **một** lời gọi `gl.mr_rows(ok, check=False)` cho mọi MR approve ok, thay cho vòng `gl.mr_row`.
  - `read_error` (`:29-31`) giữ nguyên cho lỗi cả tiến trình (token hỏng, hết giờ).
- Không sửa `gl.mr_list` (`client.py:29-40`): Waiting (`man/cho/cau/mr.py:60,72`) và route 1.22 `GET /mr` (`man/git/cau/__init__.py:33`) vẫn dùng nó.
  Sau khi ghi, `gl.drop_pages()` vẫn xoá đệm `mr` của Waiting như cũ.
- Merge giữ nguyên như cũ: gửi lần lượt và dừng ở MR hỏng đầu tiên (`mr.py:137-146`); lệnh ghi `mr-gop`/`accept_mr` không đổi; không đọc lại sau merge.

### Đếm sau (ước)
| Ca | Kiểm trước | Ghi | Đọc lại | Tổng lời gọi | Thời gian |
|---|---|---|---|---|---|
| approve 1 | 2 | 1 | 3 | 6 | ≈ 1,0 s (ghi vẫn qua `jenkins_cfm mr-duyet`, ≈ 0,45 s/tiến trình) |
| merge 1 | 2 | 1 | — | 3 | ≈ 0,6 s |
| approve 20, ghi nối tiếp | 40 | 20 | 60 | 120 | ≈ 11 s |

### Test receipt (chứa chuỗi `AC-504`)
- `man/git/tests/mr_duyet.py`, thêm:
  - đếm lời gọi: approve 1 ≤ 7, approve 20 ≤ 125 (30 MR mở trong bảng giả);
  - kiểm trước không có GET `…/discussions`;
  - không có GET danh sách nhóm (`groups/g%2Fpay/merge_requests?…`) khi approve;
  - các ca lỗi, mỗi ca 0 lời gọi ghi:
    - MR đã merge giữa lúc xem và lúc bấm (chi tiết `state=merged`) → «This merge request is no longer open.»;
    - 404 hoặc `references.full` ngoài nhóm → câu như trên;
    - chi tiết 500 hoặc approvals 500 → «Jig could not read this merge request from GitLab, so nothing was approved.»;
    - `user` hỏng làm cả tiến trình lỗi (GitLab giả trả 401 cho mọi đường) → câu có «Nothing was approved.»;
  - lô 3 MR có 1 MR lỗi: 2 MR còn lại vẫn approve, kết quả theo thứ tự tick.
- `man/git/tests/mr_gop.py`, thêm:
  - merge 1 ≤ 4 lời gọi;
  - merge nhiều với MR thứ 2 nháp: dừng, MR 3 không gửi (ca cũ, giữ);
  - không có GET danh sách nhóm.
- `man/git/tests/gl_lenh.py`, thêm hợp đồng `mr-mot --kiem 5:1 5:2 5:99`:
  - khuôn ra đúng `{mr, loi_repo}`;
  - 5:99 (404) không có trong `mr`;
  - dạng cũ `mr-mot 5 1` vẫn đúng khuôn cũ;
  - đo song song: 3 MR ở GL_TRE 0,4 mất < 4 × 0,4 s.
- `man/git/tests/do_toc.py approve`, `merge`: ngưỡng approve 1 ≤ 1,2 s, approve 20 ≤ 12 s.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-504 man/git/tests/mr_duyet.py man/git/tests/mr_gop.py man/git/tests/gl_lenh.py`

### Test mồ côi bị đổi theo (phải sửa trong cùng đơn vị; lead xác nhận phiên LÀM được sửa)
Các test này giả `runner.run("mr-ds")` hoặc giả `jenkins_cfm mr-ds` cho đường approve/merge của Git, nên sẽ đỏ.
`chu.py ai` báo cả ba tệp là MỒ CÔI.
- `tests/cai_dat.py`, các đoạn:
  - `ac73` (`:390-420`);
  - lô approve (`:485-510`);
  - hết giờ (`:745-755`);
  - merge (`:1175-1240`).

  Cách sửa: thay giả `run("mr-ds")` bằng giả `gl.mr_rows`, qua `D.mr_rows`/`mr.gl`. Ca và điều kiện giữ nguyên.
- `tests/gop.py:51-56`, `:238-239` (AC-207, approve MR của `tool` gửi từ `pay`):
  - thêm `gia/gl.py` qua `CAU_GITLAB_PY`, trả `mr-mot` theo `JIG_DU_AN`;
  - điều kiện giữ: gửi ở `pay` thì «no longer open», ở `tool` thì đúng một `mr-duyet`.
- `tests/e2e_gop_kho.py:72-73` (merge !5 của Tooling, chạy qua `KHO=1 tests/e2e_gop_wk.sh`): chạy lại. Kho giả phải trả `GET projects/22/merge_requests/5`, có `references.full` trong nhóm của `tool`. Đỏ thì sửa kho giả.
- Không đụng `man/cho/tests/cho_duyet.py`: test này giả `mr.gl.mr_list` của Waiting, và hàm đó không đổi.

### e2e
Phiên khác chạy `tests/e2e_git_midnight_gia.py` (Mac, GitLab giả) và `make test-man MAN=git`. Phiên LÀM không viết e2e mới, vì khuôn JSON trang nhận không đổi.

### Phụ thuộc, thứ tự, cỡ
- Không phụ thuộc AC nào của PRD bỏ phiên PROD.
- Làm trước AC-519 (cùng `approved_mr`). Cùng tệp `gl_cmd.py` với AC-505, nên làm nối tiếp, không song song.
- Cỡ **M**.

### Đơn vị (`.shield/units.toml`)
```
id = "AC-504"; chu = "jig-svc-git"; fr = ["FR-272"]
scope = ["man/git/cau/**", "man/git/tests/**", "nguon/gitlab/**", "tests/cai_dat.py", "tests/gop.py", "tests/e2e_gop_kho.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-504 man/git/tests/mr_duyet.py man/git/tests/mr_gop.py man/git/tests/gl_lenh.py"
falsifier = "30 MR mở, GL_TRE 0,15 (.203): approve 1 > 7 lời gọi hoặc > 1,2 s; approve 20 > 125 lời gọi hoặc > 12 s; merge 1 > 4 lời gọi; MR đã merge/404/đọc 500 mà có lời gọi ghi hay câu khác bản cũ; mr_duyet.py, mr_gop.py đỏ"
```

### pham-vi.md (lead sửa)
Thêm dòng:
`| gl_cmd.mr_rows() (AC-504 FR-272: nguon/gitlab/gl_cmd.py) | Project | pool trong tiến trình con đọc các MR đã tick (chi tiết, approvals, discussions song song): cả tiến trình chỉ có một Project (JIG_DU_AN) | man/git/tests/gl_lenh.py, mr_duyet.py |`

### Stack
Không đổi.

---

## AC-519 (S, Q1-4a đã gật): Approve lô ở Git gửi song song tối đa 4, trong `gl_cmd`

### Sửa
- `nguon/gitlab/gl_cmd.py`
  - `:340-356` (`write`): tách phần gửi ra thành `_send(method, path, form)`, trả `(rc, out)` thay cho `print` + `sys.exit`. `write` gọi `_send` rồi in và thoát như cũ, để không đổi hợp đồng `mr-bo-duyet`, `mr-dong`, `mr-gop`.
  - Thêm lệnh `mr-duyet pid:iid:sha …`:
    - pool `ThreadPoolExecutor(4)`;
    - mỗi mục `POST projects/:pid/merge_requests/:iid/approve` kèm `sha`, như `jenkins_cfm.mr_approve` (`jenkins_cfm.py:441-454`); mã 3xx coi là không thành công;
    - in một dòng JSON `{"kq": {"pid:iid": [rc, out]}}`, thoát 0.
  - `J.GitLab()` lỗi trước khi gửi (thiếu token) thì thoát 1 như `write`. Cầu áp cùng một câu cho mọi mục.
  - Thêm `mr-duyet` vào docstring (`:9-11`).
- `nguon/gitlab/client.py`
  - `:24` `WRITES`: thêm `"mr-duyet"` (`owner.need_scope`).
  - Thêm `approve_many(items) -> dict[(pid, iid), (rc, out)]`, `limit=90`.
  - Hết giờ hoặc cả tiến trình lỗi: mọi mục nhận cùng `(rc, out)`. Hết giờ (rc 124) thì `classify(write=True)` cho câu «may have gone through», kèm `url`, như hôm nay.
- `man/git/cau/mr.py:34-60`: tách `approve_one_mr` làm hai phần.
  - `approve_check(k, pid, iid, sha) -> (m, lỗi)`: phần kiểm `:35-49`, không đổi câu.
  - `approve_result(m, iid, sha, rc, out)`: phần `:51-60`. Activity ghi ở đây, gọi theo **thứ tự tick** sau khi có đủ kết quả.
- `mr.py:75` (`approved_mr`): kiểm mọi mục, gửi một lần `gl.approve_many` cho các mục qua kiểm, rồi ghép kết quả theo thứ tự tick.
- `jenkins_cfm mr-duyet` giữ nguyên, vì Waiting (`man/cho`) dùng.
- Merge giữ nguyên lần lượt (Q1-4b).

### Đếm sau (ước)
- approve 20: 120 lời gọi, ≈ 3 s (kiểm 0,6 + ghi 0,9 + đọc lại 1,4).
- approve 1: ≈ 0,8 s.

### Test receipt (chứa chuỗi `AC-519`)
- `man/git/tests/gia_gitlab.py`, trong `http()` của `KY_GIA`: lệnh ghi cũng ngủ `GL_TRE`, để đo được song song.
  Chỉ test có đặt `GL_TRE` mới chậm đi; các test khác không đặt.
- `man/git/tests/mr_duyet.py`, thêm:
  - 8 MR ở GL_TRE 0,4: thời gian từ lời gọi ghi đầu tới lời gọi ghi cuối (nhật ký `HTTP_LOG` có thêm `t`) < 3 × 0,4 s, tức có song song;
  - không quá 4 lời gọi ghi chồng nhau;
  - kết quả `kq` và dòng Activity `approve-mr` theo đúng thứ tự tick;
  - MR thứ 3 trả 409 → câu «New commits arrived…», các MR khác ok;
  - lệnh `mr-duyet` không có header Project → cầu từ chối (`need_scope`);
  - không còn tiến trình `jenkins_cfm` `mr-duyet`. Kiểm bằng `CAU_JENKINS_PY` giả: ghi nhật ký và đỏ nếu bị gọi.
- `man/git/tests/mr_gop.py`: merge nhiều 3 MR thì nhật ký ghi tuần tự (lời gọi sau bắt đầu sau khi lời gọi trước trả). Falsifier «Merge gửi song song».
- `man/git/tests/gl_lenh.py`: hợp đồng `mr-duyet 5:1:sha 5:2:sha`, gồm khuôn `kq`, 3xx là lỗi, 403 có `insufficient_scope` giữ nguyên chuỗi.
- `do_toc.py approve`: approve 20 ≤ 5 s.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-519 man/git/tests/mr_duyet.py man/git/tests/mr_gop.py man/git/tests/gl_lenh.py`

### Test mồ côi
`tests/cai_dat.py:745-755` (hết giờ khi approve MR) và `tests/gop.py:239` (đếm `mr-duyet` ở `jenkins_cfm` giả) đổi sang giả `gl.approve_many` / `gia/gl.py`. Điều kiện giữ nguyên.

### e2e
Như AC-504. Trên Mac, GitLab thật cần đo một lần approve 2–4 MR thật: GitLab không giới hạn 4 POST đồng thời của một token. Việc này cho phiên e2e, không chặn LÀM.

### Phụ thuộc, thứ tự, cỡ
- Sau AC-504.
- Độc lập với AC-518 (Waiting): khác tệp, khác đường ghi.
- Cỡ **S**.

### Đơn vị
```
id = "AC-519"; chu = "jig-svc-git"; fr = ["FR-272"]
scope = ["man/git/cau/**", "man/git/tests/**", "nguon/gitlab/**", "tests/cai_dat.py", "tests/gop.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-519 man/git/tests/mr_duyet.py man/git/tests/mr_gop.py man/git/tests/gl_lenh.py"
falsifier = "approve 20 (30 MR mở, GL_TRE 0,15) > 5 s; > 4 lời gọi ghi chồng nhau; kết quả/Activity khác thứ tự tick; Merge nhiều có hai PUT …/merge chồng nhau"
```

### pham-vi.md (lead sửa)
- Dòng `client.run()` (`pham-vi.md:45`): «lệnh ghi (mr-bo-duyet, mr-dong, mr-gop, **mr-duyet**) ngoài phạm vi thì dừng».
- Thêm dòng:
  `| gl_cmd mr-duyet (AC-519 FR-272: nguon/gitlab/gl_cmd.py) | Project | pool 4 luồng ghi trong tiến trình con, một Project (JIG_DU_AN); cầu kiểm mọi MR trước khi gửi, Activity ghi ở luồng chính theo thứ tự tick | man/git/tests/mr_duyet.py |`

### Stack
Không đổi.

---

## AC-505 (FR-272, S–M): Open qua lô GraphQL, discussions song song với GraphQL

### Sửa
- `nguon/gitlab/gl_cmd.py:217-226` (`mr_list`)
  - Bỏ `if state == "opened"` ở `:223`.
  - Với Open, chỉ đưa vào `batch` những MR mà danh sách báo `detailed_merge_status` **không** thuộc `{"checking", "unchecked", "preparing", "approvals_syncing"}`. Các MR còn lại không có khoá trong `ready`, nên `row()` đọc chi tiết và approvals REST như cũ.
  - `batch` chạy trên **pool riêng** `ThreadPoolExecutor(2)`, submit ngay khi danh sách về. Không dùng `tp`: `batch` gọi `tp.map` bên trong, và nếu `tp` đang đầy discussions thì GQL phải xếp hàng sau.
  - Cùng lúc đó submit discussions của mọi MR mở lên `tp`. Lỗi giữ lại là đối tượng `J.HttpError`, giống `mr_view` `take`.
  - Sau đó `row(gl, m, r, *_pre(...))`, với `pre` có cả `"approvals"` (từ batch) và `"discussions"`. `got()` ở `:84-89` đã ném lại `HttpError`, nên giữ được `loi_thread`.
- `:115-121` (`GQL`): không đổi trường. `canApprove`, `canMerge`, `approvedBy`, `approvalsRequired`, `headPipeline` đủ cho hàng Open. Các trường khác (`detailed_merge_status`, `has_conflicts`, `draft`, `squash`, `force_remove_source_branch`, `sha`) đã có trong item danh sách REST.
- `:192-194`, `:232`: docstring và `doc_gop` giữ nguyên; `doc_gop.mr` giờ đếm cả Open.
- Không sửa cầu (`man/git/cau`) và trang.

### Đếm sau (ước, n=60 một project)
- Lời gọi: danh sách 1 + `/user` 1 + GQL 1 + discussions 60 = **63** (ngưỡng ≤ 65).
- Thời gian: 0,13 + 0,15 + 60/8 × 0,15 ≈ **1,4–1,55 s** (ngưỡng 1,8 s).
- Rủi ro: còn sát ngưỡng. Nếu đo vượt 1,8 s thì báo lead, không tự nâng `POOL`, vì đổi tải lên GitLab thật.

### Test receipt (chứa chuỗi `AC-505`)
- `man/git/tests/gl_lenh.py`, thêm:
  - `mr-ds opened`, 60 MR: ≤ 65 lời gọi, có đúng 1 lời gọi `{"gql":…}`, không có GET `projects/5/merge_requests/<iid>` hay `/approvals`;
  - **so bảng**: chạy cùng bảng giả với `GL_GQL=0` (đường REST cũ) và với GQL; danh sách `mr` (bỏ `doc_gop`) phải bằng nhau từng trường;
  - **ca `checking`**: item danh sách có `detailed_merge_status: checking`, chi tiết có `mergeable` → hàng có `gop == "mergeable"`, và có GET chi tiết của đúng MR đó;
  - GQL không trả MR (iid thiếu trong nodes) → MR đó đọc REST, hàng đúng;
  - discussions 500 → hàng có `loi_thread`, không bịa `thread: 0`;
  - **song song**: GL_TRE 0,4, 8 MR, discussions bắt đầu trước khi GQL trả. Kiểm qua `t` trong `HTTP_LOG`: GET discussions đầu tiên có `t` < `t` lúc GQL xong.
- `do_toc.py open`: ≤ 1,8 s.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-505 man/git/tests/gl_lenh.py`

### e2e
Đo trên Mac GitLab thật (classforme) cho phiên e2e: `curl /git/mr/ds?state=opened&moi=1`, đọc `doc_gop.mr` (> 0) và so `duoc`, `quyen_gop`, `da_duyet` của từng MR với bản `GL_GQL`-tắt. Muốn tắt thì sửa nóng một tệp (ghi trong trí nhớ màn), hoặc so với ngăn kéo (`/git/mr/xem`, đọc REST). Việc này không chặn LÀM.

### Phụ thuộc, thứ tự, cỡ
- Không phụ thuộc AC nào.
- Cùng tệp với AC-504/519 (`gl_cmd.py`), nên làm sau AC-519 trong cùng làn Git.
- Cỡ **S–M**.

### Đơn vị
```
id = "AC-505"; chu = "jig-svc-git"; fr = ["FR-272"]
scope = ["nguon/gitlab/**", "man/git/tests/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-505 man/git/tests/gl_lenh.py"
falsifier = "mr-ds opened n=60 (GL_TRE 0,15) > 65 lời gọi hoặc > 1,8 s; bảng khác bản GL_GQL=0 trên cùng dữ liệu giả; MR danh sách báo checking mà gop không lấy từ chi tiết REST; gl_lenh.py đỏ"
```

### pham-vi.md (lead sửa)
Chỉ sửa chữ dòng `gl_cmd.mr_list()` (`pham-vi.md:35`): «pool trong tiến trình con…; **Open, Merged, Closed qua lô GraphQL (pool 2 riêng), discussions từng MR mở song song với GraphQL**».

### Stack
Không đổi.

---

## AC-508 (FR-272, S): `/tags` đệm 60 s theo (Project, repo) ở cầu

### Sửa
- `man/git/cau/mr.py:189-193` (`suggest_tag`): bọc trong `runner.memo(f"tags-{repo}", 60, fetch)`. Khoá có mã Project qua `counter_lock`, nên hai Project trùng tên repo không dùng chung bản đệm. Trong `fetch`:
  - rc ≠ 0 → `{"tag": [], **runner.classify(rc, out, "GitLab")}` (có `loi`; `_settle` không đệm). Hiện nay đoạn này bỏ qua rc, nên lỗi ra `{"tag": []}`.
  - rc = 0 → khuôn cũ `{"tag": [...]}`.
- `mr.py:283-288` (`run_tag`): sau vòng tạo tag, chạy `runner.delete_buffer(f"tags-{d['repo']}")` cho mọi repo có `rc == 0`. Repo lỗi cũng bỏ đệm, vì lỗi 400 «already exists» nghĩa là đệm đã cũ. Bước này nằm trong `try`, trước `return`.
- `/tag/ke-hoach` (`build_tag`, `tag-xem`) **không** đệm: đây là bước kiểm trước khi ghi.
- Không sửa `man/git/cau/__init__.py:34`; route giữ nguyên. Trang Jenkins (`man/jenkins/trang/jenkins.js:667-670`) không đệm và không sửa, theo PRD.

### Số đo
- Trước: hai GET `/tags?repo=svc` liên tiếp chạy 2 tiến trình con `tags`, mỗi lần ≈ 0,45 s + GitLab.
- Sau: lần đầu 1 tiến trình con; lần hai trong 60 s không có tiến trình con nào, ≈ vài ms.

### Test receipt (chứa chuỗi `AC-508`)
`man/git/tests/tag.py`. Hiện `gia/jk.py` trả `OK` cho `tags`; sửa giả để trả 2 dòng tag, và trả `JIG_LOI khong_toi 0` + exit 1 khi `TAGS_HONG=1`. Các ca:
- hai GET `/tags?repo=svc` trong 60 s: đúng 1 dòng `tags` trong `goi.log`, và hai kết quả bằng nhau;
- `TAGS_HONG=1`: kết quả có `loi`, `tag == []`. Bỏ cờ, GET lại thì có tag, tức lỗi không bị đệm;
- `/tag/chay` ok cho `svc`, sau đó GET `/tags?repo=svc` có thêm 1 dòng `tags` (đọc lạnh);
- hai Project trùng tên repo (thêm Project thứ ba có repo `svc` vào `du-an.json` của test, như `tests/gop.py`): 2 dòng `tags` với `JIG_DU_AN` khác nhau;
- `repo` ngoài Project vẫn trả câu cũ và không có tiến trình con.

`do_toc.py tags`: in số tiến trình con và thời gian của hai GET liên tiếp.

`receipt_cmd`: `python3 tools/bien_lai.py AC-508 man/git/tests/tag.py`

Test mồ côi cần chạy lại, không cần sửa (đã kiểm khuôn):
- `tests/pham_vi.py:896,913`: `/tags` của nhiều Project song song, mỗi Project một kết quả `v1-<mã>`. Khoá theo Project nên vẫn đúng.
- `tests/tach_cau.py:50` liệt kê tên `suggest_tag`; tên không đổi.

### Điều cần lead xác nhận
Tag tạo **ngoài Jig** (GitLab UI, CI) sẽ hiện ở drawer Trigger của Jenkins chậm tối đa 60 s. Tag tạo bằng tab Tags của Jig thì hiện ngay, vì đệm được bỏ.
PRD đòi «tạo RC tag rồi mở Trigger UAT không thấy tag cũ», và điều đó đúng cho tag tạo trong Jig.
Nếu Authority cần cả tag ngoài Jig hiện ngay, thì cầu phải nhận thêm `moi=1` và trang Jenkins phải gửi nó (chủ jig-svc-jenkins), tức là bỏ hết lợi ích của đệm. Tôi đề nghị chấp nhận 60 s và ghi vào PRD.

### e2e
Không cần e2e mới. Phiên e2e Jenkins mở drawer Trigger hai lần thì thấy lần hai nhanh hơn. Đây chỉ là quan sát, không phải falsifier.

### Phụ thuộc, thứ tự, cỡ
- Không phụ thuộc AC nào.
- Không chồng `gl_cmd.py`, nên làm lúc nào cũng được. Đề nghị làm sau AC-505 trong cùng làn.
- Cỡ **S**.

### Đơn vị
```
id = "AC-508"; chu = "jig-svc-git"; fr = ["FR-272"]
scope = ["man/git/cau/**", "man/git/tests/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-508 man/git/tests/tag.py"
falsifier = "hai GET /tags?repo=svc trong 60 s chạy > 1 tiến trình con tags; tags rc≠0 mà trả không có loi hoặc lần sau trả từ đệm; /tag/chay ok mà /tags cùng repo trả bản cũ; hai Project trùng tên repo dùng chung đệm"
```

### pham-vi.md
Không cần dòng mới: khoá `tags-<repo>` nằm trong `runner.memory`, mà dòng `runner.memory` (`pham-vi.md:83`) đã khai «khoá `mã|…`».

### Stack
Không đổi.

---

## Thứ tự trong làn Git
AC-504 → AC-519 → AC-505 → AC-508. Một phiên LÀM mỗi AC, nối tiếp: ba AC đầu cùng sửa `gl_cmd.py`, `client.py`, `mr.py`.
Làn Git chạy song song được với các làn khác (PRD §7). Không chạm lõi, không cần chủ khác làm trước.
Các tệp mồ côi `tests/cai_dat.py`, `tests/gop.py`, `tests/e2e_gop_kho.py` cần lead cho phép sửa trong scope AC-504/519.
