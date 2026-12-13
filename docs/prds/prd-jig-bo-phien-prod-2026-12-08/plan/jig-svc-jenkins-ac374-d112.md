# PLAN jig-svc-jenkins — AC-374 lập lại theo D-112 / Q1-11 (b), soát AC-375 — 2026-12-13

Đọc mã ở nhánh `feat/bo-phien-prod-2026-12-08`, HEAD `badf8a9`. Số dòng là của HEAD này; AC làm trước đẩy dòng của AC sau, phiên LÀM tìm theo tên hàm.
Chỉ đọc mã. Không chạy app, e2e, Jenkins thật. Thay cho §5 (AC-374) và §1.4 phần `quyen` của `plan/jig-svc-jenkins.md`; §5.1 (đường A/B, luật `submitter`) giữ nguyên ý, chỉ đổi nơi gọi và nơi đệm.

## 0. Điều đã đổi so với plan cũ
| Plan cũ (§5.2) | Theo D-112 / Q1-11 (b) |
|---|---|
| `waiting_read doc` gọi `chon_duong`, `ai_toi`, `quyen_submit` cho mỗi build PROD trong lượt đọc 25 s | `waiting_read doc` **không** gọi gì thêm. Quyền gắn ở cầu từ đệm, sau khi tiến trình con trả |
| Đệm `submit_right` 60 s, khoá URL build; `_hoc` khoá `(địa chỉ PROD, key, action)` | Đệm 10 phút ở cầu, khoá `(địa chỉ PROD, id user Jenkins, url build, id input)`. Đệm quá 60 s thì kiểm nền (một lượt, single-flight). Không khoá theo token, cầu không giữ token (D-111) |
| POST kiểm lại bằng `submit_right(url, new=True)` | POST kiểm lại bằng một lệnh đọc mới (`quyen-duyet`), ghi lại đệm. Đường gọi: `waiting_src.check_submit` (AC-374c), sau này đi trong `doc-url` của AC-507 |
| Quyền theo job (`/jenkins/quyen?env=PROD`) đệm `runner.memo` 600 s, đọc đồng bộ | Cùng luật D-112: trả đệm ngay, kiểm nền khi quá 60 s, khoá `(địa chỉ PROD, id user, env)` |

## 1. Hiện trạng (HEAD badf8a9)
- **AC-506, AC-507 chưa có trên nhánh nào** (`git log --all` chỉ có commit tài liệu `b0b2fd8`). AC-505, 508, 509 có.
  - AC-374 theo plan này **không cần chờ** AC-506/507:
    - Kiểm nền chạy ngoài lượt poll, nên đọc tuần tự trong một tiến trình con vẫn chấp nhận được (đường A: 1 lời gọi mỗi build PROD + 2 lời gọi mỗi lượt; 8 build ≈ 10 lời gọi).
    - Đường B (trang HTML, ~2 GET mỗi job) mới cần song song. Song song trong cùng tiến trình đụng bẫy `set_pause` (`jenkins_cfm.py:82-98`, tệp tạm theo pid). Ai làm trước (374a hay AC-506) thêm `_PAUSE_LOCK` trong `set_pause`; cái sau dùng lại. Không chép cách thay `globals()` của `table()`.
  - Thứ tự §7 PRD tăng tốc («AC-506 trước AC-374, cùng `waiting_read.py:62-94`») **hết lý do** sau D-112: AC-374 không còn sửa vòng đọc trong `waiting_read.read_jenkins` (`:67-109`). Đề nghị lead bỏ ràng buộc này (Q-374-1).
  - Đường POST: AC-507 (`waiting_read doc-url`, `waiting_src.read_urls`) + AC-520 (cho) là chỗ đúng để kiểm lại lúc POST. Không chờ được thì AC-374c đưa `waiting_src.check_submit` dùng riêng; AC-507 sau gọi lại nó.
