---
name: bay
description: Bẫy đã dính ở lõi cầu, app Mac, hook, cổng sj_dau, Sparkle, ký: dấu hiệu và cách tránh
metadata:
  type: project
---
## Hook, cổng, test lõi
- 2026-12-02 [AC-343] guard_commit không đọc message qua `-F -`/heredoc; dùng nhiều `-m` hay `-F <tệp>`. Trần 30 tệp mã một commit. ⟨đọc guard_commit.py⟩
- 2026-12-01 guard_commit đòi mã đơn vị cả ở commit trí nhớ; lệnh bị chặn thì `git add` cùng lệnh cũng không chạy. ⟨đọc guard_commit.py⟩
- 2026-12-23 Check xanh tính theo hash cây (gồm docs/ và agent-memory, trừ .shield/), không theo commit: sửa cây sau check mới tốn lượt. ⟨đọc util.py::worktree_hash⟩
- 2026-12-01 scope thư mục trong units.toml viết glob `man/setup/**`, không thì không khớp tệp con.
- 2026-12-02 [AC-348] Thêm biến module hay luồng ở cau/*.py: tests/pham_vi.py đỏ nếu thiếu dòng ở prd-jig-workspace-2026-11-25/pham-vi.md; thêm cùng commit, báo lead. ⟨đọc pham_vi.py⟩
- 2026-12-16 [AC-687] Test mới (QC viết) cần đích `kt/tests/<tệp>.py:` trong Makefile; bỏ test phải bỏ cả dòng ở BAN_TUAN_TU của check_song.py. ⟨đọc Makefile, check_song.py⟩
- 2026-12-02 [AC-349] Thêm test vào make check: tests/ranh_gioi.py đỏ nếu tệp không có trong man/*/tests/TESTS, nguon/*/TESTS hay tests/LOI (cho `#` cuối dòng). ⟨đọc ranh_gioi.py⟩
- 2026-12-03 [D-GH-4] bien_lai: test .cjs phải có mã trong TÊN ca; .py, .sh, .swift chỉ cần mã trong tệp (thay bản cũ «đòi nháy ngay trước mã»). ⟨đọc bien_lai.py⟩
- 2026-12-15 [AC-637] bat_bien (ac37, ac636, ac637, nen_nhuong) khoá chữ trong main.swift: đọc tests/bat_bien.py trước khi sửa CapNhat. ⟨đọc bat_bien.py⟩
- 2026-12-15 [AC-634] Chú thích main.swift đừng viết `batDau()`, SUFeedURL, JIG_MOC, JIG_KIEM_NEN, SUSkipped ngoài chỗ được phép: bat_bien coi là mã. ⟨đọc bat_bien.py::ac637⟩
- 2026-12-21 [AC-712] Tái hiện đua đệm: cho luồng C giữ du_an.guard, B (xoá) xếp hàng trước khi A xong func → chắc chắn; B đến sau A thì gần như không lộ.
## Sparkle, ký
- 2026-12-15 [AC-633] Sparkle 2.10.1: checkForUpdatesInBackground tôn trọng Skip, bỏ qua khi sessionInProgress; hộp nền là gentle reminder, có thể hoãn tới khi Jig lên trước.
- 2026-12-15 [AC-638] Skip lưu ở `SUSkippedVersion`; lượt nền với bản đã Skip vẫn gửi appcast rồi NEN-XONG 1001, không gọi showUpdateFound.
- 2026-12-15 [AC-633] --kiem dùng DriverThu (luôn .install): e2e không thấy hộp chuẩn, hộp thật chỉ thử tay. Fork không SUFeedURL: đừng startUpdater lúc mở. ⟨đọc main.swift::DriverThu⟩
- 2026-12-14 [AC-363] Chứng chỉ có Team ID (OU) → validateConnection đòi anchor apple, B→B2 hỏng. Không bật hardened runtime.
- 2026-12-14 [AC-626] `codesign --keychain K` không thấy identity nếu K ngoài `security list-keychains -d user`.
- 2026-12-14 [AC-629] `find-identity -v` lọc tin cậy → «0 valid» với chứng chỉ tự ký; dùng không -v. Đừng add-trusted-cert.
- 2026-12-14 [AC-628] `codesign -d -r-` ad-hoc in `# designated => cdhash` (đừng neo ^); DR sha1 chữ thường, openssl chữ hoa; `find-certificate -a -c` trả 0 cả khi không thấy.
- 2026-12-22 [AC-762] Bộ lái wk_cua_so_ws.swift có NSOpenPanel giả: đổi bảng chọn phải giữ tên thuộc tính có trong lớp giả PanelGia. ⟨đọc wk_cua_so_ws.swift::PanelGia⟩
## Dữ liệu và quyền macOS
- 2026-12-22 Quyền Local Network lưu theo bundle id: vn.jig.fork và Jig thật hỏi riêng.
- 2026-12-08 Cài dmg đè KHÔNG xoá dữ liệu (~/.config/fa-cau, App Support/Jig/devops, WebKit theo bundle id + cổng 8301); chưa có mã nào xoá.
- 2026-12-11 «Mất khi cài dmg» thường là chuyển Mac; xem ngày sinh bằng `stat -f '%SB|%Sm'`, không ls -T.
- 2026-12-11 Mở app ghi lại theo thiết kế: cau-app.khoa (codes.py), cắt trắng CAU_LOI_TEP (main.swift createFile) — không phải mất cấu hình. ⟨đọc main.swift::chayCau⟩
- 2026-12-08 Token Jig có ACL /usr/bin/security (keychain.py gọi `security`) nên đổi bản không hỏi. ⟨đọc keychain.py⟩
- 2026-12-22 Hộp quyền khi mở Host SSH = Local Network, KHÔNG phải TCC: log show process nehelper/UserEventAgent, tìm «local network».
- 2026-12-22 [AC-752] WebKit bỏ tệp tên `.` và symlink khi duyệt thư mục. Đo macOS 15.7.
- 2026-12-22 [AC-752] URL tệp ẩn trả THÊM (h([A, A/.env]) hay pasteboard kéo thả bọc lại) thì trang nhận đủ, webkitRelativePath rỗng, đúng thứ tự.
## Git, shell
- 2026-12-14 Có cả nhánh lẫn tag cùng tên (v2.2.0) → dùng `refs/tags/…`. main cục bộ repo gốc hay cũ: làm từ origin/main hoặc worktree.
- 2026-12-14 [AC-32] Worktree trong scratchpad bị dọn (mất sửa dở): sửa dở phải lên nhánh.
- 2026-12-14 zsh không tách từ trong biến: đừng gói `git -c ...` vào $G.
- 2026-12-21 [AC-730] Worktree agent được tạo từ main (c47e25a) dù đề bài nói từ release/x: kiểm `git log -1` rồi `git checkout -b <nhánh> <sha>` trước khi sửa.
