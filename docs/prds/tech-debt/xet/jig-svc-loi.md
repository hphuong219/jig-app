# XÉT tech-debt — jig-svc-loi (2026-12-22, nhánh release/2.4.4)

Chỉ đọc. Dòng dẫn theo cây hiện tại.

## 1. Route chết `/phien-prod/ve-thap` — ĐÃ GỠ, mục nợ cũ

- Không còn route nào bắt đầu bằng `/phien-prod` trong `cau/`, `ui/`, `shell.html`, `man/*/trang`, `build-app.sh`, `app/main.swift` (grep 2026-12-22).
  Route gỡ ở AC-367 (v2.2.0, f0cdf8e). `cau/core.py:58` nay chỉ còn `/phien-ban` (Swift gọi, `app/main.swift:1494,1546,1588`), không phải route chết.
- Đã có hàng rào: `tests/bo_vai.py:59-60` (AC-367) đỏ nếu `routes.ROUTES` còn khoá `/phien-prod*`.
- Còn sót chữ `phien-prod` hợp lệ: `man/setup/cau/midnight.py:46` `LEGACY_IDLE = "phien-prod.json"` (tên tệp cũ để chuyển cờ một lần, AC-393, chủ setup) — không phải route, giữ.
- `.shield/pack/1/OPEN.md:262` AC-363 vẫn «chưa có» dù việc đã xong (AC-367 làm thay). Đề nghị lead/QC đóng AC-363 bằng biên lai trỏ `tests/bo_vai.py` (AC-367) hoặc đánh dấu gộp.
- **Việc:** xoá `/phien-prod/ve-thap` khỏi `docs/prds/tech-debt.md:37` (và trí nhớ lead dòng 36, 58). Phần `/thay-doi`, `/cho-duyet`, `/duyet*` là của jig-svc-cho, không xét ở đây.
- **AC:** không cần AC mã. **Cỡ:** — . **Chạm chủ khác:** không (chỉ sổ của lead/QC).

## 2. Mức nhẹ R-3..R-8 (review/jig-svc-loi.md)

Lưu ý: R-1, R-2 đã làm ở AC-730 (f201b39): `cau/runner.py:30-66` thế hệ theo mẫu `_tien_to`, `clear()` dọn `_the_he`/`_tien_to`.

### R-3 — N người chờ cùng `raise f.error` một đối tượng → ĐÁNG LÀM (S, rẻ)
- **Nguyên nhân:** `cau/runner.py:644-645` mọi người chờ ném chung đối tượng `f.error` mà lượt dẫn đã ném ở `:649-651`. Mỗi `raise` nối khung của luồng mình vào `__traceback__` chung, có thể đua giữa các luồng → log lỗi lẫn traceback nhiều luồng. Không hại đúng đắn.
- **AC đề xuất:** «Người chờ của một lượt bay lỗi nhận ngoại lệ cùng kiểu, cùng `args` với lượt dẫn, nhưng là đối tượng riêng (traceback riêng, `__cause__` trỏ ngoại lệ gốc); không làm đổi `__traceback__` của ngoại lệ lượt dẫn. Nếu không chép được (kiểu có `__init__` lạ) thì lùi về ném bản gốc như cũ.»
  - Cách gợi ý: `e2 = copy.copy(f.error)` trong try; `raise e2 from f.error`. Giữ nguyên kiểu để bên gọi bắt theo kiểu (vd `Cancelled` đã xử lý riêng ở `:639`) không đổi hành vi.
  - **Falsifier:** 3 luồng chờ một `func` ném `ValueError("x")`: nếu hai người chờ nhận `is` cùng đối tượng, hoặc kiểu khác `ValueError`, hoặc `traceback.format_exception` của lượt dẫn chứa khung `_single_flight` của luồng chờ → hỏng.
- **Cỡ:** S. **Chạm:** lõi (`cau/runner.py`) → mọi màn mất bằng chứng e2e; nên gộp vào cùng đợt với việc lõi khác (hoặc vào PRD mục 3) chứ không mở đợt riêng. Không stack mới (`copy` stdlib).

### R-4 — `f.done.wait()` không hạn khi không có task_id → KHÔNG làm riêng
- **Chỗ:** `cau/runner.py:633-634`. Chỉ treo khi `func` treo; gốc là tiến trình con thiếu timeout ở bên gọi. Đặt hạn ở người chờ sẽ đẻ lượt đọc thứ hai song song (trái FR-226).
- **Đề xuất:** không mở AC; ghi vào PRD mục 3 như yêu cầu «lượt bay có hạn do bên gọi khai báo». Cỡ —.

