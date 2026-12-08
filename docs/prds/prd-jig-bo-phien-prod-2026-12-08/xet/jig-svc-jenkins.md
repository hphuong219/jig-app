# XÉT PRD bỏ phiên PROD — jig-svc-jenkins (2026-12-08)

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (d80cf54). Chỉ đọc mã, không chạy Jenkins thật. Các chốt theo màn của Authority (Jenkins: kiểm token, kiểm quyền Build/Replay theo job; Waiting: kiểm quyền theo build) giữ nguyên, không bàn lại.

## 0. Hiện trạng ở màn Jenkins (dẫn mã)
- Chặn phiên ở màn Jenkins chỉ còn **một chỗ trong màn**: `man/jenkins/cau/jenkins.py:455` (`prod_session.gate(env) or confirm.typed(env, d)` trong `rebuild`), import ở `:451`. Ba đường còn lại (`/ke-hoach`, `/chay`, `/jenkins/replay`, `/jenkins/helm`) bị chặn ở lõi: `cau/server.py:119` (`prod_session.refuse_write(self.path, d, plan_env)`), env lấy từ `PLAN_ENV` của màn (`man/jenkins/cau/__init__.py:52`).
- Phép kiểm token PROD hiện có: `jenkins_cfm.py:516-544` (`check`, lệnh `kiem jenkins_prod`): `GET {PROD}/me/api/json?tree=id`. Gọi qua `cau/connections.py:152-166` (`_check`, chủ jig-svc-vo), kết quả ghi trạng thái chung `connections.note`.
  - **Bẫy:** `check()` không bắt `NotSet` (Jenkins PROD chưa đặt địa chỉ → traceback) và không bắt `SystemExit` (skill `need()` thoát mã 2 khi thiếu `JENKINS_PROD_TOKEN` hay token sai dạng `userId:apiToken`, `bo-skill/jenkins/scripts/jenkins.py:241-255`). Cả hai đều thành câu chung «Token is missing or was rejected.» (`connections.py:159`). Nghĩa là hôm nay không phân biệt được *chưa đặt địa chỉ* / *thiếu token* / *sai dạng* / *401*.
- Người dùng của token mỗi cụm: `nguon/jenkins/client.py:58-66` (`me`, memo 1 giờ) → `jenkins_cfm.py:202-211` (`/me/api/json?tree=id,fullName`). Dùng được làm `danh_tinh`.
- Lệnh đọc nền (`bang`, `toi`, `cho-duyet`, `cho-toi`) có cơ chế **tạm ngừng 15 phút sau 401/403** (`jenkins_cfm.py:68-93`, `:121-131`); `kiem` không thuộc nhóm này nên luôn gọi Jenkins — phép kiểm mới phải giữ tính chất đó.
- Trang: env PROD chỉ có tab khi Project bật PROD và cụm Jenkins PROD có địa chỉ (FR-172; `jenkins.js:101-102` không tự vào PROD). Nút ghi: `[data-trigger]` (`jenkins.js:116`), `[data-plan]` trong drawer (`:685`), nút theo hàng `data-a="replay|helm|rebuild"` (`:254-260`), thanh Sonar `[data-rgo]` (`:331`), Compare `[data-promote]` (`:569`, mở drawer Trigger cho env đích).

## 1. Cách đọc quyền DÙNG CHUNG (Jenkins + Waiting) — đề xuất chốt