- **Waiting (cho) đã xong AC-376/377/378/414.** Đang dùng:
  - `build.quyen.submit` (true/false/null), `build.ly_do.submit`, `build.cum` (`man/cho/cau/approve.py:136-140` `denied`; trang `man/cho/trang/*.js:81-83` `qOf`).
  - `board.learned` riêng (`man/cho/cau/board.py:38-67`, TTL 600 s, khoá `(url, id input)` theo mã Project), `board.overlay` gọi ở `board.py:136` (view) và `approve.py:163` (POST).
  - POST đọc lại cả Jenkins: `approve.py:157` `waiting_src.read(du_an.code(), "jenkins")`; 403 thì `board.learn_denied` (`:193-194`).
- **Chưa có ở phía Jenkins:** `quyen`, `ly_do`, `quyen_luc` trên build PROD; `client.learn_denied`, `overlay_denied`, `submit_right`; lệnh `quyen`, `quyen-duyet`; `nguon/jenkins/quyen_doc.py`.
- **Id user Jenkins:** `jenkins_cfm.ready()` (`:204-232`) có `who = d["id"]` nhưng chỉ in `danh_tinh` = `"id (fullName)"`. `prod_access` chuẩn hoá dòng về `KHOA` (`cau/prod_access.py:27`), nên khoá đệm phải lấy id từ đệm riêng của client (`client._prod`, `nguon/jenkins/client.py:87`), không đọc lại từ `prod_access`.

## 2. Hợp đồng cho Waiting (jig-svc-cho)

### 2.1 Không đổi khuôn build (cho dùng ngay sau AC-374b, không sửa mã)
Build `cum == "prod"` trong kết quả `waiting_src.read(...)` có thêm:
```
"quyen":     {"submit": true | false | null},
"ly_do":     {"submit": "<câu; rỗng khi true>"},
"quyen_luc": <epoch giây của lần đọc quyền, 0 khi chưa đọc>
```
- Build nonprod **không có** khoá `quyen` (cho coi là «không áp dụng», như hiện nay).
- `null` có hai câu:
  - chưa có trong đệm (đang kiểm nền, hay C-PROD-1 chưa `san_sang`): `Permission not checked yet.`
  - đã đọc mà Jenkins không lộ (đường B, lỗi đọc): `Permission not checked: Jenkins PROD did not report who can approve.`
- `false`, câu theo luật `submitter` (giữ của plan cũ §1.4):
  - `You are not an approver of this step (submitter: <danh sách>).`
  - `Your Jenkins PROD user cannot build this job.`
  - đã học từ 403: `Jenkins PROD refused this step for your account (403).` (trùng `board.DENIED` để hai bên một câu).
- Gắn ở **cầu**, trong `waiting_src.read` (`nguon/jenkins/waiting_src.py:40-49`), chỉ đọc đệm. Lượt poll không sinh lời gọi Jenkins nào thêm, không chờ kiểm nền.

### 2.2 Hàm phía cầu `nguon/jenkins/client.py` (cho gọi ở AC riêng của cho)
| Hàm | Làm gì | Gọi Jenkins? |
|---|---|---|
| `submit_overlay(b: dict) -> dict` | Trả bản sao build có `quyen/ly_do/quyen_luc` từ đệm (kể cả mục đã học 403). Build nonprod trả nguyên. Đệm quá 60 s hay thiếu → xếp kiểm nền | Không, chỉ xếp hàng nền |
| `learn_denied(url, id_input, action="submit")` | Ghi mục đã bị 403, giữ 10 phút; Refresh không xoá; `forget_prod()` (lưu/quên token, 401) xoá | Không |
| `submit_rights_forget()` | Bỏ đệm quyền đọc được (không bỏ mục đã học). Refresh của Waiting | Không |

`nguon/jenkins/waiting_src.py`:
| Hàm | Làm gì |
|---|---|
| `check_submit(project, pairs) -> {(url, id): {"submit", "ly_do", "luc"}}` | Đọc **mới** quyền submit cho các build PROD đã tick (lệnh `quyen-duyet`), ghi lại đệm, rồi đè mục đã học 403. Dùng lúc POST. Lỗi đọc → `null`, không ném |

