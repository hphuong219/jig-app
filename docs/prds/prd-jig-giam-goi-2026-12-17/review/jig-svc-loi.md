# Review mã 2.4.4 — jig-svc-loi (cau/runner.py, app/main.swift, Makefile)

Phạm vi: `git diff origin/main...release/2.4.4 -- cau/runner.py app/main.swift Makefile` (AC-712, AC-501, AC-687).
Dòng dẫn theo `release/2.4.4`. Chỉ đọc, không chạy test.

**Kết luận:** không thấy lỗi chặn phát hành 2.4.4. Thứ tự khoá đúng, không có deadlock tìm được, ngoại lệ trong lượt bay không làm người chờ kẹt. Có một khe đua nhỏ làm AC-716 (Git) và AC-514/AC-720 (Argo) có thể ghi lại bản cũ (R-1, vừa). Ngoài ra có một rò bộ nhớ chậm (R-2, nhẹ) và vài điểm nhẹ.

## runner._Memory / thế hệ / single-flight (AC-712)

Đã kiểm, đúng:
- `du_an.guard` là `RLock` (`du_an.py:75`), nên `drop_memory` (`runner.py:712`) giữ guard rồi gọi `memory.pop` (lấy guard lần nữa) không tự khoá.
- Thứ tự khoá: `delete_buffer` và `drop_memory` lấy guard rồi `_flights_lock` (`:731-732`, `:712-716`). `_single_flight` và `_refresh` chỉ giữ `_flights_lock` rồi nhả, không xin guard (`:601-605`, `:629`, `:661-664`, `:679`). Không có vòng khoá.
- Bên gọi ngoài lõi (`nguon/gitlab/client.py:112-119`, `nguon/argo/login.py:78-79,100-101`, `man/argo/cau/argo_xoa.py:372-376`, `man/setup/cau/setup.py`, `midnight.py`) không giữ khoá riêng khi gọi `delete_buffer`/`clear` (`argo_app_lock` nhả ở `login.py:76`; `jobs_lock` nhả trước `:372`).
- Bước so thế hệ và bước ghi ở `_settle` (`:692-705`) cùng nằm trong một khối guard. Còn `pop`/`clear` tự lấy guard, nên không chen được vào giữa (E-L5 đúng).
- Ngoại lệ ở lượt dẫn: `finally` (`:628-631`) luôn bỏ `fk` rồi `done.set()`; người chờ nhận `raise f.error` hoặc đọc lại khi gặp Cancel. Không kẹt. `_refresh` nhả `_refreshing` trong `finally` (`:678-680`), và cả khi `owner.spawn` ném (`:683-686`).
- `clear` dùng `_xoa_het` toàn cục, nên phủ được cả khoá đang bay mà chưa có mục đệm. Gộp bằng `max` vẫn giữ tính đơn điệu (E-L6).

### R-1 (vừa, không chặn; nên vá ở 2.4.5): khe giữa «lượt bay xong» và «_settle» lọt `delete_buffer(starts=True)` và `every=True`
- **Chỗ:** `runner.py:628-631` gỡ `fk` khỏi `_flights` trước khi trả về. `memo` gọi `_settle` sau đó (`:651-652`), còn `_refresh` gọi ở `:677`. `delete_buffer` chỉ tăng thế hệ cho các khoá đang có trong `memory` hoặc `_flights` (`:733-736`). Riêng dạng một khoá thường thì luôn tăng (`:736-737`).
- **Kịch bản:**
  1. Luồng A đọc `mr-xem-42` (thế hệ g=7). `func()` trả bản trước khi gộp MR, rồi `finally` gỡ `fk`.
  2. Trước khi A lấy guard ở `_settle`, luồng B gộp MR xong và gọi `drop_details()`, tức `delete_buffer("mr-xem-", starts=True)` (`nguon/gitlab/client.py:112`).
  3. Lúc này khoá không có trong `memory`, cũng không còn trong `_flights`, nên không tăng thế hệ.
  4. A vào `_settle`: `_gen == 7 == g0`, ghi bản cũ. Ngăn kéo MR hiện bản trước gộp cho tới hết hạn đệm.
  - Cũng khe ấy với `delete_buffer("argo-app"|"argo-cani", every=True)` sau đăng nhập Argo hay dán token (AC-514, AC-720): can-i của token cũ có thể được ghi lại. Với `argo-bang:ENV:` (`argo.py:224`) thì bảng cũ được ghi lại.
  - `memory.clear()` và `drop_memory` không dính khe này (`_xoa_het` toàn cục; `du_an.touch` làm `outdated()`).