### 1.1 Sự thật về Jenkins
- Jenkins core **không** có API JSON trả bit quyền theo job cho người dùng thường. `/me/api/json` chỉ cho `id`, `fullName`; `/whoAmI/api/json` cho `name`, `authenticated`, `authorities` (nhóm) — không theo job. `/job/X/api/json` có `buildable` nhưng đó là job bật/tắt, **không phải quyền**. Plugin role-strategy/matrix có REST nhưng đòi Overall/Administer.
- Quyền cần biết và nó tương ứng với quyền Jenkins nào:
  | Nút | Quyền Jenkins |
  |---|---|
  | Trigger, lập kế hoạch, Rebuild | Job/Build (`Item.BUILD`) |
  | Retrigger Helm (Restart from Stage) | Job/Build (`RestartDeclarativePipelineAction` kiểm `Item.BUILD`) |
  | Replay | Run/Replay (mặc định *ngụ ý từ Job/Configure*) |
  | Approve (input submit, Waiting) | input **không** có `submitter`: Job/Build; **có** `submitter`: tên user hay một nhóm trong `authorities` nằm trong danh sách, hoặc là admin. Personas (`docs/prds/personas-jig-2026-11-20.md:49`, `:66`) nói Jenkins CFM dùng `submitter` cho bước duyệt env cao. |
- **Không dùng** «gọi thử khô» `GET {job}/build`: trên Jenkins cũ GET này *chạy build thật*; trên Jenkins mới kết quả phụ thuộc job có tham số hay không. Rủi ro tác dụng phụ ở PROD là không chấp nhận được. Không POST gì để thử quyền.

### 1.2 Phương án (thứ tự ưu tiên; mỗi cụm dò một lần xem dùng được đường nào, nhớ theo cụm)
**A. Blue Ocean REST (nếu cụm có plugin) — chính.** Chỉ GET, không tác dụng phụ.
- Quyền theo job, **một request mỗi thư mục env** (không phải mỗi job): `GET /blue/rest/organizations/jenkins/pipelines/<A>/pipelines/<B>/pipelines/PROD/pipelines/?tree=name,permissions&limit=200` → mỗi job có `permissions: {start, configure, read, stop, create}`. `build = start`, `replay = configure` (Run/Replay ngụ ý từ Configure; ca hiếm cấp Run/Replay riêng mà không Configure sẽ bị báo thiếu — xem Q-J2).
- Admin và nhóm: `GET /blue/rest/organizations/jenkins/user/` → `permission.administrator`; `GET /whoAmI/api/json?tree=name,authorities`.
- Input submit theo build (Waiting): `GET /blue/rest/.../pipelines/<job>/runs/<n>/steps/?tree=id,state,input[id,submitter]` lấy `submitter` của bước đang `PAUSED`; luật như bảng trên. Một request mỗi build đang chờ.
- Dò có Blue Ocean: `GET /blue/rest/organizations/jenkins/` một lần mỗi cụm (200 có, 404 không), nhớ cùng đệm quyền.

**B. Trang HTML (không có Blue Ocean) — dự phòng.** Chỉ GET.
- `GET {job}/` : thanh bên có liên kết `…/build?delay=0sec` (Build Now / Build with Parameters) chỉ khi có Job/Build.
- `GET {lastCompletedBuild}/` : thanh bên có `…/replay` khi `ReplayAction` bật (có Run/Replay) và `…/restart` khi Restart from Stage bật (Job/Build + build đã xong + declarative).
- Input: trang `{build}/input/` — **chưa chắc** người không nằm trong `submitter` thấy khác (cần spike). Không chắc thì `submit = null`.
- 2 GET HTML mỗi job (30–150 KB mỗi trang), song song 8 (như `FIND_PAR`, `jenkins_cfm.py:594`).

**C. Không đọc được (không A, B không nhận ra dấu hiệu).** `quyen.* = null`, `ly_do = "Jenkins PROD does not report per-job permissions."`. Theo C-PROD-2, null = tắt → **mọi nút PROD tắt**, màn PROD không dùng được. Cần Authority chọn (Q-J1).

**Học từ 403 (mọi phương án).** Lần ghi PROD nào Jenkins trả 403 trên job/build thì đặt ngay `quyen.<hành động> = false` cho mục đó trong đệm, ghi Activity (AC-368), trang vẽ lại. Không thêm lần từ chối nào ở cầu.

