# XÉT PRD tăng tốc Nhóm 2 — jig-svc-argo, 2026-12-10

Mã xét: worktree jig-app-tang-toc-2 (7f9388d = origin/main). Đối chiếu thêm: origin/perf/tang-toc-2026-12-08 (Nhóm 1, AC-454 af0c4da) và origin/feat/bo-phien-prod-2026-12-08 (nhánh này hiện chỉ có af0c4da ở phần Argo; AC-379..381 chưa làm). Chỉ đọc, không chạy app, không e2e.
Số dòng dưới đây là của 7f9388d. Sau khi rebase lên PR #16, `argo_token.py` từ dòng 453 trở đi lệch +5 (hunk AC-454).
AC chạm màn Argo: AC-502 (phần `argo_token.status`), AC-503 (gián tiếp), AC-511..AC-515.

## Tóm tắt

| AC | Ý kiến | Cỡ | Chạm chủ khác / lõi / stack |
|---|---|---|---|
| AC-502 (phần Argo) | Đồng ý, cần thêm câu về bỏ đệm khi đăng nhập Argo xong và hợp đồng API của `keychain.py` | S | jig-svc-setup (`keychain.py`). Không chạm lõi, không cần stack |
| AC-503 | Thêm phần Argo **ở cả hai cách**: tiến trình con `argo_token.py` tự đọc Keychain thêm 2 lần ngoài `export_env` | S (phần Argo) | Không |
| AC-511 | Đồng ý, sửa chữ: bản đồ thành viên phải sống qua `delete_buffer` | S–M | Không. Dòng pham-vi.md nếu dùng biến module |
| AC-512 | Đồng ý, bổ sung falsifier đệm nóng và số tiến trình con | M | Không. `tests/argo_log.py` MỒ CÔI (xem mục AC-512) |
| AC-513 | Sửa: gộp P4 (S) và P5 (M) nên cỡ là **M**; falsifier hiện chỉ phủ P4 | M | Không |
| AC-514 | Sửa: đổi ngữ nghĩa FR-166 («hỏi can-i ngay trước khi ghi»), phải dùng chung đệm với AC-380 | M | Không. Cần Authority gật (Q1-7) |
| AC-515 | Sửa: cắt 2 000 dòng làm mất cuộn tới dòng cũ của Show full (AC-259) | M | Không. Cần Authority chọn cách (Q1-8) |

## AC-502 — `argo_token.status` đọc exp từ đệm (FR-271)

**Hiện trạng**
- `argo_token.status` (`argo_token.py:70-80`) gọi `read_token` (`:37-57`), tức `keychain.get` (`keychain.py:107-118`). Mỗi lần gọi là một tiến trình `security`. Hàm lấy cả token chỉ để đọc `exp`.
- Phía cầu, `status` được gọi ở:
  - `nguon/argo/cum.py:37` (`token_state`). Hàm này chạy ở MỌI `GET /argo/bang` kể cả khi trúng đệm, vì nằm ngoài `runner.memo` (`man/argo/cau/argo.py:356`).
  - `nguon/argo/login.py:49` (`argo_view`). Trang poll hàm này trong lúc chờ đăng nhập (`argo.js:398`, `setup.js`).
  - `cau/connections.py:71` (vo).
  - `man/setup/cau/midnight.py:172`, `:262` (setup).

**Đề xuất chữ AC**
- `argo_token.status(which)` lấy `(có, exp)` từ API đệm của `keychain.py` và không đọc giá trị token.
- Cụm prod: biến `ARGO_PROD_TOKEN` của tiến trình vẫn được ưu tiên trước (giữ thứ tự ở `:41`).
- Nonprod: Keychain không có thì vẫn rơi về tệp cũ `FILE` như `:51-55`. Đọc tệp không gọi `security`.

