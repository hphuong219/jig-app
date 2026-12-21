# XÉT PRD prd-jig-giam-goi-2026-12-17 — jig-svc-loi (lõi cầu)

Đọc mã nhánh release/2.4.4 (HEAD 02c6c6e), ngày 2026-12-17. Chỉ đọc, chưa sửa gì.

## Kết luận ngắn
- Không AC nào **bắt buộc** sửa `cau/runner.py` hay `cau/server.py`. Có hai chỗ PRD mô tả sai cơ chế: AC-700 (không có «lấy kết quả từ đệm») và B-6/AC-703 (lỗi xuất hiện nay không hiện ở đâu cả). Cả hai sửa được trong phần của màn hoặc của Setup.
- Một lỗ hổng thật ở lõi mà PRD dựa vào: **bỏ đệm sau ghi không chặn lượt đọc đang chạy** (L-1). Nó làm falsifier của AC-697 và E-0.10 có thể đỏ chập chờn. Hai cách xử lý: (a) chấp nhận và ghi rõ, hoặc (b) thêm một AC lõi cỡ S.
- `owner.spawn` nằm ở `cau/owner.py`, **chủ là jig-svc-vo**, không phải lõi (`.shield/chu.toml:40`). Bảng §7 cần sửa dòng «Lõi … owner.spawn».

## 1. Hàm lõi các AC định dùng

### 1a. AC-703: `owner.spawn` cho xuất DevOps
- `owner.spawn` (`cau/owner.py:42-49`) chạy trong bản chép ngữ cảnh, gọi `du_an.pin()` và trả `Thread`. Dùng được mà không sửa lõi.
- **Không có chống chạy chồng.** spawn không khoá gì. E-S8 phải do bên gọi lo. Hiện nay xuất được tuần tự hoá **ngầm**: cả ba chỗ gọi đều nằm trong `sm_lock` (`man/secret/cau/midnight.py:411`, `man/secret/cau/sm.py:589`, `:650`; khoá ở `sm.py:50`, nhả trong `finally`). Chuyển ra nền là mất lớp tuần tự đó.
  - Đề xuất: đặt khoá riêng kèm cờ «bẩn» trong `cau/export.py`. Lượt đang chạy xong thì chạy lại đúng một lần. Tệp này của **jig-svc-setup** (`chu.toml:52`).
  - **Không** dùng `sm_lock` ở luồng nền. Nếu dùng, Fetch hay Save kế tiếp sẽ báo «Secrets busy» trong lúc xuất: đây là đổi hành vi mới.
- **spawn mang theo id tác vụ của request** (`runner._task`, `cau/runner.py:48`). Nếu sau này xuất chạy qua `runner.child_run`, Cancel của request Fetch sẽ giết luôn lượt xuất. Request đã huỷ thì con trả 130 và không chạy. Luồng nền phải bọc `with runner.task(""):`, như `_refresh` làm (`cau/runner.py:613`). Hiện `run_export` gọi thẳng `subprocess.run` (`cau/export.py:26`) nên chưa dính.
- **Sửa sự thật ở B-6.** Cả ba chỗ gọi đều **bỏ** giá trị trả về của `run_export()` (`midnight.py:411`, `sm.py:589`, `sm.py:650`). Chỉ `setup_export` đọc giá trị đó (`cau/export.py:44`).
  - Cột «Trước» của B-6 («lỗi xuất hiện ngay trong kết quả») là sai: hiện nay lỗi xuất **không hiện ở đâu cả**.
  - Falsifier «xuất lỗi mà người dùng không thấy» là **yêu cầu mới**, không phải giữ hành vi cũ.
  - Không có ở PRD: chỗ gọi là Fetch, Add missing, Save. Push **không** gọi xuất.
- Ngoại lệ trong luồng spawn chỉ ra `threading.excepthook`, tức stderr của `fa-devops-console.err`. Tệp này bị cắt trắng mỗi lần mở app. Như vậy là «chết im lặng» (E-0.2). Hàm chạy nền phải tự bắt lỗi và ghi `activity.log_event`.

