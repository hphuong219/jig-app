# XÉT jig-svc-vo — mất focus khi gõ ở màn SSH (phía shell) — 2026-12-16

Lời Authority: «khi đang gõ màn ssh vẫn đang mất focus vào màn . issue đã đặt log chưa»
Đối chiếu: origin/main dafe8d2 (v2.4.2); worktree ../jig-app-td-241 (AC-679/680) chỉ thêm khối tuyết, không có focus/blur/tabindex mới.
Dòng dưới đây theo `git show origin/main:./shell.html` (cwd đang ở nhánh cũ, số dòng lệch).

## Tiền đề quan trọng
app/main.swift:359 (lõi) ghi: trên WKWebView, trang đã được bấm một lần thì gọi focus() là giành phím của MỌI khung, KỂ CẢ KHI ĐANG ẨN.
⇒ focus() chạy trong iframe của màn đang ẩn (section display:none) vẫn có thể kéo phím khỏi terminal. AC-666 chỉ chặn việc này cho hộp
(ui/jig.js:182-183 khungAn/focusHien), không chặn ở chỗ khác.

## Chỗ có thể lấy focus khỏi iframe SSH, xếp theo khả năng

1. **ui/jig.js:932-962 keepFocus (FR-58)**: chạy lúc import trong MỌI trang nạp ui/jig.js (Jenkins, Waiting, Git, Argo, Secrets, API, Setup, cả SSH sh.js).
   MutationObserver childList+subtree; phần tử từng có focus bị gỡ và activeElement về body ⇒ `hit[0].focus()` (:959). KHÔNG có guard khungAn.
   Màn ẩn vẫn chạy đồng hồ vẽ lại (jenkins.js:1002-1004 setInterval, cho.js:306, sm.js:182): người dùng từng bấm một nút/hàng ở Jenkins rồi sang SSH
   ⇒ mỗi nhịp vẽ lại gỡ phần tử đó ⇒ keepFocus focus phần tử mới trong khung ẨN ⇒ theo main.swift:359 terminal mất phím, lặp theo chu kỳ.
   Khớp nhất với «đang gõ thì mất focus», không cần thao tác nào. Chưa đo trên Mac.
2. **ui/chung.js:195 phimBang.sau**: `(t||ds[0]).focus()` khi truoc() thấy activeElement của khung đó còn ở bảng; không guard khungAn.
   Trên main không thấy màn nào gọi phimBang (git grep man/) ⇒ thấp, nhưng cùng loại lỗi.
3. **shell.html:1165-1167 veTepNav (cây tệp SSH)**: mỗi tin `ssh:'tep'` từ khung SSH vẽ lại cây; `doiFocus` còn hạn thì `n.focus()` hàng cây.
   Hạn: 5 s sau Reveal in Files (toiHang :1426), 3 s sau tạo thư mục (:1188), 1 s sau Esc ô đổi tên (:1176). Hàng chưa có thì doiFocus KHÔNG bị xoá
   ⇒ bấm lại vào terminal và gõ trong khoảng đó, tin 'tep' tới là focus nhảy sang cây. Cần thao tác cây vài giây trước.
   Cùng chỗ: :1165 nhap.o.focus() khi ô đổi tên bị dựng lại; :1177 loiNhap n.o.focus() khi lưu tên lỗi về sau lúc người dùng đã về terminal (onblur :1173 bỏ qua khi n.dang).
4. **shell.html:1586-1590 roi / tra-phim / lay-phim**: `roi` = khung vừa blur gần nhất (app/phim.js:61, chủ jig-svc-ssh), không bao giờ xoá; khi trang SSH gửi
   'tra-phim' (xem.js:191 jigGianh) shell bảo khung `roi` lấy lại phím (phim.js:62 cuoi.focus()). `roi` cũ (khung màn khác) ⇒ focus về chỗ khác. Chỉ khi xem trước giành phím.
5. **shell.html:853 mat() b.focus()**: cửa sổ phụ, workspace bị xoá ở cửa sổ khác: nhịp /workspace (:844, 5–15 s) hay sự kiện storage ⇒ nút «Choose a workspace» lấy focus. Hiếm, đúng ý.
6. Thao tác người dùng có chủ đích (không phải thủ phạm khi đang gõ): Connections moKn :1695 / dong(true) :1699 (f.focus() khung chứa nút), bảng lệnh moBang/dongBang :1568-1584,
   menu workspace :727-751, menu Host :1065-1067, Activity :1646-1653, cây :1237/1252/1290/1296, hộp xoá :1203.