**Thiếu trong PRD: bỏ đệm khi đăng nhập Argo xong**
- `argo_sso.py:96` gọi `keychain.put` trong **tiến trình con**. Đệm của cầu không biết, vì «`put` xoá ngay» chỉ có tác dụng trong cùng tiến trình.
- App Mac cũng tự ghi Keychain rồi báo `trang=xong`.
- Nếu không bỏ đệm, chip token và `waitSignIn` (`argo.js:398`) chỉ thấy đăng nhập sau tối đa 30 s (TTL). Người dùng sẽ thấy chậm hơn hiện nay.
- Phải gọi hàm bỏ đệm của `keychain.py` ở `nguon/argo/login.py:99` (sau `migrate_argo_file`) và ở `:78` (`trang == "xong"`). Hai chỗ này thuộc phần của tôi.
- Setup lưu `ARGO_PROD_TOKEN` (`midnight.py:312`) bằng `put` ngay trong cầu, nên không cần thêm gì.

**Falsifier**
- Dùng `JIG_SECURITY_BIN` giả có đếm.
- Gọi `GET /argo/bang?env=SIT` hai lần trong 30 s, lần hai trúng đệm: lần hai > 0 lời gọi `security` là sai (hiện 1).
- Đăng nhập Argo giả xong (`argo_app_report` với `trang=xong`, hoặc `run_argo_login` rc=0), rồi `argo_view()` ngay: vẫn `co:false` là sai.
- `status()` trả `con_phut` khác cách tính hiện nay (từ exp) là sai.

**Hợp đồng cần jig-svc-setup chốt trước khi tôi làm**
- Tên hàm đọc đệm, ví dụ `keychain.meta(name) -> (co: bool, exp: float | None)`. JWT được giải ở trong `keychain`, giá trị token không ra khỏi hàm.
- Tên hàm bỏ đệm một tên, ví dụ `keychain.forget(name)`.
- Không có hai hàm này thì Argo phải tự giải JWT trên giá trị lấy từ đệm, mà như thế trái D-111.

**Chồng với PRD bỏ phiên PROD**
- Nhánh bỏ phiên PROD bỏ `prod_session.argo_env` (AC-362, `cum.py:33-36`, `argo.py:61`). Đây là cùng đoạn mã của `token_state`.
- Nên làm AC-502 phần Argo sau AC-381, hoặc rebase cẩn thận.

**Cỡ:** S. Hai hàm ở `argo_token.py` và `nguon/argo/login.py`, test ở `man/argo/tests/argo_cau_midnight.py`.

## AC-503 — mỗi tiến trình con đọc Keychain một lần

PRD ghi «cách 2 chạm jenkins, argo, secret». Thực tế phần Argo phải sửa **ở cả hai cách**:
- Tiến trình con `argo_token.py` gọi `to_chuc.export_env()` (`:717`), tức 4 lần `security`, trong đó đã có `ARGO_NONPROD_TOKEN`.
- Sau đó `status()` (`:84`, `:155`, `:339`) và `scope()` (`:88`, `:158`, `:341`) mỗi hàm lại gọi `keychain.get` thêm một lần. Tổng là 6 lần mỗi tiến trình con nonprod.
- Gom 4 lần ở `export_env` bằng `security -i` (cách 1) vẫn còn 2 lần này.

Đề xuất thêm vào AC-503 phần Argo, cỡ S:
- `read_token("nonprod")` trong tiến trình con dùng biến `ARGO_NONPROD_TOKEN` mà `export_env` vừa đặt. Biến này đáng tin vì cầu bỏ mọi biến `ARGO_*_TOKEN` khỏi môi trường con (`argo.py:59`).
- `run`, `app_list` và `sync_client` đọc token một lần, rồi truyền vào hàm kiểm exp và vào `scope`.
- Falsifier: tiến trình con `app-xem sit …` với `security` giả có đếm, số lần > 1 sau AC-503 cách 1 là sai. Hiện là 6, nếu chỉ làm phần Argo mà chưa có cách 1 thì là 4.
- Đây là P7 của XÉT gốc mà PRD chưa nhắc.

## AC-511 — thao tác một app không gọi app-ds khi app đã có trong đệm bảng (P1)

