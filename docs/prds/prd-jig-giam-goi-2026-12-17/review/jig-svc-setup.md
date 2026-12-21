# Review mã 2.4.4: phần jig-svc-setup

Phạm vi: `git diff origin/main...release/2.4.4` trên `keychain.py`, `cau/export.py`, `cai_dat.py`, `devops_xuat.py`, `man/setup/cau/midnight.py`, `man/setup/cau/setup.py`.
Đối chiếu PRD §4.7 (AC-502, AC-503 bước 1, AC-715), E-K1..E-K10, E-S16, E-S17, và plan/jig-svc-setup.md. Chỉ đọc; `py_compile` cả sáu tệp đều qua.

## Kết luận
Không có phát hiện nặng. **Không có gì chặn phát hành 2.4.4.** Mã khớp AC-502, AC-503 b1, AC-715 và AC-720 (phần Setup). Có ba phát hiện nhẹ và hai ghi chú hành vi.

## Đã soát và thấy đúng
- **`_gen`/`_nho` (E-K5).** `_doc` chụp `g0` dưới `_khoa` trước `security` (`keychain.py:168-169`). `_ghi` so và ghi dưới cùng khoá (`:139-143`). `forget` tăng thế hệ rồi pop dưới khoá (`:200-207`). Lượt đọc cũ chỉ có hai đường, và đường nào cũng không để lại bản cũ:
  - ghi trước `forget`: bị pop;
  - ghi sau `forget`: thế hệ lệch nên bị bỏ.
- **put/delete.** Cả hai gọi `forget` và `_con_drop` trong `finally`, sau lệnh `security`, kể cả khi bước đọc lại ném (`:229-235`, `:247-254`). Bước đọc lại của `put` dùng `_doc`, không đi qua `_con`.
- **Thứ tự khoá.** `get` giữ `_con_khoa[n]` rồi mới lấy `_khoa`. `put`/`delete` lấy từng khoá một, không lồng nhau. Không có thế đảo khoá, nên không deadlock.
- **`_con` (AC-503).**
  - `_con_drop` giữ khoá của tên, nên lượt `get` đang chạy không ghi đè sau khi đã bỏ.
  - Tên có biến đặt sẵn vào `_con_bo`. Gọi `export_env` lần hai không đưa biến do chính nó đặt vào `_con_bo`.
  - Tên NO_EXPORT không vào `os.environ`, không vào `_con` từ `export_env`.
  - Cầu không nhập `jenkins_cfm`/`doi_chieu_env`; ba tệp `gl_cmd`, `wf_cfm`, `waiting_read` chạy như tiến trình con. Vậy trong cầu `_con_bat` luôn False (E-K10).
  - Tiến trình con duy nhất tự `put` là `argo_sso.py:96`, và nó không gọi `export_env`.
- **Token cũ sau khi đổi hay xoá.** Các đường sau đều bỏ đệm ngay:
  - dán token: `setup.setup_argo` qua `put`, cùng `_keep_argo_prod`;
  - Test and save: `cai_dat.save_token`;
  - Forget: `midnight.forget` gọi `delete`;
  - đăng nhập Argo nonprod bằng Chrome hay cửa sổ riêng: `login.py:97`, rồi `migrate_argo_file` gọi `forget` vô điều kiện (E-K1);
  - đăng nhập bằng app Mac: app POST `/cai-dat/argo`, rồi `put` (`app/main.swift:894`);
  - Argo PROD Sign in: cầu tự `put`;
  - Check everything: `forget()` (`midnight.py:331-332`).

  Còn lệch tới 20 s ở các ca B-9 đã duyệt (Q1-3): xoá hay thêm ngoài Jig, Keychain khoá, con đã ghi rồi bị huỷ (E-K2).
- **`migrate_tokens`** đọc thật bằng `has(fresh=True)` (E-K4).
- **E-K7.** Value không phải JWT cho ra np `token:False` và prod `token:True, ok:False`, kèm câu «Token expired…», như bản cũ (`midnight.py:225-245`). `_argo_np_wait` giữ đủ năm khoá mà `units()` dùng.
- **Rò rỉ.** Chỗ có thể lộ token đều sạch:
  - đệm cầu `_nho` không giữ value;
  - câu lỗi chỉ lấy từ `_reason`;
  - `_exp` nuốt mọi lỗi giải mã, không đưa value vào câu;
  - `export` chỉ ghi `type(e).__name__` vào nhật ký;
  - `owner.child_env` lấy `os.environ` của cầu, mà biến đó không có token.

  Token trong `os.environ` của tiến trình con là thiết kế FR-100 có từ trước, không phải mới.
- **AC-715.**
  - Cờ không kẹt: `finally` trả cả `_dang` lẫn `_them`.
  - `_xuat_cho` chờ đúng lượt `_luot+2`, kể cả khi vòng vừa xong `_mot_luot` mà chưa tăng `_luot`.
  - Nhánh tắt chờ `not _dang`, tức là chờ qua cả lượt chạy thêm. `devops_xuat` đọc lại `bat` trước khi `replace`.
  - E-S16 không áp dụng: `devops_xuat` lấy Project từ `xuat.json`, không từ `JIG_DU_AN`.

## Phát hiện

