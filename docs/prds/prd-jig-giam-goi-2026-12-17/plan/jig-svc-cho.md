# Plan jig-svc-cho (Waiting on me) — PRD giảm gọi v3.2

Ngày 2026-12-17. Mã đối chiếu: `release/2.4.4` @ dbd6f7c. Chỉ đọc mã, không sửa mã.
AC của chủ: **AC-697** (FR-315), gồm F1..F5b, E-W1..E-W4. Q1-5 = giữ tên service (§9.1). Q1-1 = có (F2b đo đầy đủ).
Đã áp các mục NHỎ của `xet-v3/jig-svc-cho.md` (N-1, N-2, N-4, N-7) và `xet-v3/jig-svc-cho-q15.md` (3c, 4c, 4d), xem cột «Nguồn».

## AC-697 — Merge từ Waiting chỉ đọc đúng MR đó và bỏ đệm Git

### 1. Tệp:dòng sẽ sửa (đều của jig-svc-cho)

| # | tệp:dòng | Đổi gì | Nguồn |
|---|---|---|---|
| 1 | `man/cho/cau/mr.py:3` | Docstring: «đọc lại đúng MR đó (`mr_rows --kiem`, 2 GET song song)» thay «đọc lại danh sách MR» | 4d |
| 2 | `man/cho/cau/mr.py:51` | `k = gl.mr_rows([(pid, iid)], check=True)`. Giữ nguyên thứ tự đã đúng sẵn: `read_error` (`:52`) → không hàng (`:55`, E-W1 gồm 404) → `m.get("loi")` (`:57`) → mới dùng `m["dich"]` (`:59`) | F1, F4, E-W1 |
| 3 | `man/cho/cau/mr.py:54` | Giữ `next(... pid, iid ...)` (hàng duy nhất; thêm an toàn khi Git trả hàng khác) | — |
| 4 | `man/cho/cau/mr.py` (hàm mới `_service(m)`, đặt trên `merge`) | Tra ngược tên service, chỉ cho repo link **ngoài nhóm** (cùng luật `jenkins_cfm.mr_sources`, `jenkins_cfm.py:461-466`): `path = (m.get("url") or "").split("/-/merge_requests/")[0].lower()`; `nhom = (du_an.current().get("gitlab_nhom") or "").strip("/").lower()`; duyệt `du_an.SERVICES` theo thứ tự (map sống theo Project, `du_an.py:198`; tương đương `config.SERVICES`), lấy `r` đầu tiên có `g = du_an.gitlab(r).strip("/").lower()` khác rỗng, `not (nhom and g.startswith(nhom + "/"))`, và `path.endswith("/" + g)`. Không có thì `m["repo"]`. Không import mới (đã có `du_an`) | F5, F5b, Q1-5 |
| 5 | `man/cho/cau/mr.py:72-73,77` | `ten = _service(m)` tính một lần sau kiểm; `log_event("GOP-MR", ten, …)`, `log_action(..., repo=ten, …)`, trả `"ten": f"{ten} !{iid}"` (trang không đọc `ten`, `cho.js` dùng `mrKey`) | F5, F5b |
| 6 | `man/cho/cau/mr.py:74` | `gl.drop_pages()` thay `runner.delete_buffer("mr")` (gồm `mr-opened/merged/closed`, `mr`, `mr-xem-*`, `client.py:106-111`). Đứng ngay sau `runner.run`, trước mọi `return`, nên phủ rc 0/1/124/`khong_ro` (E-W2). Giữ `board.forget(du_an.code(), "gitlab")` ở `:75` (mã Project, không phải pid) | F2, E-W2, E-W3 |
| 7 | `man/cho/cau/mr.py:10` | `runner` vẫn dùng (`run`, `classify`); không bỏ import | — |
| 8 | `man/cho/cau/mr.py:38-40` (Close) | **Không đổi.** `:39` thừa (N-7) nhưng để nguyên cho diff hẹp; Close tách AC sau (§8 PRD) | N-7 |
| 9 | `man/cho/cau/board.py:36-38` | Biến module mới `gen: dict[tuple[str, str], int] = {}` (thế hệ theo (mã Project, nguồn)); dict riêng vì `drop()` (`:41-44`) pop cả mục `cache` | E-W4 |
| 10 | `man/cho/cau/board.py:47-50` | `forget`: trong `board_lock`, `gen[(code, source)] = gen.get(..., 0) + 1` rồi pop như cũ. Tăng cả khi Project chưa có đệm. Docstring `:48` bỏ chữ «duyệt hay» MR (Waiting không duyệt MR) | E-W4 |
| 11 | `man/cho/cau/board.py:87-88` | Cùng khối `board_lock` với `have`: `g0 = {s: gen.get((p["ma"], s), 0) for s, _ in SOURCES}`, trước `waiting_src.read` (`:91`) | E-W4 |
| 12 | `man/cho/cau/board.py:92-103` | Trong khối ghi (đã giữ `du_an.guard, board_lock`): `keep = [s for s in need if gen.get((p["ma"], s), 0) == g0[s]]`; `cache[...] = {**old, **{s: have[s] for s in keep}}`. Phần trả về của lượt vẫn dùng `have` (yêu cầu đang chờ nhận kết quả của nó; trang tự lọc MR vừa merge, `cho.js:491`). Không khoá mới | E-W4, F2b |
| 13 | `man/cho/cau/board.py:5` | Docstring thêm một câu: «sau ghi `forget` tăng thế hệ; lượt đọc bắt đầu trước đó không ghi lại nguồn ấy (E-W4)» | — |

