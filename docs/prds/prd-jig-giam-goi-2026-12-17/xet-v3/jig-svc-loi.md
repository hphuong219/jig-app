# XÉT PRD v3 — jig-svc-loi (lõi cầu và app Mac)

Đọc `prd.md` v3 (caded02, nhánh release/2.4.4) và mã cùng nhánh, ngày 2026-12-17. Chỉ đọc, không sửa mã, không sửa `prd.md`.
Phần soát: §4.0 (AC-712, AC-713), §4.7 AC-501, §4.8 AC-711, D-129, D-130, D-131, §5.1, §5.2, B-14, Q1-1, Q1-9.

Tổng: **CHẶN 2 · NÊN SỬA 9 · NHỎ 8.**

## 1. Đối chiếu tệp:dòng

| Chỗ PRD | Mã thật | Kết quả |
|---|---|---|
| `cau/runner.py:539-660` | `_flights` ở :539, `single_flight` :543, `memo` :583, `_refresh` :604, `_settle` :634, `drop_memory` :649-653, `delete_buffer` :656-659 | Đúng |
| `:656` delete_buffer | :656 | Đúng |
| `:650` drop_memory | :650 (`@owner.on_change` ở :649) | Đúng |
| `:643` pop ở `_settle` khi lỗi | **:642** (`memory.pop`); :643 là `return {**value, …}` | Lệch 1 dòng (N-1) |
| `:621` pop ở `_refresh` | **:620** (`memory.pop`); :621 là `return` | Lệch 1 dòng (N-1) |
| `app/main.swift:1560` (AC-501) | :1560 `env["PYTHONDONTWRITEBYTECODE"] = "1"` | Đúng |
| D-131 bảng sha `bo-skill/README.md`, `tests/bo_skill.py` | `tests/bo_skill.py` đọc bảng sha256 và so từng tệp | Đúng; nhưng thiếu `bo-skill/argo` (N-6) |

## 2. Falsifier có đỏ trên mã hiện tại không

Đã chạy thử trên .203 (script tạm, gọi thẳng `cau.runner`, không đụng repo):

| Falsifier AC-712 | Mã hiện tại | Ghi chú |
|---|---|---|
| Lượt đọc chậm 1 s bắt đầu trước `delete_buffer`, về sau, lần đọc kế nhận bản cũ | **ĐỎ** (đệm cuối = `OLD`) | Đúng là phải đỏ |
| `new=True` sau `delete_buffer` gộp vào lượt cũ | **ĐỎ** (nhận `OLD`, chỉ 1 lời gọi) | Đúng là phải đỏ |
| Hai request cùng thế hệ, cùng khoá, cùng lúc ra 2 lượt | Xanh (đang gộp) | Là chốt chống lùi, xanh là đúng. `tests/tac_vu.py` mục 6 đã có ca 3 request `new=True` cùng khoá |
| Lượt nền `cu_toi_da` ghi đè sau khi bỏ đệm | **ĐỎ** (theo mã: `_refresh` → `_settle` ghi không điều kiện) | Đúng |
| Pop thẳng `runner.memory` (kiểu `drop_details`) rồi lượt đang bay ghi lại | **ĐỎ**, và **PRD không có falsifier này** | Xem C-1 |

AC-713: chưa có test, nên falsifier «thêm `ex.submit` trần mà test không đỏ» hiện đỏ (test chưa có). Phần «đỏ oan» xem NS-3.

## 3. Phát hiện

### CHẶN