Đã xét, KHÔNG lấy focus: veNut/MutationObserver body[data-man] (:558, chỉ bật hidden nút #rail-tuyet), tickDong (setTimeout 500 ms, vẽ canvas), AC-679 quét rAF
(td-241, không chạy ở SSH), sét/mưa, nền .jig-nen veNen (:1026-1031 chỉ blur phần tử trong hộp của khung vừa RỜI), toast baoNho (:229-232 role=status, không focus),
Connections docKetNoi 5 phút (:1706, chỉ đổi chữ nút), jigNghiLai 60 s, nghiKiem 30 s (:337, chỉ khung đang hiện; SSH không có envDs), jigFull/veFull (:1010-1012 chỉ class),
autofocus: không có ở shell/man/ui. Các handler `blur` của cửa sổ shell (:761, :1099, :1299, :1306, :1340, :1410) chỉ đóng menu; :1340 moNav(false) gửi 'ben' + resize khi menu-thu (chỉ đổi khung, phía SSH).

## Log focus: CHƯA có
Shell không ghi gì về focus (không focusin/focusout log, không console, không POST). Cầu chỉ có GET /nhat-ky (cau/core.py:61, nhật ký thao tác), không có route ghi từ trang.
AC-667 (log nền/focus, đề xuất 15/12 ở XÉT AC-666) chưa làm.

## AC đề xuất

**AC-A (ghi dấu focus, chỉ khung, không chạm lõi), cỡ M**
- ui/jig.js (chạy ở mọi trang cùng origin, kể cả SSH): bọc HTMLElement.prototype.focus (gọi sau bản bọc của phim.js) và nghe focusin/blur cửa sổ; mỗi lần ghi
  {t, man của khung (frameElement→section.man), khung_an (khungAn()), the (focusKey), nguon (3 dòng đầu new Error().stack), body[data-man] của shell, document.hasFocus()}
  gửi lên shell qua shellCall('jigVetFocus', rec).
- shell.html: vòng 300 bản ghi trong bộ nhớ + focusin/focusout/blur/focus của cửa sổ shell; lệnh bảng lệnh «Copy Focus Trace» chép JSON (Authority dán vào issue).
  Bản ghi «focus() gọi trong khung ẩn khi màn đang là SSH» đánh dấu nghi=true.
- Falsifier: (1) DOM giả: khung Jenkins ẩn (getClientRects rỗng) gọi el.focus() khi body[data-man]=ssh ⇒ vết có 1 bản ghi man=jenkins, khung_an=true, nghi=true, nguon chứa tên hàm; bỏ bọc ⇒ đỏ.
  (2) vòng giữ ≤ 300; (3) không ghi nội dung phím/giá trị ô nhập (test: gõ vào input, JSON vết không chứa chữ đã gõ).
- Muốn vết sống qua tải lại / gửi kèm báo lỗi: thêm POST /focus-vet ghi qua activity.log_event (cau/activity.py là của vo) NHƯNG đăng ký route ở cau/core.py:61 là của jig-svc-loi ⇒ tách AC-B riêng.

**AC-C (sửa nghi phạm 1, sau khi vết xác nhận), cỡ S**
- ui/jig.js:959 keepFocus.check: khungAn() ⇒ return null (không trả focus trong khung ẩn; dấu giữ lại để trả khi màn hiện lại); chung.js:195 dùng cùng guard.
- Falsifier: DOM giả frameElement.getClientRects() rỗng, gỡ phần tử có focus ⇒ focus không được gọi; bỏ guard ⇒ đỏ. Khung hiện ⇒ hành vi FR-58 giữ nguyên (test FR-58 cũ xanh).

**AC-D (veTepNav doiFocus), cỡ S**: focus hàng cây chỉ khi activeElement của shell không phải khung SSH (hoặc xoá doiFocus khi shell window blur, :1340).
Falsifier: doiFocus còn hạn, activeElement = khung SSH, tin 'tep' tới ⇒ không gọi focus.

## Chạm ai
- AC-A, C, D: chỉ shell.html, ui/jig.js, ui/chung.js (vo). Không lõi.
- AC-B (lưu vết ra đĩa): route ở cau/core.py → jig-svc-loi.
- Phía SSH (app/phim.js `roi`, xem.js tra-phim, ttyd focus): jig-svc-ssh đang xét.