**Bắt buộc trước khi Plan: spike S, chỉ GET, trên Mac với token PROD thật** (và nonprod để so): xác nhận cụm CFM có Blue Ocean không; `tree=` có cắt trường `permissions` đúng không; job thiếu quyền có hiện trong danh sách không (thiếu Job/Read thì không hiện → coi là `build=false`, «cannot see this job»); dấu hiệu HTML ở phương án B trên đúng phiên bản Jenkins (`X-Jenkins`) đang chạy; `submitter` đọc được ở đâu. Spike quyết A hay B; Plan viết theo kết quả.

### 1.3 Chi phí (Q2)
Project điển hình 10–25 service, 1 thư mục env PROD (có thể 2–3 thư mục cha theo product line, `P.parent_url`).
| Việc | Request | Độ trễ ước |
|---|---|---|
| C-PROD-1 (`/me`) | 1 | 0,1–0,3 s Jenkins + ~0,3 s dựng tiến trình con + nạp skill |
| C-PROD-2 theo job, A | 1–3 (mỗi thư mục) + 1 dò Blue Ocean + 1 whoAmI/user (đệm theo cụm) | 0,3–1 s tổng, không phụ thuộc số job |
| C-PROD-2 theo job, B | 2 × số job (20 job → 40 GET, song song 8) | 1–3 s |
| Input theo build (Waiting), A | 1 mỗi build PROD đang chờ (thường 0–5) | ≤ 1 s |
Tất cả trong **một** tiến trình con `jenkins_cfm.py` (token chỉ ở đó), trả một JSON.

### 1.4 Đệm, làm mới (Q3)
- C-PROD-1: `san_sang` giữ **5 phút** (bằng `CHECK_EVERY` của Connections); kết quả lỗi giữ **30 giây** (tránh dội Jenkins, vẫn sửa nhanh). Khoá đệm: Project + địa chỉ cụm + **id token** (hash `userId`, không giữ token).
- C-PROD-2: giữ **10 phút** theo (cụm, user Jenkins, URL job); input theo (URL build, id input) tới khi build hết chờ.
- Làm mới:
  - Mở tab PROD (hay chuyển sang env thuộc cụm prod): dùng đệm nếu còn hạn, không thì kiểm; trong lúc chờ trang vẽ `dang_kiem`.
  - Nút Refresh của màn (và Refresh ở Waiting, Check ở Setup): bỏ đệm cả C-PROD-1 và C-PROD-2, chạy với `JIG_KIEM_LAI=1` (bỏ qua tạm ngừng 15 phút).
  - Sau **401** từ bất kỳ lời gọi PROD nào: C-PROD-1 thành `het_phien` ngay, bỏ đệm C-PROD-2. Sau **403** trên một job/build: chỉ mục đó `false` (học từ 403); 403 ở `/me` thì C-PROD-1 `tu_choi`.
  - Setup lưu hay xoá token Jenkins PROD, đổi địa chỉ Jenkins PROD: bỏ đệm (Setup gọi `client.forget_prod()`).
  - Đổi Project: khoá đệm có Project nên tự tách.

