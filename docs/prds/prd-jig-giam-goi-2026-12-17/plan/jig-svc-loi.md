# PLAN — jig-svc-loi (lõi cầu và app Mac)

PRD v3.2 (dbd6f7c, release/2.4.4), Q1 duyệt theo đề xuất (§9.1). Ngày 2026-12-17. Chỉ đọc mã, không sửa.
AC của tôi: **AC-712** (đi trước mọi AC), **AC-713**, **AC-501**. Tôi nhận `tests/tac_vu.py` (mồ côi).
Số dòng lấy trên dbd6f7c. Mục NHỎ của `xet-v3/jig-svc-loi.md` (N-1..N-8) đã áp vào từng AC bên dưới, xem §5.

Thứ tự: AC-712 → (AC-713 ∥ AC-501). AC-501 không chung tệp với AC-712 nên làm song song được. Hai AC cùng vào **một** đợt e2e Mac đầu tiên (N-7), để mỗi màn chỉ chạy lại e2e một lần.

---

## 1. AC-712: đệm có thế hệ theo khoá (FR-318, S)

### Tệp:dòng sửa (chỉ `cau/runner.py`)
| Chỗ | Hôm nay | Sửa |
|---|---|---|
| `cau/runner.py:29` `memory: dict = {}` | dict trần | `memory = _Memory()`. Lớp `_Memory(dict)` đặt ngay trên dòng 29. `pop`, `__delitem__`, `popitem` tự `with du_an.guard:` rồi `_bump(k)` (**cả khi khoá vắng**, E-L4). `clear` tự lấy guard rồi đặt `_xoa_het = next(_dem)`. `get`, `__getitem__`, `__setitem__`, `setdefault` giữ của `dict` (Argo `argo.py:69-86,422,613`) |
| thêm sau `:29` | — | `_dem = itertools.count(1)` (bộ đếm toàn cục chỉ tăng, E-L6); `_the_he: dict[str, int] = {}` (không bao giờ dọn); `_xoa_het = 0`; `_bump(k)` gán `_the_he[k] = next(_dem)`; `_gen(k) = max(_the_he.get(k, 0), _xoa_het)`. Một bộ đếm chung nên «clear» và «bỏ một khoá» so được với nhau bằng `max` |
| `:539` `_flights` | khoá `(k, version)` | khoá `(k, version, g)`; `k` giữ ở vị trí 0 (`sm_midnight.py:917`, `memo_gop.py:153` đọc `f[0]`) |
| `:543-580` `single_flight(k, version, func)` | | Giữ chữ ký công khai (Argo `argo.py:481`): tự lấy `g0 = _gen(k)` rồi gọi `_single_flight(k, version, g0, func)`. Hàm trong trả `(value, g)`. Nhánh `continue` sau Cancel của người khác (`:565-567`) lấy lại `g = _gen(k)` trước khi mở lượt mới (N-2, E-L3); người chờ lượt cũ vẫn nhận kết quả lượt cũ, Cancel vẫn kiểm mỗi 0,1 s |
| `:583-598` `memo` | | Chụp `g0 = _gen(k)` cùng chỗ với `at` (`:588`), trước khi đọc `hit`. Gọi `_single_flight(k, at.version, g0, func)`, rồi `_settle(k, at, seconds, value, g)` với `g` hàm trong trả về. Nhánh `cu_toi_da` truyền `g0` vào `_refresh` (N-3: thế hệ lấy lúc `memo` quyết định làm mới) |
| `:604-631` `_refresh(k, seconds, func)` | | Thêm tham số `g0`. `go()` dùng `_single_flight(k, at.version, g0, func)`. Nhánh ngoại lệ `:619-620`: `with du_an.guard: if _gen(k) == g0: dict.pop(memory, k, None)` (pop không tăng thế hệ, vì thế hệ vẫn khớp; E-L2) |
| `:634-646` `_settle(k, at, seconds, value)` | | Thêm `g0`. Trong cùng khối `du_an.guard` (E-L5), sau kiểm `outdated/moved` và nhánh `huy`: nếu `_gen(k) != g0` thì **không ghi, không pop**, vẫn trả `value` (nhánh lỗi trả `{**value, "doc_luc": …}` như cũ). Khớp thì ghi hay pop như cũ (pop ở `:642` dùng `dict.pop` để khỏi tự tăng) |
| `:649-653` `drop_memory(code)` | pop theo tiền tố mã | Giữ; `memory.pop` nay tự tăng. Thêm: dưới guard, tăng thế hệ cho mọi khoá trong `_flights` bắt đầu bằng `code + "|"` (lượt lạnh đang bay). `_the_he` không dọn |
| `:656-659` `delete_buffer(lock, every=False)` | pop 1 khoá hay `every` theo `list(memory)` | `delete_buffer(lock, every=False, starts=False)`. Dưới `du_an.guard`, rồi `with _flights_lock:` chụp khoá của `_flights` (thứ tự guard → `_flights_lock`). Khớp: thường = `counter_lock(lock)`; `every` = đuôi `"|"+lock`; `starts` = tiền tố `counter_lock(lock)`; `starts+every` = sau `"|"` bắt đầu bằng `lock` (AC-709 cần cho `argo-cum:`, AC-709 nay ngoài đợt nhưng định nghĩa giữ). Mỗi khoá khớp ở `memory` hay `_flights`: `_bump` + pop. Nhánh thường vẫn tăng cả khi khoá vắng |

