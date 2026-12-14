# XÉT PRD tăng tốc Nhóm 2 — jig-svc-cho (Waiting on me), 2026-12-10

Đọc trên worktree `feat/tang-toc-nhom-2` (7f9388d), đối chiếu `origin/perf/tang-toc-2026-12-08` (Nhóm 1) và `origin/feat/bo-phien-prod-2026-12-08`.
Không sửa mã. Đo lại bằng script tạm `/tmp/claude-1005/s/774504533134/scratchpad/do/do_cho.py` (khuôn skill giả của `man/cho/tests/cho_duyet.py:44-87`, thêm trễ và bộ đếm).

Chủ tệp (`.shield/chu.toml:57,65`): `man/cho/**` của cho; `nguon/jenkins/**` (gồm `waiting_read.py`, `waiting_src.py`, `client.py`) và `jenkins_cfm.py` của jig-svc-jenkins.
Nhóm 1 **không** đổi `waiting_read.py`, `waiting_src.py`, `client.py`, `approve.py` (diff main..perf rỗng ở các tệp này), nên số dòng dưới đây đúng cả sau khi rebase lên PR #16.

## 0. Đối chiếu XÉT gốc với AC-459 (Nhóm 1, commit 2c5bea0)
| XÉT gốc | Trạng thái |
|---|---|
| AC-d `/cho/doc` không chờ phần ngoài workspace, Refresh không đọc lại phần ngoài | **Đã làm ở AC-459** (`board.py`, `waiting.py`). Đo: `view()` lần đầu 3,20 → 0,20 s; `view(moi)` 3,00 → 0,00 s. |
| AC-e single-flight `board._read_project` | **Đã làm ở AC-459** (`board.flight`, khai ở pham-vi.md). 2 luồng: `waiting_src.read` 2 → 1 lần. |
| AC-f đọc nền khi màn ẩn không kéo phần ngoài (`?nen=1`) | **Đã làm ở AC-459** (`cho.js`). Màn ẩn 10 phút: `cho-toi` ngoài 3 → 0. |
| AC-a đọc build chờ song song (jenkins) | Là **AC-506**. Chưa làm. |
| AC-b đệm `api/json`, `describe` theo (url, id input) | **PRD Nhóm 2 không có**, cũng không ghi ở §6 «Để sau». Lead ghi rõ bỏ hay để sau (cần cầu truyền build đã biết vào tiến trình con, cỡ M). |
| AC-c Jenkins và GitLab song song trong `read('all')` | **PRD Nhóm 2 không có.** `board._read_project` gọi `read("all")` mỗi lần cả hai đệm hết hạn (5 phút một lần và mỗi Refresh: `board.py:78-80` bản Nhóm 1). Cỡ S, cùng tệp, cùng chủ với AC-506. Đề nghị gộp vào AC-506 (xem §1). |
| Phát hiện 5 (MR ngoài workspace đọc lại, `/cho-toi` của menu trùng đệm `board`) | Không có trong PRD. Chạm `jig-svc-vo` (`shell.html`). Đề nghị ghi vào §6. |
| Phát hiện 7 (Approve gửi tuần tự) | Thành **Q1-4**. |
| Phát hiện 8 (`innerHTML` dựng lại cả danh sách) | Không có; tác động nhỏ, để sau được. |

## 1. AC-506 — `waiting_read` đọc build chờ song song (chủ: jig-svc-jenkins; cho là người dùng)
**Ý kiến: đồng ý, sửa chữ.** Cỡ S–M (phần jenkins). Phần cho: 0 dòng mã, chỉ chạy lại test.

**Tệp:dòng hiện hành** (khớp XÉT gốc):
- `nguon/jenkins/waiting_read.py:62-94` `read_jenkins`: vòng hai cụm `:67`, `/me` `:73`, `J.running` `:76`, mỗi build `J.inputs` `:80`, `api/json` `:83`, `stages()` → `wfapi/describe` `:47`. Tất cả tuần tự.
- `:132-139` `read`: Jenkins rồi GitLab nối tiếp (AC-c).
- Người dùng ở phần cho: `man/cho/cau/board.py` `_read_project` (đọc nền 25 s và Refresh) và `man/cho/cau/approve.py:144` `answer_waiting` (đọc lại toàn bộ Jenkins **mỗi lần POST** Approve/Reject). Cả hai không phải sửa: khuôn JSON giữ nguyên.

