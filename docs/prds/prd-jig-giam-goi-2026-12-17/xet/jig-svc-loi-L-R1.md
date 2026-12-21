# XÉT L-R1 (= G-P1) và R-2 — jig-svc-loi, 2026-12-21, nhánh release/2.4.4 (2d87e0e)

## 1. Nguyên nhân: XÁC NHẬN
- `cau/runner.py:624-631` — lượt dẫn chạy `func()` rồi `finally` gỡ `fk` khỏi `_flights` (`:630`) và `done.set()` (`:631`).
- `cau/runner.py:651` (memo) và `:677` (_refresh) gọi `_settle` SAU đó; `_settle` mới lấy `du_an.guard` ở `:692`, so thế hệ `:697`, ghi `:704`.
- `cau/runner.py:733-736` — `delete_buffer` chỉ tăng thế hệ cho khoá có trong `memory` hoặc `_flights`; riêng khoá thường thêm `own` (`:736`). Dạng `starts`/`every` không có gì phủ khoá «đã xong func, chưa _settle».
- Người chờ (không dẫn) cũng nhận `(f.value, g)` cùng `g` cũ (`:621-622`) rồi `_settle` → cũng ghi bản cũ.

Chuỗi sự kiện (dạng thật, không cần chen micro giây):
1. A: `memo("mr-xem-42")`, chụp g0 (`:645`), vào `_single_flight`, `func()` GET MR (trước gộp).
2. C giữ `du_an.guard` (ghi `du-an.json`, khoá job, hay một `memory.pop` bất kỳ — mọi pop/clear đều lấy guard, `:52-71`).
3. B gộp MR xong → `drop_details()` → `delete_buffer("mr-xem-", starts=True)` (`nguon/gitlab/client.py:112`) → xếp hàng chờ guard (`:732`).
4. A xong `func()`, `finally` gỡ `fk` (`:630`), xếp hàng chờ guard ở `_settle` (`:692`).
5. C nhả. B lấy guard trước: chụp `_flights` (`:733`) — không còn `fk`; `memory` chưa có khoá → không tăng thế hệ. B trả về.
6. A lấy guard: `_gen == g0` → ghi bản trước gộp vào đệm. Ngăn kéo MR hiện bản cũ tới hết hạn đệm.
Cùng khe: `delete_buffer("argo-cani"|"argo-app", every=True)` (`nguon/argo/login.py:78-79,100-101`, `man/setup/cau/setup.py:62-63`, `man/setup/cau/midnight.py:481`), `delete_buffer("argo-bang:ENV:", starts=True)` (`man/argo/cau/argo.py:224`).
Không dính: khoá thường (`:736` luôn tăng), `memory.clear()` (`_xoa_het` toàn cục), `drop_memory` (`du_an.touch` làm `outdated()`).

## 2. Tái hiện: ĐƯỢC, không sửa cây làm việc
Script ngoài cây: `/private/tmp/claude-501/-Users-phuonglh-jig-app/e7c39fee-182f-43f1-831c-c30f8f9e3953/scratchpad/repro_lr1.py` (môi trường giả như `tests/dem_the_he.py:20-37`, `PYTHONDONTWRITEBYTECODE=1`).
- Vá `runner._settle` trong script bằng cổng Event (dừng A giữa `_flights.pop` và `_settle`), gọi xoá trong khe:
  - `starts=True` (mr-xem-): HỎNG, gen 1→1, đệm giữ `{"ban":"CU"}`.
  - `every=True` (argo-cani): HỎNG. `every+starts` (argo-bang:SIT:): HỎNG.
  - Đối chứng khoá thường và `memory.clear()`: ok (gen tăng, đệm rỗng).
- Không vá gì, tranh guard thật theo chuỗi 1-6 ở trên: **200/200** lần bản cũ còn trong đệm.
- Biến thể B đến SAU khi A đã chờ guard: 0/200 (A thường lấy guard trước). Tức là khe mở chắc chắn khi B đã chờ guard trước lúc A xong func — guard dùng chung nên điều này không hiếm.

## 3. AC đề xuất
**AC-mới (lõi, L-R1):** Sau khi `delete_buffer(lock, starts=True)` hay `every=True` trả về, không lượt đọc nào bắt đầu (chụp thế hệ) trước lời gọi đó ghi được vào khoá khớp — kể cả lượt đã xong `func()` mà chưa vào `_settle`, lượt `_refresh` nền và người chờ gộp vào lượt đó. Khoá không khớp tiền tố (env khác cùng đầu chữ, Project khác khi không `every`) vẫn được ghi.
- Falsifier: (a) chặn `_settle` bằng Event, gọi `delete_buffer("x-", starts=True)` / `("y", every=True)` trong khe, nhả → `memory` có khoá với giá trị cũ là hỏng; (b) chuỗi tranh guard 1-6 không vá → còn bản cũ lần nào là hỏng; (c) `delete_buffer("argo-bang:SIT:", starts=True)` mà lượt `argo-bang:SITX:…` bị bỏ ghi là hỏng (quá tay).
- Cách vá gợi ý (chỉ `cau/runner.py`): ghi thế hệ theo tiền tố — `delete_buffer` dạng starts/every gán `_tien_to[(mẫu khớp)] = next(_dem)`; `_gen(k)` = max(`_the_he[k]`, `_xoa_het`, mọi mục `_tien_to` khớp k). Số mục cố định theo chỗ gọi × Project. Bỏ được phép chụp `_flights` ở `:732-734`. Phương án khác (giữ `fk` trong `_flights` tới hết `_settle`) đụng `single_flight` công khai và người chờ, rối hơn.
- Cỡ: **S**.

**AC-mới (lõi, R-2):** `memory.clear()` làm rỗng `_the_he` (và `_tien_to` nếu có) — an toàn vì `_xoa_het` mới lớn hơn mọi số cũ.
- Falsifier: sau `memory.clear()` mà `len(runner._the_he) > 0`, hoặc có khoá k mà `_gen(k)` sau clear < trước clear.
- Cỡ: **S**. Gộp chung commit với L-R1 được.

## 4. Chạm ai
- Mã: chỉ `cau/runner.py` (lõi) → mọi màn mất bằng chứng e2e. Bên gọi (git, argo, setup) không phải đổi.
- QC: thêm ca vào `tests/dem_the_he.py` (falsifier a, b, c và R-2).
- Lead: `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md:115` ghi `_the_he` «không bao giờ dọn» — phải sửa câu và thêm dòng `_tien_to` cùng commit (tests/pham_vi.py đỏ nếu thiếu).
- Stack: không.

## 5. Có chờ PRD `cau/dem.py` không
Không nên chờ. Lỗi làm sai AC-716/514/720 đã giao và tái hiện chắc chắn khi guard bị giữ; vá S, một tệp. Thế hệ theo tiền tố chính là ngữ nghĩa `cau/dem.py` cần, nên PRD gom sau chỉ dời mã sang, không bỏ công. Đề nghị làm ở 2.4.5 (hoặc 2.4.4 nếu lead muốn trước e2e Authority — nhưng đổi lõi thì e2e phải chạy lại).