Thứ tự khoá: chỉ `du_an.guard` rồi `_flights_lock`. `single_flight` và `_refresh` hôm nay chỉ giữ `_flights_lock` và không xin guard trong đó (`:551-578, 607-629`); giữ nguyên. AC-713 kiểm luật này.

### Bước
1. Viết `tests/dem_the_he.py` trước, chạy trên mã hiện tại: các falsifier phải **đỏ** (đã thử ở XÉT v3: 4 ca đỏ).
2. Sửa `cau/runner.py` như bảng trên. Thêm dòng `pham-vi.md` cùng commit.
3. Chạy hẹp `python3 tests/dem_the_he.py`, `tests/memo_gop.py`, `tests/tac_vu.py`, rồi danh sách bên dùng (dưới), rồi `shield.py check` một lần.

### Test đơn vị: `tests/dem_the_he.py` (mới, chủ jig-svc-loi)
Mỗi check là một falsifier của PRD, cổng bằng số lời gọi và thứ tự sự kiện (`threading.Event`), không ngưỡng giây (D-124):
- lượt đọc chậm (chặn bằng Event) bắt đầu trước `delete_buffer`, về sau: đệm không có bản cũ, lần đọc kế gọi func lần 2;
- như trên với pop thẳng theo tiền tố (`for k in list(runner.memory): runner.memory.pop(k)`, mẫu `drop_details`, khoá ấm) và với `runner.memory.clear()`;
- khoá lạnh đang bay, `delete_buffer(lock, starts=True)`, `delete_buffer(lock, every=True)`, `starts+every`, `del memory[k]` khi khoá vắng: lượt đó không ghi;
- lượt **lỗi** thế hệ cũ về sau khi bỏ đệm và đã có mục thế hệ mới: mục mới còn;
- `clear()` từ luồng không giữ khoá: test giữ `du_an.guard` rồi gọi `clear` ở luồng khác, luồng đó chưa xong khi guard còn giữ (chứng minh phương thức tự lấy guard), cộng kiểm `ast` rằng so thế hệ và ghi ở `_settle` nằm trong cùng một `with du_an.guard`;
- `new=True` đến sau `delete_buffer` không gộp lượt cũ (2 lời gọi, nhận bản mới);
- hai request cùng thế hệ cùng lúc: 1 lời gọi (chốt chống lùi);
- lượt nền `cu_toi_da` về sau `delete_buffer`: không ghi đè;
- E-L3: lượt dẫn bị Cancel, người chờ không huỷ đọc lại ở thế hệ hiện tại; người chờ lượt cũ không treo;
- E-L6: sau `drop_memory` và `clear`, `_gen(k)` không giảm;
- hợp đồng: `inspect.signature(runner.single_flight)` vẫn `(k, version, func)`; khoá trong `_flights` có `f[0] == k`; `isinstance(runner.memory, dict)`.

