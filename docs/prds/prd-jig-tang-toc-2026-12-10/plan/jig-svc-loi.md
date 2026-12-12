# Plan jig-svc-loi: AC-500, AC-501 (PRD tăng tốc Nhóm 2)

Ngày 2026-12-10. Chỉ đọc mã. Số dòng lấy theo `origin/perf/tang-toc-2026-12-08` (Nhóm 1, PR #16). Riêng `app/main.swift` và `tests/bat_bien.py` lấy theo `origin/feat/cap-nhat-github` (PR #18, đã có Nhóm 1). Hai nhánh có `cau/main.py` giống hệt nhau. Chưa đơn vị nào khai `AC-500`/`AC-501` trong `.shield/units.toml`.

## AC-500: hàng chờ kết nối 128 (FR-270, cỡ S)

**Sửa**
- `cau/main.py:35`: chèn một dòng ngay trên `ThreadingHTTPServer(("127.0.0.1", config.PORT), server.Handler).serve_forever()`:
  `ThreadingHTTPServer.request_queue_size = 128  # FR-270, AC-500: hàng chờ 5 làm rớt SYN khi trang gọi dồn, gửi lại sau 1 s`.
  Không đổi dòng 35, vì `tests/bat_bien.py:16` (AD-1) khoá đúng chuỗi đó.

**Test receipt (tạo mới)**
- Tạo `tests/hang_cho.py`, mọi tên ca nhắc `'AC-500`. Có hai phần:
  - Tĩnh: trong `cau/main.py`, dòng `request_queue_size = 128` phải nằm trước `ThreadingHTTPServer((`, và giá trị phải ≥ 128.
  - Động: chạy cầu thật theo khuôn `tests/ma_nho.py:278-290`: `devops_cau.py`, HOME tạm, `CAU_PORT` lấy từ cổng trống, `CAU_NHIP=0`, Keychain giả qua `JIG_SECURITY_BIN`. Chờ `/phien-ban` trả `ung_dung`, rồi chạy 5 vòng, mỗi vòng 20 luồng cùng GET `/phien-ban` (có `threading.Barrier`). Request nào chậm hơn **500 ms** thì HONG. Mỗi vòng in ra số chậm nhất. `atexit` kill cầu và xoá thư mục tạm.
- Thêm dòng `tests/hang_cho.py  # FR-270, AC-500` vào `tests/LOI`. Không thêm thì `tests/ranh_gioi.py` báo đỏ.
- Lệnh: `python3 tools/bien_lai.py AC-500 tests/hang_cho.py`.
- Phiên LÀM tự thử falsifier: bỏ dòng mới thêm thì ca động phải đỏ (≥ 1 s).

**Đo trước/sau (D-110)**
- Tạo `tools/do_hang_cho.py`: server stdlib với handler rỗng, so `request_queue_size` 5 và 128, đồng thời 20 và 40, 5 vòng. In ca chậm nhất của từng vòng.
- Số đo trước đã có (.203, 2026-12-10): hàng chờ 5 cho 1 017–1 063 ms (20 request) và đến 2 044 ms (40 request). Hàng chờ 128 cho 2–3 ms và 4–6 ms. Phiên LÀM chạy lại để lấy số sau trên cầu thật bằng `tests/hang_cho.py`, rồi ghi cả hai vào `do.md` của PRD.

**e2e**: không cần. `cau/main.py` không thuộc `LOI` của `.sas-jig/shield/mac.py:34`, nên không làm mất e2e của màn nào.

**Phụ thuộc**: không phụ thuộc AC nào của PRD này, cũng không phụ thuộc AC nào của PRD bỏ phiên PROD (nhánh đó không sửa `cau/main.py`). Chỉ cần đợi PR #16 merge và nhánh đã rebase. Làm song song được với mọi chủ khác.

**Khai đơn vị**
```toml
id = "AC-500"
type = "AC"
fr = ["FR-270"]
chu = "jig-svc-loi"
title = "Cầu đặt hàng chờ kết nối 128: nhiều request cùng lúc không bị rớt SYN rồi chờ 1 s"
scope = ["cau/main.py", "tests/hang_cho.py", "tests/LOI", "tools/do_hang_cho.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-500 tests/hang_cho.py"
falsifier = "cầu thật, 20 GET /phien-ban đồng thời × 5 vòng: có request > 500 ms; hoặc cau/main.py không đặt request_queue_size ≥ 128 trước ThreadingHTTPServer("
```

**pham-vi.md**: không cần dòng mới. AC này không thêm biến module, luồng hay bộ nhớ, chỉ đặt thuộc tính lớp trong `main()`. Phiên LÀM chạy `tests/pham_vi.py` để xác nhận.

**Stack**: không đổi, chỉ dùng thư viện chuẩn.

## AC-501: pyc ra ngoài bundle (FR-270, cỡ S)

**Sửa** (`app/main.swift` theo `origin/feat/cap-nhat-github`)
- Thay `app/main.swift:1429` (`env["PYTHONDONTWRITEBYTECODE"] = "1"`) bằng:
  `env.removeValue(forKey: "PYTHONDONTWRITEBYTECODE")` và
  `env["PYTHONPYCACHEPREFIX"] = env["CAU_PYC_THU_MUC"] ?? NSHomeDirectory() + "/Library/Caches/Jig/pyc"`.
  Kèm chú thích: pyc nằm ngoài bundle để không phá chữ ký, và bỏ DONTWRITE vì để cả hai thì Python không ghi pyc.
- Dòng `:1430` (`JIG_SO`) và `:1431` giữ nguyên.
- `CAU_PYC_THU_MUC` là biến ghi đè, cùng khuôn với `CAU_CONG_CU_TEP` (:50) và `CAU_KHOA_APP_TEP` (:956). Tên bắt đầu bằng `CAU_`, không phải `CFM_`, nên không vướng AD-3 (`#if KIEM`). e2e cần biến này để dùng thư mục pyc riêng, không chạm cache của Jig thật. **Lead xác nhận**: PRD chỉ ghi `NSHomeDirectory()`. Nếu không cho thêm biến ghi đè thì e2e phải xoá `~/Library/Caches/Jig/pyc` thật trước khi chạy.
- `build-app.sh` và `phat-hanh.sh:33` (dọn `__pycache__` rồi `codesign --verify`) giữ nguyên. Cả hai vẫn đúng và là lưới an toàn thứ hai.

**Test receipt**
- Thêm `ac501()` vào `tests/bat_bien.py` (gần `ac406`, :131) và đăng ký trong `CASES` ở :220, docstring nhắc `AC-501`. Hàm kiểm khối `chayCau()` của `app/main.swift`:
  - có `PYTHONPYCACHEPREFIX`;
  - giá trị dựng từ `NSHomeDirectory()` hoặc `homeDirectoryForCurrentUser`, cùng `/Library/Caches/Jig/pyc`;
  - toàn tệp không có `"~/`;
  - không còn gán `PYTHONDONTWRITEBYTECODE`.
- Lệnh: `python3 tests/bat_bien.py AC-501`. `tests/bat_bien.py` đã có trong `tests/LOI`.
- Kiểm tay trên .203 lúc LÀM (không làm cổng): chạy `PYTHONPYCACHEPREFIX=<tmp> python3 jenkins_cfm.py --help` trên bản sao sạch. Nguồn phải có 0 `.pyc` và prefix phải có pyc.

**Đo trước/sau (D-110)**
- Tạo `tools/do_pyc.py`: chép sạch `jenkins_cfm.py` và `bo-skill` vào thư mục tạm, chạy lệnh mỗi chế độ N lần:
  - (a) `PYTHONDONTWRITEBYTECODE=1`;
  - (b) prefix, lần đầu khi prefix còn trống;
  - (c) prefix, các lần sau.
  In trung vị, đếm `.pyc` trong nguồn và trong prefix.
- Số đo trước đã có (.203): 0,32 s mỗi lệnh đọc thật, `--help` 0,1 s. Prefix lần đầu 1,10 s (biên dịch stdlib), các lần sau 0,087 s. Nguồn có 0 pyc, prefix có 158.
- Số đo trên Mac (lần mở 1 và lần mở 2) chỉ ghi vào `do.md`, không dùng làm cổng.

**e2e** (phiên khác chạy, phiên LÀM chỉ viết)
- Tạo `tests/e2e_pyc.sh`, nhắc `AC-501` để `sj_dau.e2e_cua` tìm thấy. Khuôn theo `tests/e2e_capnhat_mang.sh`: bundle id riêng, cổng cầu riêng, thư mục `~/.cache/pt-promote/pyc`, `CAU_PYC_THU_MUC` trỏ vào thư mục thử.
- Kịch bản:
  1. Dựng app.
  2. Mở app, gọi một lần đọc Jenkins (giả, như các e2e `*_wk.sh`), rồi đóng.
  3. Mở lại, đọc lần nữa.
- Sai nếu gặp một trong các trường hợp:
  - bundle có `.pyc` hoặc `__pycache__`;
  - `codesign --verify --deep` hỏng;
  - thư mục pyc thử không có pyc của `devops_cau` hoặc `jenkins_cfm` dưới `…/Resources/cau/`.
- Thoát 3 khi môi trường Mac không đủ. Dọn hết thư mục, Jig thử và đăng ký LaunchServices.

**Phụ thuộc và thứ tự**
- Cần PR #18 (Check for Updates) đã vào perf, PR #16 đã merge main, và nhánh này rebase lên gốc đó. AC-406 chèn `JIG_SO` ngay dòng `:1430`, nên sửa trước thì chắc chắn xung đột.
- `app/main.swift` thuộc `LOI`, nên làm **một commit riêng, đi đầu đợt e2e**, trước mọi AC có e2e Mac của PRD này (509, 510, 512–515…).
- Không phụ thuộc AC nào của PRD bỏ phiên PROD (nhánh đó không sửa `app/main.swift`). Tuy vậy, nếu AC-362/363 của nhánh đó (`cau/server.py`, `build-app.sh`, cũng thuộc LOI) vào cùng đợt e2e thì nên gộp vào cùng mốc để quét e2e một lần.
- AC-500 và AC-501 không chung tệp, làm thứ tự nào cũng được. Đề xuất AC-500 trước vì nó không đợi PR #18.

**Khai đơn vị**
```toml
id = "AC-501"
type = "AC"
fr = ["FR-270"]
chu = "jig-svc-loi"
title = "App đặt PYTHONPYCACHEPREFIX ngoài bundle (NSHomeDirectory()/Library/Caches/Jig/pyc), bỏ PYTHONDONTWRITEBYTECODE: Python không biên dịch lại mỗi lần chạy, chữ ký bundle còn nguyên"
scope = ["app/main.swift", "tests/bat_bien.py", "tests/e2e_pyc.sh", "tools/do_pyc.py"]
receipt_cmd = "python3 tests/bat_bien.py AC-501"
falsifier = "main.swift còn PYTHONDONTWRITEBYTECODE hoặc prefix có '~'; e2e Mac: bundle có .pyc/__pycache__, codesign --verify --deep hỏng, hoặc thư mục pyc không có pyc sau lần mở thứ hai"
```

**pham-vi.md**: không cần dòng mới, vì chỉ sửa Swift.

**Stack**: không đổi.

**Hệ quả phụ** (đã báo trong XÉT, không phải việc của chủ khác): biến môi trường của cầu đi tiếp vào tmux và shell do cầu mở, nên `python` người dùng gõ trong terminal Jig sẽ ghi pyc vào prefix thay vì `__pycache__`. `midnight._ask_version` chạy với env sạch nên không bị ảnh hưởng.