### 1b. AC-700: `sm_ds.check_later` cộng `permissions(wait)`
Cả hai hàm ở `nguon/aws/sm_ds.py`, không thuộc lõi. Ghép như PRD tả thì **không đạt** «lấy kết quả từ đệm»:
- `check_later` (`sm_ds.py:139-152`) bỏ Thread mà spawn trả về. Nó cũng không ghi gì để người khác chờ được.
- `permissions` (`sm_ds.py:107-118`) chỉ `peek` (`:98-104`). Lượt nền chưa xong thì peek trả None, và permissions chạy thêm **một `quyen` thứ hai song song**. Kết quả là gọi trùng, còn thời gian vẫn bằng max(dry-run, quyen) cộng quyen khi dry-run nhanh hơn quyen.
- `check_later` thoát im nếu profile đang có lượt nền (`:142-143`). Lượt đó có thể do poll `/sm/ds` mở với **tập ARN khác**. Khi ấy `peek` thiếu ARN (`:102`) và lại chạy lượt mới.
- Cách sửa không cần lõi, cỡ S: `permissions(wait)` chờ lượt nền đang chạy của profile (một `Event` hay `Thread.join(han)` theo profile, giữ trong `_quyen_chay`), rồi mới `peek`. Một cách khác: gộp bằng `runner.single_flight(("quyen", profile, role, arns), …)`. Hàm này công khai, dùng được từ màn.
- Thêm vào falsifier: «dry-run 0,2 s, quyen 1 s mà có hai tiến trình `quyen`».

### 1c. `runner.memo` gọi từ nhiều luồng trong cùng request (E-0.5)
- **Cùng khoá, nhiều luồng:** single-flight đúng.
  - `_flights` được bảo vệ bằng `_flights_lock` (`cau/runner.py:539-580`). Chỉ một luồng chạy `func`, các luồng khác chờ `done`.
  - Mỗi luồng tự `_settle` trong `du_an.guard` (`:634-646`). Lỗi không vào đệm, ngoại lệ được ném lại cho mọi người chờ (`:568-569`).
  - Người chờ có id tác vụ thì kiểm Cancel mỗi 0,1 s (`:560-563`).
- **Điều kiện bắt buộc:** luồng con phải tạo bằng `runner.submit` hay `runner.pmap` (`:147-154`).
  - `ThreadPoolExecutor.submit` thường **không mang contextvars**.
  - Hệ quả: `counter_lock()` (`:526-527`) lấy `du_an.code()` của Project **đang chọn**, không lấy Project của request. Khoá đệm thành khoá của Project khác, và `du_an.state()` ở `_settle` cũng sai Project. Đây chính là lỗi rò Project mà E-0.3 muốn chặn.
- **Bẫy deadlock (thiếu ở PRD):**
  - `single_flight` chờ **không giới hạn** khi luồng chờ không có id tác vụ (`:558-559`).
  - Nếu `func` của `memo(k)` mở pool mà luồng con lại gọi `memo(k)` cùng khoá và cùng phiên bản, luồng con chờ chính lượt dẫn. Lượt dẫn lại chờ luồng con, nên treo vĩnh viễn. Cũng treo như vậy với chu trình chéo A→B, B→A.
  - Không được chờ kết quả pool khi đang giữ `du_an.guard` (RLock theo luồng, `du_an.py:75`), `runner._flights_lock`, `sm_lock` hay `sm_ds._quyen_khoa`.
- **Hàm nội bộ, màn không gọi:** `_settle`, `_refresh`, `_flights`, `_refreshing`, `_task`, `_live`, `_huy`, `_tasks_lock`, `_register`, `_unregister`, `_hold`, `_drop`, `_dead`, `_stop`, `_alive`.
  - `runner.memory` là dict công khai, nhưng ghi thẳng vào đó là bỏ qua kiểm Project và `read_ok`.
  - AC-709 (một lượt đọc cho mọi env của cụm) **không được** ghi thẳng `runner.memory` cho từng khoá env. Nên `memo` một khoá theo cụm (vd `argo-cum:<cụm>`), rồi tách bảng env từ đó.
- **Hàm công khai dùng được:** `memo`, `single_flight`, `submit`, `pmap`, `child_run`, `run`, `run_live`, `live`, `open_url`, `task`, `task_id`, `cancelled`, `watch`, `delete_buffer`, `counter_lock`, `classify`.