Khai vào `make check` (§4.8), cùng commit:
- `Makefile`: đích `kt/tests/dem_the_he.py:` + dòng `\tpython3 tests/dem_the_he.py  # FR-318, AC-712: đệm có thế hệ theo khoá`; thêm `tests/dem_the_he.py` vào danh sách `ast.parse` ở `Makefile:37`.
- `tests/LOI`: dòng `tests/dem_the_he.py  # FR-318, AC-712` (không có thì `ranh_gioi.py` mục 6 đỏ).
- `tests/check_song.py` `BAN_TUAN_TU`: không đổi (chỉ đổi khi bỏ test).

Dòng `pham-vi.md` (tệp của lead, giao kèm lời giao việc):
- `| runner._the_he, runner._xoa_het, runner._dem | Project (khoá mã|…); _xoa_het cả Mac | thế hệ của khoá đệm (AC-712): mọi đường xoá khỏi runner.memory gán số mới từ bộ đếm chỉ tăng _dem, clear gán _xoa_het; không bao giờ dọn; đọc và tăng dưới du_an.guard | tests/dem_the_he.py |`
- sửa dòng `runner._flights` (dòng 105): khoá thành `(khoá, phiên bản Project, thế hệ)`.

### Chạy lại (bên dùng chung, E-0.12)
`tests/tac_vu.py`, `tests/memo_gop.py`, `tests/pham_vi.py`, `tests/bat_bien.py`, `man/secret/tests/sm_midnight.py`, `man/argo/tests/*` (gồm `argo_cau_midnight.py`, `argo_prod.py`, `argo_tim.py`), `tests/argo_why.py`, `tests/argo_sync.py`, test Git dùng `drop_details` (`man/git/tests/*`), test Setup gọi `clear` (`man/setup/tests/*`), `man/jenkins/tests/jenkins_hang.py`. Cách nhanh: `make check` một lần trước commit.

### e2e
Không có e2e riêng. `cau/runner.py` là lõi nên mọi màn mất bằng chứng e2e. Gộp vào đợt e2e Mac đầu tiên cùng AC-501 (§4): mỗi chủ chạy lại e2e Mac nonprod của màn mình sau khi cả hai AC vào.

### Phụ thuộc
- Trước: không.
- Sau (dùng `delete_buffer(…, starts=True)` hay dựa vào thế hệ): AC-716 (Git, đổi `drop_details`), AC-706 (Argo, `argo-bang:`), AC-697 F2 (Waiting), mọi AC có e2e.
- `pham-vi.md`: AC-712 đi trước AC-690 (Jenkins) và AC-699 (Secrets), vì hai AC đó sửa `tests/pham_vi.py`. AC-712 không sửa `tests/pham_vi.py`.

### Cỡ, tệp chung, stack
- Cỡ **S** (mã khoảng 70 dòng ở một tệp; test khoảng 250 dòng).
- Tệp chung: không sửa tệp của chủ khác. Hành vi đổi cho Git (`drop_details`), Setup (6 chỗ `clear`), Argo (`single_flight`, ghi `memory`): chỉ chạy lại test.
- Stack: không. `threading`, `itertools`, `ast`, `inspect` của stdlib.

---

## 2. AC-713: kiểm tĩnh luật luồng của cầu (D-129, S)

### Tệp
Tệp mới `tests/luong_cau.py`, chủ jig-svc-loi. **Không** sửa `tests/pham_vi.py` (Jenkins AC-690 và Secrets AC-699 đang sửa tuần tự) và **không** gắn vào `ssh_gitlab_login.py` (test găng). Chép phép quét cần dùng (khoảng 20 dòng) thay vì nhập `pham_vi.py`, vì tệp đó chạy cả bộ test lúc nạp.