**Số đo lại hôm nay** (`do_cho.py`, 6 chờ nonprod + 2 chờ PREPROD cụm PROD, 6 chạy không chờ):
- trễ 0: 34 lời gọi, 0,14 s; trễ 0,15 s: **34 lời gọi, 5,24 s**; 2 chờ + 2 chạy: 12 lời gọi, 1,93 s.
- XÉT gốc ghi 37 lời gọi, 5,69 s: chênh vì cách chia build giữa hai cụm. PRD nên chốt **một** kịch bản và để script trong repo (D-110).
- Ước tính sau (pool 6, hai cụm song song, `/me` song song với `running`): nonprod 0,3 + 2 đợt × 3 × 0,15 ≈ 1,2 s. Ngưỡng 1,5 s đạt được.

**Chữ đề xuất cho AC-506:**
> `waiting_read.read_jenkins` đọc hai cụm song song; trong mỗi cụm đọc build song song (pool 6: `inputs` rồi `api/json`, `describe` của build đó). `read('all')` đọc Jenkins và GitLab song song (gộp AC-c). Kết quả ghép theo thứ tự cũ (thứ tự `running`, rồi sort `cho_tu` ổn định), lỗi mỗi cụm giữ riêng như cũ.
> - Đo bằng `man/jenkins/tests/<tên>.py` (hoặc `man/cho/tests/`, chủ jenkins chọn) với skill giả trễ 0,15 s, 6 chờ nonprod + 2 chờ cụm PROD + 6 chạy không chờ: trước 34 lời gọi, 5,24 s.
> - Falsifier: (a) > 1,5 s; (b) > 34 lời gọi; (c) JSON khác bản tuần tự trên cùng dữ liệu giả (so cả thứ tự `build`); (d) cụm PROD giả ném 401 mà build nonprod mất khỏi `build`; (e) `read('all')` với Jenkins giả 2 s và GitLab giả 2 s mà > 2,3 s; (f) `cho_duyet.py` đỏ.

**Cần sửa trong PRD:**
- Bỏ cụm «(FR-231)» hoặc ghi rõ phụ thuộc: tách lỗi cụm PROD thành khoá riêng (`loi["jenkins_prod"]`) là jenkins AC-359/360 của PRD bỏ phiên PROD, **chưa** có trong `origin/feat/bo-phien-prod-2026-12-08` (diff main..nhánh đó ở `waiting_read.py` rỗng). Hiện mã đã giữ build nonprod khi cụm PROD lỗi (`:92-93` chỉ ghi `loi`), nhưng `loi["jenkins"]` chung làm board coi cả Jenkins là lỗi. AC-506 không được tự chọn khoá lỗi; nó chỉ giữ «lỗi cụm này không làm rơi build cụm kia».
- **Chồng tệp với PRD bỏ phiên PROD:** jenkins AC-359/360 (khoá lỗi PROD) và AC-374 (`quyen.submit` theo build, D-112 bảo đặt trong cùng pool) đều sửa đúng `read_jenkins`. Lead chốt thứ tự: một trong hai PRD đi trước, PRD sau rebase. Đề nghị AC-506 đi **trước** để AC-374 đặt phép kiểm quyền vào pool sẵn có.
- **Bẫy cho phiên LÀM (ghi vào AC):** `jenkins_cfm.set_pause` (`jenkins_cfm.py:81-95`) ghi tệp tạm đặt tên theo **pid**; hai luồng cùng tiến trình cùng gọi khi cả hai cụm 401/403 sẽ đè tệp tạm của nhau. AC-453 (Nhóm 1) đã gặp đúng chuyện này và «ghi lại rồi phát theo thứ tự env». AC-506 phải làm như vậy cho hai cụm.

**pham-vi.md** (`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`, bảng luồng): thêm một dòng cạnh `jenkins_cfm.table()` (AC-453): `waiting_read.read_jenkins()`, `waiting_read.read()` (AC-506) | Project | pool trong tiến trình con: cả tiến trình chỉ có một Project (JIG_DU_AN); `set_pause` ghi lại rồi phát theo thứ tự cụm | test đo của AC-506. Không có biến module mới.