**Hiện trạng**
- `find_app` (`man/argo/cau/argo.py:98-112`) gọi `argo_list()` (`:21-42`, đệm `argo-app` 20 s) TRƯỚC.
- Đệm `argo-bang:<ENV>` chỉ là đường phụ, và chỉ dùng khi còn hạn (`:108-109`, TTL 20 s ở `:345`).
- Màn Latest không gọi `/argo/app`, nên `argo-app` gần như luôn nguội.
- Những chỗ gọi `find_app`:
  - `read_target` (`:260-266`), qua đó là Why?, Links, Revision và Log;
  - `sync_plan` (`:117`), `sync_state` (`:138`), Hard refresh (`:145`);
  - `argo_xoa.open_plan` (`argo_xoa.py:51` qua `read_target`, rồi `:57` gọi thêm lần nữa);
  - `argo_log.download` (`argo_log.py:226`).

**Bẫy mà chữ PRD chưa nói**
- `argo_xoa.work` (`argo_xoa.py:327-328`), `sync_run` (`argo.py:186`) và Hard refresh (`:156-158`) xoá đệm `argo-bang:<ENV>` và `argo-app` sau mỗi việc ghi.
- Nếu AC-511 chỉ «đọc đệm bảng cũ» thì từ app thứ hai của một lô Restart/Reload, `find_app` lại gọi app-ds.
- Vì vậy bản đồ thành viên phải nằm ở khoá riêng, không bị các lệnh `delete_buffer` đó xoá. Có hai cách:
  - khoá `runner.memory[runner.counter_lock("argo-tv:<ENV>")]`, theo Project và tự bỏ khi đổi Project qua `drop_memory`. Cách này không thêm biến module, có lẽ không cần dòng pham-vi;
  - hoặc một dict của module, kèm dòng pham-vi.md.
- Bản đồ được nạp từ mỗi lần `table()` (`:348-376`) và `argo_list()` thành công.

**Đề xuất chữ AC**
- Thao tác một app (Why?, Links, Revision, Logs, Sync mở, Hard refresh, Restart/Reload mở) không gọi app-ds khi app có trong bản đồ thành viên app → (repo, env) của Project.
- Bản đồ cũ tối đa 10 phút (Q1-3), không bị xoá khi bỏ đệm bảng sau việc ghi, và bỏ khi đổi Project.
- Khi dùng bản đồ, vẫn kiểm repo còn trong `config.SERVICES` của Project.
- App không có trong bản đồ thì đi đường cũ (app-ds một lần).
- Việc ghi vẫn đọc lại app ngay trước khi gửi, như hiện nay: `app-xem moi` ở `:124`, `xoa-kiem` ở `argo_xoa.py:146`.

**Falsifier** (test cầu ở `man/argo/tests/argo_cau_midnight.py`, đếm tiến trình con theo lệnh)
- Có đệm bảng SIT chứa app, đệm `argo-app` trống. Gọi `why`, `links`, `sync_plan` và `argo_xoa.open_plan`: mỗi lời gọi có > 0 app-ds là sai (hiện mỗi lời gọi 1).
- Lô Restart 3 app có > 0 app-ds là sai (hiện tối đa 3).
- Đổi Project rồi gọi `why(app của Project cũ)` mà không trả `khong-app` là sai.
- Bản đồ quá 10 phút mà vẫn được dùng là sai.

**Chồng**
- Nhóm 1: không có.
- Bỏ phiên PROD:
  - AC-381 xoá `gate_cluster` ngay cạnh các chỗ gọi `find_app` (`argo.py:121`, `:151`, `:174`, `argo_xoa.py:54`, `:130`). Chỉ là xung đột chữ, không xung đột logic.
  - Docstring `find_app` nhắc «token PROD/phiên PROD», cần sửa theo.
  - XÉT gốc có ý «Compare ≤ max(2 cụm)+10 %» (app-ds hai cụm chạy song song, `argo_token.py:126-145`). PRD đã bỏ ý này. Tôi đồng ý để sau.