### Luật (dùng `ast`, không grep)
Phạm vi: `cau/*.py`, `man/*/cau/*.py` (gồm SSH), `nguon/*/*.py`, `doi_chieu_env.py`. Loại `tests/`, `man/*/tests/` và tệp tiến trình con `nguon/gitlab/gl_cmd.py`, `nguon/jenkins/quyen_doc.py`, `nguon/aws/sm_boto.py`, `nguon/jenkins/wf_cfm.py`, `nguon/jenkins/waiting_read.py`.
1. **L1 pool:** lời gọi `X.submit(…)` mà X không phải `runner`, trừ `X.submit(contextvars.copy_context().run, …)`. `X.map(…)` chỉ bắt khi X là pool: tên gán từ `ThreadPoolExecutor(…)` (câu `with … as X`, hay `X = ThreadPoolExecutor(…)` ở module hay trong hàm), theo cùng cách nhận tên của phép quét `pool` ở `tests/pham_vi.py:228-230`.
2. **L2 luồng:** `threading.Thread(…)`/`Thread(…)` ngoài `cau/owner.py`, trừ `target=contextvars.Context().run`.
3. **L3 ghi đệm:** gán `runner.memory[…] = …` ngoài `cau/runner.py`.
4. **L4 hàm riêng:** `runner._…` gọi hay đọc từ `man/*/cau`, `nguon/*` (ngoài `cau/`).
5. **L5 thứ tự khoá (AC-712):** trong `cau/runner.py`, thân mọi `with _flights_lock:` không chứa `du_an.guard`, `memory.pop`, `memory.clear`, `delete_buffer`, `drop_memory`, `_bump`.
6. **L6 SSH không ghim Project (đề nghị của jig-svc-ssh, chấp nhận):** trong `man/ssh/cau/` cấm gọi `owner.spawn` và `du_an.pin`. Lý do chấp nhận: đây là cách duy nhất bắt falsifier «đổi `sessions.py:69` sang `owner.spawn` mà không đỏ» bằng test nhanh, và hôm nay không có lời gọi nào như vậy trong `man/ssh/cau/` (đã kiểm `rg`), nên không đỏ oan. Lời gọi tên `spawn` cục bộ (`pty.py:269`, hàm PTY) không bị bắt vì luật khớp đúng `owner.spawn`.

### Danh sách miễn trừ khởi tạo
Khoá theo (tệp, hàm bao ngoài gần nhất, luật) **kèm số lời gọi** (theo đề nghị SSH): lời gọi thứ hai thêm vào cùng hàm vẫn đỏ. Mục trong danh sách mà không còn khớp gì cũng đỏ (danh sách không mục nát). Tên hàm lấy bằng `ast` trên dbd6f7c (`scratch quet.py`, cho đúng 21 chỗ).

| Tệp | Hàm | Luật, số | Lý do (người cấp) |
|---|---|---|---|
| `cau/main.py` | `main` | L2 ×2 | Lúc khởi động, chưa có request hay Project (jig-svc-loi) |
| `nguon/aws/sso.py` | `start` | L2 ×1 | Đăng nhập SSO nền (D-129; jig-svc-secret xác nhận khi LÀM) |
| `man/setup/cau/midnight.py` | `check_all` | L1 ×1 | `ex.map` với `copy_context()` từng việc: cùng nghĩa mẫu được phép (jig-svc-setup) |
| `man/setup/cau/midnight.py` | `_versions_bg.go` | L1 ×1 | Luồng nền của cả Mac, không mang Project (jig-svc-setup) |
| `doi_chieu_env.py` | `main_node`, `main` | L1 ×1 mỗi hàm | Chạy trong tiến trình con (`man/secret/cau/sm.py:45` `COMPARE_PY`), Project đi qua `JIG_DU_AN` (E-0.3) (jig-svc-secret) |
| `man/argo/cau/argo.py` | `_remember`, `_cani`, `_seen` | L3 ×1 mỗi hàm | Ánh xạ `argo-tv`, đệm can-i, `argo-ngoai` ghi dưới `du_an.guard` (D-129; jig-svc-argo) |
| SSH: `__init__.py` `startup` L2 ×2; `events.py` `status_join` ×1; `pty.py` `View.run` ×1; `sessions.py` `ssh_open` ×2, `reconnect_tabs` ×1; `mac_tmux.py` `sync_tab_names` ×1, `claude_tab` ×1; `workspace.py` `ssh_restore` ×1; `preview.py` `ssh_view_preview` L1 ×1 | | | Nguyên văn `plan/jig-svc-ssh.md` §2 (9 cặp tệp-hàm, 11 lời gọi + 1 `.map`) |

