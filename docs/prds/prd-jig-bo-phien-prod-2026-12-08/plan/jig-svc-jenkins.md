# PLAN jig-svc-jenkins — bỏ phiên PROD (FR-231, FR-235, phần Jenkins của FR-240, FR-241), 2026-12-08

Đọc mã ở nhánh `docs/bo-phien-prod-2026-12-08`, commit `e5c279c`. Số dòng bên dưới là của commit này. AC làm trước sẽ đẩy số dòng của AC sau, nên phiên LÀM tìm theo tên hàm hoặc chuỗi được trích.
Chỉ đọc mã. Không chạy test, app, e2e hay Jenkins thật (Authority: «phiên này chỉ implement và review code. không chạy gì»). Q-B: không spike. Làm cả đường A (Blue Ocean) và đường B (liên kết trên trang), tự chọn theo dấu hiệu của server, không đọc được thì `null` (Q-A: nút bật kèm «Permission not checked», học từ 403).

## 0. Tóm tắt
- **AC của tôi, theo thứ tự làm:** AC-359 → AC-360 → AC-373 → AC-374 → AC-375. Phần Jenkins của AC-389 đi trong AC-375. Phần của tôi trong AC-390 đi trong AC-374 và AC-375.
- **Tệp của tôi bị chạm:**
  - `jenkins_cfm.py`;
  - `nguon/jenkins/client.py`, `waiting_read.py`, `__init__.py` (docstring), `TESTS`;
  - `nguon/jenkins/quyen_doc.py`, tệp mới, phía tiến trình con: đọc quyền đường A và B, luật `submitter`;
  - `man/jenkins/cau/__init__.py`, `jenkins.py`;
  - `man/jenkins/trang/jenkins.js` (+ `jenkins.css` nếu cần chỗ cho lý do);
  - `man/jenkins/tests/*`: `gia_jenkins.py` mở rộng, ba tệp test mới `waiting_cum.py`, `jenkins_san_sang.py`, `jenkins_quyen.py`, sửa `jenkins_midnight.test.cjs`, `jenkins_hang.py`, `TESTS`.
- **Lõi:** không chạm. Không thêm kiểu lỗi mới vào `cau/runner.BRIDGE_ERROR`: lỗi của cụm PROD đi bằng khoá JSON riêng theo khuôn C-PROD-1 (§1), không qua `runner.classify`.
- **Chung tệp, phải làm tuần tự:**
  - AC-359 và AC-360 cùng sửa `waiting_read.py`. AC-374 cũng sửa tệp này (`submit`).
  - AC-373, AC-374 và AC-375 cùng sửa `jenkins.js`, `man/jenkins/cau/__init__.py` và `man/jenkins/cau/jenkins.py`.
- **Chủ khác phải làm trước:**

  | AC của tôi | Cần trước | Vì sao |
  |---|---|---|
  | AC-359, AC-360 | không | Chỉ đổi JSON của nguồn. **AC-376 (cho) nên phát hành cùng đợt**, vì sau AC-359 lỗi PROD không còn nằm trong `loi.jenkins`. Nếu cho chưa vẽ `cum_loi`, trang sẽ không còn dòng lỗi PROD nào |
  | AC-373 | setup **AC-364** (`cau/prod_access.py`: `register`, `view`, `forget`), vo **AC-369** (`JIG.prodGate`, `prodBtn`, `prodNote`, `openSetup`) | Đăng ký phép kiểm và dùng thành phần nút |
  | AC-374 | AC-373 | Khi C-PROD-1 khác `san_sang` thì không đọc quyền |
  | AC-375 | lõi **AC-362** (bỏ `prod_session.refuse_write` ở `cau/server.py:119`), vo **AC-371** (`log_action(nguon=)`, `write_res` → `tu_choi`) | Falsifier đi qua `/ke-hoach`, `/chay`, `/jenkins/replay`, `/jenkins/helm`, mà bốn đường này bị chặn ở lõi. Cờ danh tính nằm ở `cau/activity.py` |

- **Cỡ cả gói:** L. Từng AC: 359 S, 360 S, 373 M, 374 L (hai đường đọc quyền, thêm `submit`, học từ 403), 375 S–M.
- **Stack:** không đổi (§9).

## 1. Hợp đồng tôi đưa ra (chủ khác đọc)

### 1.1 Lệnh mới ở tiến trình con (`jenkins_cfm.py`), đều ngoài `PAUSE` 15 phút
- `kiem san_sang`: in một dòng C-PROD-1 của Jenkins PROD.
  - Là một mục của lệnh `kiem` (`main_entry` `:778-780`). `PAUSE` chỉ bật cho `bang`, `toi`, `cho-duyet`, `cho-toi` (`:777`), nên lệnh này luôn gọi Jenkins.
  - **Không đổi** `kiem jenkins_prod` (`check()` `:516-544`): `cau/connections._check` (`:152-166`) và Setup (`midnight.py:288`) đang đọc `ok`, `ten`, `ma` (số HTTP), `mang`, `sai_cum`. Khoá `ma` cũ là số, còn `ma` của C-PROD-1 là chuỗi, nên không gộp hai khuôn vào một lệnh.
- `quyen <env>`: quyền theo job của env đó, chỉ GET. In `{duong, admin, nhom, job: {repo: {quyen, ly_do}}, luc, x_jenkins}`.
- `quyen-duyet <url build>`: quyền `submit` của một build đang chờ. Dùng khi Waiting kiểm lại lúc POST (AC-377).

