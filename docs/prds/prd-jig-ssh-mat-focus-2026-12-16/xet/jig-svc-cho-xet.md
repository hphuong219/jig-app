# XÉT jig-svc-cho — «giảm xuống 45s» (Mọi màn tự làm mới 45 s), đo trên origin/main dafe8d2

## 1. Chạm gì
Mã (man/cho, của cho):
- man/cho/trang/cho.js:12 POLL_S 30→45; :19 BG_S 60→45 (dùng ở :302 poller, :312 setInterval nền, :601 show() đọc nếu cũ hơn POLL_S).
- Chữ hiển thị: :339 data-tip chip «Jig reads builds awaiting approval every 30 s»; :359 «Jig checks again every 30 s.» → 45 s.
- Chú thích: :2, :249, :303 («mỗi 60 giây»), :427; man/cho/README.md:5 «đọc lại 30 giây».
- 1:1 prototype: tests/proto/so.py:75-76 đổi mọi dãy số thành «#» trước khi so nhãn → 30↔45 KHÔNG lệch, không cần miễn trừ §9.
  Prototype (docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype/screens/cho.js:93,111,128) giữ 30: không sửa (tài liệu gốc).
Test ghim số (đều trong man/cho/tests, của cho):
- cho_midnight.test.cjs:130, :134 (chữ 30 s) — đỏ.
- :217-237 FR-177 tick 29000/1000 «chưa tới 30 s» — đỏ (đọc ở 45). Đổi 44000/1000.
- :243 tick 30000 (build người khác xử lý) — đỏ; đổi 45000.
- :448, :452, :459 tick 30000 (việc ở workspace khác) — lệch nhịp; đổi 45000.
- :262 chỉ chú thích (45000 «quá chu kỳ 30 s») — 45000 = đúng bằng chu kỳ, nên đổi 50000 cho chắc.
- :368-380 FR-174 tick 59000 «không đọc nhịp 30 giây» — đỏ. Viết lại: 44000 không đọc, +1000 đọc đúng 1 lần ?nen=1.
- :111-121 AC-459 tick 60_000×10, chỉ ≥ 9 — VẪN XANH với 45 s (không bắt được hồi quy). Siết: tick 45_000×10, đúng 10 lượt.
- :534 chỉ nhãn.
- cho_duyet.py:191 nhãn «trang đọc mỗi 30 giây»; :261-267 vòng nền bước 60 → đổi 45 (≤ 2 cho-toi vẫn đúng vì quiet không kéo ngoài, board.py:113).
- e2e (tests/e2e_cho_midnight_wk.sh, wk_cho_midnight_gia.js, e2e_ws_wk.js): không ghim 30/60.
Cầu (/cho/doc, ?nen=1) — không có hạn tính theo 30/60 phải đổi:
- man/cho/cau/board.py:29 JENKINS_TTL=25 < 45 ⇒ mỗi lượt trang (hiện hay nền) vẫn đọc lại Jenkins như nay. Nên giữ 25.
  Tải Jenkins: màn hiện −33 % (30→45), màn ẩn +33 % (60→45) mỗi Project trong workspace.
- board.py:30 GITLAB_TTL = waiting.CYCLE (waiting.py:19, 300 s, CAU_CHO_TOI_GIAY ≥ 60): không theo nhịp trang.
- board.py:31 ERROR_HOLD 20, :32 NEW_MIN 5; waiting.py:20 ERROR_HOLD 60, :21 NEW_MIN 20: không phụ thuộc.
- Phần ngoài workspace: quiet không kéo (board.py:113 outside_peek(rest, not quiet)) ⇒ không đổi.
- Đệm quyền Jenkins AC-374b («kiểm nền khi quá 60 s», nguon/jenkins của jenkins): với poll 45 s, lần kiểm lại rơi vào lượt 90 s thay vì 60/90 — chấp nhận được, không cần đổi.
- shell.html:758 fetch('/cho-toi') chỉ khi mở menu, không có nhịp riêng.
PRD/quyết định (của lead): FR-177 tiêu đề + câu «mỗi 30 giây» (docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md:248-249), AC-270 (:533 «Đọc 30 giây»);
FR-50/1.22 «trang hỏi cầu mỗi phút» (prd-jig-viec-cho-release-2026-11-06/prd.md:73) — cần ghi quyết định Authority 45 s (D-mới) đè lên.

## 2. AC đề xuất (S, chỉ man/cho + test của cho)
AC: Waiting on me đọc lại mỗi 45 s cả khi màn hiện (poller) lẫn khi ở màn khác (?nen=1); chip và câu rỗng ghi «every 45 s».
Falsifier (đồng hồ giả, cho_midnight.test.cjs):
- màn hiện: sau 44 s chưa có GET /cho/doc mới, sau 45 s có đúng 1 (đỏ nếu còn 30 hoặc 60);
- màn ẩn, cửa sổ hiện: 10 × 45 s ⇒ đúng 10 GET, đều /cho/doc?nen=1; 44 s đầu 0 GET (đỏ nếu còn 60 hoặc vô tình gộp vào poller không có nen=1);
- cửa sổ ẩn: 0 GET; hộp mở: 0 GET (giữ);
- data-tip chip = «Jig reads builds awaiting approval every 45 s», câu rỗng «… every 45 s.»;
- cho_duyet.py: board.view() sau 26 s vẫn đọc lại Jenkins (TTL 25 < 45) — giữ.
Cỡ: S. Không chạm lõi, không chạm chủ khác (ui/jig.js poller nhận period tham số, không đổi). Không cần stack.
Ngoài phần cho: lead cập nhật FR-177/AC-270 (+ ghi chú FR-50) trong PRD midnight; màn khác (Jenkins, Argo…) do chủ của chúng.