**C-1. AC-712 chưa đủ L-1: có những đường bỏ đệm không đi qua `delete_buffer`, và chính chúng nằm trên đường AC-697 dựa vào.**
- `nguon/gitlab/client.py:99-103` `drop_details()` pop thẳng `runner.memory` theo tiền tố khoá ngăn kéo (`mr-xem…`). `drop_pages()` (:106-111) gọi nó. AC-697 thay `delete_buffer("mr")` bằng `gl.drop_pages()` (PRD dòng 232), và falsifier F2 «mở ngăn kéo Git trong 60 s vẫn thấy MR mở» đi đúng qua khoá ngăn kéo này. Lượt đọc ngăn kéo đang bay vẫn ghi lại bản cũ. Đã chạy thử: đỏ.
- `runner.memory.clear()` ở 6 chỗ của Setup: `man/setup/cau/setup.py:43, :100`, `man/setup/cau/midnight.py:387, :476, :648, :656` (lưu token, quên token, đổi tổ chức). Lượt đọc đang bay bằng token cũ ghi lại sau khi xoá.
- Bỏ theo tiền tố hay `every=True` và `drop_memory` chỉ duyệt khoá **đang có trong `memory`**. Khoá lạnh đang có lượt đọc (có trong `_flights`, chưa có trong `memory`) không được tăng thế hệ. E-L1 viết «mọi khoá bị bỏ» nên sẽ bỏ sót đúng khoá này.
- **Đề nghị sửa PRD:**
  - AC-712 Việc 1 thêm: «mọi đường xoá khỏi `runner.memory`, kể cả pop hay clear thẳng từ ngoài lõi (`nguon/gitlab/client.py:102-103`, 6 chỗ `memory.clear()` ở `man/setup/cau/`)».
  - Cách làm trong phần lõi, không cần chủ khác: đổi `runner.memory` thành lớp con `dict` mà `pop`, `__delitem__`, `clear`, `popitem` tự tăng thế hệ; `clear` tăng một thế hệ chung. Nếu Authority muốn API tường minh (`runner.drop_prefix`, `runner.drop_all`) thì Git và Setup phải đổi chỗ gọi, và cỡ thành M, nhiều chủ.
  - Thêm E-L4: «xoá theo tiền tố, `every`, `clear` phủ cả khoá đang có lượt đọc mà chưa có mục đệm».
  - Thêm falsifier: «`gl.drop_details()` (hoặc `memory.clear()`) chen giữa một lượt đọc chậm, mà lần đọc kế nhận bản của lượt chậm».

**C-2. AC-713 viết như hiện tại sẽ đỏ oan hơn 20 chỗ mã đang chạy, và D-129 tự mâu thuẫn.**
- D-129 ý 1 viết «không dùng `ThreadPoolExecutor`». Nhưng `runner.submit(ex, …)` và `runner.pmap(ex, …)` (`cau/runner.py:147-154`) **cần** một `ThreadPoolExecutor` do bên gọi tạo. Test tìm `ThreadPoolExecutor(` sẽ đỏ cả ở mã viết đúng luật.
- Các chỗ khớp mẫu trên mã hiện tại (chỉ tính phần chạy trong cầu):
  - lõi `cau/main.py:38, :40` (`threading.Thread` lúc khởi động, không có request);
  - `nguon/jenkins/client.py:251, :376` (`Thread(target=contextvars.Context().run)`: cố ý ngữ cảnh rỗng, tương đương `task("")`);
  - `nguon/aws/sso.py:214`;
  - SSH: 10 chỗ `threading.Thread` (`man/ssh/cau/events.py:91`, `pty.py:306`, `sessions.py:69,71,131`, `mac_tmux.py:124,280`, `workspace.py:203`, `__init__.py:177,178`), cộng `preview.py:51-52` (pool và `.map` trần);
  - Setup `man/setup/cau/midnight.py:332-333` (tự `copy_context` từng việc, đúng ý nghĩa) và `:547-548` (`ex.map` trần trong luồng nền của cả Mac);
  - Waiting `man/cho/cau/waiting.py:28, 93, 122, 142-143`, `board.py:115-116` (`submit(contextvars.copy_context().run, …)`, đúng ý nghĩa).
- «`nguon/*/` (phần chạy trong cầu)» không định nghĩa được bằng grep. `nguon/gitlab/gl_cmd.py`, `nguon/jenkins/quyen_doc.py` (nạp trong `jenkins_cfm.py:967`), `nguon/aws/sm_boto.py`, `nguon/jenkins/wf_cfm.py` chạy trong **tiến trình con**: theo E-0.3 chúng không cần `copy_context`, nhưng sẽ khớp mẫu (khoảng 15 chỗ).
- **Đề nghị sửa PRD:**
  - D-129 ý 1 viết lại: «`.submit`/`.map` của pool và `threading.Thread` trong cầu phải đi qua `runner.submit`, `runner.pmap` hay `owner.spawn`. Tạo `ThreadPoolExecutor` thì được.»
  - AC-713 dùng `ast`, không dùng grep: bắt lời gọi `X.submit(`/`X.map(` mà X không phải `runner`, và `threading.Thread(` ngoài `cau/owner.py`. Chấp nhận hai mẫu tương đương là `submit(contextvars.copy_context().run, …)` và `Thread(target=contextvars.Context().run, …)`.
  - Ghi rõ danh sách tệp tiến trình con của `nguon/` được loại trừ: `gl_cmd.py`, `quyen_doc.py`, `sm_boto.py`, `wf_cfm.py`.
  - Danh sách miễn trừ lúc khởi tạo phải gồm mọi chỗ ở trên, mỗi chỗ ghi lý do. Ghi rõ luật áp cho mã mới, mã cũ được giữ.
  - Falsifier thêm: «test đỏ trên mã của release/2.4.4 trước khi có AC nào khác».