Không làm trong AC-697: `approve.py:216` đọc `board.cache` không giữ khoá (3c, NHỎ, không chạy đua ghi) — ghi để tách sau nếu cần.

### 2. Các bước (một commit `AC-697`)
1. `board.py` (mục 9-13), rồi `mr.py` (mục 1-6).
2. Test (mục 3 dưới), chạy hẹp `python3 man/cho/tests/cho_duyet.py` trong vòng sửa; kiểm falsifier bằng cách hoàn tạm từng thay đổi (bỏ `g0` so, đổi lại `mr_list`, bỏ `drop_pages`, bỏ nhánh ngoài nhóm) thấy ca tương ứng đỏ, rồi trả lại.
3. `make test-man MAN=cho`; `shield.py check` một lần; commit `-- <tệp>` (worktree chung).
4. Sửa `pham-vi.md` đúng một dòng (mục 4) trong cùng commit, khi lead cho phép ở lời giao.
5. Ghi cặp số vào `do.md` (mục 6).

### 3. Test đơn vị — `man/cho/tests/cho_duyet.py` (đã khai trong `man/cho/tests/TESTS`, đích `kt/man/cho/tests/cho_duyet.py` tự sinh, vào `kiem-song`; không cần dòng Makefile hay `tests/LOI`)

