# XÉT PRD v3 — phần Argo (jig-svc-argo), 2026-12-17

Nhánh release/2.4.4, PRD ở commit caded02. Mã Argo không đổi kể từ XÉT v2 (`git log` của `argo_token.py`, `man/argo/cau/argo.py`, `argo.js`: commit cuối d5c892d).
Chỉ đọc mã, không sửa mã, không sửa prd.md, không chạy Argo thật (Q-B).

Tổng: **CHẶN 2** (một cái chỉ chặn khi giữ AC-709) · **NÊN SỬA 8** · **NHỎ 14**.

## A. CHẶN

**C1. AC-707: falsifier «> 1 request» không đạt được nếu không nói tọa độ ExternalSecret lấy từ đâu.**
- Một request (GET `/resource` của ES) cần đủ tên, ns, group, version của ES. PRD cho thêm `es_ns`, `es_nhom`, `es_ban` vào `tree_summary` và `table()`, nhưng không nói cầu lấy chúng từ đâu khi trang gọi `/argo/vi-sao?phan=aws`.
- Đệm `argo-bang:ENV` chỉ sống 20 s (`argo.py:548`, `TABLE_TTL`). Người dùng mở rộng dòng sau 20 s là ca thường, và lúc đó cầu không còn cây của app.
- `read_target` (`argo.py:335-342`) gọi `find_app`. Nếu `argo-tv` nguội thì nó chạy `argo_list`, tức `app-ds` GET danh sách của mọi cụm (`argo.py:185`, `:21-33`).
- Vì vậy chỉ còn hai cách, PRD phải chọn một:
  - (a) Trang gửi `es`, `es_ns`, `es_nhom`, `es_ban` lấy từ dòng của bảng. Cầu cố định `kind=ExternalSecret` và chỉ rút khoá AWS, không trả gì khác. Argo đã chặn resource ngoài cây của app. Như vậy là tin trang ở mức tọa độ; PRD phải ghi rõ chuyện này cùng lý do an toàn.
  - (b) Cầu đọc lại tree khi đệm bảng hết hạn. Khi đó falsifier phải đổi thành «> 1 request khi đệm bảng còn hạn; > 2 khi đã hết».
- Thêm vào falsifier: «`argo-tv` nguội mà `phan=aws` chạy `app-ds`» là sai, hoặc ghi đó là đường lùi được phép.
- **Đề nghị:** chọn (a), thêm một dòng vào §1 (bất biến FR-133) nói tọa độ ES là dữ liệu trang gửi lên nhưng bị giới hạn ở kind ES của app đã qua `read_target`.

**C2. AC-709 (chỉ chặn khi Q1-4(b) được gật): khoá `argo-cum:<cụm>:<tập env>` không bỏ được ở các điểm PRD đòi bỏ.**
- `runner.delete_buffer` chỉ xoá **đúng một khoá**. Với `every=True` thì xoá khoá có đuôi `|<lock>` (`cau/runner.py:656-659`). Không có xoá theo tiền tố.
- Đăng nhập (`login.py:78,99`, `every=True`) vì vậy phải biết đúng chuỗi tập env của **mọi** Project. Tập env có thể khác nhau giữa các Project, nên không làm được.
- Đường còn lại là ghi thẳng `runner.memory`, nhưng D-129 cấm.
- E-A12 viết «khoá gồm tập env (như `tim()`)», nhưng `tim()` **không** đưa tập env vào khoá. Nó dùng khoá `argo-tim:<cụm>`, cất `envs` trong giá trị, và đọc lại khi lệch (`argo.py:647-650`). Hai ý này trái nhau.
- **Đề nghị:** đổi thành khoá `argo-cum:<cụm>` và lưu `envs` trong giá trị. Lệch thì `memo(..., new=True)`, đúng như `tim()`. Sửa E-A12 theo đó, và falsifier «PREPROD đổi cụm» giữ nguyên.

## B. NÊN SỬA

