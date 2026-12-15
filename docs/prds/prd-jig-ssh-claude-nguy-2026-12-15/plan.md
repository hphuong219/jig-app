# Plan — Claude Skip Permissions trong SSH (AC-639, AC-640)
Chi tiết tệp:dòng, test, e2e: `xet/jig-svc-ssh-prd.md`. Một chủ `jig-svc-ssh`.

| Thứ tự | AC | Chủ | Phụ thuộc | e2e |
|---|---|---|---|---|
| 1 | AC-639 | ssh | — | `tests/e2e_thu.sh` claude giả có dòng ARGV mới; tab `claude-nguy` ở Host tmux và không tmux |
| 2 | AC-640 | ssh | 639 (route `claude-nguy`) | test `sh_nap` / `ssh_midnight.test.cjs` (menu, hộp, Huỷ) |

Đường găng: 639 → 640. Chạy song song được với đợt báo bản mới (không chung tệp; lưu ý cả hai có thể chạm `tests/LOI`/units → khai đơn vị tuần tự).
Authority thử tay: mở chế độ này trên một Host thật, chấp nhận hộp Bypass lần đầu của Claude Code; Host đăng nhập root thì Claude từ chối (biết trước).
