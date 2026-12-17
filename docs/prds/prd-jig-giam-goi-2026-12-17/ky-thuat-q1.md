# Đề xuất kỹ thuật cho Q1 (lead, 2026-12-17, theo PRD v3.2)

Bản lead đưa Authority khi được hỏi «cách xử lý technical». v1 theo PRD v3.1 (95821e7); v2 sửa theo `review-ky-thuat.md` (3 chặn, 12 nên sửa) và XÉT `xet-v3/jig-svc-jenkins-q18.md`, `xet-v3/jig-svc-cho-q15.md`. Mã [R-…] trỏ dòng trong review.

## Q1-1 Đệm có thế hệ (AC-712, AC-716), kiểm luồng (AC-713)
- `runner.memory` thành lớp con `dict`: `pop`, `__delitem__`, `clear`, `popitem` tự tăng thế hệ (`clear` tăng thế hệ chung); `pop`/`__delitem__` tăng **cả khi khoá vắng** [R-1a]. Các phương thức này **tự lấy** `du_an.guard` (RLock, gọi lại từ `_settle` không tự khoá) [R-1d]. `get`/`__setitem__` giữ nguyên (Argo đọc ghi thẳng `argo.py:69-86`).
- Thế hệ lấy từ **một bộ đếm toàn cục chỉ tăng**, gán vào `_the_he[k]`; không bao giờ dọn `_the_he` [R-1g]. Biến mới có dòng ở `pham-vi.md`.
- Thứ tự khoá: `du_an.guard` rồi `_flights_lock`. Hiện không chỗ nào làm ngược (`runner.py:551-578, 607-629`), nên không có deadlock; AC-713 giữ luật này.
- `memo`/`_refresh` chụp `g0` một lần, truyền vào hàm trong `_single_flight(k, version, g0, func)`; khoá lượt gồm `g0`. Hàm công khai `single_flight(k, version, func)` giữ chữ ký, tự lấy thế hệ rồi gọi hàm trong [R-1e]. Khoá đệm vẫn ở vị trí 0 (`sm_midnight.py:917`).
- `_settle` so `g0` trong cùng khối `du_an.guard` cho **cả ba nhánh**: ghi, pop khi lỗi (`runner.py:642`), pop khi ngoại lệ ở `_refresh` (`:619-620`). Khác thì không đụng đệm, vẫn trả kết quả cho người chờ [R-1c].
- `delete_buffer(prefix, starts=True)` và nhánh `every=True` đều quét cả `memory` lẫn `_flights` (khoá đuôi `"|"+lock`); tổ hợp `starts=True, every=True` có định nghĩa [R-1b].
- AC-716: `drop_details()` gọi `runner.delete_buffer("mr-xem-", starts=True)`. Falsifier khoá lạnh của ngăn kéo chỉ xanh sau AC-716 [R-1f].
- AC-713: test `ast`, phạm vi `cau/`, `man/*/cau/`, `nguon/*/`, `doi_chieu_env.py`; bỏ `tests/` và tệp tiến trình con. Miễn trừ theo (tệp, tên hàm), không theo số dòng; `.map(` chỉ bắt khi bên gọi là pool, dùng lại phép quét `thang` (`tests/pham_vi.py:228`) [R-1h].
- Kiểm: dịch vụ giả chậm 1 s; `delete_buffer` (thường, `every`, tiền tố), `drop_details`, `clear` chen giữa; lần đọc sau nhận bản lượt chậm là đỏ; lượt lỗi cũ xoá mục mới là đỏ.

## Q1-2 Xuất chạy nền (AC-703), khoá xuất (AC-715)
- AC-703: ở `midnight.py:411`, `sm.py:589`, `sm.py:650` lời gọi xuất đang nằm trong `try` trước `finally: sm_lock.release()`; dời ra **sau** `finally`, chỉ ở đường thành công, `owner.spawn(_xuat_nen)` [R-2c]. `_xuat_nen` bọc `runner.task("")`, gọi `export.run_export()` theo tên module lúc chạy, lỗi ghi `activity.log_event("XUAT loi", …)`.
- AC-715 trong `cau/export.py`: `threading.Condition` + cờ `_dang`, `_them`, số lượt `_luot`, kết quả lượt cuối.
  - Lượt nền: đang chạy thì đặt `_them`, trả ngay.
  - `setup_export`: đặt `_them` (hoặc tự chạy nếu rảnh), **chờ** trên Condition tới khi lượt chứa yêu cầu của nó xong, trả đúng kết quả lượt đó; câu «Saved, but writing the shared file failed…» giữ nguyên [R-2a, CHẶN].
  - Thân vòng `try/finally`: luôn `_dang = False` dưới khoá rồi `notify_all` [R-2b].
  - Tắt chia sẻ: chờ lượt đang chạy xong rồi `delete_out` [R-2e].