### 1.2 Hàm phía cầu (`nguon/jenkins/client.py`)
| Hàm | Làm gì |
|---|---|
| `prod_ready(ws, fresh=False) -> C-PROD-1` | Hàm đăng ký vào `prod_access`. Chạy `runner.run("kiem", "san_sang", limit=8, project=<Project đầu tiên của ws có PROD>)`. Không Project nào của ws có env PROD thì trả `khong_dung` và không gọi gì |
| `forget_prod()` | Bỏ đệm C-PROD-1, đệm quyền theo job và các 403 đã học |
| `job_rights(env, new=False) -> {repo: {quyen, ly_do, luc}}` | Đệm 10 phút qua `runner.memo(f"quyen:{env}", 600, …)` |
| `submit_right(url, new=False)` | Quyền `submit` của một build |
| `learn_denied(key, action)` | Ghi một lần bị 403. `key` là `(env, repo)` hoặc URL build |
| `overlay_denied(items)` | Đặt `false` cho mục đã học 403. Waiting gọi hàm này trên danh sách build |

### 1.3 Route của màn Jenkins
`GET /jenkins/quyen?env=<ENV>[&moi=1]` (SCOPE `project_get`) trả:
```
{ "san_sang": <C-PROD-1 của jenkins lấy từ prod_access.view()>,
  "job": { "<repo>": { "quyen": {"build": true|false|null, "replay": true|false|null},
                       "ly_do": {"build": "...", "replay": "..."}, "luc": <epoch> } },
  "duong": "A" | "B" | "",   # để Authority thấy đường nào được chọn khi thử ở TEST
  "ap_dung": true|false }     # false khi env thuộc cụm nonprod: trang không gate gì
```

### 1.4 Khuôn JSON mà Waiting (jig-svc-cho) nhận từ `waiting_read.py doc` (AC-359, AC-360, AC-374)
```
{ ...khoá cũ giữ nguyên (du_an, ten, envs, build, mr, mr_da, nhom, loi, mot_phan, chua_dat, nguon),
  "cum_loi": {                      # MỚI (AC-359). Chỉ có khi cụm đó không đọc được vì token hay mạng
    "prod": { "nguon": "jenkins", "trang_thai": "thieu"|"het_phien"|"tu_choi"|"loi",
              "ma": "thieu_token"|"sai_dang"|"401"|"403"|"qua_gio"|"khong_toi"|"sai_cum"|"<http>",
              "ly_do": "Jenkins PROD: no token. Add it in Setup › Connections.",
              "danh_tinh": null, "sua": "setup:prod:jenkins", "luc": <epoch> } },
  "loi": { "jenkins": "JIG_LOI ...",   # CHỈ còn lỗi của cụm nonprod (hay lỗi lạ toàn nguồn)
           "gitlab":  "JIG_LOI ..." },
  "build": [ { ...khoá cũ...,
               "cum": "prod",
               "quyen": { "submit": true|false|null },          # MỚI (AC-374), chỉ có ở build cum=prod
               "ly_do": { "submit": "<câu, rỗng khi true>" },
               "quyen_luc": <epoch> } ] }                       # build đã có khoá "luc" (giờ build), nên giờ đọc quyền dùng "quyen_luc"
```
- Build nonprod **không có** khoá `quyen`. Waiting coi đó là «không áp dụng».
- `chua_dat` (FR-172) giữ nguyên: PROD chưa đặt địa chỉ vẫn đi vào `chua_dat`, không vào `cum_loi`. Như vậy một ca chỉ có đúng một dòng lỗi PROD.
- Câu `ly_do` của `submit`:
  - false, không nằm trong `submitter`: `You are not an approver of this step (submitter: <danh sách>).`
  - false, không có `submitter` và không có Build: `Your Jenkins PROD user cannot build this job.`
  - null: `Permission not checked: Jenkins PROD did not report who can approve.`
- Waiting dùng thêm:
  - `client.submit_right(url, new=True)` để kiểm lại lúc POST;
  - `client.learn_denied(url, "submit")` và `client.overlay_denied(build)` để học từ 403.

  `board.forget` vẫn thuộc cho.

## 2. AC-359 — thiếu hay sai dạng token Jenkins PROD: nonprod và GitLab vẫn hiện — S
**Tệp:dòng**
- `jenkins_cfm.py`, sau `jenkins_of` (`:140-149`): thêm `token_state(which) -> "" | "thieu_token" | "sai_dang"`.
  - Đọc `J.token("JENKINS_PROD_TOKEN")` (skill `bo-skill/jenkins/scripts/jenkins.py:204`), xét như `jenkins_creds` (`:249-254`), nhưng **không** gọi `need()` nên không `sys.exit(2)` và không in hướng dẫn `guide`.
  - Thêm `prod_state(e) -> dict C-PROD-1` để ánh xạ ngoại lệ sang `trang_thai`/`ma` theo bảng ở §3 PRD. `kiem san_sang` (AC-373) cũng dùng hàm này.
- `nguon/jenkins/waiting_read.py:67-93` `read_jenkins`:
  - Trước `K.jenkins_of(which)` (`:72`), khi `which == "prod"`: có `token_state` thì ghi `out["cum_loi"]["prod"]` rồi `continue`, không gọi Jenkins.
  - Ở `except` (`:92-93`), với cụm prod: ghi `cum_loi["prod"] = K.prod_state(e)` thay cho `loi["jenkins"]`. Nonprod giữ `loi.jenkins` như cũ.
- `waiting_read.py:133` `read`: thêm `"cum_loi": {}` vào `out`. Docstring `:9`.

**Test đơn vị:** `man/jenkins/tests/waiting_cum.py` (mới), chạy trong tiến trình, thay `K.jenkins_of`, `K.mr_read`, `J.running`, `J.inputs` bằng hàm giả. Các ca:
1. Project có PROD, địa chỉ PROD đã đặt, không có `JENKINS_PROD_TOKEN`, nonprod có 1 build chờ, có 1 MR.
   - **Sai khi:** `build` rỗng, `mr` rỗng, có `loi.gitlab`, có `loi.jenkins`, hoặc `cum_loi.prod.ma != "thieu_token"`.
