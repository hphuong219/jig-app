# SUMMARY — vòng 1

> Do `panel.py summary` sinh từ biên lai đã đúc. Không tính trạng thái đơn vị; trạng thái do `shield gate` tính.

## Độ phủ từng lăng kính

| Lăng kính | Phủ (đơn vị có biên lai / phải phủ) | Khẳng định | Biên lai | Khẳng định chưa đúc | Công |
|---|---|---|---|---|---|
| machine | - | 214 | 214 | 0 | - |
| human | - | 0 | 0 | 0 | - |
| trinh-duyet | 150/150 | 196 | 153 | 7 | 62 lệnh · 4600s |
| san | - | 9 | 9 | 0 | 45 lệnh · 900s |

## Phát hiện BÁC (dedup theo đơn vị × khẳng định)

| Đơn vị | Khẳng định BÁC | Lăng kính | Đúc |
|---|---|---|---|
| AC-97 | test cũ ĐỎ: Secrets tìm được repo: bảng Fetch, Compare with code, Push to AWS và Fill secr | machine | reproduced |
| AC-114 | test cũ ĐỎ: Giữ chương trình chạy trên Host: Host có tmux thì mỗi tab chạy trong một phiên | machine | reproduced |
| AC-117 | test cũ ĐỎ: FR-63: thanh Phiên ghi bằng chữ Connecting, Connected, Reconnecting (n of 8) h | machine | reproduced |
| AC-119 | test cũ ĐỎ: Open Claude here: hàng thư mục trong Cây tệp có nút ✻ (vùng bấm 28px, hiện khi | machine | reproduced |
| AC-129 | test cũ ĐỎ: Frontend màn SSH tách module, định dạng tự động, test theo hành vi (ADR-5, FR- | machine | reproduced |
| AC-170 | test cũ ĐỎ: Cấu hình theo máy (FR-83): một bộ dò chung do_may.py tìm tmux, ttyd, ssh, aws, | machine | reproduced |
| AC-131 | test cũ ĐỎ: Cầu mở PTY và WebSocket /ssh/pty sau cờ CAU_TERM=pty, mặc định vẫn ttyd (ADR-1 | machine | reproduced |
| AC-182 | test cũ ĐỎ: FR-86: nút Claude (✻, j-nut 28 px, màu theo token) thay nút Commands #t-lenh t | machine | reproduced |
| AC-186 | test cũ ĐỎ: Tab terminal ra cửa sổ riêng (FR-90, Phương chốt 18/11, chỉ đường pty): chuột  | machine | reproduced |
| AC-189 | test cũ ĐỎ: Nút đỏ và ⌘W ở cửa sổ phụ đóng tab terminal (FR-90 sửa, Phương 18/11: «Tắt ter | machine | reproduced |
| AC-87 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-88 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-90 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-91 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-96 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-97 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-98 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-101 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-102 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-103 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-104 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-105 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-106 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-108 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-110 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-111 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-109 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| AC-112 | tests/e2e_cai_dat.cjs (máy mới giả, bản dựng build/Jig.app, dịch vụ giả 127.0.0.1:8398) ki | trinh-duyet | reproduced |
| X-san.tim-chu-het-gio | Chrome thật của Mac (CDP 9222) trên cầu thử của tests/e2e_thu.sh, Host srv/srv2 qua sshd t | trinh-duyet | reproduced |
| AC-89 | Đo thật trên Mac (Chrome headless riêng của lát C, cầu thử, sshd thử loopback, tmux thử, d | trinh-duyet | reproduced |
| AC-99 | Đo thật trên Mac (Chrome headless riêng của lát C, cầu thử, sshd thử loopback, tmux thử, d | trinh-duyet | reproduced |
| AC-117 | Đo thật trên Mac (Chrome headless riêng của lát C, cầu thử, sshd thử loopback, tmux thử, d | trinh-duyet | reproduced |
| AC-124 | Đo thật trên Mac (Chrome headless riêng của lát C, cầu thử, sshd thử loopback, tmux thử, d | trinh-duyet | reproduced |
| AC-127 | Đo thật trên Mac (Chrome headless riêng của lát C, cầu thử, sshd thử loopback, tmux thử, d | trinh-duyet | reproduced |

## Đơn vị × lăng kính (phán quyết biên lai)

| Đơn vị | machine | human | trinh-duyet | san |
|---|---|---|---|---|
| AC-1 | GIU,GIU | · | GIU | · |
| AC-2 | GIU,GIU | · | GIU | · |
| AC-3 | GIU,GIU | · | GIU | · |
| AC-4 | GIU,GIU | · | GIU | · |
| AC-5 | GIU,GIU | · | GIU | · |
| AD-1 | GIU,GIU | · | GIU | · |
| AD-2 | GIU,GIU | · | GIU | · |
| AD-3 | GIU,GIU | · | GIU | · |
| AC-6 | GIU,GIU,GIU | · | GIU | · |
| AC-7 | GIU,GIU,GIU | · | GIU | · |
| AC-9 | GIU,GIU,GIU | · | GIU | · |
| AC-10 | GIU,GIU,GIU | · | GIU | · |
| AC-11 | GIU,GIU,GIU,GIU | · | GIU | · |
| AC-12 | GIU,GIU,GIU | · | GIU | · |
| AC-17 | GIU,GIU,GIU | · | GIU | · |
| AC-18 | GIU,GIU,GIU | · | GIU | · |
| AC-19 | GIU,GIU,GIU | · | GIU | · |
| AC-20 | GIU,GIU | · | GIU | · |
| AC-21 | GIU,GIU | · | GIU | · |
| AC-23 | GIU,GIU | · | GIU | · |
| AC-38 | GIU | · | GIU | · |
| AC-24 | GIU,GIU,GIU | · | GIU | · |
| AC-25 | GIU,GIU,GIU | · | GIU | · |
| AC-27 | GIU,GIU,GIU | · | GIU | · |
| AC-28 | GIU,GIU,GIU | · | GIU | · |
| AC-29 | GIU,GIU,GIU | · | GIU | · |
| AC-30 | GIU,GIU,GIU | · | GIU | · |
| AC-26 | GIU,GIU,GIU | · | GIU | · |
| AC-31 | GIU,GIU,GIU | · | GIU | · |
| AC-32 | GIU,GIU,GIU | · | GIU | · |
| AC-33 | GIU,GIU,GIU | · | GIU | · |
| AC-34 | GIU,GIU,GIU | · | GIU | · |
| AC-35 | GIU,GIU,GIU | · | GIU | · |
| AC-36 | GIU,GIU,GIU,GIU | · | GIU | · |
| AC-37 | GIU,GIU | · | GIU | · |
| AC-50 | GIU | · | GIU | · |
| AC-51 | GIU | · | GIU | · |
| AC-52 | GIU | · | GIU | · |
| AC-47 | GIU | · | GIU | · |
| AC-48 | GIU | · | GIU | · |
| AC-49 | GIU | · | GIU | · |
| AC-39 | GIU | · | GIU | · |
| AC-40 | GIU | · | GIU | · |
| AC-41 | GIU | · | GIU | · |
| AC-42 | GIU | · | GIU | · |
| AC-43 | GIU | · | GIU | · |
| AC-44 | GIU | · | GIU | · |
| AC-45 | GIU | · | GIU | · |
| AC-46 | GIU | · | GIU | · |
| AC-56 | GIU | · | GIU | · |
| AC-57 | GIU | · | GIU | · |
| AC-58 | GIU | · | GIU | · |
| AC-53 | GIU,GIU | · | GIU | · |
| AC-54 | GIU | · | GIU | · |
| AC-55 | GIU | · | GIU | · |
| AC-59 | GIU | · | GIU | · |
| AC-60 | GIU | · | GIU | · |
| AC-61 | GIU | · | GIU | · |
| AC-62 | GIU | · | GIU | · |
| AC-63 | GIU | · | GIU | · |
| AC-64 | GIU | · | GIU | · |
| AC-65 | GIU | · | GIU,GIU | · |
| AC-66 | GIU | · | GIU | · |
| AC-67 | GIU | · | GIU | · |
| AC-68 | GIU | · | GIU | · |
| AC-69 | GIU | · | GIU | · |
| AC-70 | GIU | · | CHUA_RO | · |
| AC-71 | GIU | · | GIU | · |
| AC-72 | GIU | · | GIU | · |
| AC-73 | GIU | · | GIU | · |
| AC-74 | GIU | · | GIU | · |
| AC-75 | GIU | · | GIU | · |
| AC-76 | GIU | · | GIU | · |
| AC-77 | GIU | · | GIU | · |
| AC-78 | GIU | · | GIU | · |
| AC-79 | GIU | · | GIU | · |
| AC-80 | GIU | · | GIU | · |
| AC-81 | GIU | · | GIU | · |
| AC-82 | GIU | · | GIU | · |
| AC-83 | GIU | · | GIU | · |
| AC-84 | GIU | · | GIU | · |
| AC-85 | GIU | · | GIU | · |
| AC-86 | GIU | · | GIU | · |
| AC-87 | GIU | · | BAC | · |
| AC-88 | GIU | · | BAC | · |
| AC-89 | GIU | · | BAC | · |
| AC-90 | GIU | · | BAC | · |
| AC-91 | GIU | · | BAC | · |
| AC-92 | GIU | · | GIU | · |
| AC-93 | GIU | · | GIU | · |
| AC-94 | GIU | · | GIU | · |
| AC-95 | GIU | · | GIU | · |
| AC-96 | GIU | · | BAC | · |
| AC-97 | BAC | · | BAC | · |
| AC-98 | GIU | · | BAC | · |
| AC-99 | GIU | · | BAC | · |
| AC-101 | GIU | · | BAC | · |
| AC-102 | GIU | · | BAC | · |
| AC-103 | GIU | · | BAC | · |
| AC-104 | GIU | · | BAC | · |
| AC-105 | GIU | · | BAC | · |
| AC-106 | GIU | · | BAC | · |
| AC-107 | GIU | · | GIU | · |
| AC-108 | GIU | · | BAC | · |
| AC-109 | GIU | · | BAC | · |
| AC-110 | GIU | · | BAC | · |
| AC-111 | GIU | · | BAC | · |
| AC-112 | GIU | · | BAC | · |
| AC-113 | GIU | · | GIU | · |
| AC-114 | BAC | · | GIU | · |
| AC-115 | GIU | · | GIU | · |
| AC-116 | GIU | · | GIU | · |
| AC-117 | BAC | · | BAC | · |
| AC-118 | GIU | · | GIU | · |
| AC-120 | GIU | · | GIU | · |
| AC-119 | BAC | · | GIU | · |
| AC-121 | GIU | · | GIU | · |
| AC-122 | GIU | · | GIU | · |
| AC-123 | GIU | · | GIU | · |
| AC-124 | GIU | · | BAC | · |
| AC-125 | GIU | · | GIU | · |
| AC-126 | GIU | · | GIU | · |
| AC-127 | GIU | · | BAC | · |
| AC-128 | GIU | · | GIU | · |
| AC-130 | GIU | · | GIU | · |
| AC-129 | BAC | · | GIU | · |
| AC-140 | GIU | · | GIU | · |
| AC-180 | GIU | · | GIU | · |
| AC-150 | GIU | · | GIU | · |
| AC-160 | GIU | · | GIU | · |
| AC-170 | BAC | · | GIU | · |
| AC-131 | BAC | · | GIU,GIU | · |
| AC-132 | GIU | · | GIU | · |
| AC-133 | GIU | · | GIU | · |
| AC-171 | GIU | · | GIU | · |
| AC-181 | GIU | · | GIU | · |
| AC-151 | GIU | · | GIU | · |
| AC-152 | GIU | · | GIU | · |
| AC-182 | BAC | · | GIU | · |
| AC-183 | GIU | · | GIU | · |
| AC-188 | GIU | · | GIU | · |
| AC-185 | GIU | · | GIU | · |
| AC-184 | GIU | · | GIU | · |
| AC-186 | BAC | · | GIU | · |
| AC-187 | GIU | · | GIU | · |
| AC-189 | BAC | · | GIU | · |
| AC-190 | GIU | · | GIU | · |
| AC-191 | GIU | · | GIU | · |
| AC-192 | GIU | · | GIU | · |
| AC-193 | GIU | · | GIU | · |
| P-J-RSYNC-1 | GIU | · | · | · |
| P-FIT-J-DO | GIU | · | · | · |
| P-FIT-J-JS | GIU | · | · | · |
| P-JG-HAI-1 | GIU | · | · | · |
| P-JG-AWAIT-1 | GIU | · | · | · |
