# Bẫy đã dính ở màn Secrets — dấu hiệu, cách tránh

## Test DOM giả (dom_gia, sm_do/sm_dung)
- 2026-12-02 [AC-351] dom_gia không hiểu `:not()`; `el.type` không có (dùng getAttribute('type')); dispatchEvent gọi cả on<t>.
- 2026-12-02 [AC-351] dom_gia: `b.disabled` là null khi không có ô gate (DOM thật là false) → kiểm `!disabled`, không so `=== false`.
- 2026-12-03 [D-GH-4] dom_gia: textarea không lấy value từ nội dung (đọc x.value || x.textContent).
- 2026-12-03 [D-GH-4] sm_dung: localStorage phải là Map nhớ thật, không thì bộ chọn env không lọc được.
- 2026-12-08 [AC-392] dom_gia click() KHÔNG nổi bọt: ô ma trận mở bằng `ô.click()` bắt ở rowsEl.onclick → tạm thay Phan.prototype.click bằng bam().
- 2026-12-08 [AC-392] setTimeout(…,0) trong sm_do cần `await cho(30)` (đồng hồ thật); chỉ ngat() thì chập chờn khi chạy cả tệp. tests/ranh_gioi_loi.py bắt được.
- 2026-12-01 [D-76 S4] Test trang có đồng hồ (sm_do chia setTimeout 100): vòng dò phải dừng trong t.after, không thì test hỏng treo tiến trình.
- 2026-12-02 [AC-340] envDot cũng là <span> trong .sm-mx-head → lấy tên cột Matrix phải lọc text rỗng.
- 2026-12-02 [AC-339] Chèn `// chú thích` giữa dòng object dài trong test là nuốt phần sau dòng.
- 2026-12-02 [AC-339] Receipt gọi node --test con (sm_do): bỏ NODE_TEST_CONTEXT khỏi env con, không thì con im lặng (0 test).

## Trang
- 2026-12-02 [AC-351] JIG.modal (ui/jig.js) bắt click nền theo closest('[data-i]') = chỉ số nút chân hộp: data-i trong body thành Cancel/Add. Trong modal dùng data-r.
- 2026-12-02 [AC-339] e2e: iframe.contentWindow là cùng WindowProxy sau reload → nhận trang mới bằng dấu (w.__cu) đã mất, không so Wn() !== cu.

## Cầu và test toàn repo
- 2026-12-08 [Q-D] sm.py không nạp được midnight.py (vòng import) → thứ dùng chung đặt ở goi_y.py.
- 2026-12-09 [AC-355] tests/pham_vi.py (AC-201) quét AST nguon/*/*.py: hàm gọi subprocess/Thread, biến module dict/Lock phải khai ở pham-vi.md (docs, của lead) → báo ở PLAN.
- 2026-12-08 [AC-392] Gỡ hằng ở cau/__init__ của màn (vd PAGE_SM): rg tên đó trong tests/ toàn repo trước (tests/ssh_luu.py của ssh, tests/tach_cau.py).
- 2026-12-08 [AC-392] Gỡ tệp trang chạm test chủ khác và receipt_cmd trong units.toml. Dò đủ một lần: chạy từng lệnh của target check, không dừng ở lỗi đầu.
- 2026-12-08 [AC-392] Falsifier `rg <mẫu> man/secret` quét cả test của mình: mẫu trong test phải ghép từ mảnh, docstring không viết nguyên mẫu.

## Môi trường
- 2026-12-01 [D-76] Thử trên Mac: không dựng git tạm bằng `git commit` (hook guard_commit chặn cả lệnh ssh có chữ đó).
- 2026-12-03 [D-GH-4] Edit/Write vào cfm-devops-console/jig-app/** bị hook guard_twin chặn: cần dòng `twin` trong context/DECISIONS.md (lead) trước.
- 2026-12-21 [AC-733] guard_twin coi bản cùng tệp ở worktree khác (.claude/worktrees/agent-*) là song sinh → Edit trong worktree bị chặn; không lách bằng sed, báo lead ghi dòng twin.
- 2026-12-21 [AC-733] Worktree lead giao có thể tạo từ main dù đề bài nói release/x: kiểm `git log -1` so SHA đề bài trước khi sửa.
- 2026-12-09 [AC-355] Đừng `pkill -f` theo chuỗi có trong chính lệnh bash (tự giết mình).

## AWS SSO
- 2026-12-21 [S-1] Song song nhiều Session cùng sso-session lúc access token hết hạn → mỗi luồng CreateToken cùng refreshToken; nếu AWS xoay vòng thì luồng thua «sso». Cache botocore ghi nguyên tử (không phải tệp dở).
- 2026-12-21 [S-1] Shell của Bash tool là zsh: `$x` không tách từ; vòng `for x in "0 -5"` dùng hàm run "$@" hoặc ${=x}.
- 2026-12-21 [AC-732] Song song nhiều Session boto cùng sso-session lúc token hết hạn = đua refreshToken; làm mới qua _am_token (flock, ~/.config/fa-cau/sso-khoa) trước pool.

## Bộ quét env (kiem_env)
- 2026-12-23 [AC-770] Đổi bộ quét thì đo trước/sau trên ~/.cache/fa-cau/nguon theo sha của doi-chieu/*/sit.main.json: key mất, mặc định và kiểu của key cũ phải y nguyên.
- 2026-12-23 [AC-770] Hàm bọc tổng quát nhận cả `number`, `boolEnv`…: chỉ gán kiểu cho key mới nhận, không thì REDIS_* đổi kiểu theo.
- 2026-12-23 [AC-772] Mọi service Go đều có GOMAXPROCS/GOGC/GOMEMLIMIT và nguon_ngoai trong kết quả: danh sách «thiếu» phải loại chúng, không thì hàng nào cũng hiện.
- 2026-12-23 [AC-772] Service Go có hơn 40 key có mặc định: danh sách rút gọn xếp ABC là giấu key mới → xếp theo moi_thay.
