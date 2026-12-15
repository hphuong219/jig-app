# Plan jig-svc-git — PRD argo-tim-app (AC-558)

2026-12-11. Worktree jig-app-argo-tim (4124e27, từ origin/v2.2.0). Chỉ đọc mã, chưa sửa. Không chạm lõi, không đổi stack, không sửa trang.

## AC-558: danh sách MR của màn Git đọc thêm repo nằm ngoài nhóm GitLab của Project (FR-291, Q1-9)

### 1. Hiện trạng (dẫn mã)
- `nguon/gitlab/gl_cmd.py:192-200` `mr_list(state)`: Project có `gitlab_nhom` thì chỉ đọc một nguồn `groups/<nhóm>/merge_requests` (`:200`). Repo có link nằm ngoài nhóm (Q1-9 cho thêm từ AC-554/556) **không được đọc**, nên MR của nó không có trên Open, Merged, Closed.
- `in_project` (`:51-54`) đã nhận repo này, vì `path in repos` (đường đầy đủ của mọi repo có link). Vì vậy `mr-mot` (`:240-250` `one`, `mr_one`), `mr-xem` (`:295`), và các lệnh ghi đi qua `current_mr` (`man/git/cau/mr.py:338-347`: bỏ approve, close) **đã cho phép** MR của repo ngoài nhóm. AC-558 không đổi `in_project`.
- Approve, Merge, Merge nhiều trên v2.2.0 kiểm bằng `gl.mr_list(True)` (`man/git/cau/mr.py:71, :103, :130`) → `jenkins_cfm mr-ds` → `mr_read`. Đường này chỉ thấy MR ngoài nhóm **sau AC-557**. Làm AC-558 trước AC-557 thì trang hiện MR mà Approve/Merge báo «no longer open». Vì vậy `after = ["AC-557"]`.
- Phạm vi ghi: repo ngoài nhóm **được** approve, merge, close, bỏ approve, vì Project chứa repo đó (luật hiện hành `in_project`, `approve_one_mr` tìm MR trong danh sách của Project). Không thêm quyền nào mới. MR của repo không thuộc Project (không link, ngoài nhóm) vẫn 404 «not in this project».

### 2. Chỗ sửa
| Tệp:dòng | Sửa gì |
|---|---|
| `nguon/gitlab/gl_cmd.py:198-200` | Bỏ `with_link`/`source` tự dựng, thay bằng `source = JC.mr_sources(flt)` (tuple `(tên, repo, đường)` đúng khuôn `read` ở `:202-207`). `with_link` vẫn cần cho `khong_link` (`:231`): giữ một dòng `with_link = [r for r in JC.SERVICES if P.gitlab(r)]`. |
| `nguon/gitlab/gl_cmd.py:193-194` (docstring `mr_list`) | «nhóm GitLab của Project, cộng repo có link nằm ngoài nhóm (FR-291, AC-558); Project chưa có nhóm: từng repo có link». |
| Không sửa | Docstring đầu tệp (`:6`), `in_project`, `row`, `batch`, `mr_one`, `mr_view`, `write`, `main`. `nhom_url` (`:229`) giữ là link nhóm: MR ngoài nhóm không có trong trang GitLab đó, chấp nhận (trang chỉ dùng làm nút «Open in GitLab»). |

Các trường trả về giữ khuôn: `repo` của MR ngoài nhóm là tên repo (`r` của nguồn); `loi_repo[<repo>]` khi nguồn đó lỗi (`:230`); `day` có tên repo khi nguồn đạt `LIST_MAX[state]` (`:231`); `khong_link` vẫn `[]` khi có nhóm. Merged/Closed: `batch` gom theo `references.full` nên MR ngoài nhóm vào GraphQL như mọi project khác; trang (`man/git/trang/git.js:149-153`) đã nói `loi_repo`, `day` theo tên, không cần sửa.

