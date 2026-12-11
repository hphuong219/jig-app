# Plan Lõi (jig-svc-loi): AC-474, AC-475 — PRD chỉ báo tác vụ

Ngày 2026-12-11. Chỉ đọc mã. Số dòng theo `origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c) cho `cau/server.py`, `tests/pham_vi.py`, `pham-vi.md`; các tệp lõi khác (`cau/runner.py`, `cau/routes.py`, `cau/core.py`, `cau/main.py`) giống nhau ở main (7f9388d), PR #16 (perf) và PR #17 (bỏ phiên PROD) tại thời điểm này. Hợp đồng: `xet/jig-svc-loi.md` §5.1 bản sửa (cuối tệp) và §7 của `prd.md` (Q-L1, V7/L7, V1).

## 0. Thay đổi so với XÉT: tránh `cau/server.py` (LOI)

XÉT đề xuất đọc header `X-Jig-Task` trong `cau/server.py::_in_scope` và nuốt BrokenPipe trong `_send`. `cau/server.py` thuộc `LOI` của `.sas-jig/shield/mac.py:34`, nên đổi nó làm lệch biên bản e2e của **mọi** đơn vị. Plan này làm cả hai việc mà **không chạm `server.py`**:
- Header, khuôn `id` (400), bia mộ (`chua_gui`) đặt ở `cau/routes.py::open_scope` (`:158`). `server.py::_in_scope` (`:73-84`) đã gọi `routes.open_scope` cho cả GET lẫn POST (POST gọi sau khi đọc thân, `:110`), và đã trả `self._json(*refuse)` (`:78-79`). Phạm vi mà `open_scope` trả về chỉ cần bọc thêm `runner.task(id)`.
- BrokenPipe: `cau/main.py:35` dùng một lớp con của `ThreadingHTTPServer` có `handle_error` bỏ qua `BrokenPipeError`/`ConnectionResetError` (lỗi ghi lên socket đã bị trang đóng nổi lên tới `socketserver.process_request_thread` → `handle_error`). `cau/main.py` không thuộc `LOI`.

Kết quả: AC-474 và AC-475 **không có e2e Mac và không làm lệch e2e của màn nào**.

## AC-474 — Sổ tác vụ, `POST /tac-vu/huy`, kill cả nhóm

### Sửa / tạo
| Tệp:dòng | Việc |
|---|---|
| `cau/runner.py:5-19` | import `contextvars`, `contextlib`; thêm `TASK_HEADER`, `TASK_ID = ^[a-z0-9][a-z0-9-]{7,63}$`, `HUY_TRUOC=130`, `HUY_DO=131`, `class Cancelled(Exception)` (không kế thừa `OSError`), `_task: ContextVar` (mặc định `""`), `_live: dict[id, set]`, `_huy: dict[id, luc]` (30 phút, tối đa 512, bỏ mục cũ nhất), `_tasks_lock`, `_now = time.monotonic` (test thay bằng đồng hồ giả). |
| `cau/runner.py` (mới, sau `:25`) | `task(id)` (contextmanager, `task("")` = rời tác vụ, `reset` trong cùng luồng), `task_id()`, `cancelled()`, `cancel(id) -> {"huy":True,"id","dung":n}` (giữ khoá, `kill_group` từng mục, đặt bia mộ, `activity.log_event("TAC-VU","huy",f"dung={n}")`; không chờ con chết; < 200 ms), `submit(ex, fn,…)`, `pmap(ex, fn, items)` (mỗi lần một `copy_context()`), `watch(p)` (`ValueError` khi `os.getpgid(p.pid) != p.pid`; đăng ký rồi thấy đã huỷ thì giết ngay, như `Find.started` `cau/project.py:170`), `_register/_unregister`. |
| `cau/runner.py` (mới) | `child_run(cmd, limit, *, stdin=None, cwd=None, env=None) -> (rc, out, err)`: `env is None` → `owner.child_env()`; bia mộ trước khi mở → `(130,"","")`; `Popen(start_new_session=True)`, `watch`, `communicate(timeout=limit)`; hết giờ → `kill_group`, `communicate()` lấy phần đã đọc, rc 124; bị huỷ → rc 131 kèm phần đã đọc. Không tự đặt `PYTHONUNBUFFERED`. |
| `cau/runner.py:28-39` `run()` | thay `subprocess.run` bằng `child_run([...], limit, cwd=…, env=owner.child_env(project, **(env or {})))`; giữ chữ trả về: 124 → «Not finished after …»; 130/131 → giữ đầu ra (để `classify` ra `huy`); còn lại `trim_guide(out+err, …)`. |
| `cau/runner.py:42-47` `kill_group()` | công khai; nhóm riêng (`getpgid(pid)==pid`) → `killpg`; không → `p.kill()`; không bao giờ đụng nhóm của cầu (`os.getpgrp()`). |
| `cau/runner.py:50-84` `live()` | sau `Popen` gọi `_register`; bị huỷ → rc 131 (phân biệt với `late` → 124); `finally` gỡ đăng ký. `run_live` (`:87-91`) tự hưởng. |
| `cau/runner.py:115-139` `classify()` | đầu hàm: `rc in (130,131)` → `{"kieu":"huy","huy":True,"loi":…}`, trước mọi luật (kể cả `JIG_LOI`, `write`); 130 thêm `chua_gui:True` («Cancelled. Nothing was sent.»); 131 + `write` thêm `khong_ro:True` (câu Q-L2 của §5.1); 131 đọc: «Cancelled.». |
| `cau/runner.py:159-184` `single_flight()` | người theo sau nhận `value` có `huy` (hay `error` là `Cancelled`) mà tác vụ của chính mình chưa bị huỷ → lặp lại, tự làm lượt dẫn. |
| `cau/runner.py:216-225` `_refresh.go()` | bọc thân bằng `with task(""):`. |
| `cau/routes.py:158` `open_scope()` | đổi tên thân cũ thành `_open_scope`; `open_scope` mới: đọc `X-Jig-Task`; có mà sai khuôn → `(None, ({"loi":"Bad request: task id"}, 400))`; gọi `_open_scope`; có refuse thì trả; `id` đã huỷ và đường không phải `/tac-vu/huy` → `(None, ({"huy":True,"kieu":"huy","chua_gui":True,"loi":"Cancelled. Nothing was sent."}, 200))`; còn lại trả `_with_task(scope, id)` (ExitStack: scope rồi `runner.task(id)`). Import `runner` ở `:15` (kiểm không vòng import: `runner` chỉ import `config, owner`). |
| `cau/core.py:74` (sau AC-363 khoảng `:70`) | thêm `("POST", "/tac-vu/huy"): lambda h, d: h._json(runner.cancel(_task_id(d)))`; `id` sai khuôn → `ValueError` → `server._post` đã trả 400 (`server.py:135-136`), nhưng thân phải là `{"loi":"Bad request: task id"}` → kiểm trong `runner.cancel` và ném `ValueError("task id")`. |
| `cau/core.py:87-88` | thêm `"/tac-vu/huy"` vào tuple `mac_post` **trên một dòng riêng** (AC-363 sửa đúng hai dòng này: giảm xung đột chữ). |
| `cau/main.py:35` | `class _Server(ThreadingHTTPServer)` với `handle_error` bỏ qua `BrokenPipeError`, `ConnectionResetError`; dòng `:35` dùng `_Server`. AC-500 (tăng tốc Nhóm 2) chèn `request_queue_size = 128` ngay trên dòng này: đặt vào thuộc tính lớp của `_Server` khi rebase. |
| `tests/tac_vu.py` (mới) | xem dưới. Khai ở `tests/LOI`. |
| `tests/pham_vi.py:453` (mồ côi) | thêm `"/tac-vu/huy"` vào danh sách `x in (…)` của AC-202 MAC_POST. |
| `tests/pham_vi.py:202` (mồ côi) | mở rộng phép quét: lời gọi `runner.child_run(`/`child_run(` có `sys.executable` và có `env=` mà `env` không chứa `child_env` → thiếu (env `None` là mặc định `child_env`, hợp lệ). Không mở rộng thì client chuyển sang `child_run` thoát khỏi phép kiểm FR-133. |
| `tests/LOI` (mồ côi) | thêm `tests/tac_vu.py  # D-102, AC-474`. |

Không sửa: `cau/server.py`, `cau/owner.py` (`spawn` đã `copy_context`, `:47`), `cau/activity.py` (chỉ gọi `log_event`), `cau/project.py` (Find giữ Cancel riêng).

### Test receipt: `tests/tac_vu.py`
Thư viện chuẩn, Linux .203, HOME tạm như `tests/memo_gop.py:20-30`. Cầu chạy **trong tiến trình test**: đặt `CAU_PORT` cổng trống trước khi import `cau.server` (vì `HOST_WAIT` tính lúc import, `server.py:16`), dựng `cau.main._Server` trong luồng. Mỗi `check("AC-474", …)` là một falsifier; xảy ra thì AC sai:
1. `sh -c 'sleep 60 & sleep 60 & wait'` qua `child_run` trong tác vụ, huỷ sau 0,3 s: sau 2 s `os.killpg(pgid, 0)` không ném `ProcessLookupError`.
2. Lời gọi chưa trả sau 2 s; hoặc `classify(rc,…)` ra khác `kieu:"huy"` (`qua_gio`, `khong_toi`, `loi`); hoặc ghi rc 131 thiếu `khong_ro`.
3. `POST /tac-vu/huy` (Origin cầu, JSON) có khoá `loi`, thiếu `huy:true`, hoặc trả sau > 200 ms khi tác vụ có 5 tiến trình.
4. Huỷ trước, rồi `runner.run("trigger")` cùng `id` với `CAU_JENKINS_PY` là script giả ghi tệp: tệp được ghi, hoặc rc ≠ 130. POST qua cầu với `X-Jig-Task` đã huỷ: route giả (đăng ký tạm vào `routes.ROUTES`) được gọi, hoặc thân thiếu `chua_gui`.
5. Hai tác vụ song song, huỷ một: cái kia chết.
6. Sau huỷ, `runner.memory` còn khoá đó; follower `single_flight` của tác vụ khác (không huỷ) nhận `huy:true`.
7. `_refresh` mở từ request có tác vụ, huỷ tác vụ: tiến trình làm mới chết.
8. `POST /tac-vu/huy` không `Origin` mà không 403; `X-Jig-Task: ../x`, `ABCDEFGH`, chuỗi 65 ký tự mà không 400; `git-m3k9x2a1` hay `crypto.randomUUID()` bị 400.
9. Luồng mở từ tác vụ bằng `owner.spawn`, trong `with runner.task("")` chạy `sh -c 'sleep 60'`; huỷ `id`: sau 2 s con đã chết.
10. `kill_group` trên Popen không `start_new_session`: con còn sống sau 1 s, hoặc tiến trình test bị giết; `watch` trên Popen đó không ném `ValueError`.
11. `pmap`/`submit` qua `ThreadPoolExecutor`: luồng con đọc `task_id()` khác `id` ngoài.
12. Bia mộ: đồng hồ giả qua 30 phút mà `id` vẫn bị chặn; mục thứ 513 không đẩy mục cũ nhất ra.
13. `child_run(env=None)`: con không thấy `JIG_DU_AN`; con Python `PYTHONUNBUFFERED=1` in 3 dòng rồi treo, huỷ: `out` thiếu dòng nào.
14. Trang đóng socket trước khi cầu ghi (client giả đóng ngay sau khi gửi request chậm): stderr của cầu có `Traceback`.
15. Request không có header: hành vi như cũ (`task_id()==""`, `cancel` không đụng).

Lệnh:
- Receipt: `python3 tools/bien_lai.py AC-474 tests/tac_vu.py`
- Hồi quy hẹp trong vòng sửa: `python3 tests/memo_gop.py && python3 tests/ket_noi.py && python3 tests/pham_vi.py && python3 tests/xac_nhan.py && python3 man/setup/tests/tim_du_an.py && python3 man/cho/tests/cho_duyet.py && python3 tests/jenkins_bang.py`
- Trước commit: `shield.py check` một lần (make check ~6 phút, chạy nền).

### e2e
Không. Không chạm tệp `LOI`; falsifier đều unit. (Nếu lead vẫn muốn BrokenPipe ở `server.py::_send` như XÉT thì AC-474 thành commit LOI, phải đi đầu đợt e2e, gộp cùng mốc với AC-501.)

### Phụ thuộc, thứ tự, cỡ
- Trước: PR #16 và PR #17 vào main, nhánh rebase. Trong PR #17: **AC-363** (sửa `cau/core.py:58,80-82,87-88` và `tests/pham_vi.py:453`), nên AC-474 đi sau AC-363. Tăng tốc Nhóm 2: **AC-500** sửa `cau/main.py:35` cùng dòng — làm sau AC-500 nếu nó vào trước (xung đột một dòng, gỡ dễ).
- Song song với AC-470..473, 476 (vo; dùng cầu giả `tests/tac_vu_gia.cjs` theo §5.1).
- Sau AC-474: AC-475, AC-486 (vo, rc 130/131), mọi màn AC-477..484 (cần `child_run`, `cancelled`, `classify` kiểu `huy`).
- Chồng tăng tốc Nhóm 2: AC-518 (pool 4 trong cầu ở `approve.answer_waiting`) và mọi pool trong cầu sau này phải dùng `runner.submit/pmap` để Cancel có hiệu lực; AC-518 vào trước thì AC-477 đổi sang `submit`. AC-506, AC-519 là pool trong **tiến trình con**, `killpg` giết hết, không cần helper. AC-516 (`sm_ds.probe`) và AC-481a cùng sửa `nguon/aws/sm_ds.py:26` (của secret).
- Cỡ **M** (`runner.py` ~140 dòng, `routes.py` ~20, `core.py` 2, `main.py` ~8, test ~260).

### Khai `units.toml`
```toml
[[unit]]
id = "AC-474"
type = "AC"
fr = ["D-102", "D-104"]
round_born = 1
chu = "jig-svc-loi"
title = "Sổ tác vụ theo X-Jig-Task ở cau/runner.py; POST /tac-vu/huy giết cả nhóm tiến trình, trả {huy:true}; child_run, submit/pmap, task(\"\"), kill_group an toàn"
scope = ["cau/runner.py", "cau/routes.py", "cau/core.py", "cau/main.py", "tests/tac_vu.py", "tests/LOI", "tests/pham_vi.py", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]
receipt_cmd = "python3 tools/bien_lai.py AC-474 tests/tac_vu.py"
falsifier = "sh -c 'sleep 60 & sleep 60 & wait' trong tác vụ, huỷ sau 0,3 s: sau 2 s nhóm còn tiến trình, lời gọi chưa trả, hay classify không ra kieu huy; /tac-vu/huy trả khoá loi hay > 200 ms; huỷ trước mà runner.run vẫn mở con hay route vẫn chạy; tác vụ khác, luồng task(\"\"), _refresh bị giết; kill_group trên Popen không nhóm riêng không giết con hay giết cầu"
after = []
```
(`fr`: PRD không có FR riêng cho phần cầu; nếu cổng chỉ nhận FR-* thì ghi `["FR-263", "FR-266"]`.)

### `pham-vi.md` (lead sửa, cùng commit AC-474)
- §1 Luồng: dòng `runner._refresh()` (`:24`) thêm «chạy trong `runner.task("")`: Cancel không giết lượt làm mới dùng chung». Thêm dòng `runner.submit()`, `runner.pmap()` — «mỗi lần một `copy_context()`: mang Project và tác vụ của nơi gọi vào pool».
- §2 Tiến trình con: sửa `runner.run()` (`:48`) «qua `child_run`: nhóm riêng, đăng ký theo `id` tác vụ, Cancel thì `killpg`»; thêm `runner.child_run()` — Project «`env=None` → `owner.child_env()`; người gọi truyền `env` thì phải dựng từ `child_env`; nhóm riêng; huỷ → rc 130/131» (phép giữ: `tests/tac_vu.py`, quét mã); sửa `runner.live()` (`:66`) «đăng ký theo `id` tác vụ; huỷ → 131».
- §3 Bộ nhớ: `runner._task` — yêu cầu, luồng: ContextVar `id` từ `X-Jig-Task` (`routes.open_scope`), `owner.spawn` mang theo, `task("")` rời. `runner._live`, `runner._huy`, `runner._tasks_lock` — cả Mac: Popen/socket đang mở theo `id`, bia mộ 30 phút tối đa 512; không token, không Project; không tách theo Project để Cancel dừng được tác vụ của Project đã đổi đi. Phép giữ: `tests/tac_vu.py`.
- Bảng đường: `/tac-vu/huy` là `mac_post`.

## AC-475 — HTTP trong cầu ngắt được theo `id` (`runner.open_url`)

### Sửa / tạo
| Tệp:dòng | Việc |
|---|---|
| `cau/runner.py` (sau phần AC-474) | `_HTTPConnection(http.client.HTTPConnection)`, `_HTTPSConnection(http.client.HTTPSConnection)`: `connect()` ném `Cancelled` nếu tác vụ đã huỷ (trước `socket.create_connection`), sau `connect` đăng ký `self.sock` vào `_live[id]` (huỷ = `socket.socket.shutdown(sock, SHUT_RDWR)`, cố ý gọi hàm của lớp gốc, không `SSLSocket.shutdown`); `response_class` là `_Response(HTTPResponse)` bọc `read/read1/readinto/readline/__iter__`: tác vụ đã huỷ thì mọi lỗi và EOF sớm thành `Cancelled` (gốc ở `__cause__`). Handler urllib `_HTTPHandler`, `_HTTPSHandler(context)` dùng hai lớp trên. |
| `cau/runner.py` (mới) | `open_url(req, timeout, context=None)`: ngoài tác vụ → `urllib.request.urlopen(req, timeout=timeout, context=context)` y như cũ; trong tác vụ → opener riêng; bắt `OSError`, `URLError`, `HTTPException` khi `cancelled()` → `raise Cancelled from e`. Gỡ đăng ký socket khi response đóng. |
| `cau/runner.py` `cancel()` | mục trong `_live` là socket thì `shutdown`, là Popen thì `kill_group` (đã chuẩn bị ở AC-474). |
| `tests/tac_vu_http.py` (mới) | xem dưới. Khai ở `tests/LOI`. |

### Test receipt: `tests/tac_vu_http.py`
Server giả `127.0.0.1` (luồng): bốn chế độ — treo trước dòng trạng thái; gửi header `Content-Length: 100` rồi 5 byte rồi treo; chunked một khúc rồi treo; không `Content-Length`, 5 byte rồi treo. Có `openssl` thì thêm bản TLS tự ký (`context` không kiểm chứng chỉ); không có thì in «bỏ qua TLS», không đỏ. Falsifier:
1. Huỷ sau 0,3 s mà 2 s sau lời gọi chưa trả.
2. Lời gọi trả về mà `cancelled()` False; hoặc ném `OSError`/`IncompleteRead` thay cho `Cancelled`.
3. Lời gọi của `id` khác tới cùng server bị ngắt.
4. Huỷ trước rồi gọi: server đếm accept ≠ 0.
5. Huỷ lúc chờ dòng trạng thái: nhận khác `Cancelled`.
6. Huỷ giữa thân có `Content-Length`: nhận `IncompleteRead`.
7. Huỷ giữa thân chunked: như 6.
8. Huỷ giữa thân không `Content-Length`: `read()` trả bytes.
9. Đọc trọn thân rồi mới huỷ: nhận `Cancelled`.
10. Ngoài tác vụ (`task_id()==""`): kiểu lỗi khác `urllib.request.urlopen` khi server đóng ngang.
11. `isinstance(Cancelled(), OSError)` là True.

Lệnh: `python3 tools/bien_lai.py AC-475 tests/tac_vu_http.py`; hồi quy hẹp `python3 tests/tac_vu.py && python3 tests/pham_vi.py`.

### e2e
Không (thư viện chuẩn, server giả cục bộ). Màn API (AC-482) và Argo (AC-480a) tự e2e khi nối `open_url`.

### Phụ thuộc, thứ tự, cỡ
- Sau AC-474 (dùng chung sổ, `Cancelled`, `cancelled()`).
- Trước AC-482 (api: `goi_api.py:310,433`) và AC-480a (argo: `argo_sso.py:54` qua `sys.modules.get("cau.runner")`).
- Không chồng tăng tốc Nhóm 2 hay bỏ phiên PROD (chỉ `runner.py`, chưa nhánh nào khác sửa).
- Cỡ **M** (~90 dòng `runner.py`, test ~220 dòng).

### Khai `units.toml`
```toml
[[unit]]
id = "AC-475"
type = "AC"
fr = ["D-102", "D-104"]
round_born = 1
chu = "jig-svc-loi"
title = "runner.open_url: HTTP trong cầu ngắt được theo id tác vụ; mọi ca huỷ (RemoteDisconnected, IncompleteRead, thân cụt) thành Cancelled"
scope = ["cau/runner.py", "tests/tac_vu_http.py", "tests/LOI", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]
receipt_cmd = "python3 tools/bien_lai.py AC-475 tests/tac_vu_http.py"
falsifier = "server giả treo 60 s: huỷ sau 0,3 s mà 2 s sau chưa trả; huỷ giữa thân (Content-Length, chunked, không Content-Length) mà nhận IncompleteRead hay bytes cụt; đọc trọn rồi huỷ mà nhận Cancelled; tác vụ khác bị ngắt; huỷ trước mà server có accept; Cancelled là OSError"
after = ["AC-474"]
```

### `pham-vi.md` (lead sửa, cùng commit AC-475)
- §3 Bộ nhớ: sửa dòng `runner._live` thêm «cả socket HTTP của `runner.open_url` (AC-475); huỷ = `shutdown`». Không có biến module mới (lớp con không tính).
- §1, §2: không đổi (không mở luồng, không tiến trình con).

## Tổng
| AC | Tệp chính | Test receipt | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-474 | `cau/runner.py`, `cau/routes.py:158`, `cau/core.py:74,87`, `cau/main.py:35` | `tests/tac_vu.py` | PR #16, #17 (AC-363), AC-500; trước 475, 486, 477..484 | M |
| AC-475 | `cau/runner.py` | `tests/tac_vu_http.py` | AC-474; trước 480a, 482 | M |

Stack: **không đổi** (thư viện chuẩn: `contextvars`, `subprocess`, `os.killpg`, `socket`, `http.client`, `urllib`). App Swift không đổi. Tệp mồ côi cần lead giao kèm: `tests/LOI`, `tests/pham_vi.py`, `pham-vi.md`, hai tệp test mới.

## Câu hỏi cho lead
- Q-P1: chấp nhận đặt header/bia mộ ở `routes.open_scope` và BrokenPipe ở `main.py` (không chạm `server.py`, không mất e2e)? Lõi đề nghị có.
- Q-P2: `fr` của hai đơn vị: `D-102/D-104` hay `FR-263/FR-266` (tuỳ cổng nhận gì).

## Trả lời lead vòng 2

Ngày 2026-12-11. Số dòng theo `feat/bo-phien-prod-2026-12-08` (3ffdc3c) ở `~/projects/phuonglh/jig-app`, chỉ đọc.

### (1) `single_flight` / `_refresh`: A huỷ thì B (chờ cùng lượt) có nhận `{huy}` không?

**Có, nếu giữ mã hiện tại.** `cau/runner.py:159-184`: lượt dẫn chạy `func()` trong ngữ cảnh của request dẫn (`:177`). Vì thế tiến trình con được đăng ký theo `id` của A. A huỷ thì con bị `killpg`, rc 131, `classify` ra `huy`. Người theo sau đọc nguyên `f.value` hay `f.error` (`:171-174`), nên B nhận `huy` dù B không bấm Cancel. Chiều ngược lại cũng có lỗi. `_refresh.go` (`:216-229`) khi theo sau lượt dẫn của A sẽ nhận `huy`, rồi `_settle` (`:241-243`) thấy `loi` và **xoá luôn bản cũ còn dùng được** khỏi `memory`.

**Mức đúng: B chạy lại. Không chọn cách giữ lượt chung sống khi còn người chờ.** Lý do:
- Giữ lượt sống buộc phải đổi chủ tiến trình: đăng ký theo lượt thay cho theo tác vụ, đếm người chờ. Ngoài ra `func()` phải chạy ở luồng riêng thì request A mới trả ngay được. Làm vậy là đổi kiến trúc `single_flight` (FR-226, AC-348), cỡ L, và chạm mọi màn dùng `memo`.
- Chạy lại chỉ tốn thêm một lượt đọc cho B, mà chỉ xảy ra khi có Cancel. Hai tiến trình không chạy chồng nhau, vì con của A đã chết trước khi B lên dẫn.

Việc cần thêm vào plan AC-474 (phần `single_flight` ở bảng trên được chỉnh như sau):
- a. `single_flight` (`:170-174`): người theo sau nhận `huy` (dict có `huy`) hay `error` là `Cancelled` mà `cancelled()` của **chính mình** là False thì quay lại đầu hàm. Lúc đó lượt cũ đã bị `pop` (`:181-182`), nên mình tự lên dẫn. Đã có trong plan.
- b. **Mới:** chỗ chờ `f.done.wait()` (`:171`) phải ngắt được theo tác vụ của chính người chờ. Nếu không, B bấm Cancel thì `/tac-vu/huy` trả `dung:0` nhưng request của B vẫn treo tới khi lượt của A xong, vì con không thuộc tác vụ B nên không bị giết. Cách làm: thay bằng vòng `f.done.wait(0.1)`, mỗi vòng kiểm `cancelled()`. Đã huỷ thì trả `{"kieu":"huy","huy":True,"chua_gui":False,"loi":"Cancelled."}` (đây là đọc), **không** đụng lượt dẫn. Không cần sổ người chờ.
- c. **Mới:** `_settle` (`:241`) gặp `value` có `huy` thì trả nguyên, **không** `memory.pop` và không ghi. Bản cũ còn hạn giữ nguyên, vì huỷ không phải lỗi nguồn (FR-34, FR-135 nói về lỗi). `_refresh.go` (`:220-224`) gặp `Cancelled` cũng không `pop`.
- d. `_refresh.go` bọc `with task(""):` như plan. Thêm b và c thì lượt nền không bị Cancel của ai giết, và không bị người theo sau làm hỏng đệm.

Falsifier thêm vào `tests/tac_vu.py` mục 6:
- B (không huỷ) theo sau A, A huỷ: B nhận `huy`, hoặc B chạy quá 2 lần `func`.
- B huỷ lúc đang chờ lượt A: request B chưa trả sau 0,5 s, hoặc con của A bị giết.
- Huỷ xong mà `memory[k]` cũ (còn hạn) biến mất, hoặc bị thay bằng dict có `huy`.

### (2) `sso.sts` chuyển sang `child_run(env=cai_dat.run_env())`

**Phép quét `tests/pham_vi.py:202` không bắt được dạng gọi này. Với `sts` thì không cần bắt, nhưng phải mở rộng phép quét chỗ khác.**
- Điều kiện ở `:202` đòi `f.startswith("subprocess.")`, nên `child_run(` hay `runner.child_run(` đều lọt. Thêm nữa, phép kiểm này chỉ áp cho lời gọi có `sys.executable` (con chạy mã Jig, cần `JIG_DU_AN`). `sts` gọi `aws` CLI (`nguon/aws/sso.py:120`), nên dù viết theo dạng nào cũng không thuộc phép kiểm này. Dùng `run_env()` (`cai_dat.py:66-67`, không có `JIG_DU_AN`) là đúng, vì phiên SSO là của cả máy (`pham-vi.md:71`). Plan AC-474 đã mở rộng `:202` cho `child_run` có `sys.executable` mà `env=` không chứa `child_env`. `sts` không bị gắn cờ sai.
- **Lỗ khác, mới thấy:** danh sách lời gọi mở tiến trình ở `:200` (`MO` ở `:179` và tuple `subprocess.run`…) không có `child_run`. Chuyển sang `child_run` thì `sso.sts()` rơi khỏi tập `mo`, và dòng `pham-vi.md:71` thành dòng không có phép quét nào giữ. Cùng chuyện xảy ra với mọi hàm của jenkins, git, argo, secret, api, setup chuyển sang `child_run` (L8). Bổ sung vào AC-474 ở `tests/pham_vi.py:200`: thêm `"child_run"` vào điều kiện, theo `f.split(".")[-1] == "child_run"`. Người gọi vẫn phải có dòng ở `pham-vi.md`.

**`stdin=None` không giữ đúng DEVNULL cũ.**
- Cũ là `stdin=subprocess.DEVNULL` (`nguon/aws/sso.py:120`). `stdin=None` trong `Popen` nghĩa là **kế thừa stdin của cầu**.
- Khi app Mac khởi chạy cầu thì không lộ ra khác biệt, vì `app/main.swift:56` đặt `standardInput = FileHandle.nullDevice`. Nhưng chạy cầu từ terminal (`make`, `devops_cau.py`, test) thì `aws` nhận TTY. Nếu nó hỏi (MFA, chọn role) thì sẽ chờ bàn phím tới khi hết `STS_LIMIT`, thay vì thất bại ngay.
- Sửa ở chữ ký: `child_run(cmd, limit, *, input=None, cwd=None, env=None)`. Không có `input` thì `stdin=subprocess.DEVNULL`, có `input` thì `PIPE` và truyền vào `communicate(input)`. Tên `stdin=None` trong plan đổi thành `input` để không lẫn với nghĩa của `Popen`. Thêm falsifier 13b: `child_run([sys.executable,"-c","import sys;print(repr(sys.stdin.read()))"],5)` chạy với stdin của test là ống còn mở mà không trả `''` ngay.

**Hai điểm `sts` phải giữ khi chuyển.** Đây là việc của chủ `nguon/aws/sso.py` (AC-481a hay AC-483a). Lõi chỉ ghi lại để họ làm đúng:
- `child_run` trả rc 124 khi hết giờ, không ném `TimeoutExpired`. Không có `aws` thì `Popen` ném `OSError`: `child_run` phải để lỗi này nổi lên (không nuốt), để `sts` vẫn ra rc 127 (`:133-134`). Lõi cam kết hành vi này trong `child_run` và thêm vào falsifier 13.
- rc 130/131 (huỷ) **không được ghi vào `_sts_memo`** (`:136-137`). Nếu ghi, Cancel một lần làm trạng thái SSO báo hết phiên suốt `STS_TTL` = 60 s cho mọi người gọi.

### Cỡ
- **AC-474: vẫn M.** Thêm khoảng 15 dòng: chỗ chờ ngắt được, `_settle` bỏ qua `huy`, `child_run` mặc định DEVNULL và để `OSError` nổi lên, thêm `child_run` vào phép quét `:200`. Test thêm khoảng 40 dòng.
- **AC-475: không đổi, M.** Không chạm `single_flight` hay `child_run`.
- Không chạm thêm tệp LOI, không đổi stack.