### NÊN SỬA

**NS-1. Tăng thế hệ phải nằm trong cùng khoá với lần kiểm của `_settle`.**
`_settle` kiểm rồi ghi trong `du_an.guard` (`runner.py:636-645`). `delete_buffer` hiện không giữ khoá nào (:656-659). Nếu tăng thế hệ ngoài `du_an.guard`, vẫn còn cửa sổ «kiểm xong, rồi bỏ đệm, rồi ghi». Falsifier đọc chậm 1 s không bắt được cửa sổ này. Thêm E-L5: «tăng thế hệ và pop dưới `du_an.guard`; `_settle` so thế hệ trong cùng khối với lúc ghi».

**NS-2. E-0.12 (§5.8) thiếu bên dùng chung của `runner` khi AC-712 đổi.**
- `man/argo/cau/argo.py:481` gọi thẳng `runner.single_flight(k, version, func)`. Phải giữ chữ ký, thế hệ lấy bên trong.
- `man/secret/tests/sm_midnight.py:917` đọc `runner._refreshing` và `f[0] == kh for f in runner._flights`. Khoá của lượt phải giữ khoá đệm ở vị trí 0, kể cả khi thêm thế hệ vào tuple. `tests/tac_vu.py:225` đọc `runner._refreshing`.
- `man/argo/cau/argo_log.py:56-72` và `argo.py:69-86` đọc, ghi thẳng `runner.memory` (khoá `argo-tv` ghi ở :81). Lớp con `dict` của C-1 phải giữ nguyên `get` và `__setitem__`.
- Thêm vào §5.8: «AC-712: chạy lại `tests/tac_vu.py`, `man/secret/tests/sm_midnight.py`, `man/argo/tests/*` (dùng `delete_buffer`), `tests/argo_why.py`, `tests/argo_sync.py`».

**NS-3. D-129 ý 2 («không ghi thẳng `runner.memory`») trái mã đang chạy, và AC-713 không kiểm ý này.**
Chỗ đang vi phạm: `nguon/gitlab/client.py:102-103`, 6 chỗ `clear` ở Setup, `man/argo/cau/argo.py:81`. Đề nghị: hoặc ghi rõ đây là luật cho mã mới và liệt kê chỗ cũ được giữ, hoặc AC-713 thêm kiểm `runner.memory[`… `=`, `.pop(`, `.clear(` ngoài `cau/runner.py` kèm danh sách miễn trừ. Nếu làm theo C-1 bằng lớp con `dict` thì pop và clear từ ngoài trở nên an toàn, chỉ còn phải kiểm phép ghi.

**NS-4. AC-711 «cách khai test» thiếu hai luật đang làm đỏ cổng.**
- Test chạy trong check mà không có tên ở `man/<màn>/tests/TESTS`, `nguon/<nguồn>/TESTS` hay `tests/LOI` thì `tests/ranh_gioi.py` đỏ (mục 6, `ranh_gioi.py:285-314`). Như vậy test mới ở `tests/` phải có **cả** đích `kt/tests/…` trong Makefile **và** một dòng ở `tests/LOI` (hoặc TESTS của màn). PRD chỉ ghi vế đầu, lại ghi «`tests/LOI` không tự chạy», dễ hiểu thành «không cần khai ở đó».
- `KT_MAN` (`Makefile:17`) chỉ lấy dòng `^man/…\.py` của `man/*/tests/TESTS`. Tệp `tests/x.py` khai ở TESTS của màn **không** chạy nếu không có đích `kt/tests/` riêng. Điều này đụng thẳng các tệp mồ côi của Q1-7 giao cho chủ màn.
- Sửa PRD: «Test ở `man/<màn>/tests/` thì khai ở TESTS của màn, là đủ. Test ở `tests/` thì cần đích `kt/tests/<tệp>.py:` cộng dòng tab `python3 tests/<tệp>.py` trong Makefile, **và** tên ở `tests/LOI` hay TESTS của màn chủ. Bỏ test khỏi check thì bỏ cả dòng ở `BAN_TUAN_TU` (`tests/check_song.py`).»

