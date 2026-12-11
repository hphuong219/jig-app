# Plan: Check for Updates… qua GitHub Releases (AC-400..AC-406)

Gộp từ `plan/jig-svc-loi.md` (chi tiết tệp:dòng, test, scope từng AC). Chỉ một chủ: jig-svc-loi.

## 1. Bảng

| Thứ tự | AC | Chủ | Phụ thuộc | Test receipt (.203) | e2e Mac | Cỡ |
|---|---|---|---|---|---|---|
| 1 | AC-400 | jig-svc-loi | — | `tests/bat_bien.py` ac400, sửa ac37 | có (gom cuối) | S |
| 2 | AC-404 | jig-svc-loi | — | `tests/capnhat_appcast.py` (mới) | có (gom cuối) | S |
| 3 | AC-406 | jig-svc-loi | AC-400 (cùng main.swift) | `tests/phien_ban.py` (mới), `bat_bien.py` ac406 | có (gom cuối) | S |
| 4 | AC-401 | jig-svc-loi | AC-400, 404, 406 | `bat_bien.py` ac401 (đọc tĩnh `tests/e2e_capnhat_mang.sh`) | có | M |
| 5 | AC-402 | jig-svc-loi | AC-401 | `bat_bien.py` ac402 | có | S |
| 6 | AC-403 | jig-svc-loi | AC-401 | `bat_bien.py` ac403 | có | S |
| 7 | AC-405 | jig-svc-loi | AC-404 | `bat_bien.py` ac405 | không | S |

## 2. Đường găng
AC-400 → AC-406 → AC-401 → AC-402/403 → (phiên khác) một lượt `mac.py e2e` với `tests/e2e_capnhat_mang.sh`, phủ AC-400..404, 406.
- Các AC làm tuần tự trong worktree `jig-app-cap-nhat` (một chủ, chung `main.swift`, `tests/bat_bien.py`).
- e2e chỉ chạy sau AC-406; sửa `main.swift` sau đó làm mất biên bản. Không chạy song song với deploy hay phát hành.

## 3. Khai đơn vị
- Khai lười: mỗi AC khai vào `.shield/units.toml` khi giao LÀM, scope lấy từ `plan/jig-svc-loi.md` mục «Scope».
- Kèm AC-400: sửa chữ đơn vị AC-37 thành «không gọi mạng khi chưa bấm».
- `tests/bat_bien.py`, `tests/LOI` là tệp mồ côi dùng chung; nằm trong scope đơn vị. Thêm 2 test mới vào `tests/LOI` (không thì `ranh_gioi.py` đỏ).
- `pham-vi.md`: không cần khai thêm (`/phien-ban` đã có trong MAC_GET; không thêm biến module, luồng, tiến trình ở `cau/`).

## 4. Câu hỏi nhỏ (Q2, không chặn)
- Q-a: cầu cũ không báo `so` thì chỉ hỏi gỡ khi nó chạy từ `*.app/Contents/Resources/cau/`. Đề xuất: đồng ý (luôn hỏi thì e2e AC-184 ca A đỏ).
- Q-b: e2e AC-400 chờ mặc định 300 s, đúng mốc 5 phút của PRD. Đề xuất: đồng ý.

## 5. Q2
- **CHỐT 2026-12-10:** Authority «duyệt Plan và Stack, đồng ý Q-a Q-b».