- `devops_xuat.py`: tệp tạm `OUT.with_suffix(f".{pid}.tmp")`; đọc lại `read_settings()["bat"]` ngay trước `tmp.replace(OUT)`.
- Q1-2 (a)/(b)/(c) [R-2d, CHẶN]: `activity.log_event` chỉ ghi nhật ký cầu.
  - (c): như trên, không thêm gì.
  - (b): luồng nền gọi `log_action("export", "loi", …)`, thêm kiểu trong `STATUS_KIND` (`activity.py:44`), ngoại lệ D-129 có ghi; chạm vo.
  - (a): như (b) cộng kênh đẩy báo tới trang (chưa có), AC riêng của vo.

## Q1-3 Keychain 20 s (AC-502, AC-503)
- `keychain.py` (API mới): `_nho[name] = (co, exp, luc)`, `_gen[name]`, `_khoa = threading.Lock()`, `_now = time.time` [R-3b, R-3c].
  - `info(name, fresh)`: chụp `g0` dưới khoá, chạy `security`, so và ghi dưới khoá; trúng nếu `0 <= now - luc < 20` (đồng hồ lùi hay máy ngủ đều trượt); đọc lỗi thì pop, trả «không có»; không giữ value (FR-100). Kho thử không đệm.
  - `forget(name)`: tăng `_gen` và pop dưới khoá.
  - `put`/`delete` gọi `forget` **sau** lệnh `security`, trong `finally` (cả khi `put` ném ở bước đọc lại `keychain.py:144-146`) [R-3a].
- Setup: `_argo_np_wait()` thay `login.argo_view()` trong `units()`; `migrate_tokens` đọc thật; `migrate_argo_file` `forget("ARGO_NONPROD_TOKEN")` vô điều kiện.
- AC-503 `_con`: chỉ bật sau `export_env`, tức chỉ trong tiến trình con (cầu không gọi `export_env`); khoá theo tên; `ARGO_PROD_TOKEN` và tên có biến đặt sẵn không vào.
- Kiểm: `fake_security.py` đếm; `/setup/m` lạnh ≤ 5, ấm 0; con Argo np ≤ 4, prod ≤ 5; thêm `FAKE_SECURITY_CHAM`, `DENY=khoa`.

## Q1-4 Argo (AC-706, AC-709)
- Trang: sau ghi một app gọi `readRow(app, {sauGhi:true})` (`argo.js:724`, bỏ điều kiện job `:727`), `fillCommits([dòng])`; **chụp** `turn`, không tăng [R-4b]; lô giữ một `load(true)`.
- Cầu: `GET /argo/bang?env=&repo=&app=&moi=1` [R-4c]; kiểm `app` bằng `_member(app) == (repo, ENV)` rồi mới vào argv; khoá `argo-bang:ENV:repo:app`.
- Mọi điểm ghi (`hard_refresh :231-233`, `sync_run :259-260`, `argo_xoa.py:329-332`) gọi `runner.delete_buffer("argo-bang:"+env, starts=True)` [R-4a].
- Con: `app-bang --ten <app> <repo…>`, tách `--ten` trước phần repo theo vị trí (`argo_token.py:947`); GET app + tree; 403/404 thì đọc cả danh sách; `nguon/argo/anh.py:59` không truyền `--ten` [R-4e].
- AC-709: `app-bang --cum …`; cầu `memo("argo-cum:<cụm>")`, `envs` trong giá trị; đổi env thì con `app-cay`; `moi=1` bỏ qua; ở điểm ghi và bốn điểm đăng nhập gọi `runner.delete_buffer("argo-cum:", starts=True, every=True)` thay cho hàm mới `argo.forget_lists()` [R-4f]; hai dòng ở Setup chạm chủ Setup.