**N1. AC-706 và AC-513: hai định nghĩa trái nhau về `load(true)` cuối một app; chữ «vẫn một lần» ở Việc 6 sai với mã hiện tại.**
- Hiện tại `follow` gọi `load(true)` **không điều kiện** (`argo.js:758`), kể cả khi `quiet`. Nhánh Restart/Reload của `runBatch` (`:1052-1070`) không có `load` cuối, nên lô Restart N app đang đọc bảng N lần, không phải một.
- Plan AC-513 của PRD 12-10 (`prd-jig-tang-toc-2026-12-10/plan/jig-svc-argo.md:159-161`, `:179`) ghi:
  - `follow`: `if (!opt.quiet) await load(true)`;
  - `runBatch`: thêm một `load(true)` trước `batchDone`;
  - test «xong việc một app thì đúng 1 lần `load(true)`».
- Test đó trái AC-706 Việc 5: sau khi ghi một app chỉ được `readRow`.
- **Đề nghị:** §4.7 AC-513 ghi thêm hai ý:
  - «một app: AC-706 thay `load(true)` bằng `readRow`; bỏ assert "1 lần `load(true)`" của plan 12-10»;
  - «lô Restart/Reload: `follow` quiet không đọc bảng; `runBatch` thêm một `load(true)` sau vòng (giống `:1048`)».
- Sửa AC-706 Việc 6 thành «lô Sync, Hard refresh lô **giữ** một lần; lô Restart **thành** một lần (AC-513)».

**N2. AC-706: falsifier «> 2 request» thiếu chữ «cho dòng», nên làm đúng vẫn đỏ.**
- Hard refresh một app gồm hai phần:
  - lệnh `app-xem … cung`, 1 GET `?refresh=hard` (`argo.py:229`);
  - đọc dòng: GET app + tree, 2 request.
- Cả luồng là 3 request. XÉT v2 ghi «> 2 request Argo **cho dòng**»; v3 đã mất chữ đó.
- **Sửa thành:** «phần đọc dòng sau Hard refresh có > 2 request, hay > 1 tiến trình con đọc».

**N3. AC-706: falsifier «dòng khác trong DOM đổi» không bắt được việc vẽ lại cả bảng.**
- `load(true)` vẽ lại cả bảng bằng dữ liệu y hệt, nên nội dung chữ không đổi và falsifier vẫn xanh trên mã cũ.
- **Sửa thành:** «phần tử `[data-app]` của dòng khác bị thay (so tham chiếu nút trước/sau)», hoặc «Argo giả đổi health của dòng khác giữa hai lần đọc, mà dòng đó đổi theo».

**N4. D-129 «màn không ghi thẳng `runner.memory`» trái với mã Argo đang có và với AC-706.**
- Argo đang ghi thẳng ở ba chỗ, đều dưới `du_an.guard`:
  - `argo-tv` (`argo.py:81`);
  - `argo-cani` (`argo.py:422`);
  - `argo-ngoai` (`argo.py:613`).
- AC-706 phải gọi `_remember` cho khoá mới `argo-bang:ENV:repo:app`. Đọc đúng chữ D-129 thì việc đó là vi phạm.
- **Đề nghị:** D-129 ghi miễn trừ cho «ánh xạ màn tự quản dưới `du_an.guard`, thay cả dict mỗi lần ghi (AC-511, AC-552, AC-380)», hoặc nói rõ luật chỉ áp cho **mã mới**. AC-713 chỉ kiểm luồng, không kiểm chuyện ghi `memory`, nên không bị ảnh hưởng.

**N5. AC-709: thiếu điểm đăng nhập của Setup, nên phải đổi tệp của chủ khác.**
- Đăng nhập Argo bỏ đệm `argo-app` ở **bốn** chỗ, không phải hai:
  - `nguon/argo/login.py:78`, `:99` (của tôi);
  - `man/setup/cau/setup.py:62` (dán hay thử token);
  - `man/setup/cau/midnight.py:469` (Sign in Argo PROD).
  - Hai chỗ sau là tệp của jig-svc-setup.