Waiting (`waiting.py`, `board.py`) và Jenkins (`nguon/jenkins/client.py:251,376`) **không** cần miễn trừ: đã dùng đúng mẫu tương đương (`submit(contextvars.copy_context().run, …)`, `Thread(target=contextvars.Context().run)`). Đã đối chiếu: tạo `ThreadPoolExecutor` ở `waiting.py:28` được phép.
Nhãn trong tệp test không chứa nguyên chuỗi `threading.Thread(` hay `ThreadPoolExecutor(` (bẫy tự khớp, `plan/jig-svc-ssh.md` §2), dù dùng `ast`.

### Test và falsifier
`tests/luong_cau.py` tự kiểm luật bằng mẫu mã đưa vào trong bộ nhớ (`ast.parse` của chuỗi), không sửa tệp thật:
- xanh trên mã release/2.4.4 (falsifier «đỏ trên mã trước mọi AC»);
- thêm `ex.submit(f)` trần vào một hàm của `man/secret/cau/` (chuỗi giả): đỏ;
- đổi `sessions.py` `ssh_open` sang `owner.spawn(...)` (chuỗi giả): đỏ ở L6;
- thêm lời gọi thứ 3 `Thread` vào `ssh_open`: đỏ (đếm số);
- `with _flights_lock: with du_an.guard:` trong bản runner giả: đỏ ở L5;
- thêm `runner.memory[k] = v` vào `man/git/cau/` giả: đỏ ở L3;
- miễn trừ không còn khớp: đỏ.

Khai vào check: `Makefile` đích `kt/tests/luong_cau.py:` + `\tpython3 tests/luong_cau.py  # D-129, AC-713: luật luồng của cầu`; thêm vào danh sách `ast.parse` `Makefile:37`; `tests/LOI` dòng `tests/luong_cau.py  # D-129, AC-713`. Không biến module trong mã cầu, nên không cần dòng `pham-vi.md`.

### e2e
Không (chỉ đọc mã, không đổi hành vi).

### Phụ thuộc
- Sau AC-712 (L5 kiểm mã mới của runner).
- Lý do miễn trừ: SSH đã cấp; Setup, Secrets, Argo xác nhận dòng của mình khi lead giao (không chặn LÀM, lý do đã có ở D-129).
- Mọi AC khác của đợt chạy `tests/luong_cau.py` trong `make check`: mã mới phải theo D-129. Nếu chủ nào cần miễn trừ mới thì đề nghị qua lead, tôi thêm dòng.

### Cỡ, tệp chung, stack
- Cỡ **S** (một tệp test khoảng 180 dòng).
- Tệp chung: không sửa tệp của chủ khác.
- Stack: không (`ast` stdlib).

---

## 3. AC-501: cache bytecode Python ngoài bundle (FR-270, S)

### Tệp:dòng sửa
- `app/main.swift:1559-1560` (trong `chayCau()`): bỏ `env["PYTHONDONTWRITEBYTECODE"] = "1"`, thay bằng:
  - `env.removeValue(forKey: "PYTHONDONTWRITEBYTECODE")` (biến kế thừa từ môi trường sẽ tắt cache);
  - `env["PYTHONPYCACHEPREFIX"] = NSHomeDirectory() + "/Library/Caches/" + tên + "/pyc/" + SO_APP`, với `tên = CFBundleName` (Jig hay `jig-fork`, N-5: fork tách dữ liệu như `fork.md`). Đường tuyệt đối, không `~` (Q1-9).
  - Thêm số bản `SO_APP` (`main.swift:38`) vào prefix: tránh giới hạn «trùng mtime và cỡ thì dùng `.pyc` cũ» (`build-app.sh:50` giữ mtime). Dọn thư mục số bản khác trong `Caches/<tên>/pyc/` lúc khởi động, cố gắng hết sức (lỗi thì bỏ qua), để cache không phình.