### 1.5 Ca thất bại → C-PROD-1 / C-PROD-2 (Q4)
| Ca | Nhận biết (tiến trình con) | `trang_thai` | `ma` (đề nghị thêm) | `ly_do` (gợi ý) | `quyen` mọi mục |
|---|---|---|---|---|---|
| Project không có env PROD | `du_an` envs | `khong_dung` | — | "" | không đọc |
| Jenkins PROD chưa đặt địa chỉ | `NotSet` | `thieu` | `chua_dat` | Jenkins PROD address is not set. | null |
| Thiếu `JENKINS_PROD_TOKEN` | `SystemExit` từ `need()`, NO_TOKEN | `thieu` | `thieu_token` | No Jenkins PROD token on this Mac. | null |
| Token sai dạng | `SystemExit`, BAD_TOKEN | `thieu` | `sai_dang` | The Jenkins PROD token must be userId:apiToken. | null |
| 401 | `HttpError 401` | `het_phien` | `401` | Jenkins PROD rejected the token (401). Create a new API token. | null |
| 403 ở `/me` (thiếu Overall/Read) | `HttpError 403` | `tu_choi` | `403` | Your Jenkins PROD user has no read access (403). | null |
| Quá hạn (đề xuất 10 s) | runner rc 124 / timed out | `loi` | `qua_gio` | Jenkins PROD did not answer in 10 s. | null |
| Không tới (VPN) | `HttpError 0` / OSError | `loi` | `khong_toi` | Cannot reach Jenkins PROD. Check your VPN. | null |
| Client trỏ sai cụm | `WrongCluster` | `loi` | `sai_cum` | Jig stopped before sending the PROD token: … | null |
| 5xx, khác | `HttpError n` | `loi` | `n` | Jenkins PROD answered HTTP n. | null |
| 200 | — | `san_sang` | — | "" , `danh_tinh` = `id` (`fullName`) | đọc theo §1.2 |
| `san_sang` nhưng đọc quyền lỗi (timeout, 5xx) | — | `san_sang` | — | — | null, «Permission not checked yet» |
| Job không thấy trong danh sách quyền (thiếu Job/Read) | — | — | — | — | `build=false, replay=false`, «Your Jenkins PROD user cannot see this job.» |
| Có job, `start=false` | — | — | — | — | `build=false`, «Your Jenkins PROD user cannot build this job.» |
| Input có `submitter`, user không trong đó, không admin | — | — | — | — | `submit=false`, «You are not in the approvers (submitter) of this step.» |
`sua` luôn là `setup:prod:jenkins` (dòng Jenkins PROD ở hộp PROD access; ca `chua_dat` dòng đó dẫn tiếp sang General).

### 1.6 Đặt phép kiểm ở đâu (Q5)
- **Tiến trình con (token chỉ ở đây):** `jenkins_cfm.py` (của tôi): sửa `check()` (`:516-544`) cho `jenkins_prod` in đủ ca §1.5 (bắt `NotSet`, `SystemExit`, đọc `id,fullName`); thêm lệnh đọc `quyen <env>` trả quyền theo job; thêm hàm `can_submit(jk, build, input)` để `nguon/jenkins/waiting_read.py` (của tôi) gọi ngay trong vòng đọc build (`waiting_read.py:72-95`, cùng tiến trình, không thêm tiến trình).
- **Phía cầu, chỗ mọi chủ gọi chung:** `nguon/jenkins/client.py` (của tôi), hàm công khai mới:
  - `prod_ready(new=False, peek=False) -> C-PROD-1` (peek: không chặn, trả `dang_kiem` khi chưa có đệm và đang kiểm — cho Connections).
  - `job_rights(env, new=False) -> {repo: {"quyen": {...}, "ly_do": {...}}}`.
  - `forget_prod()` (Setup gọi khi lưu/xoá token, đổi địa chỉ; cầu gọi khi gặp 401).
  - `learn_denied(url, action)` (học từ 403).
- Route của màn Jenkins: `GET /jenkins/quyen?env=PROD` → `{ "san_sang": C-PROD-1, "job": {repo: C-PROD-2} }` một lần gọi.
- Người gọi: Setup hộp PROD access (AC-364) và Connections (AC-367) gọi `client.prod_ready()`; Waiting (AC-373/374) dùng `prod_ready()` + trường `quyen` mà `waiting_read.py` gắn vào từng build PROD.

### 1.7 Đề nghị sửa hợp đồng §3
1. C-PROD-1 thêm `ma` (mã máy: `chua_dat|thieu_token|sai_dang|401|403|qua_gio|khong_toi|sai_cum|<http>`), để Waiting (kiểu lỗi AC-359/361), Connections, Setup không phải đọc câu tiếng Anh.
2. Ghi rõ ánh xạ chung: 401 → `het_phien`, 403 → `tu_choi`, thiếu token/địa chỉ → `thieu`, mạng/quá hạn/khác → `loi`.
3. `dang_kiem` chỉ do trang (đang chờ) hoặc `peek=True` sinh ra; lời gọi đồng bộ luôn trả trạng thái cuối.
4. C-PROD-2 cho Jenkins: khoá hành động cố định — theo job `build`, `replay`; theo build (Waiting) `submit`. Trang ánh xạ Trigger/kế hoạch/Rebuild/Helm → `build`. `ly_do` là map theo hành động (`{"build": "...", "replay": "..."}`), không phải một chuỗi.
5. Khi C-PROD-1 khác `san_sang`: mọi `quyen` = null và `ly_do` lấy từ C-PROD-1 (không đọc quyền).
6. C-PROD-2 thêm `luc` (epoch) để trang ghi «checked … ago».