### 1d. ThreadPoolExecutor và contextvars, `du_an.scope` (E-0.3)
- **Không tự truyền.** Pool và `threading.Thread` của stdlib không chép ngữ cảnh, kể cả Python 3.14 bản có GIL. Phải dùng `runner.submit(ex, fn, …)` hay `runner.pmap(ex, fn, items)`. Mỗi việc nhận một bản chép ngữ cảnh (Project, id tác vụ). `tests/tac_vu.py:298-299` đã kiểm.
- **Không truyền được dù dùng `submit`:** trạng thái `threading.local`.
  - `codes.request` (`cau/codes.py:47`, server đặt ở `cau/server.py:132-136`) và `activity.memory_mark` (`cau/activity.py:19`) không đi theo.
  - `check_code` chạy trong luồng con sẽ không thấy «server đã kiểm mã» (`codes.py:110-113`) và kiểm lại.
  - Dòng `log_action` mất cờ `ma_nho`.
  - Quy tắc: kiểm mã và ghi nhật ký thao tác chỉ làm ở luồng của request.
- `pmap` ném ngoại lệ của phần tử **đầu tiên lỗi theo thứ tự** (`runner.py:154`) và vứt kết quả của các phần tử khác. Như vậy là trái E-0.2. Màn phải bọc `fn` để bắt lỗi từng phần tử.
  - Việc trong pool bắt cả `BaseException`, nên `SystemExit` và `KeyboardInterrupt` thành ngoại lệ của future và bị ném ở `result()`.
  - Nếu ném lên tới handler, `socketserver` chỉ bắt `Exception`. Với `SystemExit`, luồng request chết và trang nhận kết nối đóng, không có JSON.
- `with ThreadPoolExecutor(...)` khi thoát sẽ chờ **mọi** việc (`shutdown(wait=True)`). Một phần tử treo kéo cả request quá timeout cũ (E-0.7), dù `result(timeout=…)`.
  - Muốn giữ timeout thì gọi `ex.shutdown(wait=False, cancel_futures=True)`. Hàm có từ Python 3.9.
  - Mỗi phần tử vẫn phải có hạn riêng (`child_run` limit, `open_url` timeout), vì luồng không giết được.

## 2. Sức chịu song song của server
- **AC-500 đã vào:** `ThreadingHTTPServer.request_queue_size = 128` (`cau/main.py:45`).
  - Server mở một luồng daemon cho mỗi kết nối, không trần (`cau/main.py:17-24`).
  - Handler chạy HTTP/1.0: mỗi request một kết nối loopback, rồi đóng.
  - Đo ngày 2026-12-02: một request GitLab 3 s không chặn request khác, các request kia trả trong 2–3 ms.
- **Trần thật nằm ở trình duyệt, không ở cầu.** Mọi iframe dùng chung origin `127.0.0.1:8301`. WKWebView giới hạn số kết nối HTTP/1.x mỗi host, mặc định khoảng 6 (SUY, chưa đo trên Mac). `EventSource('/ssh/su-kien')` (`man/ssh/trang/js/su-kien.js:23`) giữ thường trực một suất sau khi màn SSH được mở; shell giữ iframe suốt phiên.
  - Hệ quả: song song **phía trang** chỉ còn khoảng 5 suất cho cả app. Gồm `/sm/ds` song song `/sm/profile` (AC-701b), đọc dòng Argo (AC-706, 707), và poll Jenkins 8 s.
  - Request vượt suất xếp hàng trong trình duyệt. Thời gian chờ đó không hiện trong log cầu.
  - AC-711 nên đo trên Mac khi mở 3–4 màn cùng lúc, không đo từng màn riêng.
- **Pool 6–8 luồng mỗi màn nhân với nhiều màn:** luồng Python rẻ (I/O, GIL nhả khi chờ). Phần lớn pool của PRD nằm **trong tiến trình con** (`jenkins_cfm`, `argo_token`, `sm_boto`, `gl_cmd`), không nằm trong cầu. Hai rủi ro cần đo:
  - **Giới hạn fd.**
    - App mở từ launchd thì soft limit mặc định là 256. Mã không có `setrlimit` (đã tìm khắp `*.py` và `*.swift`).
    - Mỗi `child_run` mở 3 ống, tức 6 fd lúc chạy. 4 màn × 6–8 con song song, cộng socket, SSE, tmux, log, có thể tới vài trăm fd.
    - Hết fd thì `OSError EMFILE`. `classify` không có kiểu riêng cho lỗi này, nên trang thấy «unexpected error».
  - **RAM và CPU khởi động.** Mỗi con Python khoảng 15–25 MB và 0,27 s CPU; con boto3 khoảng 60 MB. AC-701c (sts song song nhiều profile) là đường duy nhất trong PRD đẻ **nhiều con trong cầu cùng lúc** cho một request.