**NS-5. Falsifier AC-711 «một test mới không chạy trong make check» chưa có cơ chế bắt.**
`ranh_gioi` mục 6 chỉ bắt chiều ngược lại: chạy mà không khai. Không có gì bắt «đã khai ở `tests/LOI` mà không có đích `kt/`». Đề nghị: falsifier thành kiểm máy, ví dụ `tests/check_song.py` (mồ côi) hay `ranh_gioi` thêm «mọi tệp test có nhắc AC-690..714 đều có đích trong `kiem-song`». Nếu không thì ghi rõ đây là việc soát tay của lead.

**NS-6. E-0.15 (hết fd) không có chủ sửa và không có ngưỡng.**
- Cầu mở từ launchd có soft limit fd mặc định 256. Mã không có `setrlimit` ở đâu.
- `classify` không có kiểu riêng cho EMFILE, nên trang thấy «unexpected error». Như vậy chính là lỗi im mà E-0.15 cấm.
- AC-711 chỉ đo.
- Đề nghị:
  - AC-711 ghi ngưỡng, ví dụ đỉnh fd < 128, tức một nửa trần;
  - vượt ngưỡng thì mở AC lõi cỡ S: `cau/main.py` nâng `RLIMIT_NOFILE` soft lên hard (tối đa 4096), cộng `classify` nhận `EMFILE` với câu riêng.
  - Cả hai tệp là của jig-svc-loi.

**NS-7. D-124 cần nói rõ: test thời gian không làm cổng trong `make check` song song.**
- Từ AC-687, `make check` chạy `-j$(CHECK_J)`, mặc định 6 trên .203 dùng chung (`thu.md`). Tiến trình con Python khởi động chậm dần theo tải.
- Ngưỡng thời gian tuyệt đối với dịch vụ giả trễ 0,15 s sẽ đỏ chập chờn khi chạy song song, như `node --test` và `do.py` đã từng.
- Thêm vào D-124: «trong `make check` chỉ cổng bằng số lời gọi, số vòng hay t0 tương đối. Thời gian tuyệt đối chỉ đo ở `make do-…` hoặc `CHECK_J=1`.»

