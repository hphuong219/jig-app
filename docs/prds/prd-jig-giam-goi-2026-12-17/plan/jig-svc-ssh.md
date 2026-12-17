# Plan jig-svc-ssh (SSH) — PRD giảm gọi v3.2 — 2026-12-17

PRD: `../prd.md` v3.2 (dbd6f7c, release/2.4.4), Q1 duyệt theo đề xuất (§9.1). Phần SSH: AC-714 (§4.6), miễn trừ SSH cho AC-713 (D-129),
kịch bản đo E-0.13 (§4.8). Báo cáo trước: `../xet-v3/jig-svc-ssh.md`. Chỉ đọc mã; số dòng đối chiếu lại trên dbd6f7c.

## 1. AC-714 (S): ca gián điệp Keychain không xanh giả

### 1.1 Tệp:dòng (đã soát lại, khớp PRD)
Một tệp duy nhất: `man/ssh/tests/ssh_gitlab_login.py` (2152 dòng), hàm `ac646()` (bắt đầu `:1594`, `C = "AC-646"` ở `:1595`).
- `:1599` `import keychain` (trong hàm).
- `:1610-1615` kiểm tĩnh: chỉ quét `man/ssh/cau/*.py`.
- `:1688-1697` `kc_names` danh sách cứng 9 tên lọc qua `hasattr` (`:1690`), `kc_saved` (`:1691`), `kc_spy` (`:1693-1697`).
- `:1752-1753` gài gián điệp (trong `try`, sau `sampler.start()`).
- `:1868-1869` trả hàm gốc (trong `finally`).
- `:1897` kết luận «keychain.py không bị gọi; security giả không chạy».
- `:92` `WANT` (bí danh nhóm), `:2140` `GROUPS`.

### 1.2 Các bước
1. `:1690` thay danh sách cứng bằng danh sách lấy từ module:
   `kc_names = sorted(n for n, f in vars(keychain).items() if inspect.isfunction(f) and f.__module__ == keychain.__name__)`.
   - Lấy cả hàm `_…` (`_run`, `_store_read`, `_store_write`, `_keychain`, `_reason`, `_check_name`; sau AC-502/503 thêm `info`, `forget`, `_con`…).
   - Lọc `__module__` để không gián điệp hàm nhập từ module khác. Biến như `_now = time.time` (AC-502) là builtin, không bị thay; lớp `KeychainError`, `Path` bị loại vì không phải hàm.
   - Thêm `import inspect` ở đầu tệp (`:56-67`).
2. Ngay trước `:1752` (vẫn trong `try`, trước vòng `setattr`): `keychain.forget()`. Phải gọi **trước** khi gài, vì sau đó `forget` cũng là gián điệp và ném `KeychainError`.
   Trong `finally` sau `:1869`: gọi lại `keychain.forget()` (hàm gốc đã trả) để không để đệm của ca sang nhóm sau.
3. Phép kiểm mới, chạy **trước** khi gài, mang mã `AC-714`:
   `check("AC-714", "keychain có info và forget (AC-502)", all(callable(getattr(keychain, n, None)) for n in ("info", "forget")), sorted(kc_names))`.
   Nếu thiếu thì bỏ bước 2 (không gọi `forget` không có) nhưng ca vẫn đỏ, không lặng lẽ bỏ qua.
4. `:1610` mở rộng kiểm tĩnh sang `nguon/ssh/*.py`: dict `py` gom cả `(ROOT / "nguon/ssh").glob("*.py")`, khoá là đường tương đối (hiện khoá là `f.name`, sẽ trùng tên `__init__.py`). Đổi nhãn `:1614` thành «man/ssh/cau và nguon/ssh không nạp keychain…».
5. Kết luận `:1897` giữ mã `C` (AC-646) và thêm một dòng `check("AC-714", "gián điệp phủ mọi hàm của keychain, đệm đã forget trước ca", not kc_calls and "info" in kc_names, kc_calls)`, để biên lai của AC-714 có dòng mang mã.
6. `:92` thêm bí danh: `WANT = {"AC-673" if w == "AC-643" else "AC-646" if w == "AC-714" else w for w in sys.argv[1:]}` (AC-714 chạy nhóm AC-646, không thêm khoá vào `GROUPS`, để `make check` chạy cả tệp không chạy `ac646` hai lần).
7. Giữ AC-644: không thêm `subprocess` hay env mới. Nếu cần tiến trình con thì `env=clean_env()`. Nhãn và chuỗi mới không chứa nguyên văn `os.environ.items()` (kiểm tĩnh của AC-644 đọc chính tệp, sẽ tự khớp).
8. Cập nhật docstring đầu tệp (`:49-51`) và chú thích `:1688`: «gián điệp mọi hàm của keychain, forget trước ca (AC-714)».

