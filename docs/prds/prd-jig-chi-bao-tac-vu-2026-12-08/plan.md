# Plan — Chỉ báo tác vụ đang chạy, có Cancel (2026-12-11)

Trạng thái: Q2 duyệt (2026-12-11, Authority: «duyệt cả ba Q2-a Q2-b Q2-c»). LÀM sau khi PR #16 và #17 vào main. Gộp từ `plan/<chủ>.md` của 10 chủ. Chi tiết `tệp:dòng`, falsifier và khối `units.toml` nằm trong từng plan con; bảng dưới chỉ là chỉ mục.

Số dòng trong plan con lấy theo nhánh PR #17 (3ffdc3c, đã chứa PR #16). Mọi AC làm sau khi PR #16 và #17 vào main, rồi rebase. Phiên LÀM dò lại theo tên hàm.

## 1. Bảng AC

| AC | Chủ | Phụ thuộc trong PRD này | Phụ thuộc PRD khác | Thứ tự | Cỡ | e2e |
|---|---|---|---|---|---|---|
| AC-474 | loi | — | PR #16, #17; AC-500 (tăng tốc) | 1 | M | không; test đơn vị cầu |
| AC-475 | loi | 474 | — | 2 | M | không |
| AC-485 | vo | — (Authority xem prototype trước 471; thêm khung dải Cancel trong hộp) | — | 1 (song song 474) | S | không |
| AC-470 | vo | — | PR #16, #17 | 2 (song song 475) | M+ | không; `tests/tac_vu_gia.cjs` |
| AC-486 | vo | 474 đã merge | AC-371, AC-356, AC-370 (PROD) | 3 | S+ | không |
| AC-471 | vo | 470, 485 | nối tiếp AC-509/510 (tăng tốc) | 3 | M | không |
| AC-472 | vo | 471 | nên sau AC-368 (PROD) | 4 | M | không |
| AC-473 | vo | 471, 472 | — | 5 | S | không |
| AC-476 | vo | 470, 472, hợp đồng 474 | — | 5 | M+ | `e2e_tac_vu_wk.sh` tuỳ chọn, chỉ viết |
| AC-478 | jenkins | 474, 486, 470, 476 | — | 6 | M | chỉ viết |
| AC-477 | cho | 478 (chuyển `waiting_src.py` sang `child_run`) | AC-376/377/378 (PROD), AC-507/518 (tăng tốc) | 7 | M | chỉ viết |
| AC-479a | git | 474, 486 | AC-504 → AC-519 (tăng tốc) vào trước | 6 | M− | không |
| AC-479b | git | 479a, 470, 476 | như 479a | 7 | S+ | chỉ viết |
| AC-480a | argo | 474, 475 | AC-379..381 (PROD), AC-511..515 (tăng tốc) | 6 | M | không |
| AC-480b | argo | 470, 476, 480a | AC-380, AC-512, AC-513 | 7 | M | khối `KB.huy480`, chỉ viết |
| AC-481a | secret | 474, 475 | AC-383/384/386 (PROD), AC-516 (tăng tốc) | 6 | M | không |
| AC-481b | secret | 481a, 470, 476 | — | 7 | S | chỉ viết |
| AC-482 | api | 474, 470, 476 | AC-387/388 (PROD) | 6 | M | chỉ viết |
| AC-483a | setup | 474, 470, 476, 486; nên sau 480a, 481a | AC-502 (tăng tốc), AC-365 (PROD, phần A8) | 8 | M | không |
| AC-483b | setup | 483a | — | 9 | S | không |
| AC-484 | ssh | 470 | — | 3 | S | không |

«Chỉ viết»: phiên LÀM viết kịch bản e2e, không chạy. Theo luật phiên, e2e chạy ở phiên TEST khác.

## 2. Đường găng

PR #16 → PR #17 → AC-474 → AC-486 → (AC-470 → AC-472 → AC-476) → AC-478 → AC-477.

Nhánh Setup nối dài cuối đường: AC-480a/481a → AC-483a → AC-483b.

## 3. Song song

- **Đợt 1:** AC-474 (loi), AC-485 (vo).
- **Đợt 2:** AC-475 (loi), AC-470 (vo).
- **Đợt 3:** AC-486, AC-471 (vo, nối tiếp nhau vì chung `shell.html`) và AC-484 (ssh).
- **Đợt 4:** sau AC-476, các màn chạy song song:
  - jenkins → cho;
  - git;
  - argo;
  - secret;
  - api.

  Cuối cùng là setup.
- Các chủ màn không chung tệp. `ui/jig.js` và `shell.html` chỉ có vo sửa.

## 4. Quyết định của lead khi gộp
- **Q-P1:** nhận `routes.open_scope`, không sửa `server.py`.
- **Q-P2:** `fr` của AC-474 là FR-263; của AC-475 là FR-263 và FR-266.
- **AC-478 trước AC-477:** không tách đơn vị riêng cho `waiting_src.py`.
- **AC-486 trước mọi màn,** nhất là AC-478.
- **cho Q3:** màn tự viết câu báo huỷ, khai `baoHuy:false`.
- **API:**
  - Q-API-8: «Check again» của Keycloak PROD không phải tác vụ.
  - Q-API-9: request ghi bị huỷ trước khi gửi thì ghi Activity `huy`.
- **Git:**
  - Q-G1: thứ tự là AC-504 → AC-519 → AC-479.
  - Tách AC-479 thành 479a (cầu) và 479b (trang).