## 2. AC theo màn tôi

### AC-370 — phép kiểm C-PROD-1, tắt nút khi chưa sẵn sàng — cỡ M
- `jenkins_cfm.py:516-544` `check()`: đủ ca §1.5, `danh_tinh`. Không đổi kết quả cho `gitlab`, `jenkins` (nonprod) — Setup đang dùng.
- `nguon/jenkins/client.py`: `prod_ready`, `forget_prod`, đệm §1.4; docstring `:1-5` liệt kê hàm mới; `nguon/jenkins/__init__.py:1-3`.
- `man/jenkins/cau/__init__.py:21-48`: route `GET /jenkins/quyen` (+ SCOPE `project_get`).
- `man/jenkins/trang/jenkins.js`: khi env thuộc cụm prod gọi `/jenkins/quyen`; dùng thành phần AC-366 cho `[data-trigger]` `:116`, `[data-plan]` `:685`, `data-a` `:254-260`, `[data-rgo]` `:331`, `[data-promote]` `:569` (khi env đích là PROD), callout lý do + Open Setup cạnh callout lỗi ở `:195-199`.
- Phụ thuộc: **jig-svc-vo AC-366 (thành phần nút) làm trước**; lõi AC-362 không cần trước (trang tắt nút độc lập với chặn ở cầu).
- Test: `man/jenkins/tests/jenkins_quyen.py` mới (Jenkins giả `gia_jenkins.py` thêm `/me` trả 401/403/treo, thiếu token, chưa đặt địa chỉ); `jenkins_midnight.test.cjs` thêm ca DOM ba trạng thái. `so_dom.cjs`, `trang_thai.cjs` (đo 1:1) chỉ có SIT..PREPROD nên **không** gọi `/jenkins/quyen`; nếu Plan cho trang gọi route này ở mọi env thì PHẢI thêm đáp giả, không thì `jenkins_1_1_dom` treo.

### AC-371 — C-PROD-2 theo job — cỡ M (L nếu spike ra phương án B)
- `jenkins_cfm.py`: lệnh `quyen <env>` (thêm vào `READS` `:775`, vào `main_entry` `:778-821`), `can_submit`; dùng `P.parent_url` như `table()` `:214-245`.
- `nguon/jenkins/client.py`: `job_rights`, `learn_denied`.
- `jenkins.js`: nút theo hàng đọc `quyen` theo repo.
- `man/jenkins/cau/jenkins.py`: chỗ ghi nhận 403 để học (`run_batch` `:220-231`, `replay_begin` `:373-376`, `rebuild`).
- Test: `gia_jenkins.py` thêm `/blue/rest/...` (hoặc HTML thanh bên), job A có Build không Replay, job B không Build; `jenkins_quyen.py`.
- Phụ thuộc: spike §1.2; Q-J1.

### AC-372 — bỏ gate phiên — cỡ S
- `man/jenkins/cau/jenkins.py:451` (`from cau import confirm, prod_session` → `confirm`), `:455` (`refuse = confirm.typed(env, d)`), docstring `:282-283`, `:384`, `:448`; comment `man/jenkins/cau/__init__.py:51-52` («chốt PROD»). `PLAN_ENV` giữ (lõi vẫn cần cho gõ env).
- `/ke-hoach`, `/chay`, `/jenkins/replay`, `/jenkins/helm` chỉ thông khi **lõi làm AC-362** (`cau/server.py:119`, `PROD_WRITE`). Falsifier AC-372 phụ thuộc AC-362: đề nghị Plan xếp AC-372 sau AC-362, hoặc tách falsifier: AC-372 chỉ kiểm `rebuild` + `rg prod_session man/jenkins` rỗng; bốn đường kia thuộc AC-362.
- Test: `man/jenkins/tests/jenkins_hang.py` (Rebuild) thêm ca PROD gõ đúng + mã → không bị từ chối vì phiên. Không test nào trong `man/jenkins/tests/` khẳng định `can_phien_prod` (đã `rg`), nên không đỏ.