**Cỡ:** S–M.

**Ý kiến về Q1-3:** đồng ý dùng bảng cũ tối đa 10 phút, kèm bốn điều kiện:
1. chỉ để xác định app thuộc Project nào (repo, env), không lấy health hay pod;
2. mọi việc ghi vẫn đọc lại app từ Argo ngay trước khi gửi, như hiện nay;
3. bỏ bản đồ khi đổi Project, và khi Project đổi danh sách repo (`at.moved`);
4. app vừa bị xoá khỏi Argo trong 10 phút đó thì tiến trình con trả `khong-app` hoặc 404, câu lỗi giữ nguyên.

Rủi ro còn lại: app vừa đổi tên hay vừa gắn sang repo khác thì bị coi là thuộc repo cũ tối đa 10 phút. Rủi ro này chỉ chạm ghi Activity, không chạm quyền, vì quyền nằm ở token Argo.

## AC-512 — mở log không kéo Why? đầy đủ (P3)

**Hiện trạng**
- `argo_log.target` (`man/argo/cau/argo_log.py:51-61`) gọi `argo.why(app)` (đệm 10 s, `argo.py:313-340`).
- Đệm hết thì đó là một Why? đầy đủ, tức 12–26 request (ĐẾM): app, revision, resource-tree, manifest từng pod, ExternalSecret, events, can-i.
- Đường này chạy khi: mở Logs hay Live, đổi container, bật Previous, Show full, Download, và Refresh sau hơn 10 s.
- Ask Claude (`argo_hoi.py:154-159`) gọi `why` trước rồi mới gọi `target`, nên ở đường đó Why? đã nóng.

**Liên hệ AC-454 (Nhóm 1)**
- AC-454 chỉ cho Why? đọc song song: 20 pod giảm từ 2 605 ms xuống 820 ms. Số request không đổi (commit af0c4da ghi rõ).
- Vậy AC-512 vẫn đáng làm: còn 12–26 request, 0,8–0,9 s trên dịch vụ giả, và tải trên Argo.
- Số «trước» theo thời gian phải đo lại sau khi rebase lên PR #16. Số «trước» theo request (ĐẾM) giữ nguyên.

**Đề xuất chữ AC**
- `target()` không gọi `argo.why` đầy đủ.
- Đệm `argo-why` còn hạn thì dùng (0 request). Nếu không, chạy một tiến trình con nhẹ: resource-tree cộng manifest của đúng một pod, tức 2 request, để kiểm pod thuộc app và container thuộc pod.
- Kết quả đệm theo (app, pod) khoảng 60 s, để đổi container hay bật Previous không đọc lại.
- Tốt hơn nữa là gộp phần kiểm vào chính tiến trình con `argo_token.py log`, để mỗi lần mở log chỉ còn 1 tiến trình con.
- Câu lỗi giữ nguyên: `khong-pod`, `khong-app`, `quyen`.

**Falsifier**
- Đệm `argo-why` đã hết. `GET /argo/log` có > 2 request Argo trước request `/logs?` đầu tiên là sai (hiện 12–26).
- Trong 60 s, đổi container hay bật Previous mà có > 0 request ngoài `/logs?` là sai.
- Mở log mà sinh > 2 tiến trình con là sai.
- Pod không thuộc app, container lạ, hay app ngoài Project mà vẫn có `/logs?` là sai. Đây là check FR-165 có sẵn ở `tests/argo_log.py`.