### 2.3 Việc của cho (AC riêng, lead đánh mã; đề nghị đi ngay sau 374c)
- `board.py:136` `overlay(b["du_an"], b)` → `jk.submit_overlay(b)`; bỏ `board.learned`, `board.learn_denied`, `board.overlay` (`:38-67`), bỏ `learned.pop` trong `drop` (`:48`).
- `approve.py:163` thay `board.overlay(code, b)` bằng gắn kết quả `waiting_src.check_submit(code, [(url,id) của build cụm prod])`.
- `approve.py:193-194` → `jk.learn_denied(b["url"], b["id"])` + `board.forget(code, "jenkins")`.
- Khi AC-520 (cho) chuyển sang `read_urls`, bỏ lời gọi `check_submit` riêng: `read_urls` đã trả quyền mới (AC-507).
- Test của cho (`man/cho/tests/cho_duyet.py` các ca AC-377) đổi nguồn đè từ `board.learned` sang `client.learn_denied`.

## 3. AC đề nghị (mã tạm; lead đánh mã)

### AC-374a — đọc quyền ở tiến trình con (M)
Lệnh mới, chỉ GET, không qua `PAUSE` 15 phút, không gắn vào đường poll.
- **Tệp:dòng**
  - `nguon/jenkins/quyen_doc.py` (mới): `chon_duong`, `ai_toi`, `quyen_job_A`, `quyen_job_B`, `quyen_submit` y §5.1 plan cũ (Blue Ocean `permissions.start/configure`; liên kết thanh bên; `submitter` so `whoAmI.authorities` + `admin`). Lỗi đọc một mục → `null`, không ném.
  - `jenkins_cfm.py:944-1001` `main_entry`: thêm
    - `quyen <env>` → `{"toi": id, "duong": "A"|"B", "job": {repo: {"quyen": {"build","replay"}, "ly_do": {...}}}, "luc", "luc_ms", "x_jenkins"}`;
    - `quyen-duyet <url>#<id input> …` (≤ 40, như `waiting_read.URL_MAX`) → `{"toi": id, "duong", "duyet": {"<url>#<id>": {"submit", "ly_do"}}, "luc"}`.
    - Cả hai chạy `ready()` (`:204`) trước; khác `san_sang` thì in `{"toi": "", "san_sang": <C-PROD-1>, "job"|"duyet": {}}` và không gọi gì thêm.
  - `jenkins_cfm.py:941` `READS`: thêm `quyen`, `quyen-duyet` (lỗi in `JIG_LOI`, không traceback). `PAUSE` (`:946`) không thêm.
  - `jenkins_cfm.py:204-232` `ready()`: dòng `san_sang` thêm khoá `id` (= `who`). `prod_access` bỏ khoá này khi chuẩn hoá; client giữ (374b). Kiểm `man/jenkins/tests/jenkins_san_sang.py` có ca so đúng tập khoá không; có thì sửa ca đó trong AC này.
  - `jenkins_cfm.py:82-98` `set_pause`: thêm `_PAUSE_LOCK` (nếu AC-506 chưa thêm) — chỉ cần khi đường B chạy song song (`FIND_PAR` 8).
- **Test đơn vị:** `man/jenkins/tests/jenkins_quyen.py` (mới) trên `gia_jenkins.py` mở rộng (`blue`, `perm`, `an`, `sidebar`, `whoami`, `admin`, `steps`) — ca 1–9, 11–13 của §5.3 plan cũ, thêm:
  - ca 15: `quyen-duyet` hai build, một `submitter` chứa nhóm của user, một không → `true`/`false`; khoá kết quả đúng `url#id`.
  - ca 16: `ready()` in `id`; `prod_access.put` không giữ `id` trong dòng trả.