- **Xác suất:** khe chỉ vài micro giây (không có I/O giữa `finally` và `with du_an.guard`). Nhưng guard dùng chung với việc ghi `du-an.json` (`du_an.py:75`), nên A có thể phải chờ guard. Trong lúc chờ đó, B lấy guard trước và lọt qua. Khe vì thế rộng hơn ta tưởng.
- **AC đề xuất (AC-mới, lõi):** «Sau khi `delete_buffer(lock, starts=True)` hay `every=True` trả về, không lượt đọc nào bắt đầu trước lời gọi đó ghi được vào khoá khớp. Điều này đúng cả khi lượt đã xong `func()` nhưng chưa vào `_settle`.»
  - **Cách vá gợi ý:** ghi thế hệ theo tiền tố, giữ một danh sách nhỏ `(tiền tố, every, n)`. `_gen(k)` lấy `max` cả các tiền tố khớp. Số tiền tố ít và cố định, nên khỏi phải quét `memory` hay `_flights`. Cách khác: giữ `fk` trong `_flights` tới khi `_settle` xong.
  - **Falsifier:** dùng test giả.
    1. Chèn một điểm dừng (Event) giữa `_flights.pop` và `with du_an.guard` của `_settle`, hoặc cho luồng C giữ `du_an.guard` trong lúc A xong `func()`.
    2. Gọi `delete_buffer("x-", starts=True)` trong khe đó.
    3. Nhả. Nếu `memory` có khoá `P|x-1` với giá trị cũ thì AC hỏng.
  - **Cỡ:** S. **Chủ test:** jig-svc-qc (`tests/dem_the_he.py`).

### R-2 (nhẹ, không chặn): `_the_he` không bao giờ dọn
- **Chỗ:** `runner.py:31-41`, `:736-738`. Dạng một khoá thường «tăng cả khi vắng», nên mỗi lần ghi thêm một khoá vào `_the_he`. Khoá có phần động (`mr-xem-<iid>`, `argo-why:<app>`, `argo-aws:<app>`, `argo-logdich:<app>`, `argo-bang:ENV:repo:app`) × số Project. Project đã xoá (`drop_memory`) cũng không bỏ khoá của nó.
- **Kịch bản:** cầu chạy nhiều tuần, duyệt và xoá nhiều MR hay app. `_the_he` lớn dần, tầm vài chục nghìn mục cỡ ~150 B, tức vài MB. Không hỏng, chỉ rò.
- **AC đề xuất:**
  - `clear()` làm rỗng `_the_he`. Làm vậy an toàn, vì `_xoa_het` mới lớn hơn mọi giá trị cũ, nên `_gen` không giảm.
  - Nếu làm R-1 theo tiền tố thì phần lớn khoá động không cần mục riêng nữa.
  - **Falsifier:** sau `memory.clear()` mà `len(runner._the_he) > 0`, hoặc có khoá `_gen(k)` giảm so với trước `clear`.
  - **Cỡ:** S.

### R-3 (nhẹ, có từ trước): N người chờ cùng `raise f.error` một đối tượng ngoại lệ
- **Chỗ:** `runner.py:620-621`. Nhiều luồng cùng ném một đối tượng, nên `__traceback__` bị nối khung của nhiều luồng. Log lỗi có thể in traceback lẫn luồng. Chỗ này không sửa đúng đắn.
- **Gợi ý:** `raise f.error.with_traceback(None)` hoặc bọc trong ngoại lệ mới. Không cần cho 2.4.4.

### R-4 (nhẹ, nghi, có từ trước): `f.done.wait()` không hạn khi request không có task_id
- **Chỗ:** `runner.py:607-608`. Nếu `func` treo (tiến trình con không có timeout), người chờ treo theo. AC-712 làm việc này đỡ hơn: request sau một lần bỏ đệm sẽ mở lượt mới. Ghi lại để biết, không đề xuất AC ở đợt này.

### R-5 (nhẹ): `du_an.guard` nay nằm trên đường nóng của mọi lần bỏ đệm
- `_Memory.pop`/`clear` (`:52-71`) lấy chính khoá dùng cho đọc-sửa-ghi `du-an.json` và khoá job (`du_an.py:75`). Chỉ hại hiệu năng, không hại đúng đắn. Nó cũng là thứ nới khe R-1. Nếu làm R-1 thì cân nhắc dùng một khoá riêng của đệm, giữ thứ tự guard → khoá đệm.

## app/main.swift (AC-501)

`main.swift:1553-1576`: `thuMucPyc()` dọn các thư mục khác số bản dưới `~/Library/Caches/<CFBundleName>/pyc`. Biến `PYTHONDONTWRITEBYTECODE` kế thừa thì gỡ, và đặt `PYTHONPYCACHEPREFIX` tuyệt đối. Đường tuyệt đối nằm ngoài bundle, nên không hỏng chữ ký. Không thấy hồi quy khi mở app: `try?` nuốt lỗi; nếu thư mục không ghi được, Python tự bỏ qua việc ghi `.pyc`.