Lõi: không chạm. Stack: không cần thêm.

## 2. AC-507 — gate chỉ chạy cho build được duyệt (client: jenkins; approve.py: cho)
**Ý kiến: đồng ý phần `client.pending`, nhưng phần `approve.py` gần như không có lợi cho người dùng. Đề nghị viết lại.** Cỡ: phần cho S.

**Tệp:dòng hiện hành:**
- `nguon/jenkins/client.py:100-117` `pending(new)`: memo `"cho-duyet"` 20 s; `:115` gọi `check_gate(b, new)` tuần tự cho **mọi** build `duoc`. `check_gate` `:70-79` mỗi lần một tiến trình `gate` (limit 90 s); `new=True` bỏ qua memo 60 s.
- `man/cho/cau/approve.py` (khớp XÉT gốc): `approved` `:77`, `rejected` `:95`, `approved_many` `:109` gọi `jk.pending(True)`; `changes` `:18` gọi `jk.pending()`; gate chỉ được xét ở `answer_build:51` và **chỉ khi `proceed`**.

**Phát hiện quan trọng:** gate chỉ có ở **đường 1.22** (`POST /duyet`, `/duyet/tu-choi`, `/duyet/nhieu` không `hanh_dong`, `GET /thay-doi`, `/cho-duyet`; `man/cho/cau/__init__.py:33-38`). Đường của Waiting Midnight, `answer_waiting` (`approve.py:126-163`), **không chạy gate** (Q-M3, chốt 30/11). Quét `*.js`, `*.html`, `*.swift` không thấy trang nào còn gọi các đường 1.22 này; chỉ còn test gọi (`tests/e2e_gop_kho.py:65,69`, `tests/xac_nhan.py:78-84`, `tests/tu_choi.py`). Vậy AC-507 như đang viết chỉ làm nhanh một đường không còn người dùng.

Chỗ chậm thật khi người dùng bấm Approve/Reject trên Waiting:
1. `approve.py:144` đọc lại **toàn bộ** Jenkins của Project bằng `waiting_src.read(..., "jenkins")`: 5,24 s ở kịch bản trên. AC-506 kéo xuống ≤ 1,5 s.
2. `approve.py:150-160` gửi từng build tuần tự, mỗi build một tiến trình `answer` (Q1-4).

**Chữ đề xuất cho AC-507:**
> (a) jig-svc-jenkins: `client.pending(new, only=None)`; `only` là tập URL thì chỉ chạy gate cho các build đó và **không ghi** kết quả vào memo `"cho-duyet"` (danh sách thiếu gate không được rò sang `/cho-duyet`). Gate của nhiều build chạy song song.
> (b) jig-svc-cho: `approved`, `approved_many` truyền `only` = URL đã tick; `rejected` không cần gate nên truyền `only=set()`.
> - Falsifier (đếm `runner.run("gate", …)` giả, 5 build chờ đều `duoc`): Approve 1 build > 1 gate; `approved_many` 2 build > 2 gate; Reject > 0 gate; sau đó `GET /cho-duyet` mà thiếu `gate` ở build nào; `tests/xac_nhan.py`, `tests/tu_choi.py`, `cho_duyet.py` đỏ.

Nếu lead muốn AC này có lợi thật cho người dùng, thêm (c), cỡ S ở cho + S ở jenkins, cần Authority/lead chọn:
> (c) `answer_waiting` lúc POST chỉ đọc lại các build đã tick: `waiting_read doc jenkins --url <u>…` (jenkins: chỉ `inputs` + `api/json` của các URL đó, bỏ `running`, `describe`); cho gọi qua `waiting_src.read`. Falsifier: tick 1 build trong 8 chờ + 6 chạy, POST gọi Jenkins > 3 lời gọi.
> Rủi ro: kiểm «còn chờ» và `duoc` vẫn đủ (`inputs` cho biết còn chờ, `so_input`, `co_tham_so`; env, repo suy từ URL). Phần `quyen.submit` của AC-374 phải có ở đường này, không thì mất kiểm quyền lúc POST.