- Chú thích tránh chữ bị `tests/bat_bien.py` khoá (`bay.md`): đọc `bat_bien.py` trước khi sửa; hiện không có khối nào khoá `PYTHONDONTWRITEBYTECODE`.
- Không sửa Python: biến đi xuống tiến trình con qua `os.environ` (`owner.child_env`, `runner.py:193` chạy với `cwd=config.ROOT`).
- Giữ nguyên `phat-hanh.sh:87` (xoá `__pycache__` trước `codesign --verify`) và `build-app.sh:50` (`--exclude __pycache__/`).

### Test đơn vị: `tests/pyc_cache.py` (mới, chủ jig-svc-loi; viết `.py`, không `.swift`, vì `bo_do` có thể chưa nhận `.swift`, việc treo AC-634)
- tĩnh: `main.swift` không còn gán `PYTHONDONTWRITEBYTECODE = "1"`; có `PYTHONPYCACHEPREFIX` dựng từ `NSHomeDirectory()`; dòng đó không có `"~`; có `CFBundleName` và `SO_APP` trong prefix;
- động (đối chứng Python thật): thư mục tạm có `m.py`; `python3 -c "import m"` với `cwd` là thư mục đó và prefix tuyệt đối thì không có `__pycache__` hay `~` trong `cwd`, có `.pyc` dưới prefix; cùng lệnh với prefix `~/Library/...` thì tạo thư mục `~` trong `cwd` (chứng minh falsifier «prefix có `~`» là thật).

Khai: `Makefile` đích `kt/tests/pyc_cache.py:` + `\tpython3 tests/pyc_cache.py  # FR-270, AC-501: PYTHONPYCACHEPREFIX tuyệt đối, ngoài bundle`; thêm vào `Makefile:37`; `tests/LOI` dòng `tests/pyc_cache.py  # FR-270, AC-501`.
Typecheck trên Mac: `swiftc -typecheck -swift-version 5 -target arm64-apple-macos13.0 [-DKIEM] -F ~/.cache/jig/sparkle-2.10.1 app/main.swift`.

### e2e: `tests/e2e_pyc_mac.sh` (mới, chạy nền trên Mac, không cần dịch vụ thật nên phiên LÀM chạy được)
Theo khuôn `tests/e2e_capnhat.sh`: dựng `--kiem` vào thư mục chạy riêng (không fork, không `/Applications`), mở app, chờ `/phien-ban` 200, gọi một route đọc chạy `jenkins_cfm.py` (không token cũng được: con vẫn nạp mã), đóng, mở lần hai. Kiểm:
- `ps eww <pid cầu>` có `PYTHONPYCACHEPREFIX=/Users/…/Library/Caches/Jig/pyc/<số>`, không có `PYTHONDONTWRITEBYTECODE`;
- `find <app> -name '*.pyc' -o -name __pycache__ -o -name '~'` rỗng;
- `codesign --verify --deep <app>` xanh;
- thư mục cache có `.pyc` sau lần mở hai;
- thư mục số bản giả cũ được dọn.
Dọn thư mục cache của số bản thử khi xong. Thời gian mỗi lệnh (0,32 → 0,087 s) ghi `do.md`, không làm falsifier.

### Ghi chú hành vi (N-4, để lead đưa vào §6)
`PYTHONPYCACHEPREFIX` theo `os.environ` vào shell của terminal Jig (`man/ssh/cau/pty.py:207`). Hôm nay biến `PYTHONDONTWRITEBYTECODE` cũng lọt vào đó (Python trong terminal Jig không ghi pyc). Sau AC-501, Python của người dùng trong terminal Jig ghi pyc vào cache của Jig, không vào `__pycache__` của dự án. Đề xuất: **không** sửa SSH, ghi §6. Nếu Authority muốn gỡ biến khỏi terminal thì đó là một dòng của jig-svc-ssh.