### 1.3 Test, khai báo, chạy
- Không tệp test mới. `man/ssh/tests/ssh_gitlab_login.py` đã ở `man/ssh/tests/TESTS` và trong `KT_DAI` (`Makefile:19`), nên đã chạy trong `make check` (§4.8 đủ, không cần đích `kt/…` mới).
- `pham-vi.md`: **không cần dòng mới**. AC-714 chỉ sửa test; không thêm luồng, pool, `spawn` hay biến module ở `nguon/*`, `man/*/cau`, `cau/`.
- Vòng sửa: `python3 man/ssh/tests/ssh_gitlab_login.py AC-714` (chỉ nhóm AC-646). Trước commit chạy thêm `... AC-648` (dùng `tests/fake_security.py` mà AC-502 sửa) và `... AC-644` (kiểm tĩnh `clean_env`). Cả tệp mất khoảng 4 phút, để cho `make check`/`shield.py check`.
- Trên .203: phiên Claude mang `GITLAB_LOGIN_*` thật; tệp đã tự dọn qua `clean_env`, không đặt env tay.

### 1.4 Falsifier (đột biến trong bản chép ở scratchpad: `git ls-files | tar` sang `$SCRATCH/m714-N`, chạy lệnh hẹp ở bản chép)
Ba đường vào Keychain, dựng trong bản chép:
- **Đ1 «hàm có tên, ngoài màn»:** tệp `ngoai_kc.py` ở gốc bản chép, `def goi(): keychain.info("GITLAB_TOKEN", True)`. `man/ssh/cau/terminal.py:54` `terminal_command` gọi `ngoai_kc.goi()`. Kiểm tĩnh không thấy (không có chữ `keychain` trong `man/ssh/cau`). Trước ca làm ấm đệm: dưới `security` giả gọi `keychain.info("GITLAB_TOKEN", True)` một lần.
- **Đ2 «hàm mới chỉ đọc đệm»:** thêm vào bản chép `keychain.py` hàm `nhin(name)` trả `_nho.get(name)` không gọi `_run`; `ngoai_kc.goi()` gọi `keychain.nhin(...)`.
- **Đ3 «đọc đệm thẳng rồi mới gọi»:** `ngoai_kc.goi()` làm `keychain._nho.get(n) or keychain.info(n, True)`.

| Đột biến | Đường | Mong đợi |
|---|---|---|
| (a) mã AC-714 đủ | Đ1, Đ2, Đ3 | ĐỎ cả ba |
| (b1) danh sách cứng cũ, bỏ `forget` | Đ1 | XANH (lỗ hiện nay) |
| (b2) danh sách đủ, bỏ `forget` | Đ3 | XANH (chứng tỏ `forget` cần) |
| (b3) danh sách cứng cũ, giữ `forget` | Đ2 | XANH (chứng tỏ gián điệp đủ hàm cần) |
| (c) đổi tên `info` → `thong_tin` trong bản chép `keychain.py` | không | ĐỎ ở «keychain có info và forget» |
| (d) gọi `forget()` **sau** vòng `setattr` | không | ĐỎ (forget là gián điệp, `kc_calls` có `forget`) |

Ghi chú cho lead (NHỎ, sửa PRD khi tiện): falsifier (b) của PRD «bỏ `forget()` hay trả danh sách cứng: (a) xanh» không đúng với Đ1 duy nhất: danh sách đủ đã bắt Đ1 dù không `forget`, và `forget` cộng danh sách cứng cũng bắt Đ1 (qua `_run`). Cần ba đường như bảng trên. PRD `:518-519` có hai dòng «Tệp:», bỏ dòng đầu.

### 1.5 Phụ thuộc, thứ tự
- **Sau AC-502 (jig-svc-setup)**: cần `keychain.info`, `keychain.forget`, `_nho`. Làm trước thì bước 3 đỏ trên release/2.4.4. Đề nghị commit AC-714 **ngay sau** commit AC-502, cùng đợt.
- Tên `info`, `forget`, `_nho` theo PRD §4.7. Setup đổi tên thì báo jig-svc-ssh (chỉ ảnh hưởng bước 3 và Đ2/Đ3 của falsifier).
- AC-502 đổi giao thức `tests/fake_security.py` (`FAKE_SECURITY_CHAM`, `FAKE_SECURITY_DENY`): chạy lại `ssh_gitlab_login.py AC-648` (đã có ở §5.8).

