# XÉT PRD tăng tốc Nhóm 2: jig-svc-loi (Lõi cầu và app Mac)

Ngày 2026-12-10. Đọc trên worktree `jig-app-tang-toc-2` (7f9388d, bằng origin/main). Không sửa mã. Đã so với `origin/perf/tang-toc-2026-12-08` (Nhóm 1), `origin/feat/bo-phien-prod-2026-12-08` và nhánh cục bộ `feat/cap-nhat-github` (Check for Updates, đã gộp perf ở 659536d).

## AC-500: hàng chờ kết nối 128. Đồng ý, cần sửa chữ. Cỡ S.

- Chỗ sửa hiện hành: `cau/main.py:35` (XÉT gốc ghi :171, đã lệch). Thêm `ThreadingHTTPServer.request_queue_size = 128` ngay trên dòng 35, ở trong `main()`. Không đổi chuỗi `ThreadingHTTPServer(("127.0.0.1", config.PORT)` vì `tests/bat_bien.py:16` khoá chuỗi này.
- Đo lại hôm nay trên .203 (stdlib, handler rỗng, 5 vòng): hàng chờ 5 thì 20 request đồng thời có ca chậm nhất 1 017–1 063 ms mỗi vòng, 40 request lên tới 2 044 ms. Hàng chờ 128 thì 2–3 ms (20 request) và 4–6 ms (40 request). Chậm là do SYN bị rớt rồi gửi lại sau 1 s, nên ca hỏng luôn ≥ 1 s.
- Đề xuất sửa falsifier: đổi ngưỡng **200 ms thành 500 ms**. Ca hỏng luôn ≥ 1 s, còn .203 dùng chung có thể làm vượt 200 ms và gây đỏ giả. Câu đề xuất:
  > Falsifier: chạy cầu thật (`devops_cau.py`, HOME tạm, cổng riêng), 20 GET `/phien-ban` đồng thời × 5 vòng; có request > 500 ms là sai. Test nằm trong `tests/LOI`, tên test mang `'AC-500`.
- Chồng chéo: không. Nhóm 1 chỉ sửa `cau/activity.py` và `cau/connections.py`. Nhánh bỏ phiên PROD chỉ sửa `cau/server.py`. Check for Updates không sửa `cau/main.py`.
- Bằng chứng e2e: `cau/main.py` **không** nằm trong `LOI` của `.sas-jig/shield/mac.py:34`, nên AC-500 không làm mất e2e của mọi màn. Câu ở PRD §7 chỉ đúng cho AC-501.
- `pham-vi.md`: không cần khai. AC này không thêm biến module, luồng hay bộ nhớ, chỉ đặt thuộc tính lớp trong `main()`. Lúc LÀM sẽ chạy `tests/pham_vi.py` để xác nhận. Test mới phải ghi vào `tests/LOI`, không thì `tests/ranh_gioi.py` báo đỏ.
- Hệ quả phụ: thuộc tính này đổi cho mọi `ThreadingHTTPServer` trong cùng tiến trình cầu. Hiện cầu chỉ có một server nên không sao.

## AC-501: pyc ra ngoài bundle. Đồng ý về hướng, cần sửa chữ. Cỡ S.

