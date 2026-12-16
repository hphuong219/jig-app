# PRD — SSH mất focus khi gõ (2026-12-16)
Người dùng: DevOps/Developer gõ trong terminal SSH của Jig (personas-*). Mục tiêu: terminal không bị khung khác giành phím; nếu còn xảy ra thì có vết để dán vào issue.
XÉT: xet/jig-svc-vo.md, xet/jig-svc-ssh.md, xet/jig-svc-loi.md. Chưa có log nào (đề xuất 14/12, 15/12 chưa làm).
Nghi số 1: ui/jig.js:932-962 keepFocus trả focus trong khung ẨN mỗi lần màn vẽ lại; WKWebView khung ẩn gọi focus() vẫn lấy phím (app/main.swift:359). Màn ẩn vẫn vẽ theo timer: poller ui/jig.js:634 (paint mỗi 1 s), Jenkins jenkins.js:1002-1004, Waiting cho.js:306, Secrets sm.js:182.

## Quyết định (Authority «oke» 2026-12-16)
- Làm C, D, A trên nhánh fix/ssh-mat-focus từ origin/main (v2.4.2). Không đổi stack, không chạm lõi, một chủ (vo).
- Để sau: AC-B (lưu vết ra đĩa, route cầu, loi), L (focus.log phía app, loi, phải dựng app) — làm nếu Authority xác nhận thanh tiêu đề mờ hoặc vết A không đủ.

## FR-312
Khung ẩn không giành phím của terminal SSH; có vết focus để chẩn đoán.

## AC
| AC | Đo được | Falsifier | Chủ |
|---|---|---|---|
| AC-681 (C) | keepFocus (ui/jig.js:959) và phimBang.sau (ui/chung.js:195) không gọi focus() khi khung đang ẩn (khungAn()); dấu giữ lại, màn hiện lại thì FR-58 trả focus như cũ | DOM giả frameElement.getClientRects() rỗng, gỡ phần tử có focus ⇒ focus() bị gọi; bỏ guard mà test vẫn xanh; khung hiện mà FR-58 cũ đỏ | vo |
| AC-682 (D) | Cây tệp SSH (shell.html:1165-1167, :1177 veTepNav/doiFocus/loiNhap) không focus hàng cây hay ô đổi tên khi activeElement của shell là khung SSH | doiFocus còn hạn, activeElement = khung SSH, tin ssh:'tep' tới ⇒ focus hàng cây được gọi; lưu tên lỗi sau khi đã về terminal ⇒ ô nhập lấy focus | vo |
| AC-683 (A) | ui/jig.js bọc focus() và nghe focusin/blur, gửi shell bản ghi {t, man, khung_an, the, nguon (3 dòng stack), data-man shell, hasFocus}; shell giữ vòng 300 bản ghi + focus/blur cửa sổ shell; bảng lệnh «Copy Focus Trace» chép JSON; focus() trong khung ẩn khi màn là SSH ⇒ nghi=true; không ghi nội dung phím/giá trị ô | Khung Jenkins ẩn gọi el.focus() khi data-man=ssh mà không có bản ghi man=jenkins, khung_an=true, nghi=true, nguon có tên hàm; vòng > 300; JSON vết chứa chữ đã gõ; bỏ bọc mà test xanh | vo |

## Màn bị chạm
Khung (shell.html, ui/jig.js, ui/chung.js) — jig-svc-vo. Các màn dùng ui/jig.js hưởng chung, không sửa tệp màn.
