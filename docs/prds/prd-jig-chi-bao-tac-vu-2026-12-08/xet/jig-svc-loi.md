# XÉT PRD chỉ báo tác vụ: phần Lõi (jig-svc-loi), 2026-12-10

Worktree `jig-app-chi-bao`, nhánh `feat/chi-bao-tac-vu` (7f9388d). Chỉ đọc mã, không sửa. Phần của Lõi: D-102, AC-474, AC-475, câu hỏi Lõi ở §7.

## 0. Phát hiện chính (đổi cách hiểu D-102)

1. **Gần như mọi HTTP tới hệ ngoài KHÔNG chạy trong tiến trình cầu.** Jenkins, GitLab, Argo và AWS/boto3 đều chạy trong tiến trình con
   (bảng §2). Vì vậy «ngắt HTTP đang chờ trong `nguon/*`» phần lớn quy về **giết nhóm tiến trình con**. Giết nhóm là dừng thật: socket đóng,
   boto3 chết cùng tiến trình. Chỉ còn **màn API** (`man/api/cau/goi_api.py:310` Keycloak, `:433` Send) gọi `urllib` ngay trong cầu.
2. **`runner.run` hôm nay KHÔNG chạy con trong nhóm riêng.** `cau/runner.py:35` dùng `subprocess.run`, không có `start_new_session`.
   Hết giờ thì chỉ giết con trực tiếp, cháu (nếu có) mồ côi. Chỉ `runner.live` (`cau/runner.py:54`) có `start_new_session=True`, và
   `kill_group` (`cau/runner.py:42-47`) đã dùng `os.killpg`. Các client của chủ khác cũng dùng `subprocess.run` trơn: `nguon/gitlab/client.py:50`,
   `nguon/aws/client.py:29`, `nguon/aws/sm_ds.py:26`, `nguon/jenkins/wf.py:41`, `nguon/jenkins/waiting_src.py:25`, `man/argo/cau/argo.py:25,88`.
3. **Đã có tiền lệ Cancel đúng khuôn:** Find của form workspace. `id` do trang sinh (`luot`, regex `FIND_ID`, `cau/project.py:247`).
   Cancel là `POST /du-an/tim/huy` (`cau/core.py:74`), phạm vi `mac_post` (`cau/core.py:87`). Huỷ đến trước lượt thì tạo bia mộ và lượt
   tới sau tự dừng (`cau/project.py:258-268`, `:276-278`). Tiến trình mở sau khi đã huỷ thì bị giết ngay (`Find.started`, `cau/project.py:170-174`).
   Sổ tác vụ nên tổng quát hoá đúng khuôn này, không phát minh khuôn mới.
4. **Nhiều thao tác dài là việc nền, không phải một request.** Trigger lô (`man/jenkins/cau/jenkins.py:289`), Argo delete (`man/argo/cau/argo_xoa.py:168`)
   và Compare (`man/secret/cau/sm.py:791`) chạy trong luồng `owner.spawn`; request đầu trả ngay, còn trang thì poll. `owner.spawn` chạy trong
   `contextvars.copy_context()` (`cau/owner.py:178-185`), nên một `ContextVar` mang `id` tác vụ tự đi theo vào luồng nền. Không phải sửa
   `owner.py` (của vo).

## 1. Thiết kế sổ tác vụ (`cau/runner.py`)

### 1.1 `id` sinh ở đâu, đi đường nào
- **Sinh ở trang** (`JIG.task`), `crypto.getRandomValues`, khuôn `^[a-z0-9]{8,40}$` như `FIND_ID`. Lý do quyết định: route đồng bộ
  (Approve, Merge, Send API…) chỉ trả lời khi đã xong. Nếu `id` sinh ở cầu thì trang chỉ biết `id` sau khi việc đã xong, và lúc đó không còn
  gì để huỷ. Trang sinh `id` còn cho phép huỷ trước khi request tới cầu (bia mộ, như Find).
- **Đi qua header `X-Jig-Task: <id>`**, gắn vào mọi fetch của một `JIG.task` (cả GET lẫn POST). Không đi qua thân, vì:
  - GET không có thân;
  - mỗi route tự đọc `d`, nên muốn đọc `id` từ thân thì phải sửa từng route;
  - header được đọc tập trung ở `server.py`, giống `X-Jig-Project` (`cau/routes.py:17`, `ui/chung.js:10-13`).
- Không có header thì hành vi như hôm nay: không thuộc tác vụ nào, và không huỷ được.

### 1.2 Gắn `id` vào `runner.run`
- `runner._task: ContextVar[str]`. `server.py` đặt nó cho cả request: trong `_in_scope` (`cau/server.py:73-84`), bọc `run()` bằng
  `with runner.task(id):`. Header sai khuôn trả 400 (hỏng thì đóng). Không đụng bảng đường; FR-215 (`tests/pham_vi.py:455`) vẫn giữ.
- Request mang `id` đã bị huỷ thì cầu trả `{"huy": true, "chua_gui": true, "loi": "Cancelled. Nothing was sent."}` **trước khi gọi route**.
  Nhờ vậy lô do trang lặp (N POST cùng `id`) tự dừng ở phần chưa gửi.
- Sổ đặt ở cấp module, giữ trong một khoá `_tasks_lock`:
  - `_live: dict[id, set]`: các Popen hay socket đang mở của tác vụ;
  - `_huy: dict[id, luc]`: bia mộ, giữ 30 phút, tối đa 512 mục, mục cũ nhất bị bỏ trước.
  Tra theo **chuỗi `id`**, không theo đối tượng. Luồng nền của lô (ví dụ đang chờ giữa hai lần trigger, không có tiến trình nào sống) vẫn
  thấy cờ huỷ, vì cờ nằm trong sổ theo `id`.
- `runner.run` (`cau/runner.py:28-39`) đổi `subprocess.run` thành `child_run`: `Popen(start_new_session=True)`, đăng ký vào
  `_live[id]`, rồi `communicate(timeout)`. Hết giờ thì `killpg`; trả 124 như cũ. Thứ tự kiểm:
  1. trước khi mở tiến trình, `id` đã bị huỷ → trả rc `HUY_TRUOC = 130`, không mở tiến trình (chưa gửi gì);
  2. đang chạy mà bị huỷ (`killpg`) → trả rc `HUY_DO = 131`.
  Lúc đăng ký và lúc huỷ cùng giữ khoá: đăng ký xong mà thấy đã huỷ thì giết ngay, như `Find.started` (`cau/project.py:170`).
  `run_live` và `live` (`cau/runner.py:50-91`) đăng ký theo cùng cách.