## Q1-5 Merge từ Waiting (AC-697)
- `mr.py`: `gl.mr_rows([(pid, iid)], check=True)`; rỗng thì «no longer open»; `loi` thì câu cũ; sau mọi lần gửi `gl.drop_pages()` + `board.forget(du_an.code(), "gitlab")` (đối số là mã Project, như `mr.py:40,75`) [R-5b].
- Giữ tên service: `du_an.ten_tu_gitlab` **không có** [R-5a]. Theo XÉT jig-svc-cho (`xet-v3/jig-svc-cho-q15.md`): bản cũ chỉ ghi tên service cho repo link **ngoài nhóm** (`jenkins_cfm.py:445,464`), MR trong nhóm ghi tên cuối đường. Tra ngược chỉ cho repo ngoài nhóm: duyệt `config.SERVICES` theo thứ tự, so đuôi đường từ `m["url"]` với `du_an.gitlab(r)` có ranh giới `/`; không khớp thì `m["repo"]`. Hàm ở `man/cho/cau/mr.py` (không chạm vo). Project lấy từ `du_an.scope` của request, không suy từ pid. Thêm F5b.
- `board.py`: `forget` tăng thế hệ theo (Project, nguồn), để ở dict riêng (`drop()` pop cả `cache`); `_read_once` chụp thế hệ trong cùng khối `board_lock` với `have`, trước `waiting_src.read`, và bỏ ghi **riêng phần GitLab** nếu đã đổi (phần Jenkins vẫn ghi); không khoá mới.

## Q1-6 Không làm kỹ thuật.
## Q1-7 Chạy `chu.py kiem` trước; sửa `.shield/chu.toml` theo §7 (hỏi Authority cùng lúc vì còn LỆCH AGENT loi/vo/setup); `chu.py sinh`, `kiem` lại; tệp hai chủ xếp tuần tự, `git add -p`; khai test theo §4.8, `pham-vi.md`.

## Q1-8 `ke-hoach-doc` (AC-690)
Chốt theo XÉT của jig-svc-jenkins (`xet-v3/jig-svc-jenkins-q18.md`: 3 chặn, 4 nên, 5 nhỏ).
- Client: `pin(which)` rồi `J.Jenkins = lambda *a, **k: <client đã dựng>` (giữ `Guarded`) [R-8a]. `ke-hoach-doc` **không** dựng `GitLab()` (SIT thiếu `GITLAB_PAT` vẫn chạy như cũ) [J-2c, CHẶN]. Gate: luồng chính gọi `cmd_gate` gốc với `specs=[]` để dựng client và in hướng dẫn một lần, rồi mới mở pool. Client của `ke-hoach-doc` có `post` ném lỗi.
- Mỗi luồng chạy `J.main()` với argv riêng (vá tạm `parse_args` đọc `threading.local`), ép `yes=False` sau parse: giữ `Namespace` của skill, câu «[LỖI] HTTP …» và exit 4 (skill `:1002-1012`) [J-3b, CHẶN; thay R-8c].
- stdout/stderr: proxy theo `threading.local` trong lúc chạy pool (bắt `out`, `die`, `guide_fill`); `SystemExit` bắt trong hàm từng phần tử [R-8b].
- Cắt theo `cut = min(chỉ số hỏng)` dưới khoá, kiểm trước mỗi GET; `i < cut` chạy hết. Kế hoạch: hỏng = `trigger` rc ≠ 0; 401 ở `tham-so`/`state` không cắt. Gate: 401/403 ném ra là cắt. Bỏ `threading.Event` [J-7, CHẶN].
- `tham-so` 30 s bằng future con `result(timeout=30)` [J-5b].
- Cầu: `runner.run("ke-hoach-doc", env, <JSON>, limit=720)`; con in JSON `ensure_ascii`; không vào `READS` [R-8d].
- Kiểm: ≤ 2 con; vòng đo bằng mốc giờ phía dịch vụ giả (gate 2·⌈n/6⌉, kế hoạch 3·⌈n/6⌉; lý do review «findjobs theo product line» sai, `findjobs` đã bị thay) [R-8e]; `need()` = 1 mỗi cụm; lời gọi bị từ chối: gate ≤ 6, kế hoạch ≤ 12; mọi POST hay GET `/build`/`buildWithParameters` là đỏ; log so byte.

## Q1-9 AC-501
- `app/main.swift:1559-1562`: bỏ `PYTHONDONTWRITEBYTECODE=1`, đặt `PYTHONPYCACHEPREFIX = NSHomeDirectory() + "/Library/Caches/Jig/pyc"` (đường tuyệt đối; bản fork tên riêng) [R-9a, CHẶN]. Không dùng `~`: Python không khai triển, tiến trình con có `cwd` trong bundle (`runner.py:193`) nên sẽ ghi vào gói và hỏng chữ ký. Biến xuống con qua `owner.child_env`.
- Kiểm trên Mac: lệnh lạnh/ấm 0,32 → 0,087 s; `codesign --verify --deep` hợp lệ; không có `~`/`.pyc` trong bundle. Giới hạn: nguồn đổi mà trùng mtime và cỡ thì dùng `.pyc` cũ; cân nhắc `…/pyc/<JIG_SO>` [R-9b].

## Q1-10 Không làm kỹ thuật; Keychain Compare chờ đo `security -i` ở §8.1 (chưa có số đo).