### 3. Số lời gọi
- Mỗi repo có link nằm ngoài nhóm: +1 lời gọi danh sách mỗi state (opened, merged, closed), chạy chung pool `POOL = 8` (`:32`) song song với nguồn nhóm và `/user`. Đọc từng MR (opened) và GraphQL (merged/closed, `GQL_PROJ = 6` project mỗi lời gọi) không đổi theo MR; chỉ có thể thêm 1 lời gọi GraphQL khi số project có MR vượt bội của 6.
- Không có repo ngoài nhóm: số lời gọi y như hôm nay (test ca 3 khoá điều này). Không có MR trùng vì repo trong nhóm không bị đọc riêng (luật «trong nhóm» nằm ở `JC.mr_sources`, cùng luật `in_project` — phân biệt hoa thường).
- Rủi ro đã biết (không sửa ở AC này): link repo ghi khác hoa thường so với nhóm (`G/Pay/x` khi nhóm `g/pay`) sẽ bị coi là ngoài nhóm → MR đọc hai lần. Đề nghị jig-svc-jenkins để `mr_sources` khử trùng theo `(project_id, iid)` hoặc chuẩn hoá chữ thường khi so, và nói cho git biết để `in_project` theo cùng luật; nếu đổi luật thì AC-558 thêm một ca test.

### 4. Test
- **Mới: `man/git/tests/mr_ngoai_nhom.py`** (Python thuần, dùng `gia_gitlab.moi_truong`, `chay_gl`, `kiem`; ghi đè `T/goc/du-an.json` bằng Project `ext`: `gitlab_nhom g/pay`, repo `svc` = `g/pay/svc`, `y` = `g/other/y`, `z` = `""`). Mỗi ca `kiem("AC-558", …)`:
  1. `mr-ds opened`: có MR của `y` (`repo == "y"`, pid riêng) và MR của `svc`; không MR nào xuất hiện hai lần.
  2. Lời gọi danh sách đúng là `groups/g%2Fpay/merge_requests?state=opened…` và `projects/g%2Fother%2Fy/merge_requests?state=opened…`; không có `projects/g%2Fpay%2Fsvc/merge_requests?`.
  3. Project `pay` (mọi repo trong nhóm): đúng 1 lời gọi `…/merge_requests?` (không thêm).
  4. Nguồn `y` trả 403: `loi_repo == {"y": 403}`, MR của nhóm vẫn đủ.
  5. `mr-ds merged`: nguồn `y` có `per_page=20&updated_after=`; MR đã merge của `y` có pipeline/người duyệt (qua GraphQL giả, đường `g/other/y`).
  6. `y` có 20 MR merged: `day` chứa `"y"`.
  7. `mr-mot`/`mr-xem` MR của `y`: trả hàng (không 404); MR của `g/third/q` (không thuộc Project): vẫn 404 — khoá phạm vi ghi.
  8. Project `old` (không nhóm): các lời gọi danh sách y như trước (từng repo có link), `khong_link == ["ui"]`.
- **`man/git/tests/TESTS`**: thêm `man/git/tests/mr_ngoai_nhom.py  # AC-558 MR của repo ngoài nhóm GitLab của Project (FR-291)`.
- Chạy hẹp: `python3 man/git/tests/mr_ngoai_nhom.py`, `python3 man/git/tests/gl_lenh.py`; trước commit `make test-man MAN=git` (mr_duyet/mr_gop dùng `jenkins_cfm mr-ds` thật nên cần AC-557 đã vào), `shield.py check`.
- **e2e:** không cần — cầu, route, trang không đổi; khuôn JSON `mr-ds` không đổi.
- Receipt: `python3 tools/bien_lai.py AC-558 man/git/tests/mr_ngoai_nhom.py` (tệp `.py`: đỏ khi thoát ≠ 0 hay không có `AC-558`).