**NS-8. AC-712 thêm biến module ở `cau/runner.py` thì `tests/pham_vi.py` đỏ, mà PRD không nhắc.**
- Thêm biến module viết thường ở `cau/*.py` (ví dụ `_the_he: dict`) mà thiếu dòng ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` thì `pham_vi.py` đỏ. Hằng VIẾT HOA mà bị sửa thì đỏ kiểu SUA_HANG.
- `pham-vi.md` và `tests/pham_vi.py` ngoài phần của tôi. Q1-7 đã có hai chủ (Jenkins ở AC-690, Secrets ở AC-699) cùng sửa `pham_vi.py`.
- Đề nghị: AC-712 ghi «thêm dòng `runner._…` ở `pham-vi.md` cùng commit», và lead chốt thứ tự: AC-712 đi trước 690 và 699.

**NS-9. AC-712 và AC-713 chưa có tệp test và chủ của tệp.**
- `tests/tac_vu.py` là MỒ CÔI (`chu.py ai`), không nằm trong danh sách Q1-7.
- Đề nghị:
  - AC-712: tệp mới `tests/dem_the_he.py`, hoặc giao `tests/tac_vu.py` cho jig-svc-loi;
  - AC-713: tệp mới riêng, chạy nhanh. **Không** gắn vào `man/ssh/tests/ssh_gitlab_login.py`, nơi có mẫu `clean_env` nhưng là test găng ~200 s;
  - cả hai khai theo NS-4.

### NHỎ

- **N-1.** Số dòng `:643` → `:642`, `:621` → `:620`.
- **N-2.** E-L3: người chờ đọc lại sau Cancel của lượt dẫn (`continue` ở `runner.py:565-567`) phải lấy thế hệ **hiện tại** khi mở lượt mới, không dùng thế hệ cũ, kẻo mở lại một lượt «thế hệ cũ» mà người khác không gộp được. Thêm một ý vào E-L3.
- **N-3.** Lượt làm mới nền (`_refresh.go`, `:612-623`) lấy `du_an.state()` lúc luồng chạy. Thế hệ cũng phải lấy lúc **`memo` quyết định làm mới** (cùng chỗ với `at`), hoặc ghi rõ là lấy lúc `go()` bắt đầu. Cả hai đều đúng, miễn là trước `func()`. Ghi một câu trong Việc 3.
- **N-4.** AC-501: `PYTHONPYCACHEPREFIX` (và `PYTHONDONTWRITEBYTECODE` hiện nay) đi theo `os.environ` vào shell của terminal Jig (`man/ssh/cau/pty.py:207`). Sau AC-501, Python người dùng chạy trong terminal Jig sẽ ghi pyc vào thư mục cache của Jig. Ghi vào §6 như ghi chú, hoặc ra lệnh cho SSH gỡ hai biến này khỏi env của terminal (chủ SSH).
- **N-5.** AC-501: đường `~/Library/Caches/Jig/pyc` dùng chung cho Jig và `jig-fork.app`. Hai app không đè nhau, vì prefix chép theo đường nguồn tuyệt đối. Nhưng nó trái lệ «fork tách dữ liệu» (bundle id `vn.jig.fork`, App Support/Logs riêng). Đề nghị đặt theo tên app: `Caches/<CFBundleName>/pyc`.
- **N-6.** D-131 chỉ kể `bo-skill/jenkins`, `bo-skill/aws-sm`. `bo-skill/argo` cũng nằm trong bảng sha và `tests/bo_skill.py`, nên thêm vào danh sách.
- **N-7.** AC-501 và AC-712 đều làm mất e2e của mọi màn: `main.swift` và `cau/runner.py` đều là lõi. Nên gộp hai AC vào **cùng một** đợt e2e Mac đầu tiên, để mỗi màn chỉ chạy lại e2e một lần. Falsifier tĩnh của AC-501 nên là test `.py` (ví dụ một khối trong `tests/bat_bien.py`), không phải `.swift`: `bo_do` có thể chưa nhận `.swift` (việc treo AC-634). Chú thích trong `main.swift` tránh chữ `bat_bien` khoá.
- **N-8.** B-14 có thể thêm: «trong một lượt chuyển thế hệ, số tiến trình con của một khoá có thể gấp đôi một lúc». Việc này không đụng trần D-126, vì D-126 tính theo pool chứ không theo khoá.

## 4. Đối chiếu với trí nhớ jig-svc-loi

| Nguồn | Điều đã ghi | PRD v3 nói gì | Đã xử lý chưa | Đề nghị |
|---|---|---|---|---|
| `bay.md:40` | `delete_buffer` chỉ pop; lượt đang bay, kể cả nền `cu_toi_da`, ghi lại bản cũ; chưa có thế hệ | AC-712 Việc 1-3 | Một phần | C-1: phủ thêm pop/clear thẳng và khoá lạnh đang bay |
| `bay.md:41` | Pool trong cầu phải qua `runner.submit`/`pmap`; `threading.local` không theo sang luồng con; `with ThreadPoolExecutor` chờ hết | D-129 ý 1, 3, 5 | Có | C-2: sửa câu «không dùng ThreadPoolExecutor» |
| `hop-dong.md:12` | `owner.spawn` của jig-svc-vo; spawn mang id tác vụ nên luồng nền dùng chung bọc `task("")` | D-129 ý 4; §7 không còn ghi spawn là của lõi | Có | — |
| `hop-dong.md:9`, `MEMORY.md:39` | Waiting dùng khoá `"mr"`, Git dùng `"mr-<state>"`: đọc hai lần | AC-697 dùng `drop_pages` (bỏ cả hai); §8 ghi Git ghi không báo Waiting | Có | — |
| `quyet-dinh.md:12`, `MEMORY.md:40` | `cu_toi_da` chỉ bật ở `mr_page`; khoá `"mr"` không bật; mở rộng cần Authority | AC-712 «lượt nền `cu_toi_da` theo cùng luật» | Trí nhớ **cũ**: mã nay còn bật ở `sm-ds:<profile>` 600 s (`man/secret/cau/midnight.py:276`, AC-451) | PRD đúng vì viết chung. §5.8 nên nêu `sm_midnight.py:917` là bên dùng (NS-2). Đã sửa trí nhớ |
| `bay.md:13`, `MEMORY.md:86` [AC-687, AC-500] | Test mới cần đích `kt/tests/` cộng dòng tab `python3`; bỏ test thì bỏ cả `BAN_TUAN_TU`; `tests/LOI` chỉ `chay_test.py --doi` đọc | AC-711 có vế `kt/` và «LOI không tự chạy» | Một phần | NS-4 |
| `bay.md:14` [AC-349] | `ranh_gioi.py` đỏ nếu test trong check không có ở TESTS hay `tests/LOI` | Không nhắc | Chưa | NS-4 |
| `MEMORY.md:89` [AC-193] | Vòng TESTS chỉ lấy `^man/…\.py`; tệp `tests/*` khai ở TESTS màn phải có dòng riêng | Không nhắc; Q1-7 giao tệp `tests/*` mồ côi cho màn | Chưa | NS-4 |
| `thu.md:13`, `MEMORY.md:87` [AC-687] | check `-j6` trên .203; `ssh_gitlab_login` 200 s là găng; `node --test`, `do.py` chập chờn | D-124 cho ngưỡng thời gian «khi đủ xa» | Chưa đủ | NS-7; NS-9 (đừng gắn AC-713 vào test găng) |
| `bay.md:12`, `MEMORY.md:37,75` [AC-348] | Biến module mới ở `cau/*.py` cần dòng `pham-vi.md`; HẰNG bị sửa thì đỏ SUA_HANG | Không nhắc | Chưa | NS-8 |
| `MEMORY.md:74` (XÉT v2 §2) | launchd soft limit 256, không `setrlimit`, EMFILE thành «unexpected error» | E-0.15 «đo ở AC-711, EMFILE không được im» | Một phần (không chủ sửa, không ngưỡng) | NS-6 |
| `MEMORY.md:64` (AC-500) | `request_queue_size = 128` ở `cau/main.py:45` | Không đụng | Đúng, mã vẫn còn | — |
| `bay.md:32`, `MEMORY.md:58` | `fa-devops-console.err` bị cắt trắng mỗi lần mở app | D-129 ý 4: luồng nền tự bắt lỗi, ghi `activity.log_event` | Có | — |
| `bay.md:17-18` [AC-634, AC-637] | `bat_bien` khoá chữ trong `main.swift`; chú thích tránh chữ bị khoá | AC-501 sửa `main.swift:1560` | Không nhắc | N-7 |
| `MEMORY.md:27` [AC-634] | `bo_do.TEP_DO` có thể chưa nhận `.swift`, nên P-FIT-J-DO đỏ | AC-501 falsifier «test tĩnh» (12-10) | Không nhắc | N-7: test tĩnh viết `.py` |
| `fork.md:7` [AC-464] | Fork tách mọi dữ liệu theo tên `jig-fork` | AC-501 prefix `Caches/Jig/pyc` cố định | Chưa | N-5 |
| `quyet-dinh.md:8` [AC-626] | Bản phát hành ký chứng chỉ tự ký | AC-501: pyc ra ngoài bundle nên chữ ký không vỡ; e2e `codesign --verify` | Có | — |
| `hop-dong.md:10` | `jenkins.py` mở TLS mỗi lời gọi | §8.1 đo trước | Có | — |
| XÉT v2 L-8 (`xet-prd/jig-svc-loi.md:68-71`) | Trần kết nối WebKit ~6, SSE giữ 1 | E-0.13 | Có | — |
| XÉT v2 1d (`xet-prd/jig-svc-loi.md:56-58`) | `pmap` ném lỗi đầu; `SystemExit` làm chết luồng request | D-129 ý 6, D-130, E-0.2 | Có | — |

Không thấy điều nào trong PRD v3 trái quyết định Authority đã ghi (ký, feed, kiểm nền, khoá Sparkle, cấm đọc Keychain). FR-226 đổi nghĩa đã có B-14. AC-500 không bị đụng. AC-687 bị đụng ở cách khai test (NS-4, NS-5, NS-7).

## 5. Cần chủ khác (nếu theo đề nghị)
- **jig-lead:** sửa PRD theo C-1, C-2, NS-1..NS-9. Chốt tệp test và chủ của nó cho AC-712, AC-713 (NS-9). Chốt thứ tự AC-712 trước 690 và 699 vì cùng đụng `pham_vi.py` và `pham-vi.md` (NS-8).
- **jig-svc-git, jig-svc-setup:** không phải đổi gì nếu C-1 làm bằng lớp con `dict` trong `cau/runner.py`. Phải đổi chỗ gọi nếu Authority chọn API tường minh.
- **jig-svc-ssh:** gỡ `PYTHON*` khỏi env terminal, chỉ khi Authority muốn (N-4).
- **Stack:** không cần thêm gì. Chỉ dùng `threading`, `contextvars`, `ast`, `resource` của stdlib.