### Phần Jenkins của AC khác
- **AC-374 (jig-svc-cho):** quyền `submit` do `nguon/jenkins/waiting_read.py:72-95` gắn vào mỗi build PROD (của tôi, dùng `can_submit` §1.2). Cách chia: tôi làm phần đọc ở nguồn (trường `quyen`, `ly_do` trong JSON của `/cho/doc`), jig-svc-cho làm cầu + trang. Cỡ phần của tôi M.
- **AC-364 (Setup):** gọi `nguon.jenkins.client.prod_ready()`; Setup phải bỏ đường `connections.setup_check("jenkins_prod")`/`_check` cho dòng PROD access, và gọi `forget_prod()` sau `save_token`/`FORGET` (`man/setup/cau/midnight.py:277-288`, `:383`).
- **AC-367 (vo):** `cau/connections.py:123-127` dòng `jenkins_prod` đổi sang `client.prod_ready(peek=True)`.
- **AC-368 (vo + từng màn):** vo thêm trường `danh_tinh` vào `STATUS_FIELDS` (`cau/activity.py:41-47`). Phần Jenkins: truyền `danh_tinh` (từ `client.me()`) ở `log_action` của `run_batch` `:224`, `replay_begin` `:373`, `:375`; lần 403 đã ghi dòng lỗi (`activity.write_res`), chỉ thêm danh tính. Đề nghị Plan tách AC-368 theo màn (AC-368 hiện một chủ vo nhưng chạm mã Jenkins). `jenkins.js:24` bảng nhãn `TT` còn `prod-sign-in/out` để đọc dòng cũ trong History — giữ được; falsifier «còn kiểu prod-sign-in» nên chỉ áp cho nơi **ghi**.
- **AC-387 (test):** phần Jenkins: `tests/prod_session.py:75`, `:109-118`, `:139-152` (FR-101 `/chay`, `/ke-hoach`, `kiem jenkins_prod`); `tests/bo_vai.py:61` (`refuse_write("/chay")`). Các tệp này chu.py báo MỒ CÔI. `nguon/jenkins/TESTS` liệt kê `tests/cum_prod.py`, `tests/jenkins_bang.py`, `tests/cho_toi.py`, `tests/thay_doi.py` (đều MỒ CÔI theo chu.py, nhưng không chứa `prod_session`/`can_phien_prod` — không đỏ). Đề nghị (Q-2): các ca Jenkins trong `tests/prod_session.py` chuyển thành ca của `man/jenkins/tests/jenkins_quyen.py`.

## 3. Xung đột với hành vi đang có
- Rủi ro đã nêu ở đề xuất vẫn đúng: token PROD bền trong Keychain → mở Jig là ghi được; Replay sửa mainScript ngay. Chốt bù còn lại: gõ «PROD» + mã + quyền Jenkins thật. Không thêm gì ở phạm vi này.
- `jenkins_cfm.check()` đang trả `ok:false` không phân loại; Setup (`midnight.py:288`) chỉ đọc `ten`, `vao`. Đổi khuôn JSON của `kiem jenkins_prod` phải đi cùng `connections._check` (vo) — hoặc giữ khoá cũ (`ok`, `ten`, `ma`, `mang`, `sai_cum`) và **chỉ thêm** khoá mới (`thieu`, `sai_dang`, `chua_dat`, `danh_tinh`). Tôi chọn chỉ thêm.
- Waiting hôm nay (`waiting_read.py:92`) không bắt `SystemExit` (AC-359/360). Dùng chung `prod_ready()` giải luôn phần PROD; AC-359/360 nên làm trước hoặc gộp vào AC-373/374.
- Tạm ngừng 15 phút (`jenkins_cfm.py:121-131`) áp lên lệnh đọc nền: lệnh `quyen` phải nằm ngoài `PAUSE` (như `kiem`), nếu không 403 ở bảng sẽ làm C-PROD-2 trả cùng 403 «paused» suốt 15 phút.