- `classify` (`cau/runner.py:115-139`) có thêm kiểu `"huy"`:
  - đọc bị huỷ → `{"kieu":"huy","huy":true,"loi":"Cancelled."}`;
  - ghi bị huỷ sau khi đã mở tiến trình (rc 131) → thêm `khong_ro: true`;
  - ghi bị huỷ trước khi mở (rc 130) → thêm `chua_gui: true`.
  Vẫn giữ khoá `loi`, vì hai lẽ:
  - `_settle` (`cau/runner.py:242`) chỉ bỏ đệm khi có `loi`. Thiếu `loi` thì kết quả huỷ bị ghi vào đệm như dữ liệu đúng;
  - nhiều trang đang rẽ nhánh theo `loi`. Thiếu `loi` thì trang coi việc bị huỷ là đã thành công.
  Trang (AC-476, vo) phải xét `huy` **trước** `loi`. Xem câu hỏi Q-L1 ở §8.
- `single_flight` (`cau/runner.py:159-184`): người theo sau gộp vào một lượt đọc mà lượt đó bị huỷ bởi tác vụ **khác** thì phải đọc lại một
  lần, tự làm lượt dẫn. Không được nhận kết quả `huy` của người khác.
- `_refresh` (`cau/runner.py:216`) chạy luồng nền làm mới đệm. Luồng này **phải bỏ `id`** (`_task.set("")` đầu `go()`), kẻo huỷ một tác
  vụ lại giết luôn lượt làm mới đệm dùng chung.
- Thêm API cho chủ màn:
  - `runner.cancelled()`: lô nền kiểm giữa các mục;
  - `runner.watch(p)`: đăng ký Popen tự mở, với điều kiện Popen đó có `start_new_session=True`;
  - `runner.open_url(...)`: xem §2.

### 1.3 Kill cả nhóm
- Đã có: `kill_group` (`cau/runner.py:42`) dùng `os.killpg(p.pid, SIGKILL)` và `live` có `start_new_session` (`:54`).
- Chưa có: `runner.run` (`:35`) và mọi `subprocess.run` của chủ khác liệt kê ở §0.2. Sau AC-474, `runner.run` vào nhóm riêng. Client của chủ
  khác đổi sang `runner.child_run` (mỗi chỗ một dòng, việc của chủ đó, §6).
- SIGKILL thẳng, không SIGTERM trước. Con không có gì cần dọn: token nằm trong env và Keychain, không có tệp tạm của con.

### 1.4 `POST /tac-vu/huy`
- Khai ở `cau/core.py`, trong `ROUTES` (`:53-83`) và `SCOPE` (`:84-89`), phạm vi **`mac_post`**, như `/du-an/tim/huy` và `/argo/huy`.
  Tác vụ có thể là của Project khác Project đang xem: rail báo cả màn khác (FR-261), và người dùng có thể đổi Project giữa chừng.
- **CSRF:** đi qua cửa chung của `do_POST` (`cau/server.py:100`): Host đúng, `Origin` là của cầu, `Content-Type: application/json`.
  Không cần mã xác nhận (`confirm.needs_code` không khai đường này). Huỷ không gửi gì ra ngoài: đó là hướng an toàn.
- **Scope và workspace:** không kiểm Project hay workspace của tác vụ. Huỷ chỉ dừng, không ghi, nên có kiểm cũng không chặn được rủi ro nào.
  Còn đòi đúng Project thì Cancel hỏng đúng lúc người dùng vừa đổi Project. `id` không phải bí mật: chỉ trang cùng origin POST được.
- Thân `{"id": "..."}`. Trả `{"huy": true, "id": ..., "dung": n}`, với `n` là số tiến trình hay socket vừa dừng, và **không có khoá `loi`**.
  `id` sai khuôn trả 400. `id` chưa có trong sổ thì vẫn trả `huy: true` và đặt bia mộ (`dung: 0`).
- Ghi nhật ký `activity.log_event("TAC-VU", "huy", "dung=n")`.

## 2. Ngắt HTTP đang chờ: các client