**Về `tests/argo_log.py` MỒ CÔI**
- Mã: AC-512 **không** cần sửa tệp này. `chu.py ai` xác nhận `man/argo/cau/argo_log.py` thuộc jig-svc-argo. Tệp MỒ CÔI là **`tests/argo_log.py`**, cùng với `tests/argo_why.py`, `tests/argo_xoa.py`, `tests/argo_hoi.py`, `tests/argo_commit.py` và `tests/cum_prod.py`.
- Các check có sẵn ở `tests/argo_log.py:85-100` và `:242-252` kiểm kết quả (`khong-pod`, `khong-app`, không có `/logs?`), không kiểm việc gọi Why?, nên theo mã thì vẫn xanh sau AC-512. Phải chạy lại để chắc.
- Nhưng falsifier «≤ 2 request» chỉ đặt tự nhiên được ở `tests/argo_log.py`: đó là harness duy nhất chạy skill thật với Argo giả có đếm `GOI`.
- Đề nghị lead thêm `tests/argo_*.py` (và `tests/cum_prod.py` nếu phù hợp) vào `tep` của jig-svc-argo trong `.shield/chu.toml`. Các tệp này đã nằm trong `man/argo/tests/TESTS`, và AC-454 đã sửa `tests/argo_why.py`.
- Nếu lead không nhận, tôi dựng Argo giả đếm request riêng trong `man/argo/tests/`. Cách này tốn hơn khoảng một cỡ.

**Chồng:** không chồng với Nhóm 1, không chồng với bỏ phiên PROD.

**Pham-vi:** đệm (app, pod) dùng `runner.memo` thì không cần dòng mới. Dùng dict riêng thì cần dòng mới.

**Cỡ:** M.

## AC-513 — lô Restart/Reload không đọc lại bảng sau mỗi app (P4 + P5)

**Hiện trạng**
- P4: `follow` gọi `load(true)` sau MỖI việc (`man/argo/trang/argo.js:550`), kể cả trong lô (`runBatch` ở `:829-844`, `quiet`). Lô Sync đã gộp còn 1 lần (`:817`).
- P5: mỗi lần bước đổi, `readRow` (`:517-525`, gọi ở `:547`) chạy `GET /argo/bang?repo=&moi=1`, tức tiến trình con app-bang: toàn bộ `/api/v1/applications` cộng 1 resource-tree.
- Trong lúc đó `argo_xoa.work.look` (`argo_xoa.py:212-216`) đã đọc resource-tree, và `xoa-xem` đã trả `cay = tree_summary(nodes)` (`argo_token.py:629-631`).

**Sửa PRD**
- AC đang gộp hai việc mà ghi cỡ S, và falsifier chỉ phủ P4.
- P5 cần cầu đưa `cay` của `look` gần nhất vào job: `/argo/xoa/tien-do` (`argo_xoa.py:177-185`) trả kèm `cay`, trang vẽ dòng từ đó. Đó là cỡ M.
- P5 áp cho cả việc một app, không riêng lô.

**Đề xuất**: tách thành AC-513a và AC-513b, hoặc giữ một AC cỡ M với hai falsifier:
- (a) Lô Restart/Reload N app: `load(true)` chỉ chạy một lần sau lô. Trong lô, app xong không đọc cả bảng; toast tổng dùng bảng của lần đọc cuối lô.
  - Falsifier: `argo_lo.test.cjs`, lô 3 app, đếm `GET /argo/bang` không có `repo=` mà có `moi=1`. Khác 1 là sai (hiện 3).
- (b) Giữa các bước, việc một app hay lô đều không gọi `/argo/bang?repo=`. Dòng vẽ từ `cay` của `/argo/xoa/tien-do`.
  - Falsifier: test DOM giả đếm `GET /argo/bang?…repo=` trong lúc job chạy, > 0 là sai (hiện bằng số lần đổi bước).
  - Thêm (e2e Argo giả): `argo.jsonl` có > 0 `GET /api/v1/applications` (danh sách) trong lúc job chạy là sai.

**Chồng**
- Không chồng với Nhóm 1.
- Bỏ phiên PROD: AC-380 sửa lô ở `argo.js` (bỏ qua app thiếu quyền), cùng hàm `runBatch`, nên có xung đột chữ.

**Pham-vi:** không có biến module mới. `jobs` đã có, chỉ thêm trường `cay`.

**Cỡ:** M (a là S, b là M).

## AC-514 — mở hộp Restart không bắt đọc Why? mới; một Restart hỏi can-i ≤ 1 (P6)