2. Token PROD không có `:` → `cum_loi.prod.ma == "sai_dang"`, và không có dòng `STATUS=` nào lọt vào stdout.
3. PROD trả 401, 403 và `OSError`: `cum_loi.prod` lần lượt có trạng thái `het_phien`, `tu_choi`, `loi`, còn nonprod vẫn đọc được.
4. Chạy thêm một lượt qua tiến trình con thật (skill thật, `HOME` tạm, không có token PROD) theo khuôn của `jenkins_prod_tu_choi.py`. Dòng JSON cuối phải có `cum_loi.prod`.

**e2e Authority thử ở TEST:**
- Xoá token Jenkins PROD ở Setup, mở Waiting: build UAT/PREPROD và MR vẫn hiện. Có đúng một dòng PROD (sau AC-376). Số đếm khác «?».
- Đặt token sai dạng (không có `:`): kết quả như trên, lý do là «userId:apiToken».

**receipt_cmd:** `python3 tools/bien_lai.py AC-359 man/jenkins/tests/waiting_cum.py`
**scope:** `["nguon/jenkins/waiting_read.py", "jenkins_cfm.py", "man/jenkins/tests/waiting_cum.py", "nguon/jenkins/TESTS"]`
**Phụ thuộc:** không. AC-376 (cho) nên đi cùng đợt phát hành.

## 3. AC-360 — một nguồn chết không kéo nguồn kia — S
**Tệp:dòng** (`nguon/jenkins/waiting_read.py`)
- `:135-138` `read`: bọc từng `read_jenkins(out)` và `read_gitlab(out)` bằng `run_part(src, fn, out)`, bắt `SystemExit` và `Exception` (không bắt `KeyboardInterrupt`):
  - `SystemExit` → `out["loi"][src] = "JIG_LOI het_han 401"`. `runner.classify` đã có kiểu này, câu là «token is missing, expired or rejected».
  - ngoại lệ khác → `"JIG_LOI loi 0"`, đã có trong `BRIDGE_ERROR`.

  Không thêm kiểu mới ở lõi.
- `:98-101` `read_gitlab`: thêm `SystemExit` vào `except`, vì `J.GitLab()` gọi `need("GITLAB_PAT")`.
- `:171` `handled`: thêm `SystemExit` và `Exception` vào `except`, để lệnh `xu-ly` không chết khi thiếu token PROD (`:147` `jenkins_of`).
- `:94`: `sort` vẫn chạy khi `read_jenkins` dừng giữa chừng. Đưa câu lệnh vào `run_part`, chạy sau `fn`.

**Test đơn vị:** thêm vào `waiting_cum.py`.
1. `K.mr_read` ném `SystemExit(2)`, Jenkins tốt.
   - **Sai khi:** `build` rỗng, hoặc `loi.gitlab` không có kiểu `het_han`.
2. `K.jenkins_of("nonprod")` ném `SystemExit(2)`, GitLab tốt.
   - **Sai khi:** `mr` rỗng.
3. `read_jenkins` ném `KeyError`: vẫn in JSON, `loi.jenkins == "JIG_LOI loi 0"`.
4. `handled()` với URL PROD khi thiếu token: trả `{"kq": "", "ai": ""}` và không thoát.

**e2e Authority thử ở TEST:** đổi tên PAT GitLab trong Keychain (hoặc xoá tạm), mở Waiting: build Jenkins vẫn hiện, chỉ có dòng lỗi GitLab. Trả PAT lại, rồi xoá token Jenkins nonprod: MR vẫn hiện.

**receipt_cmd:** `python3 tools/bien_lai.py AC-360 man/jenkins/tests/waiting_cum.py`
**scope:** `["nguon/jenkins/waiting_read.py", "man/jenkins/tests/waiting_cum.py", "nguon/jenkins/TESTS"]`
**Phụ thuộc:** AC-359 (cùng tệp, cùng tệp test).

## 4. AC-373 — C-PROD-1 Jenkins, đăng ký vào `prod_access`, nút tắt khi chưa sẵn sàng — M
**Tệp:dòng**
- `jenkins_cfm.py`:
  - `check()` `:516`: thêm nhánh `item == "san_sang"`. Nhánh này gọi `token_state("prod")` trước; còn token thì gọi `jenkins_of("prod")` rồi `GET /me/api/json?tree=id,fullName`.
    - In `{nguon, trang_thai, ma, ly_do, danh_tinh: "id (fullName)", sua: "setup:prod:jenkins", luc}`.
    - Bắt `NotSet` → `thieu/chua_dat`; `WrongCluster` → `loi/sai_cum`; `HttpError` 401 → `het_phien/401`, 403 → `tu_choi/403`, mã 0 có «timed out» → `loi/qua_gio`, mã 0 khác → `loi/khong_toi`, mã khác → `loi/<mã>`; `OSError` → `loi/khong_toi`.
  - Đặt `timeout` của lời gọi `/me` ≤ 7 s nếu `jk.get` nhận được tham số này. Không nhận thì dựa vào `limit=8` của runner: rc 124 → `loi/qua_gio`, ở phía cầu.
  - Câu `ly_do` (tiếng Anh):

    | `ma` | `ly_do` |
    |---|---|
    | `chua_dat` | `Jenkins PROD address is not set. Add it in Setup › General.` |
    | `thieu_token` | `No Jenkins PROD token on this Mac.` |
    | `sai_dang` | `The Jenkins PROD token must be userId:apiToken.` |
    | `401` | `Jenkins PROD rejected the token (401). Create a new API token.` |
    | `403` | `Your Jenkins PROD user has no read access (403).` |
    | `qua_gio` | `Jenkins PROD did not answer in 8 s.` |
    | `khong_toi` | `Cannot reach Jenkins PROD. Check your VPN.` |
    | `sai_cum` | `Jig stopped before sending the PROD token to another address.` |
    | `<http>` | `Jenkins PROD answered HTTP n.` |