## 3. Edge case lõi PRD còn thiếu
- **L-1. Bỏ đệm sau ghi không chặn lượt đọc đang bay** (quan trọng nhất).
  - `delete_buffer` chỉ `memory.pop` (`cau/runner.py:656-659`). `drop_pages` gọi nó (`nguon/gitlab/client.py:106-111`).
  - Một lượt đọc bắt đầu **trước** lệnh ghi vẫn `_settle` ghi kết quả cũ vào đệm **sau** khi đã bỏ (`runner.py:644`). Kết quả cũ đó sống trọn TTL.
  - Lượt làm mới nền `cu_toi_da` (AC-349, `mr-<state>` 300 s) cũng thế.
  - `memo(new=True)` ngay sau ghi có thể **gộp** vào lượt đang bay đó (`:597`, single_flight).
  - Hệ quả: AC-697 («Merge ở Waiting xong mở ngăn kéo Git trong 60 s vẫn thấy MR mở»), AC-706 (dòng sau ghi) và E-0.10 có thể đỏ chập chờn.
  - Có hai lối:
    - (a) Ghi vào PRD như giới hạn đã biết. Cửa sổ lỗi bằng thời gian một lượt đọc, khoảng 1–4 s.
    - (b) Thêm AC lõi cỡ S. `delete_buffer` tăng số thế hệ theo khoá. `_settle` không ghi khi thế hệ đã đổi kể từ lúc lượt đọc bắt đầu. `single_flight` không cho request mới gộp vào lượt bắt đầu trước thế hệ hiện tại.
    - Test: `tests/tac_vu.py` hay một test mới ở `tests/LOI`, có ca đọc chậm xen giữa ghi và bỏ đệm.
- **L-2. Luồng con thiếu ngữ cảnh.** Cấm `ex.submit` hay `ex.map` trần trong mã cầu có đọc `du_an` hay `runner.memo`. Nên có kiểm tĩnh: grep `ThreadPoolExecutor` trong `cau/`, `man/*/cau/`, `nguon/*/` mà không đi qua `runner.submit` hay `pmap`. Kiểu kiểm `clean_env` của AC-644 là mẫu.
- **L-3. `threading.local` không đi theo:** `codes.request`, `activity.memory_mark` (xem 1d).
- **L-4. Deadlock khi gọi memo lồng cùng khoá** trong pool, và khi chờ pool lúc đang giữ `du_an.guard`, `sm_lock` hay `_quyen_khoa` (xem 1c).
- **L-5. Cancel và luồng nền.**
  - Luồng `owner.spawn` mang id tác vụ của request. Lượt nền dùng chung (xuất, kiểm quyền) phải bọc `runner.task("")`, kẻo Cancel một request giết việc của mọi người.
  - Ngược lại, pool **trong** request phải mang id (`runner.submit`), để Cancel dừng được mọi con.
  - Argo hiện gọi con bằng `subprocess.run` (`man/argo/cau/argo.py:25`, `:151`), không qua `child_run`. Cancel không dừng được. Pool mới ở AC-709, 710 nên dùng `runner.child_run`.
- **L-6. Timeout của pool:** `with ThreadPoolExecutor` chờ hết khi thoát (xem 1d). E-0.7 cần nêu rõ cơ chế, không chỉ nêu kết quả.
- **L-7. Hết fd hay tài nguyên:** EMFILE khi nhiều màn song song. Thêm vào AC-711: đo đỉnh `lsof -p <pid cầu> | wc -l` khi Jenkins, Git, Secrets, Argo cùng mở và chạy.
- **L-8. Trần kết nối của WebKit:** song song phía trang cạnh tranh với các màn khác và SSE. AC-701b và AC-706 không được tính thời gian như thể có suất riêng.
- **L-9. Ngoại lệ trong luồng nền** chỉ ra stderr, mà stderr bị cắt mỗi lần mở app. Luồng nền mới phải tự bắt lỗi và ghi Activity.

## 4. Cần chủ khác
- **jig-lead:** sửa §7 (owner.spawn là của jig-svc-vo). Sửa B-6 «Trước» và danh sách chỗ gọi (Fetch, Add missing, Save; không có Push). Quyết L-1 theo (a) hay (b).
- **jig-svc-secret:** AC-700 cần cơ chế chờ lượt nền ở `sm_ds` (1b).
- **jig-svc-setup:** khoá và cờ «bẩn» chống chạy chồng ở `cau/export.py` cho AC-703.
- **Không cần đổi stack.** Chỉ dùng `concurrent.futures`, `threading`, `contextvars` của stdlib.
