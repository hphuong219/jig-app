# PLAN jig-svc-jenkins — tăng tốc Nhóm 2 (AC-506, phần `waiting_read doc-url` của AC-507), 2026-12-10

Mã đọc: `origin/perf/tang-toc-2026-12-08` (Nhóm 1, 6c45270). Nhóm 1 không chạm `nguon/jenkins/waiting_read.py`, `waiting_src.py`, `man/cho/cau/approve.py`, nên số dòng dưới đây cũng là của main 7b71290.
**Lưu ý dòng:** AC-359, AC-360 (PRD bỏ phiên PROD) sửa `read_jenkins` `:62-94` và `read` `:132-139` trước AC-506 (D-114, §7). Phiên LÀM đối chiếu lại số dòng sau khi nhánh rebase; tên hàm dưới đây giữ nguyên.
Không đổi stack (chỉ `concurrent.futures`, `threading` của thư viện chuẩn, đã dùng trong `jenkins_cfm.py:13,16`).

## 0. Tóm tắt
| AC | Tệp chính | Test receipt | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-506 | `nguon/jenkins/waiting_read.py` `read_jenkins`/`read`; `jenkins_cfm.py` `set_pause` + bộ ghi tạm ngừng theo luồng | `man/jenkins/tests/waiting_song_song.py` (mới) + `man/cho/tests/cho_duyet.py` (hồi quy, không sửa) | sau AC-359, AC-360; trước AC-374 | M |
| AC-507 (chỉ phần jenkins; `approve.py` là AC-520 của cho) | `waiting_read.py` lệnh `doc-url` (có kiểm `submit` PROD); `nguon/jenkins/waiting_src.py` hàm `read_urls` | `man/jenkins/tests/waiting_song_song.py` (ca AC-507) | sau AC-506 (`one_build`, bộ ghi tạm ngừng) và AC-374 (`quyen_doc.quyen_submit`, đệm `ai_toi`); AC-520 (cho) sau AC-507, AC-377, AC-378 | S (S–M nếu tính phần kiểm `submit`) |

Thứ tự đề nghị của tôi: AC-359 → AC-360 → **AC-506** → AC-373 → AC-374 (theo Q1-11 b, §3) → **AC-507** → AC-520 (cho). Song song được với Git, Argo, Secrets, Khung.

## 1. AC-506 — `waiting_read doc` đọc song song — M

### 1.1 Tệp:dòng
**`jenkins_cfm.py`** (của tôi)
- `:82-96` `set_pause`: thêm `_PAUSE_LOCK = threading.Lock()` bọc đọc–sửa–ghi; tên tệp tạm `PAUSE_FILE.with_suffix(f".{os.getpid()}.{threading.get_ident()}.tmp")`.
- Thêm cạnh `set_pause` bộ ghi theo luồng: `_PAUSE_REC = threading.local()`; trong `set_pause`, `log = getattr(_PAUSE_REC, "log", None)` khác `None` thì chỉ `log.append((base, code))` rồi trả. Hàm `recorded(fn, *a) -> (giá trị, lỗi, log)`: đặt `_PAUSE_REC.log = []`, chạy `fn`, bắt `BaseException` (kể cả `SystemExit` của skill, `NotSet`), `finally` xoá `log`. Hàm `replay(log)`: gọi `set_pause` thật theo thứ tự.
  - Lý do: cách AC-453 (`table()` `:238-254` thay `globals()["set_pause"]` + `threading.local` chưa khởi tạo) làm luồng khác gọi `Guarded.get` cùng lúc ném `AttributeError` (MEMORY 2026-12-10). Bộ ghi theo `getattr(..., None)` thì luồng không ghi rơi về đường có khoá.
  - `table()` `:238-254` chuyển sang `recorded`/`replay` (bỏ thay `globals`). Hành vi không đổi; hồi quy bằng `man/jenkins/tests/jenkins_bang_song_song.py` (AC-453) và `jenkins_prod_tu_choi.py`. Nếu lead muốn giữ AC-453 nguyên thì bỏ bước này, AC-506 vẫn đúng.