- `nguon/jenkins/client.py`, sau `me()` `:59-67`:
  - `prod_ready(ws, fresh=False)`. Đệm riêng: dict trong module, có khoá `threading.Lock`, khoá đệm là địa chỉ PROD. Giữ 5 phút khi `san_sang`, 30 s khi lỗi.
    - Không dùng `runner.memo` vì nó không đệm lỗi (`cau/runner.py:188`).
    - `fresh=True` bỏ đệm.
    - rc 124 → `loi/qua_gio`. rc 127 → `loi`, ly_do lấy từ `config.MISSING_SKILL`.
  - `forget_prod()` xoá đệm này, cùng `runner.delete_buffer("quyen:*")` và các 403 đã học. Docstring `:1-5`, `nguon/jenkins/__init__.py:1-3`.
- `man/jenkins/cau/__init__.py`:
  - Ở mức module, sau `:13`: `prod_access.register("jenkins", jk.prod_ready)`.
    - Đặt ở `man/` vì `cau/` và `nguon/` không được nạp `man/` (`tests/ranh_gioi.py`). `man/` thì được nạp `cau/`.
    - Đăng ký lúc nạp module: Setup và Waiting gọi `view()` mà không cần mở màn Jenkins, và `routes` nạp mọi màn khi cầu khởi động.
    - Nếu AC-364 chốt chữ ký `fn(ws)` khác `fn(ws, fresh)` thì theo AC-364.
  - Thêm route `GET /jenkins/quyen` vào `ROUTES` `:21-42` và SCOPE `project_get` vào `:47`. Ở AC-373, route chỉ trả `san_sang` (lọc dòng `jenkins` từ `prod_access.view(ws)["ds"]`, `moi=1` thì `fresh=True`) cùng `ap_dung`. Khoá `job` thêm ở AC-374.
- `man/jenkins/trang/jenkins.js`:
  - Thêm `d.pa` vào `d` (`:137`), là kết quả của `/jenkins/quyen`. Đọc khi `cluster()` (`:193`) có `cum === 'prod'`: lúc vào env (`load` `:179`), lúc Refresh (`:133`, gửi `moi=1`), và mỗi 1,5 s trong lúc còn `dang_kiem`. Không đọc ở env nonprod, nên `so_dom.cjs` và `trang_thai.cjs` (đo 1:1, chỉ SIT..PREPROD) không cần đáp giả.
  - Gate bằng `JIG.prodGate(src, quyen, act)` của AC-369, với `src = d.pa.san_sang`:
    - `[data-trigger]` `:116`, `:134`;
    - `[data-plan]` `:685`, `:689` (thêm điều kiện, không đè `title` hiện có);
    - nút theo hàng `data-a="replay"` `:255` (act `replay`), `"helm"` `:256` và `"rebuild"` `:257`, `:260` (act `build`);
    - `[data-rgo]` `:331`;
    - `[data-promote]` `:569`, khi env đích thuộc cụm prod.
  - Callout `JIG.prodNote(src)` kèm Open Setup (`JIG.openSetup('setup:prod:jenkins')`) đặt trong `errBlock()` `:196-201`. Khi `c.not_set` (`:198`) thì giữ callout Not set cũ, không thêm callout thứ hai.
  - Bộ chặn click `[data-pg-tat]` (AC-369) đi trước `onclick` của nút.

**Test đơn vị**
- `man/jenkins/tests/jenkins_san_sang.py` (mới). Chạy tiến trình con thật trên `gia_jenkins.py`, theo khuôn `jenkins_prod_tu_choi.py`. `gia_jenkins.py` thêm chế độ `/me` = 200, 401, 403, treo 15 s. Các ca:
  1. Chưa đặt địa chỉ PROD → `thieu/chua_dat`.
  2. Không có token → `thieu/thieu_token`.
  3. Token `abc` (không có `:`) → `thieu/sai_dang`, không lọt dòng `STATUS=` hay token.
  4. 401 → `het_phien`. 403 → `tu_choi`.
  5. Treo 15 s: `client.prod_ready` ra `loi/qua_gio` trước 10 s (đo giờ).
  6. 200 → `san_sang`, `danh_tinh == "tester (Tester)"`.
  7. `/me` 403 xong mà lệnh `bang` chạy ngay sau đó (cùng tệp `PAUSE_FILE`) vẫn không làm `kiem san_sang` trả «paused»: lệnh này ngoài `PAUSE`.
  8. Đệm: hai lần `prod_ready` liền nhau chỉ có một lời gọi `/me`. Lỗi giữ 30 s. `forget_prod()` thì gọi lại.
  9. `prod_ready` với ws không có Project PROD → `khong_dung`, Jenkins giả không nhận lời gọi nào.
- `man/jenkins/tests/jenkins_midnight.test.cjs`:
  - Thêm Project có PROD, cầu giả có `cum: [{cum:'prod', env:['PROD'], …}]` và `/jenkins/quyen`.
  - Các ca:
    - `thieu`, `het_phien`, `tu_choi`, `loi` → `[data-trigger]` và các nút hàng có `[data-pg-tat]` hoặc `disabled`, lý do nằm trong DOM (không chỉ trong `title`), có nút Open Setup trỏ `setup:prod:jenkins`;
    - `dang_kiem` → nút tắt kèm «Checking access…»;
    - `san_sang` → nút bật;
    - vẽ lại sau poll 10 s không làm nút đã tắt bật lại.
  - Nếu thành phần của AC-369 chưa có trong DOM giả thì nạp `ui/jig.js` thật như test hiện nạp.