### R-5 — `du_an.guard` trên đường nóng của bỏ đệm → gộp vào PRD mục 3
- **Chỗ:** `cau/runner.py:74-91` (`_Memory.pop/del/popitem/clear`), `:716` `_settle`, `:736`, `:752`, `:762` đều lấy `du_an.guard` (RLock dùng chung ghi `du-an.json`, `du_an.py:75`, chủ vo).
- Sau AC-730 khe R-1 đã kín bằng thế hệ theo mẫu, nên R-5 chỉ còn là hiệu năng. Tách khoá riêng phải giữ thứ tự guard → khoá đệm và E-L5 (drop_memory/after_project_switch không chen giữa kiểm và ghi) — rủi ro đổi thứ tự khoá cao hơn lợi ích.
- **Đề xuất:** không AC riêng; làm trong `cau/dem.py` (mục 3). Cỡ — (nếu làm riêng: M, chạm vo vì `du_an.py`).

### R-6 — biến pyc lan vào terminal → ĐÁNG LÀM, chủ jig-svc-ssh
- **Nguyên nhân:** `app/main.swift:1574-1575` đặt `PYTHONPYCACHEPREFIX` cho cầu; `man/ssh/cau/pty.py:207` `env = {**os.environ, ...}` và `child_env()` cho tmux chép nguyên sang shell người dùng. Chưa ai gỡ (grep `PYTHONPYCACHEPREFIX` trong `man/ssh` trống).
- **AC (jig-svc-ssh):** «Shell trong tab terminal local và tmux server do Jig mở không nhận `PYTHONPYCACHEPREFIX`, `PYTHONDONTWRITEBYTECODE` từ môi trường cầu; biến người dùng tự đặt trong rc vẫn giữ.»
  - **Falsifier:** cầu chạy với `PYTHONPYCACHEPREFIX=/x`; mở tab local, `echo "[$PYTHONPYCACHEPREFIX]"` ra khác `[]` → hỏng. Cũng hỏng nếu `env` của pty mất biến khác (vd `PATH`, `LANG`).
- **Cỡ:** S. **Chạm lõi:** không (lõi giữ nguyên cách đặt biến cho cầu). Chạm chủ khác: ssh làm, QC kiểm.

### R-7 — `.pyc` ngoài bundle không ký → Authority quyết
Bối cảnh: `app/main.swift:1553-1576` (FR-270, AC-501). Cầu nạp mã byte từ `~/Library/Caches/<CFBundleName>/pyc/<số bản>`. Python kiểm `.pyc` theo mtime+cỡ nguồn (hay hash nguồn), không kiểm chữ ký → tiến trình cùng user cài được `.pyc` chạy trong cầu (cầu giữ token). Kẻ đó vốn đã sửa được `~/.zshrc`, LaunchAgents, và cả `python3` Homebrew mà app chạy (`main.swift:83-84`), nên mức thấp. Lưu ý: dùng `checked-hash` trong cache **không** giúp — kẻ tấn công ghi được `.pyc` mang đúng hash nguồn với mã khác.

| Phương án | Làm gì | Được | Mất | Cỡ |
|---|---|---|---|---|
| A. Chấp nhận, ghi rõ | Thêm mục vào `SECURITY.md` (mô hình đe doạ: cùng user = tin cậy); không đổi mã | Không rủi ro, giữ nhanh khởi động AC-501 | Rủi ro còn đó (thấp) | S |
| B. `.pyc` ký trong bundle, cache chỉ là dự phòng | `build-app.sh`: `python3 -m compileall --invalidation-mode unchecked-hash` vào `Contents/Resources/cau` trước `codesign` (`build-app.sh:94`). `main.swift`: nếu `cache_tag` của python được chọn khớp tag lúc dựng (ghi vào Info.plist) thì đặt `PYTHONDONTWRITEBYTECODE=1`, không đặt `PYTHONPYCACHEPREFIX` (Python đọc `__pycache__` trong bundle đã ký); không khớp thì giữ đường cache như nay | Máy dùng cùng bản Python với máy dựng: mã byte nằm dưới chữ ký | Chỉ được khi khớp bản (Homebrew python lên 3.x mới là mất); bundle to thêm; cần biết `cache_tag` của python chọn (một lần gọi con hay lưu trong cache công cụ `do_may`) | M |
| C. Bỏ cache, quay về `PYTHONDONTWRITEBYTECODE=1` | Đảo AC-501 | Không có mã byte ngoài chữ ký | Mất tăng tốc khởi động FR-270 | S |