- `Guarded.call` `:120-128` gọi `set_pause` theo tên module — giữ nguyên.

**`nguon/jenkins/waiting_read.py`** (của tôi)
- `:62-94` `read_jenkins` tách ba hàm, không đổi khuôn JSON:
  - `one_build(jk, b, k, which, mine) -> dict | None`: `J.inputs` (`:80`); có input thì `api/json` (`:83`) ∥ `stages()` (`:84`) trong pool 2; dựng đúng dict `:87-91`. Mỗi việc trong `K.recorded`.
  - `read_cum(which, cum_envs) -> (builds, loi, log)`: (sau AC-359: kiểm `token_state` trước); `jenkins_of`; `/me` (`:73`) ∥ `J.running` (`:76`) pool 2; lọc `owner_of`; `ThreadPoolExecutor(WAIT_PAR)` `map(one_build, sorted(...))` — `map` giữ thứ tự tuần tự. Log tạm ngừng gom theo thứ tự `/me`, `running`, rồi từng build (inputs, api/json, wfapi) như bản tuần tự. Lỗi của cụm → trả `loi`, không ném.
  - `read_jenkins(out)`: pool 2 cụm `map(read_cum, sorted(by.items()))`; luồng chính `K.replay(log)` theo thứ tự cụm, rồi ghép `build`, `loi.jenkins` = lỗi đầu theo thứ tự cụm (`setdefault` như `:93`; sau AC-359 lỗi PROD vào `cum_loi.prod`). `sort` theo `cho_tu` `:94` giữ nguyên (sắp ổn định, đầu vào cùng thứ tự với bản cũ).
  - `WAIT_PAR = 6` (mỗi cụm). Tổng HTTP đồng thời ≤ 12 hai cụm. PRD ghi «pool ≤ 6»: nếu lead hiểu là tổng thì đặt 3 mỗi cụm — số đo nguyên mẫu 0,75 s là 2 × 6; 2 × 3 ước 1,0–1,1 s, vẫn < 1,5 s. **Câu hỏi Q-P1 cho lead.**
- `:132-139` `read`: `which == "all"` thì `read_jenkins` ∥ `read_gitlab` trong pool 2, mỗi bên ghi vào dict riêng (`loi`, `build` / `mr`, `mr_da`, `nhom`, `mot_phan`) rồi luồng chính ghép theo thứ tự cũ; bọc `run_part` của AC-360 giữ nguyên (`SystemExit` trong luồng đi qua `future.result()`). `K.mr_read` (`jenkins_cfm.py:372`) không qua `Guarded` nên không đụng `set_pause`.
- `main` `:178-184`: `K.PAUSE = True` giữ nguyên.
- Docstring `:2-10`: ghi «đọc song song, kết quả như tuần tự».

### 1.2 Test receipt và đo
- **`man/jenkins/tests/waiting_song_song.py`** (mới, chứa chuỗi `AC-506`, `AC-507`): skill giả theo khuôn nguyên mẫu (scratchpad `do506/do.py`, MEMORY 2026-12-10) — trễ 0,15 s mỗi lời gọi, đếm lời gọi bằng `threading.Lock` + `atexit` in `CALLS n` ra stderr; 2 cụm, 8 build chờ + 6 chạy không chờ, có hai build cùng `cho_tu` để bắt sai thứ tự. HOME, DEVOPS_TOOL_HOME tạm như `jenkins_bang_song_song.py`.
  - Ca AC-506: (1) `doc jenkins` < 1,5 s và `CALLS == 34`; (2) JSON `build` đúng từng byte danh sách mong đợi (tính từ dữ liệu giả, thứ tự như bản tuần tự); (3) cụm PROD ném `SystemExit(2)` ở `jenkins_of` → `build` nonprod đủ 6, cụm PROD vào `cum_loi.prod` (sau AC-359) hay `loi.jenkins`; (4) cụm PROD 401 chậm, nonprod 403 nhanh → tệp tạm ngừng có đúng hai mục, `loi` theo thứ tự cụm như tuần tự; (5) `doc all` với GitLab trễ: tổng ≈ max(Jenkins, GitLab), không cộng; (6) 50 luồng gọi `set_pause` cùng lúc → `PAUSE_FILE` là JSON hợp lệ, không còn tệp `.tmp`.
  - Chế độ đo `--do`: chỉ in `giây`, `CALLS` (không kiểm), để đo «trước» trên commit cũ (`git worktree` ở commit trước AC-506) và «sau» — ghi cả hai vào `do.md` (AC-517). Số trước đã đo 2026-12-10: 34 lời gọi, 5,26 s.