**e2e Authority thử ở TEST** (Jenkins TEST đóng vai cụm PROD: đặt địa chỉ Jenkins PROD của Setup trỏ tới nó)
1. Chưa có token PROD → mở tab PROD ở Jenkins: Trigger, Rebuild, Replay, Helm và «Check gate and build plan» đều tắt, có câu «No Jenkins PROD token on this Mac.». Bấm Open Setup thì tới đúng dòng Jenkins của hộp PROD access.
2. Token dạng `abc` → câu `userId:apiToken`.
3. Thu hồi API token trên Jenkins rồi Refresh → «rejected the token (401)».
4. Tắt VPN → «Cannot reach Jenkins PROD», và hiện trong ≤ 10 s.
5. Token đúng → nút bật. Danh tính `id (fullName)` hiện ở hộp PROD access.
6. Bấm Refresh liên tục 5 lần trong 1 phút → Jenkins nhận tối đa 5 lời gọi `/me` (đếm trong access log). Không có lời gọi POST nào.

**receipt_cmd:** `python3 tools/bien_lai.py AC-373 man/jenkins/tests/jenkins_san_sang.py man/jenkins/tests/jenkins_midnight.test.cjs man/jenkins/tests/jenkins_prod_tu_choi.py`
**scope:** `["jenkins_cfm.py", "nguon/jenkins/client.py", "nguon/jenkins/__init__.py", "man/jenkins/cau/__init__.py", "man/jenkins/trang/jenkins.js", "man/jenkins/trang/jenkins.css", "man/jenkins/tests/**", "nguon/jenkins/TESTS"]`
**Phụ thuộc:** AC-364 (setup), AC-369 (vo), AC-359 (`prod_state`, `token_state`).

## 5. AC-374 — C-PROD-2: `build`, `replay` theo job; `submit` theo build — L
### 5.1 Đọc quyền ở tiến trình con: `nguon/jenkins/quyen_doc.py` (mới)
Các hàm thuần nhận `jk`, `J`, `P` làm tham số, để test được bằng dữ liệu giả. `jenkins_cfm.py` và `waiting_read.py` nạp module này. Mọi lời gọi chỉ là GET qua `Guarded` (`jenkins_cfm.py:96-129`), nên không gọi sai cụm được. **Không** GET `{job}/build`, không POST gì.
- `chon_duong(jk) -> "A" | "B"`:
  - `GET /blue/rest/organizations/jenkins/` → 200 và JSON có `_class` chứa `blueocean` thì chọn `"A"`;
  - 404, 403 hay lỗi khác thì chọn `"B"`.
- `ai_toi(jk)` → `{id, nhom, admin}`:
  - `GET /whoAmI/api/json?tree=name,authorities` → `nhom`.
  - Đường A gọi thêm `GET /blue/rest/organizations/jenkins/user/` → `admin = permission.administrator`. Đường B để `admin = None`.
- `quyen_job_A(jk, env)`:
  - Mỗi thư mục cha của env (`P.parent_url(jk.url, env)`, như `table()` `jenkins_cfm.py:225`) đổi `/job/X/job/Y/` thành `/blue/rest/organizations/jenkins/pipelines/X/pipelines/Y/pipelines/?tree=name,permissions&limit=200`.
    - `tree` không cắt được `permissions` (thiếu khoá) thì gọi lại một lần không có `tree`.
  - Mỗi job: `build = permissions.start`, `replay = permissions.configure` (lead chốt: Replay suy từ Configure).
  - Job không có trong danh sách (thiếu Job/Read) → cả hai `false`, lý do «Your Jenkins PROD user cannot see this job.».
  - Thư mục trả 403 thì mọi job của thư mục là `false`. 404 thì bỏ qua thư mục, như `table()`.
- `quyen_job_B(jk, env, repos)`: song song 8 (`FIND_PAR`, `:594`). Mỗi job:
  - `GET {job}/` với `raw=True`, rồi nhận dấu hiệu:
    - trang có thanh bên của Jenkins: `id="tasks"` hoặc `class="task-link`, hoặc `jenkins-app-bar`/`app-sidebar` ở bản mới;
    - nếu có thanh bên: có `href` kết thúc bằng `/build?delay=0sec` hoặc `build?delay=` → `build = true`, không có → `false`;
    - không nhận ra thanh bên → `null`.
  - `GET {job}/lastCompletedBuild/` với `raw=True`. Có `href` chứa `/replay` → `replay = true`. Có thanh bên mà không có liên kết đó → `false`. Không có build nào (404) → `null`.
  - Job 403 hay 404 → `false`, «cannot see this job».
  - **Rủi ro:** trang 30–150 KB mỗi trang, 20 job là 40 GET. Ghi số đo được vào `luc_ms` để Authority xem.
- `quyen_submit(jk, build_url, input_id, ai)`:
  - Đường A: `GET /blue/rest/…/pipelines/<…>/runs/<n>/steps/?tree=id,state,input[id,submitter]`. Lấy bước `PAUSED` có `input.id == input_id`.
    - `submitter` rỗng → `submit = build` của job (lấy từ `quyen_job_A` của env đó).
    - Có `submitter`: tách theo `,`, so (không phân biệt hoa thường) với `ai.id` và `ai.nhom`. Trùng → `true`. Không trùng → `admin is True` thì `true`, `admin is False` thì `false`, `admin is None` thì `null`.
  - Đường B: không có đường đọc `submitter` nào chắc chắn → `null` («Permission not checked»).
- Một lần lỗi đọc (5xx, quá giờ) ở bất kỳ bước nào → `null` cho mục đó, không ném ra ngoài.