### 5. Falsifier
Project `g/pay` có repo `y` = `g/other/y` có MR mở mà Open của màn Git không có MR đó thì sai; MR đã merge của `y` trong 30 ngày không có ở Merged thì sai; `projects/<repo trong nhóm>/merge_requests` bị gọi hay một MR hiện hai lần thì sai; Project mọi repo trong nhóm mà số lời gọi danh sách khác 1 thì sai; nguồn `y` 403 mà mất MR của nhóm hay không có `loi_repo["y"]` thì sai; `mr-mot`/`mr-xem` MR của `y` trả 404 thì sai; MR của project không thuộc Project trả hàng thì sai; Project chưa có nhóm đổi lời gọi hay `khong_link` thì sai.

### 6. pham-vi
Không thêm hàm song song mới: `mr_list` đã khai ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md:38` (Project, pool trong tiến trình con, test `gl_lenh.py`). Không cần sửa (tệp đó MỒ CÔI). `JC.mr_sources` là hàm thuần, không giữ trạng thái — jig-svc-jenkins khai nếu cần ở AC-557.

### 7. Va chạm với Nhóm 2 (feat/tang-toc-nhom-2)
- `1d3da3a` (AC-504) sửa `gl_cmd.py` ở docstring đầu (`:8-9`), `row` (`:78-110`), thêm `mr_rows` sau `mr_one`, nhánh `mr-mot` trong `main`. AC-519 (chưa commit, worktree `jig-app-tang-toc-2`) sửa docstring `:11`, tách `write` → `_send`, thêm `approve_many`, nhánh `mr-duyet`. **Không hunk nào chạm `:192-200`**, và AC-558 không sửa docstring đầu tệp → gộp không xung đột văn bản.
- Test: Nhóm 2 sửa `gia_gitlab.py`, `gl_lenh.py` (AC-519 chưa commit). AC-558 **không sửa hai tệp đó**, chỉ thêm tệp mới và một dòng `TESTS` (Nhóm 2 không chạm `TESTS`).
- Ngữ nghĩa: sau AC-504, Approve/Merge kiểm bằng `gl.mr_rows` → `in_project` thay vì `mr_list` của jenkins, nên MR ngoài nhóm approve/merge được kể cả khi chưa có AC-557. Hai thứ tự gộp đều đúng; trên v2.2.0 hiện nay thì phải có AC-557.
- `man/git/tests/do_toc.py` (Nhóm 2) đếm lời gọi trên fixture `pay` (mọi repo trong nhóm) → không đổi.

### 8. Cần chủ khác
- jig-svc-jenkins: AC-557 xong trước, `JC.mr_sources(flt)` nhận `flt` nguyên chuỗi (không gắn `MR_FILTER`), trả `list[(tên, repo, đường)]`, đường nguồn nhóm dùng `J.enc(nhóm)`, nguồn repo dùng `du_an(r)`; xem rủi ro hoa thường ở §3.
- Lõi, khung, trang: không.

### 9. Cỡ: S. Stack: không đổi.

### 10. Khối unit
```toml
[[unit]]
id = "AC-558"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-git"
title = "Màn Git: gl_cmd.mr_list (Open, Merged, Closed) đọc nguồn từ JC.mr_sources(flt) — nhóm GitLab của Project cộng mỗi repo có link ngoài nhóm một lời gọi; lỗi ghi loi_repo[<repo>]; in_project không đổi nên MR đó xem, approve, merge, close được như MR trong nhóm"
scope = ["nguon/gitlab/gl_cmd.py", "man/git/tests/mr_ngoai_nhom.py", "man/git/tests/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-558 man/git/tests/mr_ngoai_nhom.py"
falsifier = "Project g/pay có repo g/other/y có MR mở mà Open của màn Git không có, hay MR merged trong 30 ngày của y không có ở Merged thì sai; projects/<repo trong nhóm>/merge_requests bị gọi hay MR hiện hai lần thì sai; Project mọi repo trong nhóm mà số lời gọi danh sách khác 1 thì sai; nguồn y 403 mà mất MR của nhóm hay thiếu loi_repo[y] thì sai; mr-mot/mr-xem MR của y trả 404, hay MR của project ngoài Project trả hàng thì sai; Project chưa có nhóm đổi lời gọi hay khong_link thì sai"
after = ["AC-557"]
```