### P1. Tệp tạm `devops.<pid>.tmp` có thể nằm lại trên trang LAN sau khi tắt chia sẻ. Mức nhẹ, không chặn.
- **Chỗ:** `devops_xuat.py:153-159` và `delete_out` `:132-141`.
- **Kịch bản:**
  1. Lượt `devops_xuat` bị giết giữa `write_text` và `replace`. Có hai cách: `subprocess.run(timeout=60)` ở `cau/export.py:39`, hay `chmod` ném lỗi.
  2. Lượt đó để lại `devops.<pid>.tmp` trong thư mục `web-client/devops/`, là thư mục trang LAN phục vụ.
  3. Người dùng tắt chia sẻ. `delete_out` chỉ gỡ `OUT`, nên tệp tạm còn đó, mang tên secret và env cũ.

  Trước 2.4.4 lỗ này đã có với một tệp `devops.tmp` duy nhất. Nay mỗi pid một tệp, nên tệp mồ côi cộng dồn và không bao giờ bị ghi đè. Cửa sổ hỏng hẹp: phải chết đúng sau khi ghi tệp tạm.
- **AC đề xuất:** `delete_out` gỡ thêm mọi `OUT.parent/f"{OUT.stem}.*.tmp"`. `main` gỡ những tệp tạm như thế đã cũ hơn 120 s trước khi ghi.
- **Falsifier:** đặt sẵn `devops.999.tmp` (nội dung đúng khuôn), rồi `setup_export(False, …)`. Còn tệp nào khớp `devops.*.tmp` trong `OUT.parent` thì đỏ.
- **Cỡ:** S. Không chạm chủ khác.

### P2. Đường Setup có thể chạy hộ lượt nền, nên phản hồi chậm thêm tới 60 s. Mức nhẹ, không chặn. «Nghi» về ảnh hưởng thật.
- **Chỗ:** `cau/export.py:91-99` (`_xuat_cho` gọi `_vong`), `:104-114` (nhánh tắt chờ tới `CHO`=130 s).
- **Kịch bản:**
  - Setup bật chia sẻ lúc không có lượt nào, nên Setup tự chạy `_vong` trong luồng HTTP. Giữa chừng Fetch của Secrets đặt `_them`. Luồng HTTP của Setup chạy luôn lượt thêm đó rồi mới trả, dù kết quả trả về vẫn là lượt đầu. Nút Save treo tới khoảng 2 × 60 s.
  - Nhánh tắt chờ tới 130 s.

  PRD chấp nhận «chậm thêm vài giây». Tôi chưa kiểm hạn chờ `fetch` phía trang của Save hay Turn off. Nếu hạn đó dưới 130 s, trang có thể báo lỗi trong khi cầu vẫn xong đúng.
- **AC đề xuất (tuỳ Authority):** khi `_xuat_cho` tự chạy vòng, trả kết quả ngay sau lượt đầu và chuyển lượt thêm cho luồng nền (`owner.spawn`). Cách này thêm một chỗ dựng luồng nên cần dòng trong `pham-vi.md`.
- **Falsifier:** `devops_xuat` giả ngủ 2 s. Setup bật, rồi 0,5 s sau `run_export()` từ luồng khác. `setup_export` mất hơn 3 s thì đỏ.
- **Cỡ:** S. Trước khi làm nên đo hạn chờ của trang (`ui/`, chủ `jig-svc-vo` hay Setup).

### P3. Mã chết `_argo_left` ở `man/setup/cau/midnight.py:182`. Mức nhẹ, không chặn.
Sau AC-502, `_argo_left` không còn ai gọi. Bỏ nó không đổi hành vi.
- **Falsifier:** `grep -rn _argo_left` còn ra kết quả thì đỏ.
- **Cỡ:** S.

## Ghi chú hành vi (không phải lỗi)
- **N1.** `keychain.has(tên lạ)` trước trả False, nay ném `KeychainError`, vì `info` gọi `_check_name` ngoài `try` (`keychain.py:181`). Mọi chỗ gọi đều truyền hằng trong `NAMES`, nên không có kịch bản hỏng.
- **N2.** Trong tiến trình con sau `export_env`, `info(fresh=True)` trả value từ `_con`, không đọc thật. Nay chỉ `migrate_tokens` dùng `fresh`, và nó chạy trong cầu, nên chưa ai chạm tới. Có thể ghi một dòng vào docstring nếu muốn.
- **N3.** `_kq` chỉ giữ 4 lượt. `_xuat_cho` có thể nhận «loi» oan nếu hơn 4 lượt xong trước khi luồng chờ kịp thức dậy. Mỗi lượt là một tiến trình con, nên trên thực tế không xảy ra. Không cần AC.
- **N4.** `midnight.forget("argo:np"|"argo:prod")` không bỏ `argo-cani`. Mọi đường đưa token trở lại đều đã bỏ đệm đó: dán (AC-720), đăng nhập (AC-514), PROD qua `runner.memory.clear()`. Vì vậy không có kịch bản hỏng.

## Chạm chủ khác
Không có. Nếu làm P2 thì cần dòng `pham-vi.md` (lead), và có thể phải đo hạn chờ phía trang (`jig-svc-vo`).