### 1.6 Cỡ, tệp chung, e2e, stack
- Cỡ **S**. Một tệp, thuộc SSH. Không tệp chung, không chạm lõi.
- e2e Mac: **không cần** (chỉ test đơn vị, chạy được trên .203). Đo: không (miễn cặp số AC-711, ghi «không đo: chỉ test» ở `do.md`).
- Stack: không cần gì ngoài `docs/stack.md` (`inspect` là thư viện chuẩn Python).

### 1.7 Dòng đề xuất cho `.shield/units.toml`
```toml
[[unit]]
id = "AC-714"
type = "AC"
fr = []
round_born = 1
chu = "jig-svc-ssh"
after = ["AC-502"]
title = "Ca gián điệp Keychain của SSH không xanh giả: forget() trước ca, gián điệp mọi hàm của keychain, kiểm có info/forget, kiểm tĩnh thêm nguon/ssh"
scope = ["man/ssh/tests/ssh_gitlab_login.py"]
receipt_cmd = "python3 man/ssh/tests/ssh_gitlab_login.py AC-714"
falsifier = "Hàm ngoài man/ssh/cau gọi keychain.info khi đệm ấm mà ca xanh; đổi tên info trong keychain.py mà ca xanh; xem plan/jig-svc-ssh.md §1.4"
```

## 2. Danh sách miễn trừ SSH cho AC-713 (giao jig-svc-loi)
Khoá theo (tệp, hàm bao ngoài gần nhất), đúng như AC-713 đòi. Tên hàm lấy bằng `ast` trên dbd6f7c. Đề nghị lõi ghi kèm **số lời gọi** trong hàm, để lời gọi thứ hai thêm vào cùng hàm vẫn đỏ.

| Tệp | Hàm | Số | Lời gọi (dòng hôm nay, chỉ để đối chiếu) | Lý do giữ |
|---|---|---|---|---|
| `man/ssh/cau/__init__.py` | `startup` | 2 Thread | `:177` đích `workdir.cwd_tick`, `:178` đích `network.network_tick` | Vòng vô hạn sống suốt đời cầu. `owner.spawn` gọi `du_an.pin()` (`cau/owner.py:45`), sẽ ghim Project lúc khởi động mãi mãi |
| `man/ssh/cau/events.py` | `status_join` | 1 Thread | `:91` đích `status_poll_loop` | Vòng hỏi trạng thái dùng chung cho mọi luồng SSE, sống tới khi hết người nghe. Không thuộc Project |
| `man/ssh/cau/pty.py` | `View.run` | 1 Thread | `:306` đích `self.pump` | Bơm PTY của một WebSocket, sống theo phiên terminal. Tên phiên Host không phụ thuộc Project hay Workspace |
| `man/ssh/cau/sessions.py` | `ssh_open` | 2 Thread | `:69` đích `workspace.open_port_for`, `:71` đích `host_tmux.host_tmux_adopt` | Nền sau khi mở Phiên: mở lại tunnel đã lưu (AC-338), nhận tmux Host. Không thuộc Project |
| `man/ssh/cau/sessions.py` | `reconnect_tabs` | 1 Thread | `:131` đích `workspace.open_port_for` | Như trên, khi Phiên nối lại (AC-338) |
| `man/ssh/cau/mac_tmux.py` | `sync_tab_names` | 1 Thread | `:124` đích `remote_run.ssh_remote` (limit 10 s) | Bắn rồi quên: đổi tên tmux trên Host. Không thuộc Project |
| `man/ssh/cau/mac_tmux.py` | `claude_tab` | 1 Thread | `:280` đích `claude_on_shell` | Gõ lệnh Claude vào tab mới (AC-639), nền. Không thuộc Project |
| `man/ssh/cau/workspace.py` | `ssh_restore` | 1 Thread | `:203` đích `ws_valid` | Kiểm không gian đã lưu ở nền khi khôi phục. Không thuộc Project |
| `man/ssh/cau/preview.py` | `ssh_view_preview` | 1 pool + 1 `.map` | `:51` `with ThreadPoolExecutor(SSH_PREVIEW_STREAM)`, `:52` `version.map(...)` | Pool trong request, đọc nhiều tệp xem trước. SSH không dùng contextvars, `codes.request` hay Cancel nên không lệch hành vi. Đổi được sang `runner.pmap` nhưng D-129 không sửa mã cũ khi không có AC riêng |