- **Falsifier:** (PRD) job A có Build, B không: B bật hoặc A tắt; A có Build không có Configure: `replay` A khác false; `submitter` = nhóm G, user ngoài G, không admin: `submit` khác false. Thêm: `gia.calls` có POST, GET `…/build`, `…/buildWithParameters`; `quyen` chạy khi `PAUSE` đang ghi 403 mà trả «paused».
- **receipt:** `python3 tools/bien_lai.py AC-374a man/jenkins/tests/jenkins_quyen.py man/jenkins/tests/jenkins_san_sang.py`
- **scope:** `jenkins_cfm.py`, `nguon/jenkins/quyen_doc.py`, `man/jenkins/tests/jenkins_quyen.py`, `man/jenkins/tests/gia_jenkins.py`, `man/jenkins/tests/jenkins_san_sang.py`, `man/jenkins/tests/TESTS`, `nguon/jenkins/TESTS`
- **e2e (Authority, TEST, chỉ ghi):** §5.4 bước 1, 2, 3, 4, 5, 8, 9 plan cũ, gọi thẳng `python3 jenkins_cfm.py quyen PROD` và `quyen-duyet` trên Mac (Project ClassForMe), xem access log.

### AC-374b — đệm quyền ở cầu 10 phút, khoá id user, kiểm nền khi quá 60 s; Waiting đọc qua đệm (M)
- **Tệp:dòng**
  - `nguon/jenkins/client.py:84-149` (khối C-PROD-1):
    - `ready_row` (`:108-122`): giữ `id` của dòng con; thêm `prod_user() -> str` đọc `_prod` (không mạng; hết hạn vẫn trả id cũ, `""` khi chưa từng `san_sang`).
    - Đệm mới `_rights: dict[key, (luc, giá trị)]`, `_rights_lock`, `_hoc` (đã học 403). Khoá: `(địa chỉ PROD, id user, "duyet", url, id input)` và `(địa chỉ PROD, id user, "job", env)`. `RIGHTS_TTL = 600`, `RIGHTS_STALE = 60`, `LEARN_TTL = 600`.
    - `submit_overlay(b)` (§2.2); `_queue_submit(project, pairs)`: single-flight theo `(địa chỉ PROD, id user)`, một luồng nền chạy `runner.run("quyen-duyet", *[f"{u}#{i}"], limit=45, project=…)`, ghi đệm theo `toi` con trả (token đổi user thì khoá mới, mục cũ hết hạn tự nhiên).
    - `job_rights(ws, env, fresh=False)`: cùng luật — trả đệm, thiếu/quá 60 s thì kiểm nền `quyen <env>`; `fresh` (Refresh) bỏ đệm đọc rồi kiểm nền; luôn đè `_hoc`.
    - `learn_denied`, `submit_rights_forget`; `forget_prod()` (`:146-149`) xoá thêm `_rights` và `_hoc` (lưu/quên token, 401 — plan.md §1.3).
    - Luồng nền mang `contextvars.copy_context()` như `board.py:139`; không dùng `owner.spawn` (không phải việc của người dùng, không vào chỉ báo tác vụ).
  - `nguon/jenkins/waiting_src.py:40-49` `read`: sau `last_json`, mỗi build `cum == "prod"` → `client.submit_overlay(b)`. Không gọi tiến trình con thêm.
  - `nguon/jenkins/waiting_read.py`: **không sửa** vòng đọc; chỉ docstring `:5-11` ghi «quyền submit gắn ở cầu (D-112)».
- **Test đơn vị:** `man/jenkins/tests/waiting_quyen.py` (mới, trong tiến trình, `runner.run` giả đếm lời gọi, đồng hồ giả):
  1. Đệm trống, build PROD 3 cái: `waiting_src.read` trả ngay `submit: null` + `Permission not checked yet.`, xếp **đúng 1** lượt `quyen-duyet` nền với 3 cặp; lượt đọc thứ hai trong 60 s không xếp thêm.
  2. Sau khi nền ghi: `submit` đúng giá trị con trả, `quyen_luc` > 0.
  3. Đồng hồ +61 s: vẫn trả giá trị cũ, xếp 1 lượt nền. +601 s không kiểm được: `null`.
  4. `prod_user()` đổi từ `u1` sang `u2`: không dùng mục của `u1`.
  5. `learn_denied(url,id)` rồi nền trả `true`: vẫn `false` kèm câu 403; `submit_rights_forget()` không xoá; `forget_prod()` xoá.
  6. Build nonprod: không có khoá `quyen`; không xếp gì.
  7. Lượt poll: số tiến trình con chạy đồng bộ trong `read` = 1 (chỉ `doc`), bất kể đệm.
  8. Khoá đệm không chứa chuỗi token (`JENKINS_PROD_TOKEN` giả) — D-111.