- E-A14 đòi bỏ `argo-cum` khi đăng nhập. Thiếu hai chỗ Setup thì sau khi đăng nhập PROD, `argo-cum:prod` vẫn mang RBAC của token cũ.
- **Đề nghị:** AC-709 ghi đủ bốn điểm, và §7 thêm Setup vào AC-709. Cách khác: một hàm `argo.forget_lists()` ở màn Argo, để Setup gọi một dòng.
- Thêm điểm ghi `argo_xoa.py:329-330` vào danh sách «mọi điểm ghi» cho tường minh.

**N6. AC-706: thiếu edge mới — `argo-tv` của các app khác không còn được làm mới, nên lần mở kế hoạch sau 600 s phải chạy `app-ds`.**
- Hiện tại mỗi lần ghi kết thúc bằng `load(true)`. Lần đọc đó chạy `_remember` cho **mọi** app của env (`argo.py:582`).
- Sau AC-706, chỉ app vừa ghi được làm mới. Người dùng ghi lần lượt nhiều app trong hơn 10 phút mà không bấm Refresh sẽ gặp chuỗi sau:
  - `find_app` của app khác không thấy mục trong `argo-tv` (`:176`);
  - `argo-bang:ENV` đã bị lần ghi bỏ (`:181`);
  - nên rơi xuống `argo_list`: `app-ds` đọc mọi env, mọi cụm, trần 90 s.
- Lần mở Sync hay Restart đó chậm hơn trước.
- **Đề nghị:** thêm E-A18 và chọn một trong hai:
  - chấp nhận, và ghi ở B-7 «mở kế hoạch của app khác sau 10 phút không Refresh có thể chậm như lần mở màn đầu»;
  - hoặc `find_app` lùi về `table(env)` của env theo tiền tố tên, chỉ một env, thay vì `argo_list`.
- Falsifier: «sau 601 s, Sync app B (không ghi trước đó) mà chạy `app-ds`» đỏ hay xanh tuỳ lựa chọn.

**N7. `tests/jk_argo_loi.py` (tệp mồ côi, Q1-7): PRD chỉ ghi «đỏ», chưa ghi việc phải sửa.**
- Mutant T12 (`tests/jk_argo_loi.py:62`) neo vào chuỗi `if (cur && el.isConnected && b.at !== seen) { seen = b.at; readRow(cur); }` (`argo.js:755`).
- Bộ cài lỗi đòi «đoạn đúng phải có đúng một lần» (`:20`). AC-513 đổi dòng đó (dùng `x.cay`), nên jk_argo_loi hỏng vì neo mất, không phải vì test thật đỏ.
- **Đề nghị:** AC-706 và AC-513 ghi thêm mấy việc:
  - viết lại T12 theo đường `cay`;
  - thêm mutant «`app=` không khớp `_member` vẫn đi đường theo tên», «chỉ lùi khi 404, bỏ qua 403», «`readRow` sau ghi đòi job còn chạy»;
  - mỗi mutant phải có test bắt.

**N8. AC-707: thiếu điểm bỏ đệm `argo-aws:<app>` (E-0.10).**
- Khoá AWS đổi khi spec của ES đổi, tức sau Sync hay Hard refresh.
- **Đề nghị:**
  - `sync_run` (`argo.py:259-260`), `hard_refresh` (`:231-233`), `argo_xoa` cuối việc (`argo_xoa.py:329-330`) bỏ `argo-aws:<app>`, cạnh `argo-why`;
  - đổi Project thì tự bỏ (`drop_memory`);
  - falsifier: «Sync xong mở rộng lại trong 10 s mà khoá AWS cũ».

## C. NHỎ