**Hiện trạng (ĐẾM)**
- Mở hộp:
  - `open_plan` gọi `argo.why(app, True)` (`argo_xoa.py:58`). Đây là Why? đầy đủ bỏ đệm, có 1 can-i ở `argo_token.py:468`.
  - Sau đó `xoa-ke-hoach` (`:63`) hỏi can-i lần 2 (`argo_token.py:632`).
  - Kiểu `rs` chạy thêm `xoa-xem` (`:86`).
- Gửi:
  - `xoa-kiem` (`argo_xoa.py:146`) hỏi can-i lần 3;
  - mỗi tiến trình con `xoa` (`:220`) hỏi thêm 1 lần.
- Tổng: Restart pods (kiểu `rs`) = 4 can-i, 3 tiến trình con lúc mở, 2 lúc chạy. Kiểu `restart` theo pod = 3 + N can-i.

**Sửa PRD (ngữ nghĩa)**
- FR-166 và docstring `argo_xoa.py:121` nói «hỏi can-i ngay trước khi ghi». Đệm 60 s là đổi ngữ nghĩa đó, nên cần Authority gật (Q1-7).
- Bù lại: Argo vẫn chặn bằng 403 ở phía server. PRD bỏ phiên PROD đã chốt «học false từ 403» (Q-A).
- AC-380 (bỏ phiên PROD) thêm `GET /argo/quyen` hỏi `can-i applications/{sync,delete}` theo app.
- AC-514 **phải dùng chung một đệm** với AC-380, khoá (cụm, project Argo, app, hành động), ≤ 60 s. Nếu không, hai PRD dựng hai đệm can-i khác nhau.
- Đề nghị làm AC-514 sau AC-380.

**Đề xuất chữ AC**
- Mở Restart (`rs`), Restart theo pod, hay Delete pod: không gọi Why?.
  - Thứ tự pod lấy từ `xoa-ke-hoach`. `day_luc` gọi thẳng `last_push(env)`.
  - `xoa-ke-hoach` trả luôn `cay`, để kiểu `rs` không cần `xoa-xem` riêng.
- Reload/Delete Secret cần thông tin ExternalSecret thì dùng Why? trong đệm (≤ 10 s), hết đệm mới đọc mới.
- can-i:
  - lúc mở và lúc chạy dùng đệm chung ≤ 60 s;
  - `xoa-kiem` trả `co_xoa`, cầu truyền kết quả cho các tiến trình con `xoa` cùng việc, để chúng không hỏi lại;
  - số can-i không tăng theo số pod.

**Falsifier** (đếm `GET …/can-i/…` và tiến trình con ở Argo giả của `argo_cau_midnight.py` / `tests/argo_xoa.py`)
- Một Restart (`rs`) gửi trong vòng 60 s sau khi mở hộp: > 1 can-i là sai (hiện 4). Gửi sau 60 s: > 2 là sai.
- Restart theo pod với 3 pod: > 2 can-i là sai (hiện 6).
- Mở hộp Restart: > 1 tiến trình con hoặc > 0 request manifest pod là sai.
- Token bị thu quyền giữa chừng (Argo giả trả 403 ở DELETE): báo `quyen` và job dừng. Nếu không thì sai.

**Pham-vi:** đệm can-i dùng `runner.memo` thì không cần dòng mới. Nếu AC-380 dựng dict riêng thì dùng chung dòng của nó.

**Cỡ:** M. PRD ghi S–M; tôi nâng vì đụng `open_plan`, `run`, `work` và hai lệnh của `delete_job`.

## AC-515 — ô tìm log ở Show full vẽ ≤ 2 000 dòng, có debounce (P8)

