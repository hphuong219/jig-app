# Plan phần Waiting (jig-svc-cho) — PRD tăng tốc Nhóm 2, 2026-12-10

Đọc trên worktree `feat/tang-toc-nhom-2` (7b71290); số dòng theo mã Nhóm 1 (`origin/perf/tang-toc-2026-12-08`). Nhóm 1 không đổi `man/cho/cau/approve.py` (diff main..perf rỗng), nên số dòng dưới đây đúng cả trên main.
`origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c) **chưa** đổi `approve.py`: AC-377, AC-378 chưa làm. Số dòng ở đây là **trước** AC-377/378; phiên LÀM phải dò lại sau khi rebase.

- **AC của cho:** AC-507 (phần `approve.py`; phần `waiting_read doc-url` do jig-svc-jenkins), AC-518 (Q1-4a). Bên dùng AC-506: không sửa mã, chỉ chạy lại `cho_duyet.py`.
- **Tệp cho sẽ sửa:** `man/cho/cau/approve.py`, `man/cho/tests/cho_duyet.py`. Không chạm `cho.js`, `board.py`, `__init__.py`.
- **Lõi:** không chạm. **Stack:** không đổi (`concurrent.futures`, `contextvars` của Python chuẩn, đã dùng ở `board.py:11-14`).
- **Thứ tự (cùng `approve.py:126-177`, làm tuần tự):** AC-378 → AC-377 (PRD bỏ phiên PROD) → AC-507 (sau khi jenkins xong `doc-url`) → AC-518.
- **Cỡ cả gói phần cho:** S + S.

---

## AC-507 — `answer_waiting` chỉ đọc lại các build đã tick (phần cho) — cỡ S

**Phụ thuộc trước:**
- jig-svc-jenkins, AC-507 phần jenkins: lệnh `waiting_read.py doc-url <url>…` và hàm cầu `waiting_src.read_urls(project, urls) -> dict` (tên đề xuất, jenkins chốt). Hợp đồng cho cần:
  - Cùng khuôn với `waiting_src.read(..., "jenkins")`: `{"du_an", "build": [...], "loi": {...}, "rc"}`; mỗi build đủ các trường `answer_waiting` đọc: `url`, `id`, `env`, `repo`, `so`, `duoc`, `rc_tag`, `image_tag`, `cum`, và sau AC-374 là `quyen`/`ly_do`.
  - Build đã rời hàng chờ, hay URL không thuộc Project (`owner_of` trả None) thì **không có** trong `build`. Như vậy cho giữ nguyên câu «This build is no longer waiting for approval.» và không gửi build lạ (hiện nay cũng thế, vì lượt đọc toàn bộ chỉ trả build của Project).
  - Lỗi đọc nằm ở `loi["jenkins"]` (hay khoá lỗi cụm PROD do AC-359/360 chốt), như `read`.
  - Q1-11: quyền submit PROD «kiểm lại lúc POST». `doc-url` phải kiểm lại quyền của build cụm PROD, **không** lấy đệm 10 phút. Không thì AC-507 làm mất phép kiểm của AC-377 ở lúc POST.
- PRD bỏ phiên PROD: AC-378 (bỏ `prod_session.gate` ở `:141-143`), AC-377 (`quyen.submit` ở `:157-160`, học 403 ở `send_answer`).

**Sửa:**
- `man/cho/cau/approve.py:144`: `read = waiting_src.read(du_an.code(), "jenkins")` → `read = waiting_src.read_urls(du_an.code(), [u for u, _ in pairs])`. `pairs` đã khử trùng ở `:131`.
- `:145-147`: giữ nguyên cách báo lỗi. Nếu AC-359/360 tách khoá `jenkins_prod` thì điều kiện ở đây xét cả khoá đó, nhưng chỉ khi build đã tick thuộc cụm đó. Mọi mục cùng env (`:155`) nên cùng cụm.
- `:148-163`: không đổi. `board.forget(du_an.code(), "jenkins")` `:162` giữ: lượt `board.view()` sau POST vẫn đọc toàn bộ.
- Docstring `:127-128`: «kiểm lại tại lúc POST trên lần đọc mới **của các build đã tick**».

**Test receipt:** `man/cho/tests/cho_duyet.py`, các ca có chuỗi `AC-507`, đặt sau khối AC-269 (`:280-317`, bản Nhóm 1):
- Thêm `fake_read_urls(project, urls)`: ghi `(project, tuple(urls))` vào `url_goi`, trả các build của `DAP[project]` có `url` trong `urls`. Gán `waiting_src.read_urls = fake_read_urls`. Đặt ở `:159-165` cạnh `fake_read`, để các ca AC-269 hiện có vẫn xanh.
- `check("AC-507", …)`:
  - Approve 1 build trong `DAP["khac"]` (3 build): `url_goi[-1] == ("khac", (url3,))`, và `doc_goi` không tăng (không gọi `waiting_src.read`).
  - Tick trùng (`u(3, 3)`) thì chỉ truyền một URL.
  - URL không có trong kết quả (`u(3, 99)`) → mục 99 «no longer waiting», mục 3 vẫn gửi.
  - `read_urls` giả trả `loi: {"jenkins": "HTTP Error 401"}` → không gửi gì (`lam` không đổi), `loi` có «Nothing was approved.».
  - Tĩnh: `'waiting_src.read(' not in` thân `answer_waiting` (`inspect.getsource`).
- Lệnh: `python3 tools/bien_lai.py AC-507 man/cho/tests/cho_duyet.py` (phần jenkins thêm test của jenkins vào cùng lệnh).

**Số đo (D-110):**
- Trước (ĐO 2026-12-10, cùng kịch bản AC-506: 8 chờ, 2 ở cụm PROD, + 6 chạy, trễ 0,15 s): một POST Approve 1 build gọi một lượt `doc jenkins` đầy đủ, tức **34 lời gọi Jenkins, 5,24 s** trước khi gửi.
- Sau (ước): 1 build = `inputs` + `api/json` = 2 lời gọi, cộng tối đa 2 mỗi cụm (`/me`, quyền) ≈ 0,3–0,6 s.
- Script đo số lời gọi Jenkins là của jenkins (`waiting_read doc-url` với skill giả đếm lời gọi, cùng tệp đo của AC-506). Phía cho chỉ đo «một lần `read_urls` đúng URL đã tick, 0 lần `read`» (test trên).
- Falsifier (PRD): Approve 1 build trong 8 build chờ mà số lời gọi Jenkins lúc POST > số của 1 build + 2 mỗi cụm. Thêm phía cho: POST gọi `waiting_src.read` dù chỉ một lần; truyền URL chưa tick; build rời hàng chờ mà vẫn gửi; `cho_duyet.py` đỏ.

**e2e (phiên khác chạy):** `tests/e2e_cho_midnight_wk.sh` với skill giả `tests/e2e_cho_midnight_gia.py`. Skill này ghi mỗi lời gọi Jenkins vào `E2E_CHO_LOG`, nên có thể thêm khẳng định: từ lúc bấm Approve UAT #3 tới dòng `answer`, log chỉ có URL của #3 (không có `computer/api/json`, không có #5). Tệp e2e mồ côi (Q-P3 của PRD bỏ phiên PROD); lead giao. Phiên LÀM chỉ viết, không chạy.

**units.toml:** `.shield/units.toml` chỉ cho **một** `chu` mỗi đơn vị. Đề nghị lead chọn một trong hai cách:
- (a) Một đơn vị: `id = "AC-507"`, `chu = "jig-svc-jenkins"`, scope gồm cả `man/cho/cau/approve.py`, `man/cho/tests/cho_duyet.py`. Cho làm phần mình trong cùng mã AC, sau commit của jenkins.
- (b) Hai đơn vị (đề nghị): AC-507 (jenkins: `nguon/jenkins/waiting_read.py`, `nguon/jenkins/waiting_src.py`, test của jenkins), và một mã mới, ví dụ AC-520, cho cho với `after = ["AC-507"]`.

Mục phần cho:
```toml
id = "AC-507"        # hoặc mã mới nếu tách
type = "AC"
fr = ["FR-273"]
chu = "jig-svc-cho"
title = "Waiting: Approve/Reject lúc POST chỉ đọc lại các build đã tick (waiting_src.read_urls), không đọc toàn bộ Jenkins"
scope = ["man/cho/cau/approve.py", "man/cho/tests/cho_duyet.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-507 man/cho/tests/cho_duyet.py"
falsifier = "Approve 1 build trong 8 chờ mà POST gọi waiting_src.read (đọc toàn bộ), truyền URL chưa tick, hay số lời gọi Jenkins lúc POST > 1 build + 2 mỗi cụm; build đã rời hàng chờ vẫn được gửi"
after = ["AC-377", "AC-378", "AC-374"]   # và phần jenkins của AC-507 nếu tách
```

**pham-vi.md:** phần cho không cần dòng mới. `waiting_src.run()` (`pham-vi.md:25`) đã khai tiến trình con. Nếu `doc-url` đọc song song trong tiến trình con, jenkins khai một dòng như `jenkins_cfm.table()` (AC-453).

---

## AC-518 — Approve/Reject lô ở Waiting gửi song song, pool 4 (Q1-4a) — cỡ S

**Phụ thuộc trước:** AC-507 phần cho (cùng `answer_waiting`), AC-377 (học 403 trong `send_answer` `:166-177` → phải nằm ở luồng chính, xem dưới), AC-378 (AC-389 phần Waiting: `log_action(nguon=…)` trong `send_answer`). Không cần chủ khác.

**Sửa (`man/cho/cau/approve.py`):**
- `:4-13` thêm `import contextvars`, `from concurrent.futures import ThreadPoolExecutor`; hằng `SEND_POOL = 4` cạnh `WAITING_MAX` `:123`.
- `:166-177` tách `send_answer` làm hai, **giữ tên** `send_answer(b, action, reason)` = `finish_answer(b, action, reason, *post_answer(b, action))` cho test cũ (`cho_duyet.py:313-317`, bản Nhóm 1):
  - `post_answer(b, action) -> (rc, out)`: chỉ `runner.run("answer", …)`. Chạy được trong luồng pool.
  - `finish_answer(b, action, reason, rc, out) -> dict`: `activity.log_event`, `activity.log_action`, phân loại lỗi, học 403 của AC-377. **Chỉ gọi ở luồng của yêu cầu**, vì:
    - `activity.memory_mark` là `threading.local` (`cau/activity.py:19,50`; `codes.py:113-119` đặt ở luồng của yêu cầu). Ghi ở luồng pool thì mất cờ `ma_nho`.
    - `codes.request` cũng là `threading.local` (`codes.py:47`).
- `:149-160` vòng kiểm: giữ mọi phép kiểm (không có build, khác env, `duoc`, `quyen.submit` của AC-377) và chạy hết **trước** khi gửi mục đầu. Mục qua kiểm thì để chỗ trống trong `res` và đưa vào danh sách `todo`.
- Gửi: `ThreadPoolExecutor(max_workers=SEND_POOL)`. Mỗi tác vụ chạy `contextvars.copy_context().run(_post_in, code, b, action)`, trong đó `_post_in` mở `with du_an.scope(code):` rồi gọi `post_answer`; `code = du_an.code()` lấy ở luồng chính. Theo khuôn `board.py:61` và `pham-vi.md:23`. `runner.run` lệnh ghi gọi `owner.need_scope()` (`cau/runner.py:30-31`), nên thiếu phạm vi là lỗi.
- Ngoại lệ trong một tác vụ thành `(1, str(e))` của riêng mục đó. Mục khác vẫn đi.
- Sau khi pool xong: duyệt `todo` **theo thứ tự tick**, gọi `finish_answer`, điền vào `res`. Activity vì thế ghi theo thứ tự tick, ở luồng chính.
- `:161-163` giữ nguyên.
- Đường 1.22 (`answer_build`, `approved_many` `:101-116`) **không** đổi: không trang nào gọi (PRD §6).

**Test receipt:** `man/cho/tests/cho_duyet.py`, các ca có chuỗi `AC-518`, sau ca AC-507:
- `runner.run` giả cho `"answer"`:
  - `time.sleep(0.15)`;
  - ghi `(url, du_an.code(), threading.get_ident())`;
  - đếm số luồng đang chạy cùng lúc (khoá + biến đếm, giữ giá trị lớn nhất);
  - URL số 5 trả `(1, "HTTP Error 500")`.
  - `DAP["khac"]` 8 build UAT chờ, `duoc`.
- `check("AC-518", …)`:
  - **thời gian** 8 build ≤ **0,45 s**. Trước: 1,20 s (đo dưới).
  - Đồng thời lớn nhất ≤ 4 và ≥ 2.
  - `[x["url"] for x in kq]` == thứ tự tick (tick đảo `8..1` để thứ tự hoàn thành khác thứ tự tick).
  - Mục 5 có `loi`, 7 mục kia `ok`.
  - Mọi lời gọi thấy `du_an.code() == "khac"`. Có `config.REQUIRE_PROJECT_HEADER = True` lúc thử, để `need_scope` không cho qua.
  - `tt.jsonl` có 8 dòng mới theo đúng thứ tự tick.
  - Khi `activity.memory_mark.on = True` ở luồng gọi, cả 8 dòng có `ma_nho`.
  - Một mục khác env / không `duoc` trong lô: không gửi mục đó, và mục ấy đã có kết quả **trước** khi `runner.run` đầu tiên chạy (kiểm trước gửi).
  - Tĩnh: `SEND_POOL == 4`.
- Ca AC-269 hiện có (`:285-312`, bản Nhóm 1) vẫn vá `approve.send_answer`. Sau AC-518, vòng lô gọi `post_answer`/`finish_answer`, nên đổi chỗ vá thành `approve.post_answer = lambda b, action: (lam.append(...), (0, "OK"))[1]`. Lý do (`reason`) kiểm qua `tt.jsonl` thay cho tuple `lam`. Viết lại trong AC-518, giữ chuỗi AC-269.
- Lệnh: `python3 tools/bien_lai.py AC-518 man/cho/tests/cho_duyet.py`.

**Số đo (D-110):**
- Trước (ĐO 2026-12-10 trên .203, mã main/Nhóm 1, `runner.run("answer")` giả trễ 0,15 s):
  - 1 build 0,15 s;
  - **8 build 1,20 s**, tuần tự, đúng thứ tự tick.
  - Script tạm: `/tmp/claude-1005/s/774504533134/scratchpad/do/do_lo.py <gốc repo>`. Phiên LÀM chuyển phép đo vào chính ca AC-518 của `cho_duyet.py` (in số giây) để số nằm trong repo.
- Sau (ước): 2 đợt × 0,15 ≈ 0,30–0,35 s.
- **Falsifier PRD cần sửa chữ:** «lô 8 build trễ 0,15 s > 2 lần thời gian một build» là **đúng bằng** lý thuyết của pool 4 (8/4 = 2 đợt = 0,30 s). Chi phí luồng và Activity sẽ làm nó đỏ chập chờn trên .203. Đề nghị: «> 0,45 s (3 × trễ; trước 1,20 s)».

**e2e (phiên khác chạy):** `tests/e2e_cho_midnight_wk.sh` hiện Approve lô nhiều build UAT trên skill giả. Chạy lại không đổi; khẳng định đủ dòng `answer` trong `E2E_CHO_LOG` cho mọi build đã tick và kết quả trên trang đúng thứ tự. Không cần e2e mới.

**units.toml:**
```toml
id = "AC-518"
type = "AC"
fr = ["FR-273"]      # PRD chưa có FR cho Q1-4a; lead thêm FR hoặc giữ FR-273
chu = "jig-svc-cho"
title = "Waiting: Approve/Reject lô gửi song song pool 4; kiểm hết trước khi gửi; kết quả và Activity theo thứ tự tick, ở luồng của yêu cầu"
scope = ["man/cho/cau/approve.py", "man/cho/tests/cho_duyet.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-518 man/cho/tests/cho_duyet.py"
falsifier = "Lô 8 build UAT, runner.run('answer') giả trễ 0,15 s: POST > 0,45 s, > 4 lời gửi cùng lúc, kq khác thứ tự tick, một mục lỗi làm mục khác không gửi, có lời gửi chạy ngoài phạm vi Project, hay dòng Activity mất ma_nho"
after = ["AC-507", "AC-377", "AC-378"]
```

**pham-vi.md** (`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`, bảng §1 «Mở luồng, pool», thêm sau dòng `board.view()` `:23`; lead sửa):
```
| `approve.answer_waiting()` (Waiting Midnight, `man/cho/cau/approve.py`, AC-518) | Project | pool 4 luồng gửi `answer` của một lô; mỗi tác vụ một `copy_context()` rồi `du_an.scope(mã Project của yêu cầu)`; chỉ chạy `runner.run`, Activity và phân loại lỗi ở luồng của yêu cầu (`activity.memory_mark`, `codes.request` là threading.local) | `man/cho/tests/cho_duyet.py`; quét mã |
```
Không có biến module mới (`SEND_POOL` là hằng).

---

## Bên dùng AC-506 (không sửa mã)
- Sau AC-506 chạy lại `python3 man/cho/tests/cho_duyet.py` (khối 1 chạy `waiting_read.py` thật với skill giả hai cụm, `:42-138`). Đỏ ở đây là falsifier (f) của AC-506.
- Khuôn JSON giữ nguyên thì `board.py`, `approve.py` không đổi.

## Câu hỏi cho lead
1. AC-507 một đơn vị (`chu` jenkins, scope gồm `approve.py`) hay tách mã mới cho phần cho? (Đề nghị tách.)
2. Sửa falsifier AC-518 thành «> 0,45 s».
3. AC-518 chưa có FR: thêm FR mới hay dùng FR-273?
4. Hợp đồng `read_urls`/`doc-url` (trên) gửi jig-svc-jenkins, nhất là việc kiểm lại quyền submit PROD lúc POST (Q1-11).