### Phụ thuộc, cỡ, tệp chung, stack
- Phụ thuộc: không (PR Check for Updates đã vào nhánh: `SO_APP` có ở `main.swift:38`). Cùng đợt e2e với AC-712.
- Cỡ **S**.
- Tệp chung: không.
- Stack: không.

---

## 4. Việc Authority cần thử thật (Q-B, nonprod)
- **Đợt e2e Mac đầu tiên** sau AC-712 + AC-501: cài bản dựng, mở Jig thật; mỗi chủ chạy lại e2e Mac nonprod của màn mình (lõi đổi nên mọi màn mất bằng chứng). Kiểm `codesign --verify --deep /Applications/Jig.app` sau vài thao tác và sau Check for Updates.
- Fork (`jig-fork.app`) thử tay: cache nằm ở `Caches/jig-fork/pyc/…`, không chung với Jig (`thu.md`: không chạy fork trong e2e).
- Đo fd đỉnh của cầu sau AC-712 (AC-711, kịch bản SSH ở `plan/jig-svc-ssh.md` §3).

## 5. Mục NHỎ của `xet-v3/jig-svc-loi.md` đã áp
N-1 số dòng (`:642`, `:620`) ở bảng §1; N-2 nhánh `continue` lấy thế hệ hiện tại; N-3 thế hệ lấy lúc `memo` quyết định làm mới; N-4 ghi chú §3; N-5 prefix theo `CFBundleName`; N-6 thuộc D-131 (lead); N-7 cùng đợt e2e, test tĩnh `.py`; N-8 thuộc B-14 (lead).

## 6. Đề nghị cho lead
- `.shield/chu.toml` (Q1-7): thêm vào `tep` của jig-svc-loi: `tests/tac_vu.py`, `tests/dem_the_he.py`, `tests/luong_cau.py`, `tests/pyc_cache.py`, `tests/e2e_pyc_mac.sh`; đề nghị thêm `tests/memo_gop.py` (mồ côi, cùng phần `runner.memo`). Lưu ý `ngoai = ["tests/**", …]` ở `chu.toml:14`: kiểm lại rằng `tep` thắng `ngoai` trước khi `chu.py sinh`.
- `pham-vi.md`: hai dòng ở §1, cho phép sửa trong lời giao AC-712.
- `.shield/units.toml`, một khối mỗi AC:
  - `id = "AC-712"`, `chu = "jig-svc-loi"`, `fr = ["FR-318"]`, `scope = ["cau/runner.py"]`, `receipt_cmd = "python3 tools/bien_lai.py AC-712 tests/dem_the_he.py"`, falsifier: «lượt đọc chậm bắt đầu trước delete_buffer/pop/clear về sau mà lần đọc kế nhận bản cũ; khoá lạnh đang bay bị bỏ theo tiền tố mà vẫn ghi; new=True sau bỏ đệm gộp lượt cũ».
  - `id = "AC-713"`, `chu = "jig-svc-loi"`, `after = ["AC-712"]`, `scope = ["cau/**/*.py", "man/*/cau/**", "nguon/**", "doi_chieu_env.py"]`, `receipt_cmd = "python3 tools/bien_lai.py AC-713 tests/luong_cau.py"`, falsifier: «đỏ trên mã release/2.4.4; thêm ex.submit trần ở man/secret/cau mà không đỏ; sessions.py:69 sang owner.spawn mà không đỏ».
  - `id = "AC-501"`, `chu = "jig-svc-loi"`, `fr = ["FR-270"]`, `scope = ["app/main.swift"]`, `receipt_cmd = "python3 tools/bien_lai.py AC-501 tests/pyc_cache.py"`, `needs = ["machine"]`, falsifier: «còn PYTHONDONTWRITEBYTECODE hay prefix có ~; sau một lệnh bundle có .pyc hay thư mục ~; codesign --verify --deep hỏng».