1. **Số dòng sai:**
   - AC-707 `argo.py:589-595` → **`:573`**: chỗ `table()` chép trường; 589-595 là `_seen`.
   - AC-706 `argo.py:568-600` → **`:551-584`**: `table`, `memo` ở `:581-583`.
   - AC-709 `argo.py:653-654` → **`:647-650`**: `tim` so `envs`.
   - AC-709 `argo_token.py:209` nằm trong `app_list` (Compare), không phải `app-bang` → **`:352-363`** (`app_table`, GET + `rows_of`).

   Ba số đầu do XÉT v2 của tôi ghi lệch.
2. **AC-707 thiếu tệp:**
   - `man/argo/cau/__init__.py:25`: route `vi-sao` đang ép `doc=True`; nhánh `phan=aws` phải đi `read_target`;
   - `argo.py:510-543`: `why()`, hoặc hàm mới cạnh nó;
   - `argo_token.py:938`: dòng chia lệnh con mới;
   - `secret_rows` `:643-656`: tách hàm rút khoá để dùng chung.
3. **§5.9 ánh xạ lệch một ô:**
   - v2 E-A9 (khoá đệm `argo-bang:ENV:repo:app`) không thành E-A7. Nó đã vào AC-706 Việc 4. E-A7 của v3 (phân loại lỗi) lấy từ v2 AC-706 mục 4.
   - Sửa ô thành `E-A9 → (AC-706 Việc 4)`, và thêm `AC-706 mục 4 (v2) → E-A7`.
   - Mọi edge còn lại của v2 đều có chỗ: E-A4b, E-A6..E-A8, E-A10..E-A16, B-10, B-11, E-0.12, falsifier AC-503 prod 5, POD_PAR (D-126).
4. **D-126 «tối đa 3 + 8 luồng»** thiếu luồng `secret_rows` (`ThreadPoolExecutor(1)`, `argo_token.py:584-586`), cũng gọi Argo. Đúng là 3 + 8 + 1 = 12. Pool đó có từ AC-454, thuộc miễn trừ pool cũ; chỉ cần sửa con số.
5. **Ngưỡng thời gian gần số ước tính** (D-124):
   - AC-708: 650 ms so với khoảng 555 ms ước tính;
   - AC-710: 1,5 s so với khoảng 1,3 s (con Python cộng Keychain).
   - Thêm cổng theo t0: request events và tree bắt đầu trước khi cái kia xong; con của hai cụm cùng chạy. Thời gian ghi vào `do.md`.
6. **AC-706, chữ «với `argo-tv` ấm»** chỉ gắn ở gạch đầu, mà gạch Sync và Restart cũng cần.
   - Lý do: `syncWatch` gọi `/argo/sync?app=` (`argo.js:889`) → `find_app`. Nếu `argo-tv` nguội thì `argo-bang:ENV` đã bị `sync_run` bỏ, và `app-ds` sẽ GET danh sách.
7. **AC-706 chưa nói hai đường lỗi đọc dòng hay đọc bảng:**
   - `follow` khi job **dừng** (`argo.js:758` chạy trước nhánh `b.fail`);
   - `hardRefresh` khi POST hỏng (`:939`).

   Đề nghị: cả hai giữ `load(true)`, như «đường lỗi» ở Việc 6.
8. **E-K1 «Không sửa `login.py`»** đọc như cấm, mà AC-709 sửa `login.py:78,99`. Ghi rõ là «AC-502 không sửa».
9. **E-0.11:**
   - cầu giả 1:1 `man/argo/tests/trang_thai.cjs:110-111` nên lọc theo `app=`. Không lọc thì trang vẫn `find` theo tên nên không hỏng.
   - Đo 1:1 Argo không dùng `TRANG_THAI=tat-ca`, vì nó ghi `docs/.../do-1-1/argo.md` ngoài scope. Ghi «chạy từng trạng thái».
