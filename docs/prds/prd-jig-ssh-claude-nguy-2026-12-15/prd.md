# PRD — Mở Claude chế độ Skip Permissions trong SSH (2026-12-15)

## 1. Mục tiêu và người dùng
Developer/DevOps (`docs/prds/personas-jig-2026-11-20.md`) mở Claude trong một thư mục trên Host để làm việc dài, không muốn bấm duyệt từng lệnh. Thêm lựa chọn mở `claude --dangerously-skip-permissions` bên cạnh cách mở thường.

## 2. Quyết định
- **D-122 Chỉ trong màn SSH, không phân biệt env.** Authority 2026-12-15: «Chỉ làm trong màn SSH. không sửa ở ngoài màn này nên không có mtrg prod.»
  - Không chặn Host PROD, không gõ tên env; mọi Host cùng một hộp xác nhận cảnh báo.
  - Không chạm tệp ngoài màn SSH (bỏ 1.22 `/ssh/cu`, `shell.html`, `cau/confirm.py`).
  - Ask Claude không có chế độ này.
  - Lệnh là hằng thứ hai, không ghép chuỗi người dùng (giữ tinh thần AC-119).

## 3. Yêu cầu chức năng
#### FR-300: Mở Claude chế độ Skip Permissions
Menu chuột phải của cây thư mục và của nút Claude có «Open Claude in Folder (Skip Permissions)…». Chọn → hộp cảnh báo danger → đồng ý thì mở tab mới chạy `claude --dangerously-skip-permissions` trong thư mục đó. Bấm trái nút Claude / ✻ giữ chế độ thường.

## 4. Tiêu chí nghiệm thu
| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| AC-639 (cầu) | POST `/ssh/tab` nhận `lam:'claude-nguy'`; lệnh là hằng `claude --dangerously-skip-permissions`, ở Host tmux đi qua `q()` thành một đối số `send-keys -l` (`host_tmux.py:91`), không tmux `mac_tmux.py:261`. Tên tab `claude ⚠ · <dir>` (vẫn nhận là tab Claude). Kiểm đường, số tab, Phiên như `claude`. Ghi nhật ký cầu `activity.log_event` `SSH-CLAUDE-NGUY`. `lam:'claude'` và Ask Claude (hoiClaude, FR-107) vẫn gửi `claude`. | Ghép thư mục/tên vào lệnh → test py đỏ; cờ tách đối số → e2e claude giả (dòng ARGV mới ở `tests/e2e_thu.sh:32`, giữ dòng cũ vì `e2e_gon2.cjs:56`) đỏ; `lam:'claude'` mang cờ → đỏ; thiếu dòng log → đỏ. | M |
| AC-640 (trang) | «Open Claude in Folder (Skip Permissions)…» ở menu chuột phải cây (kể cả nút ✻) và menu chuột phải mới của nút `[data-claude]` hàng tab (giữ nhãn). Hộp `JIG.confirm` kiểu danger nói rõ Claude sẽ tự chạy lệnh, sửa, xoá tệp không hỏi. Huỷ không gửi gì; không có Phiên thì không rơi sang `/ssh/mo`. Bấm trái giữ chế độ thường. | Bỏ hộp → test `sh_nap` thấy POST ngay; Huỷ vẫn POST; bấm trái gửi `claude-nguy`; `ssh_midnight.test.cjs:384/387` cập nhật danh sách menu. | S |

## 5. Màn bị chạm
- Chỉ `jig-svc-ssh`: `man/ssh/cau/host_tmux.py:64,91,105`, `terminal.py:32-75`, `mac_tmux.py:219-307`; `sh-lib.js:115-127`, `sh.js:262-270,311,332,799-806`. `__init__.py` không đổi.
- Chỉ GỌI hàm dùng chung: `JIG.confirm` (vo), `activity.log_event` (lõi). Test ở `tests/**`.
- Không đổi stack.

## 6. Câu còn mở (Q1)
- S-a: chỉ ghi nhật ký cầu (đề xuất), không hiện ở màn Activity (sẽ chạm lõi + vo, trái D-122).
- S-b: «nút Claude» = nút `[data-claude]` hàng tab; thêm menu chuột phải cho nó, giữ nhãn (đề xuất).
