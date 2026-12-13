# Gỡ `/sm/fetch`: phần của jig-svc-setup (XÉT, 2026-12-13, @ d399e52)

Chỉ đọc mã. Không chạy app hay e2e.

## 1. Chỗ thuộc Setup nhắc `/sm/fetch`, `/sm/lap`
Dò `rg` trên `man/setup/**`, `cau/confirm.py`, `cau/codes.py`, `cau/prod_access.py`, `cau/export.py`, `keychain.py`, `do_may.py`, `to_chuc.py`, `cai_dat.py`, `devops_xuat.py`:
- **Chỉ một chỗ:** `cau/confirm.py:27`, phần tử `"/sm/fetch"` trong `TYPE_ALWAYS`.
- `/sm/lap`: không nhắc ở đâu trong phần Setup. Không có trong `CODE`, `TYPE_ALWAYS` hay `ENV_FROM`.
- `man/setup/tests/*` (confirm_muc.py, prod_access.py, setup_*.py/cjs): không tệp nào nhắc `/sm/fetch`, `/sm/lap` hay `TYPE_ALWAYS`.
- `confirm.py:27` có chú thích `/sm/fetch-mot: Fetch của Secrets Midnight` ở cuối dòng. Chú thích đó vẫn đúng, giữ.
- `/sm/fetch` không có trong `CODE` (không đòi mã, theo Q-M2) và không có trong `ENV_FROM`. Env của nó đến từ `PLAN_ENV` sinh từ `PLANS["/sm/fetch"]` của Secrets (`man/secret/cau/__init__.py:70`). Phía Setup không cần sửa thêm.

## 2. Bỏ mục đó có đổi hành vi không
- `TYPE_ALWAYS` kiểm theo từng đường bằng `path in TYPE_ALWAYS` (`confirm.py:78`). `"/sm/fetch-mot"` là phần tử riêng, không dựa vào `"/sm/fetch"`. Bỏ một phần tử không đổi gì ở `/sm/fetch-mot`. Nó vẫn gõ env ở mọi env, vẫn đọc env từ `ENV_FROM` (`:29`).
- Sau khi AC-S (Secrets) gỡ route, `/sm/fetch` không còn trong `ROUTES`, nên mục `TYPE_ALWAYS` là mã chết, không có hành vi dùng. Trang không gọi nó (trang chỉ gọi `/sm/fetch-mot`, theo plan Secrets).
- Thứ tự: bỏ mục trước hay sau AC-S đều an toàn. Trước AC-S, route cũ còn chạy thì gõ env chỉ còn bắt ở PREPROD, PROD. Route này không trang nào gọi, nhưng `tests/pham_vi.py:606` và `tests/e2e_prod_kho.py:54-59` (gõ `PRD`, `PROD`, `e.lower()` ở env thấp) có thể đổi kết quả. Nên làm **sau hay cùng** AC-S, không trước, để các test đó không đổi ngoài ý muốn.
- Test của Setup cần sửa: **không có**.
- Test ngoài Setup chạm dòng này (không phải của mình, nêu để lead giao):
  - `tests/xac_nhan.py:44,88` (AC-264, chủ `tests/` thuộc đơn vị AC-264, scope `cau/confirm.py`, `man/*/cau/*.py`). Dòng 44 đăng ký route **giả** cho `/sm/fetch` ghi đè `ROUTES`, dòng 88 kiểm «Secrets không hỏi mã». Không có phép kiểm nào đòi `/sm/fetch` trong `TYPE_ALWAYS`, nên bỏ mục vẫn xanh. Đề nghị đổi `/sm/fetch` thành `/sm/fetch-mot` ở dòng 88 với thân `{"env":"uat","ma":"f","xac_nhan":"UAT"}`, vì đường thật còn tồn tại mới có nghĩa. Không bắt buộc cho AC này.
  - `tests/pham_vi.py:606`, `tests/e2e_prod_kho.py:54,59`, `tests/gop_jenkins.test.cjs:210` (chỉ giả lời, không gãy), `tests/duong_ghi.test.cjs:222-223`: đã nằm trong plan Secrets/AC-L1, không phụ thuộc `confirm.py`.

## 3. AC-T (cỡ S)
**AC-T:** `cau/confirm.py:27` bỏ `"/sm/fetch"` khỏi `TYPE_ALWAYS` (còn `/chay`, `/argo/sync`, `/argo/xoa`, `/sm/fetch-mot`, `/sm/day`).
- Scope: `cau/confirm.py`, `man/setup/tests/confirm_muc.py` (thêm một phép kiểm), `man/setup/tests/TESTS` nếu cần.
- Kiểm thêm vào `man/setup/tests/confirm_muc.py` (nhãn AC-T): `confirm.TYPE_ALWAYS == {"/chay","/argo/sync","/argo/xoa","/sm/fetch-mot","/sm/day"}`; `confirm.refusal("/sm/fetch-mot", {"env":"uat"})` trả `can_go_env == "UAT"` (đường kế cận không đổi); `confirm.refusal("/sm/fetch-mot", {"env":"uat","xac_nhan":"UAT"})` là `None`.
- **Falsifier:** `"/sm/fetch"` còn trong `TYPE_ALWAYS`; hay `/sm/fetch-mot` mất luật gõ env ở env thấp (`refusal` trả `None` khi thiếu `xac_nhan` ở UAT); hay `/sm/day`, `/chay`, `/argo/sync`, `/argo/xoa` rơi khỏi tập. Thử đột biến: cho lại `"/sm/fetch"` vào tập, ca tập đúng phải đỏ.
- **Receipt:**
  `python3 tools/bien_lai.py AC-T man/setup/tests/confirm_muc.py && python3 tests/xac_nhan.py && python3 man/argo/tests/argo_cau_midnight.py`
  (`xac_nhan.py` và test Argo đọc `TYPE_ALWAYS`, chứng minh không lệch.) Lead đặt mã AC-T thật vào `units.toml`.
- Không chạm lõi, không chủ khác phải làm trước, không cần thứ ngoài `docs/stack.md`. Không cần e2e Mac.

## 4. Song song với Secrets
**Được.** Hai AC khác tệp (`cau/confirm.py` và test Setup, so với `man/secret/**`, `tests/sm_prod.py`, `tests/ma_tran.py`), không chia sẻ trạng thái. Chỉ lưu ý thứ tự **merge**: AC-T vào cùng hay sau AC-S (xem §2). Nếu AC-T vào trước, `tests/pham_vi.py` hay `tests/e2e_prod_kho.py` có thể đổi lúc đó, trong lúc AC-L1 chưa gỡ chúng. Khuyến nghị: lead gộp AC-T vào **cùng nhánh, commit ngay sau AC-S**.