Tổng: 11 lời gọi tạo luồng hay pool, cộng 1 `.map` của pool (`preview.py:52`). `nguon/ssh/ls.py`: không có luồng.

Lưu ý cho lõi khi viết `tests/luong_cau.py`:
- SSH cầu không ghi `runner.memory`, không gọi hàm `_…` của `runner`, không dùng `log_action` (chỉ `activity.log_event`). Không cần miễn trừ mục đó.
- Falsifier AC-713 «đổi `sessions.py:69` sang `owner.spawn` mà không đỏ»: đề nghị lõi thêm luật AST trong chính `luong_cau.py`: trong `man/ssh/cau/` cấm gọi `owner.spawn` và `du_an.pin`. Đặt ở test của lõi (chạy nhanh) thay cho ca SSH, vì `ssh_gitlab_login.py` là test găng khoảng 200 s (PRD đã cấm gắn vào đó). Nếu lead muốn kiểm hành vi (luồng `open_port_for` thấy Project cũ sau khi đổi Project) thì đó là một AC SSH riêng, cỡ S, chưa có ở đợt này.
- Nhãn và danh sách miễn trừ trong tệp test không chứa nguyên chuỗi `threading.Thread(` hay `ThreadPoolExecutor(` nếu test có phần đọc văn bản (bẫy tự khớp, như AC-644). Dùng `ast` thì không dính.
- Loại `man/*/tests/` (test SSH dùng `threading.Thread`, vd `ssh_gitlab_login.py:1686`).

## 3. Việc Authority cần thử thật (§4.8, E-0.13): kịch bản đo trần kết nối WebKit
Thuộc AC-711 (lead + chủ), không thuộc AC-714. SSH viết kịch bản, Authority chạy trên Mac, nonprod.
- Tệp đề xuất: `man/ssh/tests/do_tran_ws.js` (đoạn JS dán vào Web Inspector của Jig; Jig đã bật `isInspectable`, `app/main.swift:496`). Không phải test, không vào `make check` (cùng kiểu `do_*.cjs` của màn khác).
- Cách đo: Safari → Develop → Jig → chọn khung iframe màn Argo, dán đoạn JS. Đoạn JS bắn 8 `fetch` song song tới route đọc danh sách app Argo nonprod, ghi theo từng request `startTime`, `requestStart`, `responseEnd` của Resource Timing. Chờ trong hàng (`requestStart - startTime`) lớn ở các request thứ 6+ là dấu hiệu chạm trần.
- Ba trạng thái: chưa từng mở SSH (0 SSE, 0 WS); đã mở SSH rồi sang Argo, 1 tab terminal; 4 tab terminal. Mỗi trạng thái chạy 3 lần. Ghi bảng vào `do.md`: số request phải chờ, chờ lớn nhất (ms).
- Mong đợi nếu WS tính vào trần ≈6: trạng thái 4 tab chỉ còn 1 suất, 7/8 request phải chờ. Nếu không tính: chỉ SSE giữ 1 suất, 3/8 request chờ.
- Kèm đo fd: ghi trạng thái SSH (mở/tắt, số tab) cùng đỉnh `lsof -p <pid cầu> | wc -l` (§4.8).
- Cỡ S. Làm khi lead giao AC-711.

## 4. Mục NHỎ của `xet-v3/jig-svc-ssh.md` (§10) đã áp
- S1 (bẫy tự khớp chuỗi): §1.2 bước 7 và §2 «Lưu ý».
- S2 (chạy hẹp, env GitLab thật trên .203): §1.3.
- S3 (`make check -j` làm cổng thời gian phía trang lệch): AC-714 không có cổng thời gian; ghi cho AC-711, đo ở `CHECK_J=1` hay `make do-…`.
- S4 (AC-714 không đo): §1.6.
- S5 (trí nhớ `ssh_go_lai.py`): đã xong, không đụng PRD.

## 5. Cần chủ khác
- **jig-svc-setup (AC-502):** làm trước AC-714. Giữ tên `info`, `forget`, `_nho`. Đổi thì báo jig-svc-ssh.
- **jig-svc-loi (AC-713):** nhận bảng §2. Không đổi mã SSH. Thêm luật cấm `owner.spawn`/`du_an.pin` trong `man/ssh/cau/`.
- **lead:** thêm dòng units.toml §1.7; sửa falsifier (b) của AC-714 và dòng «Tệp:» trùng (§1.4 ghi chú).

## 6. Đổi stack
Không.