| Client | Chạy ở | Thư viện HTTP | Timeout đặt ở | Ngắt theo `id` |
|---|---|---|---|---|
| Jenkins (bảng, toi, gate, trigger, answer…) | con `jenkins_cfm.py` qua `runner.run` (`cau/runner.py:35`) | urllib, `bo-skill/jenkins/scripts/jenkins.py:65-68` (`_OPENER.open(timeout=60)`) | HTTP: 60 s mặc định, 30 s GitLab (`jenkins.py:296`, `jenkins_cfm.py:315,446`); con: `limit` 60–300 s | killpg: dễ, sau AC-474 |
| Jenkins workflow (wf_cfm), Waiting | con `wf_cfm.py` (`nguon/jenkins/wf.py:41`), `waiting_read.py` (`nguon/jenkins/waiting_src.py:25`) | urllib của skill | con: 30–120 s (`wf.py:90-171`) | killpg sau khi jenkins đổi sang `child_run` |
| GitLab (màn Git) | con `gl_cmd.py` (`nguon/gitlab/client.py:50`); `mr-duyet`, `mr-gop` qua `runner.run` | http.client giữ kết nối (`nguon/gitlab/phien.py:40`), urllib để ghi | HTTP 30 s (`gl_cmd.py:126,345`); con 90 s | killpg sau khi git đổi sang `child_run` |
| Argo | con `argo_token.py` (`man/argo/cau/argo.py:25,88`), log (`argo_log.py:88`, đã tự giết được) | urllib (`argo_token.py:546`, `bo-skill/argo/scripts/argo.py:245`) | HTTP 60 s; con 60–90 s | killpg sau khi argo đổi sang `child_run` |
| AWS SM (aws_sm skill) | con trong venv (`nguon/aws/client.py:29`) | boto3/botocore (urllib3) | con: `limit` 240 s; botocore mặc định 60 s đọc | killpg: **dừng thật**, vì boto3 chết cùng con |
| AWS boto (sm_boto: list, get) | con trong venv (`nguon/aws/sm_ds.py:26`), có pool 8 luồng trong con (PR #16) | boto3 | con 120 s | killpg giết cả pool |
| Compare (secret) | Popen riêng (`man/secret/cau/sm.py:755`) | không có HTTP | watchdog riêng | `runner.watch(p)` cùng `start_new_session` |
| **API (Send)** | **trong cầu**, `man/api/cau/goi_api.py:433` | urllib `urlopen` | `TIMEOUT = 30` (`goi_api.py:28`) | **khó**: cần `runner.open_url` (AC-475) |
| **Keycloak** (token cho API) | **trong cầu**, `goi_api.py:310` | urllib `urlopen` | 30 s | như trên |
| SSH (finder, files) | Popen `ssh` (`man/ssh/cau/finder.py:65`, `files.py:172,223`) | ssh | tự đặt | `watch`; ssh có ControlMaster thì giết client không chắc dừng lệnh ở máy xa (việc của ssh) |

**Cơ chế chung đề xuất: hai tầng, cùng một sổ theo `id`.**
1. **Tiến trình con** (gần như mọi nguồn): `child_run` hoặc `watch`, nhóm riêng, `killpg`. Không có client nào phải tự ngắt HTTP.
2. **HTTP trong cầu** (chỉ API, Keycloak): `runner.open_url(req, timeout, context=None)`.
   - Dùng opener urllib với `HTTPConnection`/`HTTPSConnection` con. Hàm `connect()` của chúng đăng ký `self.sock` vào `_live[id]`; nếu
     `id` đã bị huỷ thì ném `runner.Cancelled` trước khi gửi.
   - Huỷ gọi `socket.socket.shutdown(sock, SHUT_RDWR)`. Đây là hàm của lớp gốc, cố ý bỏ qua `SSLSocket.shutdown`, vì hàm đó gỡ `_sslobj`
     và đua với luồng đang đọc. `recv` đang chặn ở luồng kia trả về ngay, kèm lỗi.
   - `runner.Cancelled` **không** kế thừa `OSError`. `goi_api` đang bắt `(TimeoutError, OSError)` (`goi_api.py:438`), nên nếu kế thừa thì
     huỷ sẽ bị báo nhầm thành «Could not connect». Lỗi trong lúc đọc thân vẫn là OSError, nên chỗ `except` của API phải hỏi
     `runner.cancelled()` trước khi phân loại.

**Client khó ngắt:**
- **boto3 trong tiến trình cầu: không có.** boto chỉ chạy trong con (`sm_boto.py`, `aws_sm.py`), nên giết con là dừng thật. Không cần kiểu
  «chỉ ngừng chờ».
- **Phân giải DNS** (`getaddrinfo` trong `connect`) của `open_url` không ngắt được. Huỷ trong lúc đó thì phải chờ resolver xong (thường
  dưới 5 s); xong là đóng ngay, không gửi. Phương án gọi trong luồng riêng rồi bỏ chờ thì được 2 s nhưng để lại socket mồ côi tới 30 s. Không đề xuất.
- **ssh có ControlMaster**: giết client không chắc giết lệnh ở máy xa. Việc của jig-svc-ssh. SSH đứng ngoài phạm vi PRD, trừ AC-484.

## 3. Thao tác ghi đã gửi mà chưa có phản hồi

**Đề xuất: cho Cancel, nhưng ý nghĩa là «thôi chờ và dừng tiến trình», rồi báo «Không rõ kết quả» bằng giọng của Cancel. Không chặn Cancel.**
Lý do:
- Jig đã có sẵn ngữ nghĩa này: ghi quá giờ thì là `khong_ro` (`cau/runner.py:103,137`), với câu «may have gone through. Check it in {n}».
  Cancel giữa lúc ghi rơi đúng vào trạng thái đó. Dùng lại câu và lối xử lý sẵn có thì không thêm khái niệm mới.
- Không cho Cancel thì người dùng bị khoá tới 60–300 s, đúng nỗi đau Authority nêu. Trong lúc đó nút cũng không làm gì khác được.
- Mỗi lệnh ghi của `jenkins_cfm.py` chỉ là một lời gọi HTTP (`mr_approve`, `mr_merge`: `jenkins_cfm.py:441-470`). Giết con không để lại
  trạng thái nửa vời phía Jig. Phía GitLab hay Jenkins thì request hoặc đã tới, hoặc chưa.
- Câu đề xuất: «Cancelled. Jig stopped waiting, but {n} may already have done it. Check {n} before trying again.» Kèm `khong_ro: true`,
  và **không tự thử lại**.
- Phân biệt rõ ba trường hợp:
  - chưa mở tiến trình (rc 130, `chua_gui`): «Nothing was sent.»;
  - đã mở (rc 131, `khong_ro`);
  - lô: «Cancelled. k of n … were already done» (màn đếm).
- Tuỳ chọn để sau, chưa cần: con in `JIG_TIEN {"gui":1}` ngay trước khi gửi, để phân biệt «mở rồi nhưng chưa gửi» với «đã gửi». Cỡ M, chạm skill, không đáng ở PRD này.

**PROD (§7 câu 4):** không cần giới hạn riêng. Cancel không gửi gì ra ngoài. Với ghi PROD đã gửi thì vẫn là `khong_ro`, cùng câu báo, và có
nhật ký `TAC-VU huy` kèm env. Chặn Cancel ở PROD chỉ làm người dùng kẹt lâu hơn ở chỗ rủi ro nhất.

## 4. Khai `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (AC-201/202)

Tệp này **mồ côi**. `tests/pham_vi.py` quét mã và đỏ nếu thiếu dòng (xem trí nhớ AC-348). Cần thêm hoặc sửa:
- **§2 Tiến trình con:**
  - sửa dòng `runner.run()` (dòng 44): nay chạy trong nhóm riêng và đăng ký theo `id` tác vụ;
  - thêm `runner.child_run()`: Project lấy theo `env` người gọi truyền vào (`owner.child_env`), nhóm riêng, Cancel thì `killpg`;
  - sửa dòng `runner.live()` (dòng 62): nay đăng ký theo `id` tác vụ.
- **§3 Bộ nhớ:**
  - `runner._task`: thuộc «yêu cầu, luồng»; là `ContextVar` mang `id` tác vụ từ header `X-Jig-Task`; `owner.spawn` mang nó vào luồng
    nền; `_refresh` bỏ nó;
  - `runner._live`, `runner._huy`, `runner._tasks_lock`: thuộc «cả Mac»; giữ Popen hay socket đang mở theo `id`, và bia mộ 30 phút, tối đa
    512; không token, không Project. Lý do không tách theo Project: Cancel phải dừng được tác vụ của Project đã đổi đi.
- **§1 Luồng:** không mở luồng mới. Ghi chú: tác vụ đi theo `owner.spawn` nhờ `copy_context`.
- **Bảng đường (AC-202):** `/tac-vu/huy` là `mac_post`. `tests/pham_vi.py:453` có danh sách trắng `MAC_POST` và sẽ đỏ, nên phải thêm
  `"/tac-vu/huy"`. Đây là tệp test mồ côi.
- **Lỗ của phép quét:** `tests/pham_vi.py:202-203` chỉ đòi `child_env` ở lời gọi `subprocess.*`. Khi client chuyển sang
  `runner.child_run([sys.executable, …])`, phép kiểm này mất tác dụng, nên phải mở rộng phép quét cho `runner.child_run`. Đây là tệp mồ
  côi; lead giao.
- Test mới `tests/tac_vu.py` phải khai ở `tests/LOI` (mồ côi), kẻo `tests/ranh_gioi.py` đỏ.

## 5. AC sửa lại (đo bằng unit trên .203, không E2E)

**AC-474 (loi, D-102) — Sổ tác vụ và Cancel tiến trình con.** Điều phải đúng:
- (a) Request mang `X-Jig-Task: <id>` chạy trong tác vụ `id`. Tiến trình con mở qua `runner.run`, `run_live`, `live`, `child_run` hay
  `watch` chạy trong nhóm riêng và được đăng ký theo `id`.
- (b) `POST /tac-vu/huy {"id"}` (Origin của cầu, JSON) trả 200 `{"huy":true,"id","dung"}`, **không có khoá `loi`**. Trong ≤ 2 s cả nhóm
  (con và cháu) đã chết.
- (c) Lời gọi đang chờ trả về trong ≤ 2 s, rc 131. `classify` cho `kieu:"huy"`, `huy:true`; với ghi thì thêm `khong_ro:true`.
- (d) Đã huỷ (kể cả huỷ đến trước request) thì lời gọi mới cùng `id` không mở tiến trình (rc 130). Request HTTP mới cùng `id` nhận
  `{huy:true, chua_gui:true}`, không chạy route.
- (e) Đọc bị huỷ không vào đệm. Người theo sau của `single_flight` không nhận kết quả huỷ. Luồng `_refresh` không bị giết.
- (f) Tác vụ `id` khác không bị đụng. `id` sai khuôn trả 400. Thiếu `Origin` trả 403.

Falsifier, ở `tests/tac_vu.py` (thư viện chuẩn, Linux .203). Mỗi dòng dưới đây xảy ra thì AC sai:
1. Lệnh giả `sh -c 'sleep 60 & sleep 60 & wait'` chạy trong tác vụ, huỷ sau 0,3 s. Sau 2 s, `os.killpg(pgid, 0)` không ném `ProcessLookupError`.
2. Lời gọi chưa trả sau 2 s, hoặc `classify` ra `qua_gio`, `khong_toi` hay `loi` thay cho `huy`.
3. `/tac-vu/huy` trả về có khoá `loi`, hoặc thiếu `huy:true`.
4. Huỷ `id` trước, rồi gọi `runner.run("trigger")` cùng `id`, với `CAU_JENKINS_PY` là script giả ghi tệp khi chạy: tệp được ghi.
   Kiểm thêm: POST qua server thật cùng `id`: route giả được gọi.
5. Hai tác vụ chạy song song, huỷ một cái: cái kia chết.
6. Sau huỷ, `runner.memory` còn khoá đó. Hoặc follower của `single_flight` (tác vụ khác, không huỷ) nhận `huy:true`.
7. `_refresh` mở từ request có tác vụ, huỷ tác vụ: tiến trình làm mới chết.
8. POST `/tac-vu/huy` không có `Origin` mà không nhận 403. Hoặc header `X-Jig-Task: ../x` mà không nhận 400.

Cỡ **M**: `runner.py` khoảng 80 dòng, `server.py` khoảng 8 dòng, `core.py` 2 dòng, test khoảng 150 dòng.

**AC-475 (loi, D-102) — HTTP trong cầu ngắt được theo `id`.** Điều phải đúng:
- `runner.open_url(req, timeout, context)` đăng ký socket theo `id`. Huỷ thì lời gọi đang chặn trả về trong ≤ 2 s, và `runner.cancelled()` là True.
- Huỷ trước lúc `connect` thì không mở socket.
- Mọi nguồn chạy trong tiến trình con đã nằm trong AC-474. AC này ghi rõ điều đó, để không ai phải đi tìm cách ngắt boto3.

Falsifier (server giả `127.0.0.1`: accept rồi treo 60 s; có `openssl` thì thêm bản TLS tự ký). Mỗi dòng dưới đây xảy ra thì AC sai:
1. Huỷ sau 0,3 s mà 2 s sau lời gọi vẫn chưa trả.
2. Lời gọi trả về mà `cancelled()` là False, hoặc ném `OSError` thường thay cho `Cancelled` hay lỗi đọc.
3. Lời gọi của `id` khác tới cùng server bị ngắt.
4. Huỷ trước rồi mới gọi, mà server đếm được accept khác 0.

Cỡ **S**.

**Thứ tự:**
1. Lead chốt hợp đồng §5.1.
2. Song song: AC-474 (loi) và AC-470..473, AC-476 (vo, dùng cầu giả theo hợp đồng).
3. AC-475 (loi), sau AC-474 vì dùng chung sổ.
4. 8 màn (AC-477..484): **phải sau AC-474**, vì cần `child_run`, `cancelled()`, `classify` kiểu `huy`. Riêng api (AC-482) phải sau AC-475.
   Màn cho (Waiting) gọi `runner.run` (`man/cho/cau/mr.py:42,92`, `approve.py:53`), nên tự được dừng sau AC-474; chỉ cần xử lý `huy`.
- LÀM của Lõi nên chờ nhánh bỏ phiên PROD vào main rồi rebase (§6).

### 5.1 Hợp đồng đề xuất (lead chốt cho các chủ màn)

```python
# cau/runner.py
TASK_HEADER = "X-Jig-Task"
TASK_ID = re.compile(r"^[a-z0-9]{8,40}$")
HUY_TRUOC, HUY_DO = 130, 131           # rc: huỷ trước khi mở tiến trình / giết lúc đang chạy
class Cancelled(Exception): ...         # KHÔNG kế thừa OSError
def task(id: str) -> ContextManager     # server.py dùng; test dùng
def task_id() -> str                    # "" khi ngoài tác vụ
def cancelled() -> bool                 # lô nền kiểm trước mỗi mục
def cancel(id: str) -> dict             # {"huy": True, "id": id, "dung": n}
def child_run(cmd: list, limit: int, *, stdin: str | None = None, cwd=None, env=None) -> tuple[int, str, str]  # (rc, stdout, stderr); 124 hết giờ
def watch(p: subprocess.Popen) -> None  # p phải có start_new_session=True
def open_url(req, timeout: float, context=None)  # như urllib.request.urlopen; huỷ thì Cancelled hoặc OSError lúc đọc → hỏi cancelled()
classify(rc, out, source, write)        # thêm kieu "huy"
```

JSON:
- Trang gửi: header `X-Jig-Task: <id>` trên mọi fetch của `JIG.task`.
- Huỷ: `POST /tac-vu/huy` `{"id":"<id>"}` → `{"huy":true,"id":"<id>","dung":2}`. `id` sai khuôn → 400 `{"loi":"Bad request: task id"}`.
- Request mang `id` đã huỷ: `{"huy":true,"kieu":"huy","chua_gui":true,"loi":"Cancelled. Nothing was sent."}`.
- Đọc bị huỷ: `{"huy":true,"kieu":"huy","loi":"Cancelled."}`.
- Ghi đã gửi bị huỷ: `{"huy":true,"kieu":"huy","khong_ro":true,"loi":"Cancelled. Jig stopped waiting, but {n} may already have done it. Check {n} before trying again."}`.
- Lô (do màn trả): thêm `"xong": k, "tong": n`. Câu «Cancelled. k of n … were already …» do màn viết.
- Trang xét `huy` trước `loi`. Có `huy` thì hiện «Cancelled», không hiện lỗi đỏ (FR-263).

## 6. Đụng chủ khác, đụng stack, đụng nhánh khác

**Stack:** không đổi. Chỉ dùng thư viện chuẩn: `contextvars`, `subprocess`, `os.killpg`, `socket`, `urllib`, `http.client`. App Swift không đổi.

**Chủ khác (sau AC-474, mỗi chỗ cỡ S):**
- jig-svc-vo:
  - `ui/jig.js`: sinh `id`, gắn header, `AbortController`, gọi `POST /tac-vu/huy`;
  - `cau/owner.py`: **không cần sửa**;
  - `cau/export.py:26` (tuỳ chọn) đổi sang `child_run`;
  - `cau/connections.py:153` tự có lợi, vì gọi qua `runner.run`.
- jig-svc-git: `nguon/gitlab/client.py:50` đổi sang `child_run`.
- jig-svc-secret:
  - `nguon/aws/client.py:29` và `nguon/aws/sm_ds.py:26` đổi sang `child_run`;
  - `man/secret/cau/sm.py:755` thêm `start_new_session` và `watch`.
- jig-svc-jenkins:
  - `nguon/jenkins/wf.py:41` và `waiting_src.py:25` đổi sang `child_run`;
  - `man/jenkins/cau/jenkins.py:219-231`: lô kiểm `runner.cancelled()` và báo k/n.
- jig-svc-argo: `man/argo/cau/argo.py:25,88` đổi sang `child_run`; `argo_xoa` nền kiểm `cancelled()`.
- jig-svc-api:
  - `man/api/cau/goi_api.py:310,433` đổi sang `runner.open_url`;
  - chỗ `except` hỏi `cancelled()`;
  - `run_flow` (`:501`) kiểm giữa các bước.
- jig-svc-ssh: `finder.py:65` và `files.py:172,223` đổi sang `watch` (nếu AC-484 có Cancel).
- **Mồ côi (lead giao):** `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`, `tests/pham_vi.py:453` và phép quét ở `:202`, `tests/LOI`.

**Nhánh khác:**
- `origin/feat/bo-phien-prod-2026-12-08` sửa `cau/server.py`:
  - dòng 13: bỏ `prod_session` khỏi import. Lõi sẽ thêm `runner` vào cùng dòng, nên **xung đột chữ một dòng**, dễ gỡ;
  - dòng 60-67: docstring;
  - dòng 115-119: bỏ `prod_session.refuse_write`.
  Phần Lõi sửa nằm ở `_in_scope` (dòng 73-84) và `do_POST` (dòng 99-110), không trùng khối. Nhánh đó không đụng `runner.py`, `core.py`, `routes.py`.
- `origin/perf/tang-toc-2026-12-08` (PR #16):
  - sửa `cau/connections.py`: `check_due` song song qua `owner.spawn`, gọi `runner.run`. Không xung đột, và sẽ tự thừa hưởng nhóm tiến trình;
  - `nguon/jenkins/wf.py`: chỉ sửa `details`, không sửa `run` ở dòng 41;
  - `nguon/aws/sm_boto.py`: pool luồng trong con, `killpg` vẫn giết hết.
  Không đụng `runner.py`.
- Kết luận: LÀM AC-474 sau khi nhánh bỏ phiên PROD vào main, rồi rebase.

## 7. Xung đột với hành vi đang có
- `runner.run` hết giờ hôm nay chỉ giết con trực tiếp (`subprocess.run`). Sau AC-474 thì giết cả nhóm. Đây là sửa lỗi ngầm, không đổi đầu ra.
- `/du-an/tim/huy` (Find) vẫn giữ nguyên. Có thể gộp vào sổ chung sau, ngoài PRD này.
- Các Cancel riêng của Setup, Argo login và SSO (`/argo/huy`, `/sm/dang-nhap/huy`, `/setup/argo-prod/huy`, `/cai-dat/aws/huy`) giữ nguyên.
  Chúng là đăng nhập trình duyệt, không phải «chờ hệ ngoài».
- PRD viết «trả `{huy: true}`, khác với `{loi}`». Đề xuất của Lõi: route `/tac-vu/huy` không có `loi`, còn kết quả của chính lời gọi bị
  huỷ vẫn giữ `loi` (lý do ở §1.2). Cần lead chốt (Q-L1).

## 8. Câu hỏi cho lead / Authority
- **Q-L1:** kết quả của lời gọi bị huỷ có giữ khoá `loi` không? Lõi đề nghị giữ, để không ghi đệm và trang cũ không hiểu nhầm là thành
  công, và trang xét `huy` trước.
- **Q-L2 (Authority):** ghi đã gửi mà chưa có phản hồi. Lõi đề nghị cho Cancel và báo `khong_ro` (§3).
- **Q-L3:** có giới hạn Cancel cho PROD không? Lõi đề nghị không (§3).
- **Q-L4:** tên header: `X-Jig-Task`, hay tiếng Việt `X-Jig-Tac-Vu` như tên đường?

## Vòng 2 (yêu cầu chéo), 2026-12-10

Trả lời L1..L8 của `xet/yeu-cau-cheo.md`. Mã vẫn ở 7f9388d. Đã thử cục bộ bằng Python 3.14.4 trên .203: ContextVar qua pool, urllib bị `shutdown` giữa chừng, đầu ra của con sau `killpg`. Ở cuối có chữ §5.1 bản sửa.

### L1 (jenkins, setup, secret): rời tác vụ trong luồng nền. **Nhận.**
- API công khai là `with runner.task(""):`. Trong khối này `task_id()` là `""`, `cancelled()` là False, và mọi tiến trình hay socket mở ra không được đăng ký theo `id` nào, nên không Cancel nào giết được. Ra khỏi khối thì `id` cũ trở lại (`ContextVar.reset`).
- Đã thử: trong khối `task("")`, luồng con mở bằng `copy_context` (chính là cách `owner.spawn` làm, `cau/owner.py:47`) đọc được `''`. Ra khỏi khối thì lại thấy `id` cũ.
- Phải mở và đóng khối trong cùng một luồng, cùng một ngữ cảnh: `reset` từ ngữ cảnh khác ném `ValueError` (đã thử). Dùng `with` là đúng sẵn.
- Không thêm `owner.spawn` biến thể, vì `owner.py` là tệp của vo. Luồng nền tự bọc thân hàm: `def go(): with runner.task(""): ...`.
- Chỗ dùng (việc của chủ màn):
  - jenkins: `run_batch`, sau pha gửi (auto-approve, watch);
  - setup: `prod_access._goi`, `_giam` (PR #17) và `_versions_bg` (`man/setup/cau/midnight.py:483`);
  - secret: `start_compare` tự chạy sau Fetch (`man/secret/cau/midnight.py:317`) và `_locate` dùng chung.
- Không được bọc `task("")` quanh phần mà người dùng phải huỷ được: làm thế là tắt Cancel mà không ai biết.
- Thêm vào falsifier AC-474: (9) luồng mở từ tác vụ `id` bằng `owner.spawn`, trong `with runner.task("")` chạy `sh -c 'sleep 60'`; huỷ `id`; sau 2 s mà con đã chết thì AC sai.

### L2 (setup): `ThreadPoolExecutor` không mang ContextVar. **Nhận.**
- Đã thử: `ex.map` đọc ra `['', '', '']`. Có `copy_context().run` cho mỗi lần submit thì đọc ra `['abc', …]`. Dùng chung **một** `Context` cho hai luồng cùng lúc thì ném `RuntimeError: cannot enter context … already entered`, nên phải chép riêng cho từng lần submit.
- Thêm `runner.submit(ex, fn, *a, **kw) -> Future`, tức là `ex.submit(contextvars.copy_context().run, fn, *a, **kw)`, kèm `runner.pmap(ex, fn, items) -> list`, giữ thứ tự như `ex.map`.
- Dùng: setup `check_all` (`man/setup/cau/midnight.py:266-267`); cho AC-518 (pool 4 của lô); và mọi pool sau này trong cầu. `board.py:96`, `waiting.py:93,121` đã tự `copy_context` thì giữ nguyên, không bắt buộc đổi.
- Pool không đi qua helper thì việc chạy trong pool không huỷ được. Đây không phải lỗi an toàn: chỉ là Cancel không dừng phần đó.

### L3 (git, secret): `child_run` nhận `env=` và trả đầu ra đã đọc khi bị huỷ. **Nhận cả hai.**
- `env=` là **môi trường đầy đủ**, như của `subprocess`. Thiếu `env` (None) thì mặc định là `owner.child_env()`, **không** thừa hưởng env của cầu. Nhờ vậy con không bao giờ chạy thiếu `JIG_DU_AN` (FR-133), và phép quét `tests/pham_vi.py:202` (mồ côi) chỉ còn phải đòi `child_env` khi người gọi truyền `env` riêng.
- Trả `(rc, stdout, stderr)`. Ở rc 131 (bị giết) và 124 (hết giờ), `stdout` và `stderr` là **phần đã đọc được** cho tới lúc giết. Ở rc 130 thì cả hai rỗng, vì chưa mở con. Cơ chế: cầu `communicate()` trong luồng gọi; luồng Cancel `killpg`; pipe đóng nên `communicate` trả phần đã có. Khác `runner.run`: hàm đó vẫn gộp out và err, và vẫn trả câu «Not finished after …» khi 124.
- Đã thử: con in 3 dòng `[OK]` rồi treo, `killpg` sau 0,6 s. Không có `PYTHONUNBUFFERED` thì `out=''`: bộ đệm khối của con mất theo SIGKILL. Có `PYTHONUNBUFFERED=1` thì đủ 3 dòng. Vì vậy:
  - con là Python mà cần đếm phần đã xong: người gọi đặt `PYTHONUNBUFFERED="1"` trong `env`, hoặc con `print(..., flush=True)`;
  - `child_run` **không** tự đặt `PYTHONUNBUFFERED`, để không đổi tốc độ của các con in nhiều.
- Git L-G1 (AC-519 approve song song trong một `gl_cmd`): chỉ đếm được khi `gl_cmd` in từng MR và flush. Đó là việc của git.

### L4 (api): ca huỷ urllib. **Nhận, và làm chặt hơn đề nghị: `open_url` không bao giờ trả thân cụt như thành công.**
- Đã thử: server giả trên 127.0.0.1, `socket.socket.shutdown(sock, SHUT_RDWR)` sau 0,3 s. Kết quả:

  | Đang ở bước | Người gọi nhận | Thời gian |
  |---|---|---|
  | chờ dòng trạng thái | `http.client.RemoteDisconnected` (là `ConnectionResetError`, tức `OSError`; **không** phải `URLError`) | 0,30 s |
  | đọc thân có `Content-Length` | `http.client.IncompleteRead` (`HTTPException`, không phải `OSError`) | 0,30 s |
  | đọc thân chunked | `IncompleteRead` | 0,30 s |
  | đọc thân không `Content-Length` | **trả về bình thường**, 200, thân `b'{"a":'` | 0,30 s |

  - `URLError` chỉ xuất hiện khi huỷ đúng lúc đang **gửi** request (`h.request` trong `do_open`).
  - Cả Python 3.9 lẫn 3.14 đều để `getresponse()` ngoài khối gói lỗi thành `URLError`. Câu của api (`xet/jig-svc-api.md:31`) cần sửa: ở bước chờ dòng trạng thái, người gọi nhận `RemoteDisconnected` chứ không nhận `URLError`. Nhánh `except` trong mã thì vẫn trúng, vì `RemoteDisconnected` cũng là `OSError`.
- Hợp đồng mới cho `open_url`:
  - Trong một tác vụ đã bị huỷ, mọi lỗi của `open_url` thành `runner.Cancelled`, gồm `OSError`, `URLError` và `HTTPException`, giữ lỗi gốc ở `__cause__`.
  - Lời đọc thân (`read`, `read1`, `readinto`, `readline`, lặp) cũng vậy: đọc xong mà tác vụ đã bị huỷ thì ném `Cancelled`, kể cả ca EOF «trả như thành công».
  - Cách làm: lớp `HTTPConnection` và `HTTPSConnection` riêng, có `response_class` con của `HTTPResponse`.
  - Nhờ vậy `json.load(r)` và `r.read()` không bao giờ nhận thân cụt.
- Đọc trọn thân **trước khi** Cancel tới thì đó là kết quả thật, trả như thường. Khớp V3: Cancel tới muộn không được báo «Cancelled».
- Có một ca đua: thân vừa đọc xong thì Cancel tới, trước lúc kiểm, nên kết quả đủ mà vẫn báo `Cancelled`. Với **ghi**, người gọi phải xem `Cancelled` sau khi đã gửi là `khong_ro`, không phải `chua_gui`. Hướng sai này an toàn: không bao giờ báo «chưa gửi» khi đã gửi.
- `Cancelled` vẫn **không** kế thừa `OSError`. Người gọi bắt `runner.Cancelled` **trước** `OSError` và `HTTPException`. Hỏi thêm `cancelled()` sau lời gọi không còn bắt buộc cho đúng dữ liệu, nhưng vẫn nên làm trong vòng lô (giữa các bước của `run_flow`).
- Falsifier AC-475 thêm (mỗi ca có thêm bản TLS tự ký khi có `openssl`). Mỗi dòng xảy ra thì AC sai:
  5. huỷ lúc chờ dòng trạng thái mà người gọi nhận thứ khác `Cancelled`;
  6. huỷ giữa thân có `Content-Length` mà nhận `IncompleteRead`;
  7. huỷ giữa thân chunked: như 6;
  8. huỷ giữa thân **không** `Content-Length` mà `read()` trả bytes;
  9. đọc xong trọn thân rồi mới huỷ mà nhận `Cancelled`;
  10. gọi ngoài tác vụ (`task_id()==""`) mà khác `urllib.request.urlopen`: cùng kiểu lỗi khi server đóng ngang.

### L5 (argo): `argo_sso.fetch_json` gọi urllib trong cầu. **Nhận, ghi vào bảng §2.**
- `argo_sso.py:54` (chủ: argo) chạy trong cầu khi được gọi từ `_check_argo` (`man/setup/cau/midnight.py:226-229`) và `setup.setup_argo` (`setup.py:52-56`), timeout 30 s.
- Đổi sang `runner.open_url` thuộc **AC-480 (argo)**.
- Có một bẫy: `argo_sso.py` còn chạy như **script riêng** (`man/setup/cau/midnight.py:337`, `cau/prod_session.py:187`). Ở đó không nên import `cau.runner`, vì sẽ kéo theo `cau.config` và `du_an`. Cách đề nghị: `rn = sys.modules.get("cau.runner")`, có thì `rn.open_url`, không có thì `urllib.request.urlopen`. Cách này đúng ở cả hai nơi, không đổi hành vi khi chạy riêng.
- Setup bắt `runner.Cancelled` ở hai chỗ trên (setup đã tự nêu, mục 4 của `xet/jig-svc-setup.md`).

### L6 (secret): `kill_group` dùng từ màn. **Nhận, công khai, nhưng sửa một lỗ.**
- `runner.kill_group(p)` (`cau/runner.py:42-47`) công khai. Màn dùng cho watchdog riêng, ví dụ `sm._run_compare` (`man/secret/cau/sm.py:755`).
- **Lỗ hôm nay:** Popen **không** có `start_new_session=True` thì `p.pid` không phải mã nhóm. Khi đó `killpg` ném `ProcessLookupError` và bị nuốt (`:46`), tức là **không giết gì, im lặng**.
- Sửa trong AC-474:
  - `kill_group` so `os.getpgid(p.pid) == p.pid`; khác thì `p.kill()` (chỉ con).
  - Không bao giờ `killpg` nhóm của cầu.
  - `watch(p)` ném `ValueError` khi `p` không có nhóm riêng. Lỗi lộ ngay ở test của màn, không lộ ở máy người dùng.
- Falsifier thêm (AC-474): (10) `kill_group` trên Popen không có `start_new_session`. Con vẫn sống sau 1 s, hoặc cầu (tiến trình test) bị giết: AC sai.

### L7 (jenkins, = V7): khuôn `id`. **Chốt `^[a-z0-9][a-z0-9-]{7,63}$`.**
- Khuôn này nhận cả hai kiểu của vo:
  - `${man}-${base36}` (ví dụ `git-m3k9x2a1`);
  - `crypto.randomUUID()` (36 ký tự thường và gạch).
- Nó loại `../x`, chữ hoa, rỗng, và chuỗi dài hơn 64.
- Sai khuôn thì **400**, không bỏ qua như vo đề nghị (`xet/jig-svc-vo.md:65`). Lý do: bỏ qua thì request chạy ngoài tác vụ, nút Cancel hiện mà không dừng gì, và lỗi chỉ lộ khi người dùng bấm. Trả 400 thì lộ ngay ở test DOM của màn. Trang sinh `id` từ một hàm duy nhất trong `ui/jig.js`, nên 400 không xảy ra ngoài lỗi lập trình.
- `id` không có tiền tố màn vẫn hợp lệ. Cầu không đọc nghĩa của `id`.

### L8: danh sách `subprocess.run` / urllib cần đổi, theo AC
Đã kiểm lại bằng `rg` trên 7f9388d, cộng `nguon/aws/sso.py` của PR #17. Chủ tra bằng `chu.py ai`.

| Chỗ | Đổi sang | AC (chủ) |
|---|---|---|
| `cau/runner.py:35` `run`; `:50-91` `live`, `run_live` | sổ tác vụ, nhóm riêng | **AC-474 (loi)** |
| `nguon/jenkins/waiting_src.py:25`, `nguon/jenkins/wf.py:41` | `child_run` | AC-478 (jenkins) |
| `nguon/gitlab/client.py:50` | `child_run` | AC-479 (git) |
| `man/argo/cau/argo.py:25`, `:88` | `child_run` | AC-480 (argo) |
| `argo_sso.py:54` `fetch_json` (urllib trong cầu, L5) | `open_url` qua `sys.modules` | AC-480 (argo) |
| `nguon/aws/client.py:29`, `nguon/aws/sm_ds.py:26`, `nguon/aws/sso.py:120` (PR #17, `sts`) | `child_run` (+`PYTHONUNBUFFERED` ở `client.py`) | AC-481 (secret) |
| `man/secret/cau/sm.py:755` (Compare) | `start_new_session` + `watch` + `kill_group` | AC-481 (secret) |
| `man/api/cau/goi_api.py:310`, `:433` | `open_url` | AC-482 (api) |
| `cai_dat.py:370` (`aws-ds`, 60 s) | `child_run` | AC-483 (setup) |
| `cau/export.py:26` (chủ: **setup**, không phải vo như vòng 1 ghi) | `child_run`, tuỳ chọn | AC-483 (setup) |
| `man/setup/cau/midnight.py:266` (pool) | `runner.pmap` (L2) | AC-483 (setup) |
| `cau/connections.py:153` | không đổi: qua `runner.run`, tự có. vo xử lý rc 130/131 (V4) | AC-476 (vo) |
| `man/cho/*` | không có `subprocess`; qua `runner.run`, tự có | AC-477 (cho), chỉ xử lý `huy` |

**Không đổi** (ngắn ≤ 10 s, mở trình duyệt, hay đã có Cancel riêng):
- SSH (theo Q-V1);
- `argo_sso.py:105` (mở trình duyệt);
- `argo_token.py:131`: là cháu trong con argo, `killpg` giết theo;
- `man/setup/cau/midnight.py:466` (hỏi phiên bản công cụ);
- `do_may.py`, `jig_check.py`, `kiem_env.py`, `jig_mr.py:113` (git cục bộ);
- `keychain.py:95`;
- các Popen đăng nhập: `nguon/aws/sso.py:100`, `nguon/argo/login.py:87`, `cai_dat.py:338`, `man/setup/cau/midnight.py:337` (giữ các Cancel riêng, §7).

### Thêm: vênh với «Cần từ cầu» của vo (`xet/jig-svc-vo.md:64-70`), cần lead chốt cùng Q-L1
1. **Kết quả `/tac-vu/huy`.** Giữ `{"huy":true,"id","dung":n}`. `dung>0` thay cho `co` mà vo xin; không thêm khoá `ok`.
2. **Bia mộ.** Giữ 30 phút, tối đa 512 mục, thay vì 60 s. Lô Jenkins hay luồng API có thể dài 11 phút, mà sổ chỉ tốn một chuỗi mỗi `id`.
3. **Ghi đã gửi.** Khoá là `khong_ro`, không thêm `da_gui`, vì Jig đã có sẵn `khong_ro` với đúng nghĩa đó (`cau/runner.py:103,137`). Toast của vo đọc `khong_ro`.
4. **Cách viết khoá `loi`.** Argo đề xuất `{"loi":"huy","huy":true}` (`xet/jig-svc-argo.md:49`). Không được: `loi` là câu cho người đọc. Hoặc theo Q-L1 (giữ `loi` là câu «Cancelled…»), hoặc bỏ hẳn khoá. Mọi màn phải viết theo §5.1.
5. **BrokenPipe (vo mục 5).** Nhận. `cau/server.py:27-39` `_send` nuốt `BrokenPipeError` và `ConnectionResetError` khi trang đã đóng socket, không in traceback. Làm trong AC-474. `server.py` thuộc LOI của `mac.py`, nên đổi này đi cùng commit đầu đợt.
6. **`classify` với rc 130/131.** Luôn ra `kieu:"huy"` **trước** mọi luật khác, kể cả khi đầu ra có `JIG_LOI` và khi `write=True`. Nhánh `qua_gio → khong_ro` (`cau/runner.py:137-138`) không chạm tới (jenkins §4.1).

### Cỡ mới
- **AC-474: M**, lớn hơn vòng 1.
  - `runner.py` khoảng 130 dòng: `task`, `submit`, `pmap`, `child_run` trả đầu ra một phần, `kill_group` an toàn;
  - `server.py` khoảng 14 dòng (thêm BrokenPipe);
  - `core.py` 2 dòng;
  - `tests/tac_vu.py` khoảng 230 dòng (falsifier 1–10).
- **AC-475: S → M**: lớp response bọc lại, cộng 6 ca falsifier mới, có bản TLS.
- Thứ tự không đổi: 474 → 475 → màn. Riêng AC-480 (`argo_sso`) cũng phải sau AC-475.

### §5.1 bản sửa (thay khối Python ở §5.1)
```python
# cau/runner.py
TASK_HEADER = "X-Jig-Task"
TASK_ID = re.compile(r"^[a-z0-9][a-z0-9-]{7,63}$")   # sai khuôn → 400
HUY_TRUOC, HUY_DO = 130, 131
class Cancelled(Exception): ...                      # KHÔNG kế thừa OSError; bắt trước OSError/HTTPException
def task(id: str) -> ContextManager                  # task("") = rời tác vụ (luồng nền, đệm dùng chung); mở/đóng cùng luồng
def task_id() -> str                                 # "" ngoài tác vụ
def cancelled() -> bool                              # False khi task_id()==""
def cancel(id: str) -> dict                          # {"huy": True, "id": id, "dung": n}
def submit(ex, fn, *a, **kw) -> Future               # ex.submit(copy_context().run, fn, ...): mỗi lần một bản chép
def pmap(ex, fn, items) -> list                      # như list(ex.map) nhưng mang tác vụ
def child_run(cmd: list, limit: int, *, stdin: str | None = None, cwd=None, env: dict | None = None) -> tuple[int, str, str]
    # env = môi trường đầy đủ; None → owner.child_env(). rc 130: out/err rỗng; 131 và 124: phần đã đọc (con phải flush)
def watch(p: subprocess.Popen) -> None               # ValueError nếu p không có nhóm riêng (start_new_session=True)
def kill_group(p: subprocess.Popen) -> None          # nhóm riêng → killpg; không → p.kill(); không bao giờ đụng nhóm của cầu
def open_url(req, timeout: float, context=None)      # như urlopen. Tác vụ đã huỷ: mọi lỗi lúc mở/đọc và EOF sớm → Cancelled
                                                     # (gốc ở __cause__). Đọc trọn trước khi huỷ → kết quả thật. Ghi: Cancelled = khong_ro
classify(rc, out, source, write)                     # rc 130/131 → kieu "huy" trước mọi luật (kể cả JIG_LOI, write)
```