10. **Argo giả** đã có `MODE app403` cho app **có** trong store (`man/argo/tests/argo_cau_midnight.py:149-150`). Chế độ mới là «app không có trong store thì 403» (`:146-147` đang trả 404). Ghi rõ để khỏi nhầm là đã có.
11. **AC-706 và AC-513 cùng một commit** là hai việc cỡ M trong một commit. Đề nghị cho phép «AC-513 trước, AC-706 sau, cùng nhánh». XÉT v2 đã nêu, v3 ép cùng commit mà không ghi lý do.
12. **AC-709, đường `argo-cum`** vẫn phải gắn `src` mới của `prod_src` ngoài đệm (AC-379, `argo.py:560`, `:584`). Thêm vào falsifier «PROD dùng danh sách nonprod»: «`src` PROD lấy từ đệm».
13. **AC-706 Việc 4:** `hard_refresh` phải giữ thứ tự `find_app` trước khi bỏ đệm (AC-328, `argo.py:220-233`). Khoá mới bỏ sau khoá `:repo`.
14. **E-A3 (đo trên Mac):** script do chủ màn viết chỉ được GET một tên không tồn tại, không ghi gì (Q-B). Authority chạy.

## D. Falsifier có đỏ trên mã hiện tại không
| AC | Falsifier chính | Mã hiện tại | Kết luận |
|---|---|---|---|
| 706 | Hard refresh 1 app có GET danh sách | `hardRefresh` → `load(true)` (`argo.js:939`) → `app-bang` GET `/applications` (`argo_token.py:360`) | đỏ, đúng |
| 706 | Sync 1 app có GET danh sách | `load(true)` (`argo.js:918`) | đỏ, đúng |
| 706 | `argo-tv` rỗng, `app=` lạ, Jenkins 1 repo, app xoá 403/404 | chưa có đường theo tên | xanh (canh golden, đúng D-124) |
| 706 | dòng khác trong DOM đổi | vẽ lại cả bảng nhưng cùng chữ | **xanh sai**: xem N3 |
| 707 | > 1 request khi mở rộng | `readAws` gọi Why? đủ (`argo.js:683`), 6+ request | đỏ, đúng |
| 707 | app `argo-ngoai` đọc được ES | route ép `doc=True` (`__init__.py:25`), nên đọc được | đỏ, đúng |
| 708 | > 650 ms | tuần tự khoảng 6 × 0,15 + chi phí con ≈ 1 s | đỏ, đúng |
| 709 | SIT → UAT trong 20 s có GET danh sách | mỗi env một `app-bang` | đỏ, đúng |
| 710 | hai cụm 1 s mà > 1,5 s | vòng tuần tự (`argo_token.py:174-191`) ≈ 2,3 s | đỏ, đúng |
| 513 | lô N app đọc bảng > 1 lần | `follow` `load` không điều kiện (`:758`) → N lần | đỏ, đúng |
| 503 | nonprod > 4, prod > 5 `security` | chưa có `_con` (6 lần) | đỏ, đúng |