- **Falsifier:** lượt poll (`waiting_src.read`) chờ hay gọi `quyen-duyet` đồng bộ; đệm quá 60 s mà không có kiểm nền; hai lượt nền cùng user chạy chồng; khoá theo token; mục đã học 403 bị Refresh xoá.
- **receipt:** `python3 tools/bien_lai.py AC-374b man/jenkins/tests/waiting_quyen.py man/jenkins/tests/waiting_cum.py`
- **scope:** `nguon/jenkins/client.py`, `nguon/jenkins/waiting_src.py`, `nguon/jenkins/waiting_read.py`, `man/jenkins/tests/waiting_quyen.py`, `man/jenkins/tests/TESTS`, `nguon/jenkins/TESTS`
- **Hồi quy phải chạy:** `man/cho/tests/cho_duyet.py` (cho chưa sửa vẫn xanh: khuôn build không đổi, `board.overlay` vẫn đè được).
- **e2e (chỉ ghi):** Waiting có build PROD chờ, u1 không thuộc `submitter`: lần mở đầu dòng bật kèm «not checked yet», ≤ 30 s sau (một chu kỳ trang + nền) dòng tắt kèm câu `submitter`. Access log: các lượt poll 30 s không sinh GET `/blue/…/steps` mới cho tới khi qua 60 s.
- **Phụ thuộc:** 374a.

### AC-374c — kiểm lại lúc POST (S)
- **Tệp:dòng:** `nguon/jenkins/waiting_src.py` thêm `check_submit(project, pairs)` (§2.2): gọi đồng bộ `quyen-duyet` (limit 20 s), ghi đệm, đè `_hoc`. Lỗi/quá giờ → mọi cặp `null` (Q-A: Jenkins là chốt cuối).
- **Test đơn vị:** thêm vào `waiting_quyen.py`:
  9. Đệm nói `true`, `check_submit` đọc mới ra `false` → trả `false` và đệm đổi theo.
  10. `check_submit` chỉ gửi cặp đã truyền (không đọc build khác), một tiến trình con.
  11. Con quá giờ → `null`, không ném.
- **Falsifier:** POST dùng đệm cũ khi đọc mới trả `false`; `check_submit` đọc lại cả hàng chờ.
- **receipt:** `python3 tools/bien_lai.py AC-374c man/jenkins/tests/waiting_quyen.py`
- **scope:** `nguon/jenkins/waiting_src.py`, `man/jenkins/tests/waiting_quyen.py`
- **Ghi chú:** khi AC-507 làm, `doc-url --quyen` gọi chung phần đọc của `quyen-duyet` và ghi đệm qua cùng hàm; `check_submit` giữ làm lớp mỏng hoặc gộp vào `read_urls`.
- **Phụ thuộc:** 374b. Có tác dụng khi cho làm AC ở §2.3.