### 5.2 Tệp:dòng
- `jenkins_cfm.py`:
  - `main_entry` `:776-821`: thêm `quyen <env>` và `quyen-duyet <url>`. Không thêm vào `PAUSE` (`:777`).
  - Thêm vào `READS` (`:772`), để lỗi in ra là `JIG_LOI` chứ không phải traceback.
  - Lệnh chạy `prod_state` trước. Chưa `san_sang` thì in `{job: {}, san_sang: …}` và không đọc quyền (C-PROD-2: mọi quyền là null).
- `nguon/jenkins/waiting_read.py:76-91`: build có `which == "prod"` thì gắn `quyen`, `ly_do`, `quyen_luc` theo §1.4.
  - Gọi `quyen_doc.chon_duong` và `ai_toi` một lần mỗi cụm, trước vòng lặp `:76`.
  - `quyen_job_A` một lần mỗi env PROD, chỉ khi có build PROD đang chờ.
- `nguon/jenkins/client.py`:
  - `job_rights(env, new)`:
    - `runner.memo(f"quyen:{env}", 600, …)`, lệnh `runner.run("quyen", env, limit=45)`;
    - rc ≠ 0 hoặc không có JSON → mọi job `null`, «Permission not checked», và không đệm;
    - gọi `overlay_denied` trước khi trả.
  - `submit_right(url, new)`: chạy lệnh `quyen-duyet`, đệm 60 s.
  - `learn_denied(key, action)`: thêm vào dict `_hoc`. Khoá của dict là `(địa chỉ PROD, key, action)`, giá trị là giờ học. Giữ 10 phút, `forget_prod()` thì xoá.
  - `overlay_denied(items)`: đặt `false` cho mục đã học. Lý do «Jenkins PROD refused this last time (403).».
- `man/jenkins/cau/__init__.py`: route `/jenkins/quyen` thêm khoá `job` (gọi `jk.job_rights` khi `san_sang`) và `duong`.
- `man/jenkins/cau/jenkins.py`, học từ 403:
  - `run_batch` `:226-233`: sau `trigger`, `runner.classify(rc, out)["kieu"] == "quyen"` và env thuộc cụm prod → `jk.learn_denied((env, m["ten"]), "build")`.
  - `replay_begin` `:401-405`: `r.get("kieu") == "quyen"` → `learn_denied((plan["env"], m["repo"]), "replay" if kind == "replay" else "build")`. `wf.replay_run`/`restart_run` đã trả `kieu` (`nguon/jenkins/wf.py:132`, `:148`).
  - Rebuild đi qua `begin` → `run_batch`, nên đã được phủ.
- `man/jenkins/trang/jenkins.js`:
  - Nút theo hàng `:255-260` đọc `d.pa.job[j.svc].quyen.replay|build`, gate qua `JIG.prodGate(src, quyen, act)`, lý do theo mục đặt cạnh nút (`JIG.prodBtn`, `aria-describedby`).
  - Ô chọn của hàng (Replay chọn nhiều, `S.rsel`): mục `replay=false` không chọn được.
  - Drawer Trigger `:682`: dòng service có `build=false` thì ô check tắt và lý do đặt cạnh. `null` thì bật kèm «Permission not checked».
  - Sau một lần ghi PROD bị 403: đọc lại `/jenkins/quyen` (không gửi `moi`; đệm đã được overlay ở cầu).
- `man/jenkins/tests/TESTS`: thêm `man/jenkins/tests/jenkins_quyen.py`, `jenkins_san_sang.py`, `waiting_cum.py` (tệp cuối vào cả `nguon/jenkins/TESTS`, để `make test-man MAN=cho` cũng chạy).

### 5.3 Test đơn vị: `man/jenkins/tests/jenkins_quyen.py` (mới; phần của tôi trong AC-390)
`gia_jenkins.py` thêm cờ `blue` (True/False), `perm` (`{repo: {start, configure}}`), `an` (job bị ẩn), `sidebar` (`"cu"`, `"moi"`, `"la"`), `whoami` (`{name, authorities}`), `admin`, `steps` (build → input `{id, submitter}`), `post403` (repo → POST trả 403). Các ca:

| # | Đường | Dữ liệu giả | Sai khi |
|---|---|---|---|
| 1 | A | job A start=true, configure=false; job B start=false | B `build` khác false, A `build` khác true, A `replay` khác false |
| 2 | A | job C không có trong danh sách | C khác `{build:false, replay:false}` hoặc thiếu «cannot see» |
| 3 | B | `blue=False`; trang A có `build?delay=0sec` và `/replay`; trang B có thanh bên mà không có cả hai | B bật, hoặc A tắt, hoặc A `replay` khác true |
| 4 | không lộ | `blue=False`, `sidebar="la"` (HTML không nhận ra) | Bất kỳ `quyen` nào khác `null`, thiếu câu «Permission not checked» |
| 5 | A | build PROD chờ, `submitter="release-leads"`, user không thuộc nhóm, `admin=False` | `submit` khác false |
| 6 | A | như 5, user có `authorities` chứa `release-leads` | `submit` khác true |
| 7 | A | như 5, user là admin | `submit` khác true |
| 8 | A | input không có `submitter`, job start=false | `submit` khác false |
| 9 | B | build PROD chờ | `submit` khác null |
| 10 | học 403 | A start=true, `post403={A}`: chạy `run_batch` với kế hoạch PROD giả | Lần `job_rights` sau, A `build` khác false. Activity không có dòng `tu_choi` |
| 11 | không tác dụng phụ | mọi ca trên | `gia.calls` có POST nào ngoài ca 10, hoặc có GET `…/build` hay `…/buildWithParameters` |
| 12 | chưa sẵn sàng | `/me` 401 | lệnh `quyen` gọi bất kỳ đường nào ngoài `/me`; `job` khác `{}` |
| 13 | PAUSE | tạm ngừng 403 đang ghi cho cụm | `quyen` trả «paused» |
| 14 | ca Jenkins chuyển từ `tests/bo_vai.py:61` | kế hoạch `/chay` env PROD | Sau AC-362: `confirm.refusal("/chay", {"xac_nhan": "PROD"}, "PROD")` khác None, hoặc gõ sai «PROD» mà đi qua |