**Chồng với PRD bỏ phiên PROD:** cho AC-378 sửa `answer_build` `:48-50` (bỏ `prod_session.gate`, route cũ từ chối env PROD) và `answer_waiting` `:141-143`; AC-377 sửa `answer_waiting` `:157-160` và `send_answer`. Cùng tệp `approve.py` với AC-507: làm **tuần tự**, sau AC-378. `tests/prod_session.py` khoá gate ở `approve.answer_build` (MEMORY): AC-378 xoá khoá đó trước.

**pham-vi.md:** nếu `client.pending` chạy gate bằng luồng trong **cầu** (không phải tiến trình con) thì phải khai một dòng như `board.view()`: mỗi tác vụ `copy_context()` rồi `du_an.scope` (vì `runner.run` → `owner.child_env` đọc Project của phạm vi). Chủ jenkins khai.

Lõi: không chạm. Stack: không.

## 3. Q1-4 — có cho Approve/Reject hàng loạt gửi song song không
Ý kiến của cho: **cho phép**, với điều kiện:
- Mọi kiểm trước khi gửi giữ nguyên và xong **trước** khi gửi mục đầu: mã (server), gõ env (`confirm.typed`), cùng env, `duoc`, sau này `quyen.submit` (AC-377). Song song chỉ áp cho bước `send_answer` (`approve.py:160`, `:166-177`).
- Pool nhỏ (4), kết quả trả theo **thứ tự tick**, mỗi mục lỗi riêng như hiện nay (`kq` đã là danh sách độc lập).
- Mỗi luồng `copy_context()` + `du_an.scope` (`runner.run` là lệnh ghi nên gọi `owner.need_scope()`, `cau/runner.py:30-31`). Khai một dòng trong pham-vi.md (bảng luồng) cho `approve.answer_waiting`.
- `activity.log_event`/`log_action` ghi bằng `O_APPEND` một dòng mỗi lần (`cau/activity.py:28-31,53-56`), không cần khoá; thứ tự dòng trong Activity có thể khác thứ tự tick. Nếu Authority muốn Activity đúng thứ tự tick thì ghi Activity sau khi pool xong.
- Rủi ro: Jenkins PROD từ chối token (401) thì cả lô cùng lỗi, như tuần tự; không gửi lại tự động.
- Ích lợi: lô 20 build ≈ 20 × (0,13 s + trễ) tuần tự → ≈ 5 × (…) với pool 4.
- Nếu Authority gật, cần một AC mới của cho (cỡ S), ví dụ: «`answer_waiting` gửi song song pool 4. Falsifier: 8 build, `runner.run('answer')` giả ngủ 0,5 s mà POST > 1,5 s; `kq` khác thứ tự tick; một mục lỗi làm mục khác không gửi.» Phần Git (MR) là của jig-svc-git.

## 4. Lead cần sửa trong PRD
1. AC-506: thay số đo bằng kịch bản chốt (34 lời gọi, 5,24 s hôm nay), thêm falsifier (c)(d)(e), bỏ/sửa «(FR-231)», ghi bẫy `set_pause`, gộp AC-c.
2. AC-507: viết lại theo §2; ghi rõ đường 1.22 không còn trang gọi; cân nhắc (c).
3. §6 «Để sau»: thêm AC-b (đệm `api/json`/`describe`), phát hiện 5 (MR ngoài workspace, `/cho-toi` menu trùng đệm — chạm vo), phát hiện 8 (`innerHTML`).
4. §7: chốt thứ tự giữa PRD này và PRD bỏ phiên PROD ở `waiting_read.read_jenkins` (jenkins AC-359/360/374) và `approve.py` (cho AC-377/378).
5. §5: Waiting còn là người dùng của AC-506 (không chỉ AC-507).

## 5. Câu hỏi mới cho Authority
- Q-mới-1: Các đường 1.22 của Waiting (`/duyet`, `/duyet/tu-choi`, `/duyet/nhieu` không `hanh_dong`, `/thay-doi`, `/cho-duyet`) không còn trang nào gọi. Có gỡ hẳn không (bớt mã gate thừa, nhưng chạm `tests/xac_nhan.py`, `tests/e2e_gop_kho.py`, `tests/tu_choi.py` và route khoá), hay giữ và chỉ làm AC-507 (a)(b)?
- Q-mới-2: Có làm AC-507 (c) (POST chỉ đọc lại build đã tick) không?