- Thêm vào `man/jenkins/tests/TESTS` **và** `nguon/jenkins/TESTS` (để `make test-man MAN=cho` chạy).
- Hồi quy: `man/cho/tests/cho_duyet.py`, `man/jenkins/tests/waiting_cum.py` (AC-359/360), `jenkins_bang_song_song.py`, `jenkins_prod_tu_choi.py`.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-506 man/jenkins/tests/waiting_song_song.py man/cho/tests/cho_duyet.py man/jenkins/tests/jenkins_bang_song_song.py`
- e2e: không có e2e riêng. Phiên khác có thể chạy `tests/e2e_cho_midnight_wk.sh` (của cho) như hồi quy; phiên LÀM không viết e2e.

### 1.3 Khai đơn vị (`.shield/units.toml`)
```
id = "AC-506"; type = "AC"; fr = ["FR-273"]; chu = "jig-svc-jenkins"
title = "waiting_read doc đọc hai cụm, build chờ, Jenkins∥GitLab song song; set_pause an toàn đa luồng"
scope = ["nguon/jenkins/waiting_read.py", "jenkins_cfm.py", "man/jenkins/tests/waiting_song_song.py", "man/jenkins/tests/TESTS", "nguon/jenkins/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-506 man/jenkins/tests/waiting_song_song.py man/cho/tests/cho_duyet.py man/jenkins/tests/jenkins_bang_song_song.py"
falsifier = "Skill giả trễ 0,15 s, 2 cụm, 8 chờ + 6 chạy: doc jenkins > 1,5 s, số lời gọi khác 34, JSON build khác bản tuần tự từng byte, cụm PROD SystemExit mà build nonprod thiếu, 50 luồng set_pause mà PAUSE_FILE hỏng hay còn .tmp, hoặc cho_duyet.py đỏ thì sai"
after = ["AC-359", "AC-360"]
```
(`tests/pham_vi.py` không cần sửa nếu chỉ thêm dòng pham-vi bên dưới; nếu phép quét đòi tên `_PAUSE_LOCK`, `_PAUSE_REC` là bộ nhớ toàn cục thì lead thêm hai tên đó vào dòng `jenkins_cfm.set_pause`.)

### 1.4 Dòng pham-vi.md (lead sửa)
- Thêm: `| waiting_read.read_jenkins(), waiting_read.read() (AC-506) | Project | pool cụm × pool build (WAIT_PAR) và Jenkins∥GitLab trong tiến trình con waiting_read: cả tiến trình chỉ một Project (JIG_DU_AN); set_pause ghi lại theo luồng rồi phát theo thứ tự cụm, build | man/jenkins/tests/waiting_song_song.py |`
- Thêm: `| jenkins_cfm._PAUSE_LOCK, jenkins_cfm._PAUSE_REC, jenkins_cfm.set_pause() (AC-506) | không theo Project | khoá ghi PAUSE_FILE trong một tiến trình con; bộ ghi theo luồng của recorded() | man/jenkins/tests/waiting_song_song.py |`
- Sửa dòng `jenkins_cfm.table() (AC-453)` `:35`: «set_pause ghi lại qua jenkins_cfm.recorded() rồi phát theo thứ tự env» (nếu làm bước chuyển `table()`).

## 2. AC-507 — `waiting_read doc-url` (chỉ phần jenkins; phần `approve.py` = AC-520 của cho) — S

**Tên chốt (hợp đồng với cho, AC-520):**
- Cầu: `nguon/jenkins/waiting_src.read_urls(project: str, pairs: list[tuple[str, str]]) -> dict` — `pairs` là (url build, id input) đã tick; trả cùng khuôn `waiting_src.read(project, "jenkins")`, build cụm PROD **luôn** có `quyen.submit`, `ly_do.submit`, `quyen_luc` đọc mới lúc gọi (Q1-11 b: kiểm lại lúc POST).
- Tiến trình con: `waiting_read.py doc-url [--ai <id user Jenkins PROD>] <url> <id> [<url> <id>…]`.
- `read_urls` tự lấy id user từ `danh_tinh` C-PROD-1 và `ai_toi` từ đệm cầu 10 phút (`client`, AC-374); cho không phải truyền gì về quyền.

### 2.1 Tệp:dòng
**`nguon/jenkins/waiting_read.py`**
- Lệnh mới `doc-url <url> <id input> [<url> <id>…]` trong `main` `:176-188` (cạnh `xu-ly` `:185`); tối đa `URL_MAX` (`:29`) cặp, khử trùng lặp.
- Hàm `read_urls(pairs) -> dict` cùng khuôn với `read("jenkins")`: `{du_an, ten, envs, build, loi, cum_loi, chua_dat, nguon: ["jenkins"], mr: [], mr_da: [], nhom: "", mot_phan: {}}`.
  - Mỗi URL: `owner_of(url, cluster_url(cụm), approval_envs())` cho từng cụm như `handled_one` `:144` (chỉ env có Approval); không khớp → bỏ (approve.py báo «no longer waiting» như nay).
  - Nhóm theo cụm; mỗi cụm `jenkins_of` một lần (không có `/me`, không `J.running`); mỗi build `one_build(..., stages=False)`: `J.inputs` rồi `api/json` — **2 lời gọi mỗi build, 0 mỗi cụm**, pool `WAIT_PAR`, `K.recorded`/`replay` như AC-506.
  - Build không còn input, hay `id` input không còn trong danh sách input → không có trong `build`.
  - Khoá bỏ so với `doc`: `stage`, `cho_tu` lấy `timestamp`, `cua_toi=False` (không đọc `/me`). `approve.answer_waiting` chỉ dùng `url`, `id`, `env`, `repo`, `so`, `duoc`, `rc_tag`, `image_tag`, `cum` (`approve.py:148-170`).
  - Lỗi cụm: như `doc` (sau AC-359: PROD vào `cum_loi.prod`). Chỉ cụm có build được tick mới được đọc, nên PROD lỗi không chặn Approve UAT.
  - `K.PAUSE = False` cho `doc-url`: đây là bước kiểm ngay trước lệnh ghi; luật «lệnh ghi luôn gọi Jenkins» (`jenkins_cfm.py:70`). Khác nay (`doc jenkins` lúc POST đang chịu tạm ngừng 15 phút). **Câu hỏi Q-P2 cho lead** — nếu muốn giữ như cũ thì đặt `True`.
**`nguon/jenkins/waiting_src.py`**
- Thêm `read_urls(project, pairs) -> dict` cạnh `read` `:40-49`: `run("doc-url", *flat, limit=60, project=project)`; lệnh hỏng thì trả cùng khuôn lỗi như `read` (`loi.jenkins`, `loi_lenh`, `rc`). Docstring `:4`.

**Phần cho = AC-520 (không phải tôi, S):** `man/cho/cau/approve.py:144` đổi `waiting_src.read(du_an.code(), "jenkins")` thành `waiting_src.read_urls(du_an.code(), pairs)`; phần còn lại `:145-163` giữ nguyên. Số dòng sẽ lệch sau AC-377/378.

### 2.2 Test receipt
- Ca AC-507 trong `man/jenkins/tests/waiting_song_song.py`: cùng skill giả (8 chờ / 14 chạy, 2 cụm):
  - `doc-url` 1 build UAT: `CALLS == 2`, không có lời gọi `/me`, `computer/api/json` hay `running`; JSON build trùng các khoá ở trên với bản `doc`.
  - 3 build (2 UAT + 1 PREPROD cụm PROD): `CALLS == 6`.
  - Build đã rời hàng chờ (không input) và URL ngoài Project → không có trong `build`.
  - Cụm PROD 401, tick 1 build UAT → build UAT có, không có `loi.jenkins`.
  - Chế độ `--do`: trước (đường cũ `doc jenkins` lúc POST) = 34 lời gọi; sau = 2.
- `receipt_cmd`: `python3 tools/bien_lai.py AC-507 man/jenkins/tests/waiting_song_song.py man/jenkins/tests/jenkins_quyen.py` (AC-520 của cho có receipt riêng ở `cho_duyet.py`).
- Khai đơn vị: `id = "AC-507"`, `fr = ["FR-273"]`, `chu = "jig-svc-jenkins"`. Scope: `["nguon/jenkins/waiting_read.py", "nguon/jenkins/waiting_src.py", "man/jenkins/tests/waiting_song_song.py"]`. `falsifier`: «8 build chờ, Approve 1 build mà lượt kiểm lúc POST gửi > 2 lời gọi Jenkins, hoặc gọi /me hay running; build đã rời hàng chờ vẫn được gửi; PROD 401 làm Approve UAT báo lỗi». `after = ["AC-506", "AC-374"]`. Thêm vào falsifier: «build PROD mà `submitter` không gồm user: `read_urls` trả `quyen.submit` khác false, hay lấy từ đệm 10 phút thay vì đọc mới».
- Ca thêm trong test: build PROD có `submitter` gồm user → `true`; nhóm khác → `false` kèm lý do; đệm `submit` 10 phút nói `true` mà Jenkins nay nói không → `read_urls` vẫn ra `false` (POST không tin đệm); `ai_toi` đã đệm → 3 lời gọi mỗi build PROD, 0 mỗi cụm; chưa đệm → ≤ 3 thêm mỗi cụm; đường B → `null`.
- pham-vi.md: dòng `waiting_src.run()` `:25` đã phủ (tiến trình con nhận `owner.child_env(project)`); thêm tên `waiting_src.read_urls()` vào dòng đó. Pool trong `doc-url` đã phủ bởi dòng AC-506.

## 3. AC-374 (PRD bỏ phiên PROD) theo Q1-11 (b) — ảnh hưởng tới AC-506, AC-507
Q1-11 (b): quyền `submit` PROD đệm ở cầu 10 phút, khoá id user Jenkins, kiểm lại lúc POST. Plan AC-374 (`prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-jenkins.md` §1.4, §5.2) phải sửa như sau:
1. **`waiting_read doc` không đọc quyền.** Bỏ dòng §5.2 «`waiting_read.py:76-91` gắn `quyen`…, `chon_duong`/`ai_toi` mỗi cụm, `quyen_job_A` mỗi env PROD». Hệ quả cho AC-506: pool của AC-506 không có việc quyền; falsifier «số lời gọi không tăng» (34) vẫn giữ sau khi AC-374 vào. `one_build` không nhận tham số quyền.
2. **Đệm ở cầu, `nguon/jenkins/client.py`:** `submit_rights(builds) -> {(url, id): {submit, ly_do, quyen_luc}}`:
   - khoá `(địa chỉ PROD, id user Jenkins, url, id input)`, TTL 600 s; id user lấy từ `danh_tinh` của C-PROD-1 (`prod_access`, AC-373), **không** từ token (D-111/FR-100). `danh_tinh` rỗng → không đệm, trả `null`.
   - mục thiếu đệm: một tiến trình con `jenkins_cfm.py quyen-duyet <url> <id>…` (nhiều build một lần, pool `WAIT_PAR` + `K.recorded` của AC-506), lỗi → `null`, không đệm lỗi.
   - Thêm `ai_toi` (`id`, `nhom`, `admin`, `duong`) đệm riêng 10 phút cùng khoá id user, truyền vào `quyen-duyet` qua tham số để lần kiểm chỉ còn 1 GET `steps` mỗi build.
   - `forget_prod()` xoá cả hai đệm; `learn_denied`/`overlay_denied` giữ như plan.
3. **Ai gọi, lúc nào (cho, AC-377):** `board` chỉ đọc đệm (`overlay` lên build `cum == "prod"`); mục chưa có đệm → `null` («Permission not checked», chọn được, Q-A) và cầu mở kiểm nền (`owner.spawn`) rồi `board.forget` khi xong. D-112 ghi «kiểm nền khi đệm quá 60 s» còn Q1-11 chốt 10 phút: **Q-P3 cho lead** — 60 s là cho C-PROD-1, 600 s cho `submit`? Tôi theo 600 s.
4. **Kiểm lại lúc POST nằm trong `doc-url` (AC-507, bắt buộc, không phải cờ tuỳ chọn):** `doc-url --ai <id user>`: với build `cum == "prod"` gọi `quyen_doc.quyen_submit` (1 GET `steps` mỗi build; `ai_toi` lấy từ đệm cầu truyền vào, thiếu thì đọc `whoAmI` + Blue Ocean = +2–3 mỗi cụm). Như vậy POST chỉ một tiến trình con, không thêm `quyen-duyet` riêng lúc POST. Falsifier AC-507 «≤ số của 1 build + 2 mỗi cụm» vẫn đạt: nonprod 2 lời gọi/build; PROD 3 lời gọi/build khi `ai_toi` đã đệm, ≤ 3 + 3 khi chưa (trường hợp sau vượt «+2 mỗi cụm» 1 lời gọi khi đường A cần `blue/…/user` cho `admin` — **Q-P4**: chấp nhận, hay bỏ `admin` khi kiểm lúc POST).
   - Thứ tự: AC-374 làm `quyen_doc.quyen_submit`, đệm `ai_toi` và `quyen-duyet` (dùng cho kiểm nền của board). AC-377 kiểm POST tạm bằng `quyen-duyet`; AC-507 đưa phép kiểm vào `doc-url`, rồi AC-520 (cho) bỏ lời gọi `quyen-duyet` ở `approve.py` và dùng `read_urls`. Nếu lead cho AC-507 vào trước AC-377 thì AC-377 dùng thẳng `read_urls`, khỏi làm hai lần — tôi đề nghị cách này.
5. Hợp đồng §1.4 (khoá `quyen`, `ly_do`, `quyen_luc` trên build PROD) giữ nguyên với cho; chỉ đổi nơi gắn: cầu (`client.submit_rights` qua `board`) thay cho `waiting_read`.
6. Cỡ AC-374 không đổi (L); phần `waiting_read` nhỏ đi, phần `client.py` lớn hơn (đệm hai tầng, kiểm nền). Cần thêm dòng pham-vi: `client.submit_rights()` (bộ nhớ toàn cục theo địa chỉ PROD + id user, không theo Project — quyền submit là của build, không của Project; khoá đã có URL build) và việc kiểm nền qua `owner.spawn`.

## 4. Câu hỏi cho lead
- Q-P1: «pool ≤ 6» là mỗi cụm (12 đồng thời, 0,75 s) hay tổng (3 mỗi cụm, ~1,0–1,1 s)?
- Q-P2: `doc-url` lúc POST có chịu tạm ngừng 15 phút như `doc` không? Tôi đề nghị không (lệnh ghi).
- Q-P3: D-112 «kiểm nền khi đệm quá 60 s» so với Q1-11 «10 phút» cho `submit`.
- Q-P4: kiểm `submit` lúc POST khi `ai_toi` chưa đệm có được vượt «+2 mỗi cụm» 1 lời gọi?