**Hiện trạng**
- `paint` (`man/argo/trang/argo.js:1055-1072`) dựng lại `innerHTML` cho MỌI dòng. Mỗi dòng khớp tạo thêm một `RegExp`.
- Ô tìm (`:1191`) gọi `paint` ở mỗi phím, không có debounce.
- Show full giữ tới 50 000 dòng (`argo_log.FULL_LINES`, AC-259). ĐO: 13–17 MB HTML mỗi phím, dựng chuỗi mất 30–92 ms.
- Lần đầu mở Show full (`readOnce`) cũng dựng đủ 50 000 dòng.

**Sửa PRD**
- «Vẽ ≤ 2 000 dòng» đi ngược AC-259, FR-198 và chữ ở chân khung «Showing the whole run · N lines»: người dùng hiện cuộn được tới dòng đầu của 50 000 dòng. Cắt cứng là đổi hành vi, trong khi PRD nói «không đổi giao diện». Cần Authority chọn (Q1-8):
  - (a) Cửa sổ ảo: chỉ dựng khoảng 2 000 dòng quanh chỗ đang xem hay quanh dòng khớp hiện tại. Phần đệm trên/dưới giữ chiều cao, cuộn vẫn tới mọi dòng. Không đổi chữ. Wrap bật thì chiều cao dòng không đều, nên phải ước theo dòng, cuộn nhảy nhẹ. Cỡ M.
  - (b) Cắt cửa sổ 2 000 dòng (cuối, hoặc quanh dòng khớp hiện tại; ↑/↓ dời cửa sổ). Chân khung đổi thành «Showing lines a–b of N · Download has every line». Đổi chữ, lệch prototype (cần mã M-A12 miễn trừ). Cỡ S–M.
- Cả hai cách:
  - số khớp «x of N lines» đếm trên MỌI dòng, không đếm trên phần đã dựng;
  - Copy và Download giữ đủ;
  - dựng sẵn `RegExp` một lần;
  - áp cho cả lần mở Show full đầu tiên, không chỉ khi gõ.

**Falsifier** (test DOM giả trong `argo_midnight.test.cjs`, 50 000 dòng)
- Một phím dựng > 2 000 `.ag-ln` là sai.
- 5 phím trong 100 ms mà `paint` chạy > 1 lần là sai.
- Mở Show full lần đầu dựng > 2 000 `.ag-ln` là sai.
- Từ khoá chỉ khớp dòng thứ 10 (ngoài cửa sổ cuối) mà «x of N» báo 0, hoặc ↑/↓ không tới được dòng đó, là sai.
- Copy trả < 50 000 dòng là sai.

**Chồng:** không chồng với Nhóm 1, không chồng với bỏ phiên PROD. Kiểm 1:1 với prototype (`tests/proto`) thì xem lại trạng thái log nếu chọn (b).

**Cỡ:** M.

## Cần chủ khác hoặc lead
- jig-svc-setup: API đệm (`meta` hay `exp`, `forget`) trong `keychain.py` cho AC-502. Chốt tên trước khi Argo làm.
- Lead:
  - nhận `tests/argo_*.py` về jig-svc-argo (chu.toml) hay để tôi dựng Argo giả riêng (AC-512, AC-514);
  - thêm phần Argo vào AC-503;
  - sửa cỡ AC-513 và AC-514 thành M;
  - ghi thứ tự: AC-514 sau AC-380, AC-502 phần Argo sau AC-381.
- pham-vi.md (`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`): chỉ cần dòng mới nếu AC-511, AC-512 hay AC-514 dùng dict của module thay cho khoá `runner.memo` / `runner.memory`. Tôi định dùng khoá `runner`, nên dự kiến không cần dòng nào. Nếu cần, plan sẽ nêu.
- Lõi: không chạm. Stack: không cần gì mới.

## Câu hỏi mới cho Authority
- Q1-7: Restart/Reload/Delete có được dùng câu trả lời can-i đệm ≤ 60 s thay cho «hỏi ngay trước khi ghi» (FR-166) không? Argo vẫn chặn bằng 403.
- Q1-8: Show full của log chọn (a) cuộn ảo, giữ nguyên chữ, hay (b) cửa sổ 2 000 dòng có chữ «Showing lines a–b of N»?
