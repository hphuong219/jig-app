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

## Đợt 2 — chu kỳ làm mới 45 s (2026-12-16)
XÉT: xet/jig-svc-jenkins-xet.md, xet/jig-svc-cho-xet.md.
| Mã | Quyết định | Thay |
|---|---|---|
| D-F1 | Jenkins đọc lại bảng mỗi 45 s (POLL), tip «every 45 s» | FR-180 «10 giây» (prd-jig-midnight-prototype) |
| D-F2 | Waiting on me đọc lại 45 s khi mở và 45 s khi ở màn khác (?nen=1) | FR-177 «30 giây», AC-270; FR-50 «mỗi phút» (prd-jig-viec-cho-release) |
| D-F3 | SM-JA2: build xong thấy trên bảng ≤ 60 s; cần sớm hơn thì Authority bấm refresh tay | SM-JA2 ≤ 20 s (prd-jig-jenkins-argo-mot-env:193) |
| D-F4 | Cột Argo đọc mỗi 30 s (Authority «argo 30»); giữ đồng hồ 1 s, ago, lô 3/5 s, log 2 s, ARGO_MAX 30 phút | ARGO_MS 15 s |
| D-F5 | argoTick (jenkins.js:219) không đọc/vẽ khi màn Jenkins ẩn (getClientRects), như poller | — |

| AC | Đo được | Falsifier | Chủ |
|---|---|---|---|
| AC-684 | POLL 45, tip «every 45 s»; argoTick bỏ qua khi màn ẩn; e2e tests/e2e_jk_argo_wk.js ngưỡng ≤ 60000 ms; chú thích README/client.py cập nhật | Đồng hồ giả: có /jenkins/hang trước 45 s hoặc không có ở 46 s; màn SSH 30 s mà có /jenkins/argo; tip còn «10 s» | jig-svc-jenkins |
| AC-685 | POLL_S 45, BG_S 45; chip và câu rỗng «every 45 s»; AC-459 siết đếm đúng số lượt | Màn mở: GET /cho/doc trước 45 s hoặc không đúng 1 GET ở 45 s; màn ẩn: 10×45 s không đúng 10 GET ?nen=1; cửa sổ ẩn/hộp mở mà có GET; chữ khác «every 45 s» | jig-svc-cho |
Hai chủ không chung tệp, chạy song song với AC-681..683.

### Sau LÀM AC-682 (lead chấp nhận)
- Thao tác chủ đích gọi từ terminal (Reveal `hien-cay`, F2/Rename `batNhap`) vẫn focus cây (cờ `ep`); chỉ tin `tep` tự tới mới bị chặn khi đang ở terminal.