| Chỗ | Việc |
|---|---|
| `:526,531` | Đổi giả `mr.gl.mr_list = lambda new=False: MRS(...)` thành `mr.gl.mr_rows = lambda pairs, check=True: (goi_rows.append((list(pairs), check)), MRS(...))[1]`; ca AC-271 (`:534-535`) giữ nguyên ý |
| khối mới `# AC-697`, đặt **sau `:535`, trước `:537`** (trước `:540` nơi Close đặt `drop_pages = lambda: None`) | F1: `goi_rows == [([(7, 3)], True)]`, và `mr.gl.mr_list`, `runner.run("mr-ds", …)` không bị gọi (gán `mr.gl.mr_list` = hàm ném lỗi; `goi` không có `mr-ds`) |
| | F2: với từng ca rc 0, rc 1, rc 124, `khong_ro` (giả `runner.run` trả `(124, …)` / chuỗi `classify` ra `khong_ro`): nạp sẵn `runner.memory` các khoá `counter_lock("mr-opened")`, `counter_lock("mr")`, `counter_lock("mr-xem-7-3")` trong `du_an.scope("khac")`; sau `mr.merge` cả ba vắng. Dùng `drop_pages` **thật** (`gl.drop_pages` gốc, chụp trước khi ca Close thay) |
| | F3 / E-W3: nạp cùng ba khoá cho Project `B` (thêm Project thứ hai vào `du-an.json` của test, hoặc `counter_lock` dưới `du_an.scope("B")` nếu `du_an.scope` nhận mã ghi đè), merge trong `du_an.scope("khac")` khi Project đang dùng là `B` → khoá của `B` còn; `board.cache["B"]["gitlab"]` còn |
| | F2b / E-W4: theo mẫu single-flight `:206-223`: `waiting_src.read` chờ `threading.Event`; luồng `board.view(True)` trong `scope("khac")` bắt đầu; `board.forget("khac", "gitlab")` (qua `mr.merge` thật hoặc gọi thẳng); thả Event; `join`. Khẳng định `"gitlab" not in board.cache["khac"]` và `"jenkins" in board.cache["khac"]` (Jenkins cùng lượt vẫn ghi); `view()` kế tiếp gọi `waiting_src.read` với `which == "gitlab"` và không còn MR (7,3). Thêm ca `board.drop("khac")` giữa lượt: `gen` không bị xoá |
| | F4 / E-W1: `mr_rows` trả `{"mr": [], "loi_repo": {}}` (404, merged, closed) → «This merge request is no longer open.»; hàng `{pid:7, iid:3, repo:"", loi:500}` → câu `:58` y cũ; `{"loi": "...", "kieu": "het_han"}` (401) → `read_error` y cũ «… Nothing was merged.» |
| | F5: `du_an.SERVICES` là map sống theo Project, không giả tạm được. **Không** sửa `KHAC` ở `:31` (repo không có khoá `jenkins` làm `parent_url` của `waiting_read`, `du_an.py:501`, KeyError ở các ca trên). Trong khối AC-697: ghi lại `goc/du-an.json` thêm repo `svc-a` (link `x/ngoai/alpha`, có `jenkins`) và `svc-b` (`g/khac/beta`) theo cách sửa repo trong scope mà `tests/pham_vi.py:140` dùng, rồi trả lại sau khối. Hàng `url = "https://gl/x/ngoai/alpha/-/merge_requests/3"`, `repo = "alpha"` → dòng `merge-mr` trong `tt.jsonl` có `repo == "svc-a"`, dòng `GOP-MR` trong `nk.log` có `svc-a` |
| | F5b: hàng của repo **trong** nhóm (`url = "https://gl/g/khac/svc/-/merge_requests/3"`, `repo = "svc"`), thêm service trong nhóm tên khác đuôi đường (vd `svc-b` → `g/khac/beta`, url `…/g/khac/beta/…`, `repo = "beta"`) → Activity `repo == "beta"`. Kèm ca `url == ""` → `m["repo"]`; ca đuôi giả (`…/xalpha`) không khớp `alpha` (ranh giới `/`) |

Mọi `check(...)` mang mã `"AC-697"` để `tools/bien_lai.py AC-697` thấy.
Không thêm tệp test mới; không chạm `tests/`. `cho_midnight.test.cjs`, `trang_thai.cjs`, `so_dom.cjs`: không đổi (chuỗi request trang không đổi, E-0.11 không áp).

Chạy lại (E-0.12, là bên gọi): `cho_duyet.py` khi AC-693/694/695/716 (Git) hay AC-712 (lõi) vào; AC-695 thêm `pipeline_id` vào hàng, giả `MRS` không cần.