- Chỗ sửa hiện hành: `app/main.swift:1363` trên main. Trên `feat/cap-nhat-github` dòng này ở khoảng :1429, và AC-406 chèn `env["JIG_SO"] = SO_APP` ngay dòng sau. Sửa trước khi gộp thì chắc chắn xung đột. Thứ tự ở PRD là đúng, nhưng §7 cần nói rõ nhánh này phải rebase lên gốc **đã có Check for Updates** (perf sau khi gộp feat/cap-nhat-github), không chỉ PR #16.
- Bẫy cần ghi vào AC: Swift không mở rộng `~` và Python cũng không. Nếu ghi nguyên chữ `"~/Library/Caches/Jig/pyc"` thì Python coi đó là đường tương đối với cwd, và có thể ghi pyc vào chỗ lạ. Phải dựng đường bằng `NSHomeDirectory() + "/Library/Caches/Jig/pyc"`. Ngoài ra phải **bỏ** `PYTHONDONTWRITEBYTECODE`: để cả hai thì Python không ghi pyc, AC không có tác dụng.
- Đo lại trên .203 (`jenkins_cfm.py --help`, bản sao sạch): lần đầu có PREFIX mất 1,10 s vì biên dịch cả stdlib vào thư mục prefix (Python chỉ tìm pyc trong prefix, bỏ qua `__pycache__` sẵn có của stdlib). Các lần sau mất 0,087 s. Thư mục nguồn có 0 `.pyc`, prefix có 158 `.pyc`. Như vậy lần mở đầu tiên sau khi cài **chậm hơn** khoảng 1 s, từ lần sau mới nhanh. Cần ghi điều này vào PRD. Số 0,32 → 0,08 s của XÉT gốc là lệnh đọc thật, nhiều import hơn `--help`.
- Đề xuất sửa falsifier:
  > (a) Tĩnh, trên .203, `tests/bat_bien.py` ac501: `app/main.swift` có `PYTHONPYCACHEPREFIX` dựng từ `NSHomeDirectory()` (hoặc `homeDirectoryForCurrentUser`), không có chuỗi `"~/`, không còn `PYTHONDONTWRITEBYTECODE`.
  > (b) Mac: mở app hai lần, mỗi lần có một lần đọc Jenkins. Sai nếu bundle có `.pyc` hay `__pycache__`, hoặc `codesign --verify --deep` hỏng, hoặc `~/Library/Caches/Jig/pyc/…/Resources/cau/` không có `.pyc` của `devops_cau`/`jenkins_cfm`.
  > Số giây lần 1/lần 2 ghi vào `do.md`, không dùng làm cổng: đo thời gian trên Mac dễ chập chờn.
- Nếu (b) cần e2e mới thì đặt tên `tests/e2e_*.sh` và nhắc `AC-501`, để `sj_dau.e2e_cua` tìm thấy.
- Bằng chứng e2e: `app/main.swift` nằm trong `LOI`. Đổi tệp này là mọi màn mất e2e, nên làm một commit riêng, đi đầu đợt e2e.
- Hệ quả phụ, báo jig-svc-ssh biết, không cần đổi: biến môi trường của cầu đi tiếp vào tmux và shell cục bộ do cầu mở. Hiện người dùng gõ `python` trong terminal Jig đang thừa hưởng `PYTHONDONTWRITEBYTECODE=1`. Sau AC này sẽ thừa hưởng prefix, tức pyc của dự án họ ghi vào `~/Library/Caches/Jig/pyc` thay vì `__pycache__`. Không hại gì. `midnight._ask_version` (`man/setup/cau/midnight.py:467`) chạy với env sạch nên không bị ảnh hưởng.
- Rủi ro pyc cũ: Python so mtime và cỡ của tệp nguồn. Sparkle thay cả bundle, và mtime theo lần checkout hoặc dựng, nên rủi ro rất thấp. Không cần thư mục riêng cho từng bản.
- `pham-vi.md`: không cần khai, vì chỉ sửa Swift.

## D-113 / Q1-5 (giữ TLS)
Đồng ý tách thành PRD riêng. Tiến trình con mới cho mỗi lệnh (`cau/runner.py:35`, `:91`) là nguyên nhân không giữ được kết nối. Sửa đúng thì phải đổi `runner` (lõi) sang tiến trình làm việc sống lâu hoặc gọi trong tiến trình, và chạm client của Jenkins, GitLab, Argo, tức cỡ L và nhiều chủ. Con số 0,4–0,5 s mỗi lần bắt tay TLS mới ở mức nhớ lại, chưa đo trên Mac qua VPN. Nên đo trên Mac trước khi viết PRD đó. Sau khi có AC-501, phần biên dịch không còn che số đo TLS.

## Lead cần sửa trong PRD
1. AC-500: falsifier 500 ms, ghi rõ route, test thuộc `tests/LOI`. §7 bỏ ý «AC-500 làm mất e2e mọi màn».
2. AC-501: dựng đường từ `NSHomeDirectory()` và bỏ `PYTHONDONTWRITEBYTECODE`. Ghi lần mở đầu sau khi cài chậm thêm khoảng 1 s. Thay falsifier (b) thời gian bằng (b) cấu trúc như trên. §7: rebase lên gốc có Check for Updates.