### R-6 (nhẹ, không chặn; chủ: jig-svc-ssh): biến pyc lan vào terminal của người dùng
- **Chỗ:** `man/ssh/cau/pty.py:207` `env = {**os.environ, ...}`, và `child_env()` cho tmux (`:467`).
- **Kịch bản:**
  1. Shell trong tab terminal local (và tmux server, vốn sống qua lần cập nhật) nhận `PYTHONPYCACHEPREFIX=~/Library/Caches/Jig/pyc/<số>`.
  2. Python của dự án người dùng ghi `.pyc` vào cache của Jig, thay vì vào `__pycache__`.
  3. Lần cập nhật sau, `thuMucPyc` xoá thư mục đó.
  - Không hỏng chức năng, chỉ gây bất ngờ. Bản trước lan `PYTHONDONTWRITEBYTECODE=1` cũng vậy, nên không phải hồi quy.
- **AC đề xuất (jig-svc-ssh):** `child_env()` và env của pty bỏ `PYTHONPYCACHEPREFIX` (và `PYTHONDONTWRITEBYTECODE` nếu có) trước khi chạy shell của người dùng.
  - **Falsifier:** trong tab terminal local, `echo $PYTHONPYCACHEPREFIX` ra khác rỗng.
  - **Cỡ:** S.

### R-7 (nhẹ, nghi, bảo mật; quyết định của Authority): `.pyc` ngoài bundle không được ký
- Cầu giữ token, nay nạp mã byte từ `~/Library/Caches/Jig/pyc`. Python chỉ kiểm `.pyc` theo mtime và cỡ nguồn, không kiểm chữ ký. Tiến trình cùng user có thể cài một `.pyc` khớp mtime và cỡ, rồi chạy mã trong cầu mà không đụng bundle đã ký.
- Kẻ có quyền ghi của user vốn đã làm được nhiều việc khác (`~/.zshrc`, LaunchAgents), nên mức thấp.
- **Hướng khác:** `build-app.sh` biên dịch sẵn `.pyc` vào bundle trước khi ký (`compileall --invalidation-mode checked-hash`, theo đúng bản `python3` mà app chọn). Cách này giữ chữ ký, không cần thư mục cache.
  - **Rủi ro của hướng khác:** máy dùng bản `python3` khác với lúc dựng thì `.pyc` bị bỏ qua và mất lợi ích.
- Chỉ nêu, không đề xuất cho 2.4.4.

## Makefile (AC-687)

Đã kiểm, đúng:
- Mọi dòng test cũ đều có đích `kt/…`, kể cả vòng TESTS của màn, nay là `$(KT_MAN)`.
- `KT_GOC` đọc từ chính Makefile.
- `.PHONY` có `$(KT)`.
- make 3.81 của macOS lùi về `-j1`.
- Test đỏ làm sub-make đỏ.

### R-8 (nhẹ, nghi; chủ test: jig-svc-qc)
- Chạy song song làm lộ test nào dùng chung tài nguyên cố định: cổng loopback cố định, tên socket tmux, tệp tạm cố định, hoặc ghi vào cây repo. `kt/sas-jig-do` quét cây repo trong lúc test khác có thể đang tạo tệp tạm trong repo.
- Chưa thấy chỗ hỏng cụ thể, vì không chạy. Đề nghị QC soát cổng cố định và đường tạm cố định trong `tests/*.py`.
- `make -j8 check` ở tầng trên chạy `check-tinh` song song với `check-song`. Không hại, chỉ log lẫn.

## Ý kiến: có nên gom single-flight + thế hệ về lõi?

**Có, nhưng sau 2.4.4, bằng PRD riêng.** Lý do:
- Hiện có ≥6 bản (`runner._Memory`, `board.gen`, `keychain._gen`, `sm_ds._quyen_the_he` với `(toàn cục, profile)`, `sso._sts_bay/_sts_the_he`, đệm can-i Argo). Mỗi bản có ngữ nghĩa hơi khác:
  - `+1` theo khoá hay bộ đếm toàn cục;
  - so tuple hay `max`;
  - «chỉ lượt còn đăng ký mới ghi» (`sso.py:158`) hay so thế hệ.
- Lỗi kiểu R-1 (khe giữa lượt xong và lúc ghi) phải vá ở từng bản.

**Đề xuất:**
- Một lớp nhỏ trong lõi, ví dụ `cau/dem.py`, gồm:
  - `bay(khoa, ham)`: single-flight, Cancel và đọc lại;
  - `the_he(khoa)`;
  - `bo(khoa | tien_to, moi_du_an=False)`;
  - `ghi_neu_con(khoa, g0, gia_tri)`: so và ghi dưới một khoá riêng.
- Thế hệ theo tiền tố để vá R-1 và R-2 cùng lúc.
- `runner.memo` dùng lớp đó trước.
- Các màn chuyển dần, mỗi màn một AC, do chủ màn làm, QC giữ test hành vi hiện có làm hàng rào.
- `keychain._con` chạy trong tiến trình con, nên chỉ dùng chung được lớp, không dùng chung trạng thái.
- **Cỡ:** L (đụng lõi và 5 chủ: jig-svc-cho, jig-svc-setup, jig-svc-secret, jig-svc-argo, jig-svc-git).