## E. Trí nhớ của tôi so với PRD v3
| Nguồn | Điều đã ghi | PRD nói gì | Đã xử lý? | Đề nghị |
|---|---|---|---|---|
| bay.md:36 | `/argo/bang?repo=` vẫn GET cả danh sách | AC-706 đường theo tên | có | — |
| bay.md:37 | `redirect_stderr` chung, nhận 404 theo chữ | D-130, E-A7, E-A10 | có | — |
| bay.md:38 | `SystemExit` trong luồng | D-130, E-A11 | có | — |
| bay.md:39 | Argo thật trả 403 cho app không có (SUY) | E-A3, đo Mac ở AC-711 | có | NHỎ-10, NHỎ-14 |
| bay.md:40 | `readRow` thoát khi job xong | AC-706 Việc 5 | có | — |
| bay.md:41 | manifest ES cần group, version, ns | AC-707 `es_ns`/`es_nhom`/`es_ban` | một phần | **C1**: chưa nói lấy từ đâu khi đệm hết hạn |
| bay.md:7 | `hard_refresh` gọi `find_app` trước khi bỏ `argo-bang` | AC-706 Việc 4 thêm khoá bỏ | không nhắc | NHỎ-13 |
| bay.md:6 | `sync_run` bỏ `argo-app` sau Sync | N6 (find_app rơi `app-ds`) | không | **N6** |
| bay.md:8-9 | biến module mới ở `man/argo/cau` → `pham-vi.md` | không nhắc | không cần: AC mới chỉ thêm khoá memo, không biến module ở `man/argo/cau` | — |
| bay.md:22-31 | DOM giả: JOBS `rs`/`nap` thiếu bước; đếm toast bằng Set; AC-327 ở cuối tệp | AC-706 viết lại test `argo_midnight` và `argo_lo` | không cần ở PRD | nhắc phiên LÀM |
| bay.md:35 | `e2e_argo_midnight_wk.sh` ngoài scope → khối e2e mới phải báo lead | AC-706 có thể thêm khối e2e | không | lead thêm scope nếu có khối e2e |
| hop-dong.md:4-5 | đường ghi mới → TYPE_ALWAYS/ROUTES | AC-707 dùng lại route; AC-706 thêm tham số | có, không route mới | — |
| hop-dong.md:8 | `src` PROD lấy ngoài đệm bảng (AC-379) | AC-709 không nhắc | không | NHỎ-12 |
| hop-dong.md:12-13 | action mới vào Activity chạm vo + jenkins | không action mới | có | — |
| hop-dong.md:22 | `hardRefreshMany` một `load`, không toast từng app | AC-706 Việc 6 giữ | có | — |
| hop-dong.md:23 | `batch` → `runBatch` | AC-513 thêm `load` cuối nhánh Restart | chữ «vẫn» sai | **N1** |
| hop-dong.md:34 | Jenkins cột Argo gọi `app-bang` (anh.py), phải giữ đường | `--ten`, `--cum` không truyền ở anh.py; §5.8 đã sửa | có | — |
| hop-dong.md:35 | không ghi bản thiếu pods vào `argo-why` | AC-707 khoá `argo-aws` riêng | có | N8 (điểm bỏ) |
| quyet-dinh.md:3 | token PROD bền trong Keychain, `NO_EXPORT` | D-127 prod 6 → 5 | có | — |
| quyet-dinh.md:6 | Q-A quyền null = nút bật | B-7: `/argo/quyen` không gọi lại sau khi ghi một app | có, không đổi Q-A | — |
| quyet-dinh.md:7 | Q-B không chạy Argo thật ở phiên LÀM | E-A3 Authority đo trên Mac | có | NHỎ-14 |
| gia-lap.md:7 | app 1 của e2e lô không là ledger | AC-706 đọc dòng chỉ GET | không ảnh hưởng | — |
| gia-lap.md:11-12 | Argo giả chỉ ghi q khi `tra(..., q)` | đếm GET danh sách và GET theo tên | không nhắc | phiên LÀM phân biệt `/applications` với `/applications/<tên>` |
| thu.md:8 | không `TRANG_THAI=tat-ca` (ghi ngoài scope) | E-0.11 «`make do-1-1` xanh» | không | NHỎ-9 |
| MEMORY.md (Đang dở) | chờ lead chốt POD_PAR, AC-709 | D-126 chốt POD_PAR; AC-709 chờ Q1-4 | một phần | đã cập nhật trí nhớ |
| bay.md:5 | `runner.memo` không gộp lời gọi đồng thời | AC-712: memo đã single-flight (`runner.py:543`, `:583`) | trí nhớ cũ sai | đã sửa trí nhớ |

## F. Chủ khác, lõi, stack
- **Lõi:** không. C2 dùng khoá theo kiểu của `tim()`, không cần xoá theo tiền tố trong `runner`.
- **Setup:** có, nếu giữ AC-709 (N5: `setup.py:62`, `midnight.py:469`).
- **Jenkins:** chỉ chạy lại `jenkins_argo.test.cjs`.
- **Stack:** không. Dùng `concurrent.futures` và `threading.local` của stdlib.