- **Argo:** khi `argo_list` bị huỷ thì sửa ở chỗ gọi `find_app`, không sửa thân hàm (AC-511 đang đổi hàm đó).
- **Setup:**
  - Q-S8: đã sửa chữ của D-105.
  - Q-S9: Install AWS tools giữ `chan` mặc định.
- **AC-486, phần Find** (vo phát hiện thêm): `searched` coi rc 130/131 là dừng, và `_scan` bọc `runner.task("")`. **Giữ trong AC-486.**
- **Tăng tốc nhóm 2:** pool trong cầu của AC-518 phải dùng `runner.submit`/`pmap`. AC-516 viết lại `_locate_one` phải giữ `with runner.task("")`. Ghi vào lời giao việc của hai AC đó.

- **V-G3 (vo trả lời):** số mục không rõ đọc từ `r.khong_ro_n` (số nguyên ≥ 0); có `r.khong_ro` mà thiếu số thì coi là 1. Thuộc AC-476.
- **Q-S7 (vo trả lời):**
  - V8 chỉ ẩn tác vụ khi có hộp mở đè lên nó: tác vụ nhớ độ sâu hộp lúc khai.
  - Modal và drawer tự hiện dải Cancel ở hàng nút của chính hộp, từ 8 s.
  - AC-476 tăng từ M lên M+.
  - AC-485 thêm một khung prototype cho dải này.
  - Hành vi «đóng hộp thì huỷ tác vụ» chờ Authority (Q2-c).

- **single_flight (loi trả lời):**
  - Người chờ B nhận `{huy}` khi A huỷ, và B chạy lại.
  - AC-474 thêm hai việc: chỗ chờ `f.done` ngắt được khi tác vụ của chính người chờ bị huỷ; `_settle` và `_refresh.go` không xoá bản đệm khi kết quả là `huy`.
  - Cỡ vẫn M.
- **child_run (loi trả lời):**
  - Mặc định stdin là DEVNULL; tham số đổi tên thành `input`.
  - `tests/pham_vi.py:200` thêm `child_run` vào phép quét `mo`.
- **Giao kèm AC-481a (secret, `sso.sts`):**
  - vẫn ra rc 127 khi thiếu `aws`;
  - không ghi rc 130/131 vào `_sts_memo`.

## 5. Còn chờ trước Q2
Không còn. Mọi chủ đã trả lời.

## 6. pham-vi.md (lead sửa lúc khai đơn vị, không đổi phạm vi)
Chỉ sửa chữ mô tả và thêm dòng; không mở luồng, bộ nhớ hay route mới ngoài `/tac-vu/huy`.

- **loi:**
  - §1: `runner._refresh` (task("")), `submit`/`pmap`.
  - §2: `run`, `live`, `child_run`.
  - §3: `_task`, `_live`, `_huy`, `_tasks_lock`.
  - `tests/pham_vi.py:453` thêm `/tac-vu/huy`; phép quét `:202` bắt cả `child_run` có `env=`.
- **jenkins:** `:18`, `:25`, `:41`, `:87`.
- **secret:** `:20`, `:50`, `:51`, `:52`, `:57`, `:71`.
- **cho:** §1 `:21`, `:23`, dòng AC-518; §3 dòng `board.cache`.
- **api:** `:120` ghi chú `kc_card`.
- **git:** `:45`, `client.run` qua `child_run`; dòng `gl_cmd mr-duyet` in `JIG_GUI`/`JIG_MR`.
- **argo:** `:29`, `:49`, `:51`.
- **setup:** `:27`, `:40`, `:65`.
- **vo (AC-486):** §1 `:37`, §3 `:95`, §3 `:113`; thêm dòng `Find._scan`.

## 7. chu.toml (cần Authority duyệt ở Q2)
- **cho:** nhận `tests/e2e_cho_midnight_wk.sh`, `tests/e2e_cho_midnight_gia.py` (đang mồ côi).
- **argo:** nhận `tests/argo_xoa.py`, `tests/argo_log.py`, `tests/argo_sync.py` (đang mồ côi).
- **vo:** nhận `tests/tac_vu_gia.cjs`, `tests/khung_tac_vu.test.cjs`, `tests/hoat_dong.test.cjs`, `tests/khung_huy.py`. Sửa `chu.toml` lúc khai từng đơn vị tạo ra tệp đó, vì tệp chưa có thì `chu.py sinh` báo MẪU RỖNG.
- Tệp e2e mồ côi khác mà api và secret nêu: gán cho đúng màn lúc khai AC-482, AC-481a.

## 8. Câu hỏi Q2 cho Authority — CHỐT 2026-12-11: duyệt cả ba
- **Q2-a:** duyệt Plan (21 đơn vị, đường găng ở §2) và Stack (không đổi).
- **Q2-b:** duyệt phần sửa `chu.toml` ở §7.
- **Q2-c:** đóng hộp thoại (modal hay drawer) khi tác vụ trong hộp còn chạy thì huỷ tác vụ đó. Nếu không đồng ý: đóng hộp chỉ ẩn hộp, tác vụ vẫn chạy và vẫn hiện trên rail.

- 2026-12-11: Authority duyệt prototype AC-485 (khung 4c rail warn, khung 9 chỉ Rail only): «duyệt prototype».
- 2026-12-11 lead: phần tử jigTasks() của trang không có trường man; shell gắn man theo khung khi gom tác vụ (AC-471, jig-svc-vo). AC-484 chỉ đo nguon/huyDuoc/chan.