`jenkins_midnight.test.cjs`:
- Cầu giả trả `job` có A bật, B `build=false`, C `null`.
  - Nút Rebuild của B tắt, lý do nằm cạnh nút.
  - Nút của C bật kèm «Permission not checked».
  - Drawer Trigger: ô của B tắt.
  - Replay của A (`replay=false`) tắt.
- **Sai khi:** lý do chỉ nằm trong `title`.

### 5.4 e2e Authority thử ở TEST (cần 2 user trên Jenkins TEST: u1 có Build+Configure ở job X, chỉ Read ở job Y; u2 nằm trong nhóm `submitter` của bước Approval)
1. Xem `GET /jenkins/quyen?env=PROD` (DevTools, hoặc `curl` lên cổng cầu): `duong` là A hay B. Ghi phiên bản `X-Jenkins` mà phản hồi mang theo.
2. Đường A: kiểm `tree=name,permissions` có trả `permissions` không. Nếu thiếu thì đường gọi lại không có `tree` có chạy không (xem access log).
3. u1: X bật, Y tắt kèm «cannot build this job». So với giao diện Jenkins: trang Y không có «Build with Parameters».
4. u1 bị bỏ Configure ở X (chỉ giữ Build): Replay của X tắt, Rebuild và Helm vẫn bật.
5. Gỡ Blue Ocean, hoặc chặn `/blue/*` bằng proxy, để ép đường B, rồi lặp lại 3 và 4. Nếu trang không nhận ra thanh bên thì mọi nút bật kèm «Permission not checked». Ghi lại HTML thanh bên của phiên bản đó để chỉnh dấu hiệu.
6. Waiting: một build PROD đang chờ Approval có `submitter`. Lần lượt dùng u1 (không trong nhóm) và u2 (trong nhóm): u1 không chọn được dòng, u2 chọn được. Dùng tài khoản admin: chọn được.
7. Học 403: cấp cho u1 Build ở X rồi Refresh để nút bật. Gỡ quyền Build ngay trên Jenkins, bấm Trigger X ở PROD → Jenkins 403. Lần vẽ sau, X tắt kèm «refused this last time (403)». Activity có dòng 403 kèm danh tính u1.
8. Access log của Jenkins sau toàn bộ lượt thử: không có GET `…/build`, không có POST nào ngoài các lần bấm thật.
9. Thời gian: Project 20 job, đường A < 2 s, đường B < 6 s (xem `luc_ms`).

**receipt_cmd:** `python3 tools/bien_lai.py AC-374 man/jenkins/tests/jenkins_quyen.py man/jenkins/tests/waiting_cum.py man/jenkins/tests/jenkins_midnight.test.cjs`
**scope:** `["jenkins_cfm.py", "nguon/jenkins/quyen_doc.py", "nguon/jenkins/client.py", "nguon/jenkins/waiting_read.py", "nguon/jenkins/__init__.py", "man/jenkins/cau/__init__.py", "man/jenkins/cau/jenkins.py", "man/jenkins/trang/jenkins.js", "man/jenkins/trang/jenkins.css", "man/jenkins/tests/**", "nguon/jenkins/TESTS"]`
**Phụ thuộc:** AC-373. Ca 10 cần vo AC-371 (`write_res` → `tu_choi`). Ca 14 cần lõi AC-362. Hai ca này đánh dấu `chua` (in «chua», không giả xanh) tới khi AC kia vào. **AC-377 (cho) đi sau AC-374.**

## 6. AC-375 — bỏ gate phiên ở màn Jenkins (+ phần Jenkins của AC-389) — S–M
**Tệp:dòng**
- `man/jenkins/cau/jenkins.py`:
  - `:448` `from cau import confirm, prod_session` → `from cau import confirm`.
  - `:455` `refuse = prod_session.gate(env) or confirm.typed(env, d)` → `refuse = confirm.typed(env, d)`.
  - Docstring và comment nhắc phiên PROD: `:294-295`, `:384-385`, `:446-447`.
  - `man/jenkins/cau/__init__.py:52`: comment `PLAN_ENV` bỏ chữ «chốt PROD», giữ «gõ env». `PLAN_ENV` vẫn cần cho `confirm.refusal`.
- **AC-389, phần Jenkins.** Thêm `nguon="jenkins"` vào `activity.log_action` khi env thuộc cụm prod, tại:
  - `:224` (trigger, gồm cả Rebuild);
  - `:245` (auto-approve: PROD là `MANUAL_APPROVE` nên thường không tới, vẫn truyền cho đủ);
  - `:403` (Replay/Helm lỗi);
  - `:412` (Replay/Helm xong).

  Dòng lỗi ở `:403`: `"loi"` cố định đổi thành `"tu_choi"` khi `r.get("kieu") == "quyen"` hoặc khi HTTP 401. `run_batch` đã đi qua `activity.write_res`, nên AC-371 sửa ở đó là đủ.
- `man/jenkins/trang/jenkins.js:24` bảng nhãn `TT`: giữ `prod-sign-in/out` để đọc dòng cũ trong History (lead chốt). Không xoá.

**Test đơn vị**
- `man/jenkins/tests/jenkins_hang.py` (Rebuild), ca mới:
  - Rebuild PROD với token và quyền giả đủ, `xac_nhan="PROD"` và mã đúng → **sai khi** bị từ chối vì lý do khác gõ env hay mã;
  - `xac_nhan="UAT"` → **sai khi** không bị từ chối.