### AC-374d — màn Jenkins: nút theo quyền từng job, học 403 (M)
- **Tệp:dòng**
  - `man/jenkins/cau/__init__.py:28-40` `ready`: env cụm prod và `san_sang` → thêm `"job": jk.job_rights(ws, env, fresh="moi" in q)`, `"duong"`. Không chặn (đệm + nền).
  - `man/jenkins/cau/jenkins.py`, học 403 (cụm prod):
    - `run_batch` `:221-231` sau `trigger`: `runner.classify(rc, out)["kieu"] == "quyen"` → `jk.learn_job_denied(env, m["ten"], "build")`.
    - `replay_begin` `:401-405`: `r.get("kieu") == "quyen"` → `"replay"` hay `"build"` (helm).
  - `man/jenkins/trang/jenkins.js`:
    - `pgOf/pgOff/pgAttr` `:218-220` nhận `quyen` theo job: `JIG.prodGate(pgSrc(), {quyen: d.pa.job[svc].quyen, ly_do: …}, act)`; nút hàng `:321-326`, ô `data-rsel` `:335`, nút Replay lô `:397`, drawer Trigger `:751` (ô check `build=false` tắt kèm lý do cạnh dòng).
    - `readPa` `:224-239`: `job` đổi thì vẽ lại; sau một lần ghi PROD bị 403 gọi lại `/jenkins/quyen` (không `moi`).
  - `man/jenkins/tests/so_dom.cjs:125`, `trang_thai.cjs:188`: đáp giả giữ nguyên (không PROD) — đo 1:1 không đổi.
- **Test đơn vị:** `jenkins_midnight.test.cjs` (cầu giả `job` A bật, B `build=false`, C `null`) như §5.3 plan cũ; `jenkins_quyen.py` ca 10 (403 lúc trigger → lần `job_rights` sau B false kèm câu 403; Activity `tu_choi`).
- **Falsifier:** (PRD) ghi job A bị 403, lần sau A vẫn bật; lý do chỉ nằm trong `title`; nút C (`null`) tắt.
- **receipt:** `python3 tools/bien_lai.py AC-374d man/jenkins/tests/jenkins_midnight.test.cjs man/jenkins/tests/jenkins_quyen.py man/jenkins/tests/jenkins_1_1_dom.test.cjs`
- **scope:** `man/jenkins/cau/__init__.py`, `man/jenkins/cau/jenkins.py`, `man/jenkins/trang/jenkins.js`, `man/jenkins/trang/jenkins.css`, `nguon/jenkins/client.py`, `man/jenkins/tests/**`
- **e2e (chỉ ghi):** §5.4 bước 3, 4, 7 plan cũ trên màn; thêm: mở tab PROD lần đầu, nút bật kèm «not checked yet» rồi đổi trong ≤ 3 s (PA_MS hỏi lại khi `job` còn rỗng).
- **Phụ thuộc:** 374a, 374b. Có thể song song với 374c.

### Ánh xạ falsifier PRD AC-374 → AC con
| Falsifier PRD | AC |
|---|---|
| B bật hoặc A tắt | 374a (dữ liệu) + 374d (nút) |
| A không có Configure mà Replay bật | 374a + 374d |
| `submitter` = G, user ngoài G, `submit` khác false | 374a (đọc) + 374b (tới Waiting) |
| Ghi A bị 403, lần sau A vẫn bật | 374d (job), 374b `learn_denied` (build) |
| D-112: poll không đọc quyền, đệm 10 phút khoá id user, POST kiểm lại | 374b, 374c |

## 4. AC-375 — có phải sửa vì D-112 không
**Nội dung không đổi** (D-112 chỉ nói đọc quyền). Có ba điểm cần sửa ở plan/đơn vị:
1. **Bỏ `AC-374` khỏi `after`** (`units-cho.toml:184`). Plan cũ đặt test của AC-375 trong `jenkins_quyen.py` của AC-374, chỉ vì tiện. Đề nghị test riêng `man/jenkins/tests/jenkins_ghi_prod.py`; AC-375 làm được ngay (AC-362, AC-371 đã vào: `806e6da`, `e5a8812`).
   - receipt mới: `python3 tools/bien_lai.py AC-375 man/jenkins/tests/jenkins_hang.py man/jenkins/tests/jenkins_ghi_prod.py man/jenkins/tests/jenkins_midnight.test.cjs`.