### 4. `pham-vi.md` (tệp của lead, §4.8) — một dòng, cùng commit
Thêm sau dòng `board.flight` (`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md:133`):
`| board.gen (AC-697, Waiting Midnight) | từng Project | khoá (mã Project, nguồn); forget tăng dưới board_lock; _read_once chụp cùng khối với have và không ghi nguồn đã đổi thế hệ; drop() không xoá | man/cho/tests/cho_duyet.py |`

### 5. e2e
- Không có e2e tự động cho Merge ở Waiting (`tests/e2e_cho_midnight_*` không merge). Không thêm: Merge thật là lệnh ghi lên GitLab.
- **Việc Authority cần thử thật (Mac, nonprod, không PROD):**
  1. Mở màn Git (Open) và ngăn kéo một MR thử; sang Waiting Merge MR đó; về màn Git: MR không còn ở Open, ngăn kéo đọc lại ngay (B-2).
  2. Activity: MR của repo link ngoài nhóm ghi tên service; MR trong nhóm ghi tên cuối đường GitLab (F5, F5b).
  3. Bấm Merge một MR vừa bị merge hay đóng trên web GitLab → «This merge request is no longer open.» (E-W1).
  4. Nhật ký cầu: thời gian `/cho/mr/gop` trước/sau (ghi `do.md`).

### 6. Đo (AC-711) — cặp số vào `docs/prds/prd-jig-giam-goi-2026-12-17/do.md`
- Trước (SUY, `jenkins_cfm.py:469-505`): N = 30 MR mở, ≥ 61 GET (1 danh sách mỗi nguồn + 2N, pool 6). Sau: 2 GET song song. Cổng là F1 (đếm lời gọi), không đo thời gian trong `make check` (bẫy `-j`).
- Thời gian ở GitLab giả 0,15 s: dùng hạ tầng giả của Git (`do_toc.py`/`gia_gitlab.py`, chủ jig-svc-git) nếu có ca `mr-mot --kiem`; không thì chỉ ghi số lời gọi và để số thời gian từ bước thử thật 4.

### 7. Phụ thuộc
- Cứng: không. `gl.mr_rows`, `gl.drop_pages` đã có (`nguon/gitlab/client.py:84-87,106-111`), hợp đồng §5.8.
- Mềm: làm sau AC-712 (lõi) để F2 chạy trên `runner.memory` mới một lần; nếu AC-697 vào trước thì chạy lại `cho_duyet.py` khi AC-712 vào. AC-693 (Git) sửa docstring `client.py:2`, không chặn.
- Không chạm lõi, không chạm vo, không chạm Git.

### 8. Cỡ: **S**. Tệp: `man/cho/cau/mr.py`, `man/cho/cau/board.py`, `man/cho/tests/cho_duyet.py` (+ 1 dòng `pham-vi.md` của lead).

### 9. Tệp chung: chỉ `pham-vi.md` (lead). `nguon/gitlab/client.py` chỉ gọi, không sửa.

### 10. Stack: không cần gì ngoài `docs/stack.md`.

## Đề xuất `.shield/units.toml`
```toml
[[unit]]
id = "AC-697"
type = "AC"
fr = ["FR-315"]
round_born = 1
chu = "jig-svc-cho"
after = []
title = "Merge từ Waiting đọc đúng MR đó (mr_rows --kiem), bỏ đệm Git sau mọi lần gửi, đệm Waiting có thế hệ, Activity giữ tên service cho repo ngoài nhóm"
scope = ["man/cho/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-697 man/cho/tests/cho_duyet.py"
falsifier = "không đúng 1 mr_rows([(7,3)], check=True) hoặc còn mr_list/mr-ds; sau rc 0/1/124/khong_ro còn mr-opened, mr-xem-7-3 hay mr; lượt _read_once chậm ghi lại GitLab sau forget; đệm Project khác bị bỏ; câu lỗi lệch ngoài B-2b/B-2c/404; repo ngoài nhóm không ghi svc-a, repo trong nhóm không ghi tên đường"
```