## 4. Falsifier trong PRD nên sửa
- **AC-370:** «treo quá hạn» → ghi số: «Jenkins giả không trả lời 10 s». «200 mà nút vẫn tắt vì token thì sai» → «`/me` 200 và job có Build mà nút tắt thì sai» (vì AC-371 có thể tắt hợp lệ). Thêm ca: Jenkins PROD chưa đặt địa chỉ → không có tab PROD ở Jenkins, Setup/Waiting thấy `thieu` + `ma=chua_dat`. Thêm ca: token sai dạng (không có `:`) → `thieu`, không phải «rejected».
- **AC-371:** thêm ca «Jenkins giả không có Blue Ocean và không có dấu hiệu HTML» → hành vi theo Q-J1. Thêm ca học 403: «quyền giả báo có Build nhưng POST trả 403 → sau lần đó nút của job tắt kèm lý do, Activity có dòng 403 kèm user».
- **AC-372:** tách khỏi AC-362 như §2.
- **AC-374:** thêm ca `submitter` là **nhóm** (user thuộc nhóm qua `authorities`) → bật; admin không nằm trong `submitter` → bật; input không có `submitter` → theo Build của job.
- **AC-368:** «còn kiểu `prod-sign-in`» chỉ áp cho nơi ghi Activity, không cho bảng nhãn đọc dòng cũ (`jenkins.js:24`).

## 5. Cần chủ khác
- **jig-svc-vo:** AC-366 trước AC-370/371 (thành phần nút). `cau/connections.py:123-127` dùng `client.prod_ready(peek=True)`; `cau/activity.py` thêm `danh_tinh` vào `STATUS_FIELDS`.
- **jig-svc-loi:** AC-362 (`cau/server.py:119`, `PROD_WRITE`) trước khi đo falsifier đường `/ke-hoach`, `/chay`, `/jenkins/replay`, `/jenkins/helm`. Không cần đổi `cau/runner.py`.
- **jig-svc-setup:** AC-364 gọi `prod_ready()`, gọi `forget_prod()` khi lưu/xoá token, đổi địa chỉ Jenkins PROD.
- **jig-svc-cho:** AC-373/374 đọc `quyen` mà `waiting_read.py` gắn; chốt chung `ma` của C-PROD-1 với kiểu lỗi AC-361.
- Stack: không cần thêm thư viện (urllib của skill, regex cho HTML).

## 6. Câu hỏi
- **Q-J1 (Authority):** Nếu spike cho thấy Jenkins PROD của CFM không lộ quyền theo job (không Blue Ocean, HTML không nhận ra): (a) tắt hết nút PROD (đúng chữ C-PROD-2, màn PROD không dùng được), hay (b) bật khi C-PROD-1 `san_sang`, ghi «Permission not checked» và học từ 403 lần đầu? Tôi đề nghị (b).
- **Q-J2:** Replay suy từ Job/Configure (Blue Ocean `configure`). Người chỉ được cấp Run/Replay riêng sẽ thấy Replay tắt. Chấp nhận, hay dùng phương án B (đọc liên kết `replay` ở trang build) cho riêng Replay (thêm 1 GET mỗi job)?
- **Q-J3:** PREPROD chạy trên cụm Jenkins PROD (nếu Hồ sơ tổ chức đặt vậy, `to_chuc.cluster`) — áp C-PROD-1/2 theo **cụm** (đề xuất), không theo tên env, giống Argo AC-378?