2. **Tệp:dòng theo HEAD:**
   - `man/jenkins/cau/jenkins.py:449` `from cau import confirm, prod_session` → `confirm`; `:456` `prod_session.gate(env) or confirm.typed(env, d)` → `confirm.typed(env, d)`.
   - Docstring/comment nhắc phiên PROD: `:294-295`, `:385-386`, `:447-448`; `man/jenkins/cau/__init__.py:74` («chốt PROD»).
   - AC-389 (phần Jenkins): `nguon="jenkins"` khi `to_chuc.cluster(env) == "prod"` ở `log_action` `:225`, `:246`, `:404`, `:413`; `:404` `"loi"` → `"tu_choi"` khi `r.get("kieu") == "quyen"` hay 401.
   - `man/jenkins/trang/jenkins.js:25` nhãn `'prod-sign-in': 'Sign in to PROD'` → `'PROD sign-in (old)'`, `'prod-sign-out'` → `'PROD sign-out (old)'` (lead chốt, plan.md:47-49).
3. **Học 403 không nằm trong AC-375** (thuộc 374d); AC-375 chỉ ghi Activity `tu_choi`.

Falsifier giữ: token/quyền giả đủ mà `/ke-hoach`, `/chay`, `/jenkins/replay`, Rebuild ở PROD bị từ chối vì lý do khác gõ env hay mã. Thêm: `rg 'prod_session|Sign in to PROD' man/jenkins nguon/jenkins jenkins_cfm.py` còn kết quả.

## 5. Chạm lõi, chủ khác, stack
- **Lõi:** không. Không thêm kiểu vào `runner.BRIDGE_ERROR`; luồng nền dùng `threading` của client, không đụng `owner.spawn`.
- **Chủ khác:**
  - **cho:** AC riêng ở §2.3 (bỏ `board.learned`, gọi `submit_overlay`, `check_submit`, `learn_denied`). Đến lúc đó Waiting vẫn chạy đúng khuôn nhờ `waiting_src.read` gắn sẵn (374b), nhưng POST chưa kiểm mới (dùng đệm ≤ 10 phút + Jenkins 403).
  - **lead:** sửa `units-cho.toml` (tách AC-374, đổi `after`/receipt AC-375), bỏ ràng buộc «AC-506 trước AC-374» ở §7 PRD tăng tốc.
  - **setup/vo:** không.
- **Stack:** không đổi (stdlib `threading`, `concurrent.futures`, `re`; `node --test`).

## 6. Câu hỏi mở cho Authority (mỗi câu có mặc định đề nghị)
- **Q-374-1.** Bỏ ràng buộc «AC-506 trước AC-374» (§7 PRD tăng tốc) vì AC-374 không còn sửa vòng đọc `waiting_read`? **Mặc định: bỏ.** AC-506 sau đó đưa kiểm nền `quyen-duyet` vào pool của nó.
- **Q-374-2.** Build PROD mới thấy lần đầu (đệm chưa có): `null` kèm «Permission not checked yet.», tích sẵn theo Q-P1, hay tắt «Checking permission…» tới khi nền xong? **Mặc định: `null` như Q-A/Q-P1** (không thêm trạng thái mới cho cho; POST kiểm lại vẫn chặn được).
- **Q-374-3.** Quyền theo job ở màn Jenkins cũng theo D-112 (đệm 10 phút, kiểm nền khi quá 60 s, không đọc đồng bộ khi mở tab PROD)? **Mặc định: có** (đường B tới ~40 GET, đọc đồng bộ thì tab PROD chậm vài giây).
- **Q-374-4.** Kiểm lại lúc POST: làm `check_submit` (374c) ngay để cho dùng, hay đợi AC-507/AC-520? **Mặc định: làm 374c ngay**, AC-507 dùng lại.
- **Q-374-5.** Hết 10 phút mà nền chưa kiểm lại được (VPN rớt): giữ giá trị cũ hay về `null`? **Mặc định: về `null`** (đúng TTL Q1-11; Jenkins vẫn là chốt cuối).

## 7. Thứ tự đề nghị
AC-375 (S, làm ngay) → 374a (M) → 374b (M) → 374c (S) ∥ 374d (M) → AC cho §2.3 (S). AC-506/507 độc lập; ai sau rebase theo `set_pause`/`_PAUSE_LOCK` và `quyen-duyet`.