- **Đề xuất của loi:** A ngay (rẻ, minh bạch); B chỉ khi Authority coi «cùng user» là ngoài mô hình đe doạ không chấp nhận được. Không đề xuất C.
- **Falsifier cho B:** dựng app, mở với python khớp tag: `ls ~/Library/Caches/Jig/pyc/<số>` không được có tệp mới sau khi cầu lên, và `codesign --verify --deep --strict` app vẫn đạt sau khi chạy; python khác tag: cầu vẫn lên, cache được dùng.
- **Stack:** `compileall` là stdlib, không cần thêm. B chạm `build-app.sh`, `app/main.swift` (đều của loi) và có thể `do_may.py` (chủ jig-svc-setup) nếu muốn lưu `cache_tag` ở cache công cụ.

### R-8 — chạy song song lộ tài nguyên cố định trong test → của QC
- Không có chỗ hỏng cụ thể trong phần loi. `Makefile` (KT/`kt/…`) đúng. Chuyển jig-svc-qc soát cổng/socket/đường tạm cố định trong `tests/*.py`. Loi không mở AC.

## 3. PRD gom single-flight + thế hệ về `cau/dem.py` — ước lượng phạm vi

Các bản hiện có (grep 2026-12-22, ngoài tests):
| Bản | Chỗ | Chủ |
|---|---|---|
| `runner._Memory`, `_gen`, `_tien_to`, `_single_flight`, `_settle`, `_refresh` | `cau/runner.py:30-91`, `:599-764` | loi |
| `prod_access._gen/_dang/_cache` (thế hệ +1 theo `(nguon, ws)`, Event riêng) | `cau/prod_access.py:41`, `:134-145`, `:205-224` | setup |
| `keychain._gen` (E-K5; chạy trong tiến trình con) | `keychain.py:48`, `:141`, `:167` | setup |
| `sm_ds._gen` → `(toàn cục, profile)` | `nguon/aws/sm_ds.py:200` (10 chỗ) | secret |
| `sso._sts_bay/_sts_the_he/sts_gen` | `nguon/aws/sso.py` (13 chỗ), dùng ở `man/secret/cau/midnight.py:100` | secret |
| `board.gen` theo (Project, nguồn) | `man/cho/cau/board.py:40,52,92,107` | cho |
| Argo can-i/quyen: dùng `runner.single_flight` với `id(dem)` trong khoá | `man/argo/cau/argo.py:499` (AC-734) | argo |
| `nguon/gitlab/client.py` drop_details → `delete_buffer(starts=True)` | `nguon/gitlab/client.py:112-119` | git |
| 14 tệp `man/`, `nguon/` gọi `runner.memo` | — | nhiều |

- **Phạm vi lõi (AC đầu):** tạo `cau/dem.py` (bay, the_he, bo theo khoá/mẫu/mọi Project, ghi_neu_con dưới khoá đệm riêng — gộp R-3, R-5, và hạn lượt bay R-4 nếu Authority muốn); `runner.memo`/`single_flight`/`delete_buffer`/`drop_memory` thành lớp mỏng gọi `dem`, giữ nguyên chữ ký công khai để 14 tệp gọi `memo` không phải sửa. Khai `tests/LOI`, `TESTS`, `pham-vi.md`. Cỡ M riêng phần lõi.
- **Phạm vi chuyển màn (mỗi màn một AC, chủ màn làm):** setup (`prod_access`, `keychain` — chỉ dùng chung lớp, không chung trạng thái vì tiến trình con), secret (`sm_ds`, `sso`: ngữ nghĩa «chỉ lượt còn đăng ký mới ghi» khác so thế hệ → cần chốt ở PRD), cho (`board.gen`), argo (bỏ mẹo `id(dem)` khi `dem` có `bo(moi_du_an)`), git (không đổi mã nếu giữ API `delete_buffer`). Mỗi AC S–M.
- **Tổng:** L — chạm lõi + 4-5 chủ (setup, secret, cho, argo; git có thể 0). Hàng rào: test hành vi hiện có (`tests/dem_the_he.py`, `tests/luong_cau.py`, test màn) — QC giữ, phải xanh trước và sau mỗi bước.
- **Cần chốt ở PRD:** (a) một ngữ nghĩa thế hệ duy nhất (bộ đếm chung + max, theo `runner`) hay cho phép tuple như `sm_ds`; (b) khoá đệm riêng thay `du_an.guard` (chạm vo: `du_an.py`); (c) có đặt hạn lượt bay không.
- **Stack:** không cần thêm gì (stdlib `threading`, `itertools`).