- `jenkins_quyen.py` thêm hai ca:
  - (AC-389) Trigger PROD trên Jenkins giả trả 403 → **sai khi** Activity không có dòng `tu_choi` kèm `danh_tinh`;
  - Trigger ok → **sai khi** dòng thiếu `danh_tinh`.
- `rg 'prod_session|can_phien_prod' man/jenkins nguon/jenkins jenkins_cfm.py` → **sai khi** còn kết quả. Đặt thành một ca trong `jenkins_quyen.py`.
- Bốn đường `/ke-hoach`, `/chay`, `/jenkins/replay`, `/jenkins/helm` ở PROD: thêm vào `jenkins_quyen.py` một ca gọi qua `cau/server` handler giả (như `tests/prod_session.py:116`). Ca này chỉ xanh sau AC-362, trước đó in `chua`.

**e2e Authority thử ở TEST** (token và quyền đủ)
1. Trigger PROD: gõ «PROD» và mã → chạy, không có câu «Production needs its own sign-in».
2. Replay, Retrigger Helm, Rebuild ở PROD: như trên.
3. Gõ «PREPROD» ở hộp PROD → bị từ chối.
4. Activity có dòng của mỗi thao tác kèm user Jenkins PROD.
5. Thao tác bị 403 (bước 7 của §5.4) cũng có dòng kèm danh tính.

**receipt_cmd:** `python3 tools/bien_lai.py AC-375 man/jenkins/tests/jenkins_hang.py man/jenkins/tests/jenkins_quyen.py man/jenkins/tests/jenkins_midnight.test.cjs`
**scope:** `["man/jenkins/cau/jenkins.py", "man/jenkins/cau/__init__.py", "man/jenkins/trang/jenkins.js", "man/jenkins/tests/**"]`
**Phụ thuộc:** lõi AC-362 (bốn đường ở cầu), vo AC-371 (`log_action(nguon=)`, `write_res`), AC-374 (`jenkins_quyen.py`).

## 7. AC-390 — phần của tôi
- `tests/bo_vai.py:61`: ca Jenkins `refuse_write("/chay", …, "PROD")` chuyển thành ca 14 của `jenkins_quyen.py`. **Xoá dòng ở `tests/bo_vai.py` là việc của jig-svc-setup** (tệp của họ theo §5 PRD). Tôi không sửa.
- `tests/prod_session.py:109-118`, `:139-152`: các ca Jenkins (FR-101 `/chay`, `/ke-hoach`, `kiem jenkins_prod`) đi theo tệp này, setup xoá ở AC-367. Nội dung kiểm tương đương đã có ở `jenkins_san_sang.py` (`kiem san_sang`) và ca 14.
- `man/jenkins/tests/TESTS` có đủ `jenkins_quyen.py`, `jenkins_san_sang.py`, `waiting_cum.py`. `nguon/jenkins/TESTS` thêm `waiting_cum.py`, `jenkins_quyen.py`.
- `rg 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|Sign in to PROD' man/jenkins nguon/jenkins jenkins_cfm.py` trả rỗng sau AC-375. Ngoại lệ là `jenkins.js:24`: nhãn đọc dòng cũ có chữ «Sign in to PROD», mà falsifier của AC-390 quét cả `man/`. **Cần lead chốt**:
  - (a) đổi nhãn đọc dòng cũ thành «PROD sign-in (old)», để vẫn đọc được mà không còn chuỗi «Sign in to PROD»; tôi đề nghị cách này, làm trong AC-375;
  - (b) loại `jenkins.js:24` khỏi falsifier.

## 8. Câu hỏi và chỗ cần chủ khác
- **Setup (AC-364):** chữ ký hàm đăng ký là `fn(ws, fresh)` hay `fn(ws)` (khi đó `fresh` đi qua `forget`)? `view()` có giữ timeout 10 s ở ngoài hàm của tôi không? (Hàm của tôi tự dừng ở 8 s.) Setup gọi `client.forget_prod()` hay `prod_access.forget("jenkins")` khi lưu hay xoá token (`midnight.py:277-288`, `:383`)? Nếu là `forget("jenkins")` thì `prod_access` phải gọi lại hàm quên của tôi. Đề nghị `register(nguon, fn, quen=None)`.
- **vo (AC-369):** `JIG.prodGate(src, quyen, act)` có nhận `quyen = undefined` (Trigger ở header, chưa chọn job) là «chỉ xét nguồn» không? Có biến thể cho ô check trong drawer không, hay chỉ ô chọn của Waiting?
- **vo (AC-371):** `log_action(nguon="jenkins")` tự lấy `danh_tinh` từ đệm của `prod_access`. Nếu đệm hết hạn thì có gọi kiểm lại không? Đề nghị không gọi lại, để trống.
- **cho (AC-376, AC-377):** nhận khuôn ở §1.4. AC-376 nên phát hành cùng đợt với AC-359.
- **Lead:** học từ 403 giữ 10 phút và **không** bị Refresh xoá (chỉ `forget_prod` xoá). §3 PRD ghi «Refresh xoá cache». Nếu Refresh xoá luôn mục đã học thì đường A, B đọc lại sẽ bật nút sai cho tới lần 403 kế. Đề nghị: Refresh xoá đệm đọc quyền nhưng giữ mục đã học. Cần chốt.
- **Lead:** chuỗi «Sign in to PROD» ở `jenkins.js:24` (§7).

## 9. Stack
**Không đổi stack.** Python stdlib (urllib qua skill, `re`, `concurrent.futures`, `threading`), JS ES module, `node --test` và các test Python đang có. Không thêm thư viện đọc HTML: dấu hiệu đường B dò bằng `re`.
