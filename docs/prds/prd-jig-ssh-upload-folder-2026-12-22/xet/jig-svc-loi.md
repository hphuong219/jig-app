# XÉT jig-svc-loi — AC-751

## Đúng chỗ
- app/main.swift:1732-1736 `runOpenPanelWith p: WKOpenPanelParameters` là delegate duy nhất mở bảng chọn tệp của mọi WKWebView (chính, tách, workspace). Dòng 1735 `canChooseDirectories = false` là đúng chỗ; `p.allowsDirectories` có từ macOS 10.13.4, app tối thiểu 13.0 (build-app.sh:72) nên không cần #available.
- Các NSOpenPanel khác (main.swift:114, :1226) là hộp riêng của app (chọn python3...), không liên quan.

## Nên đổi (S, 2-3 dòng)
- `o.canChooseDirectories = p.allowsDirectories`
- `o.canChooseFiles = !p.allowsDirectories` (đề xuất thêm): input webkitdirectory chỉ nhận thư mục; để canChooseFiles=true thì người dùng chọn nhầm tệp lẻ, webkitRelativePath thành tên tệp trần. Cách MiniBrowser của WebKit chỉ đặt canChooseDirectories; thêm dòng thứ hai là lựa chọn của mình, QC kiểm.
- allowsMultipleSelection (:1734) đã chuyển tiếp p.allowsMultipleSelection; webkitdirectory không `multiple` thì một thư mục là đủ. Không cần đổi.
- Không cần showsHiddenFiles: tệp ẩn trong thư mục không phụ thuộc bảng chọn (WebKit tự duyệt cây).

## Ảnh hưởng màn khác
- Chỉ input có thuộc tính webkitdirectory mới có allowsDirectories=true. Các input file hiện có (không webkitdirectory): ssh/sh.js:710, shell.html:191 (#st-tep), api/api.js:768, secret/sm.js:980 → p.allowsDirectories=false → hành vi y như cũ (canChooseFiles=true, thư mục mờ). Không chạm Setup (không có input file).
- Ngoài app (mở bằng trình duyệt qua cầu) không qua dòng này; trình duyệt tự xử.

## WKWebView trả gì cho webkitdirectory
- Khi h(urls) trả URL thư mục, WebKit tự duyệt đệ quy và dựng File cho từng tệp với `webkitRelativePath` = `<tên thư mục>/<đường con>` (đủ cấp). Cần kiểm thực tế trên máy: (a) tệp ẩn `.env` có vào không (Safari có thể bỏ `.DS_Store`, chưa chắc dotfile khác); (b) thư mục rỗng KHÔNG có trong danh sách (không có entry) → muốn tạo thư mục rỗng (AC-753) chỉ qua kéo thả, không qua bảng chọn; (c) thư mục rất lớn: WebKit liệt kê hết một lần, trần AC-756 phải đếm sau khi có `files.length`.
- Phần này là việc của trang (ssh), không phải của lõi.

## Dựng lại
- Có: đổi main.swift là đổi app, cần `build-app.sh` + cài lại; cầu Python không đổi. Bản 2.4.5 đang dở phát hành (bump 0160ced đã push, chờ ký): nếu đưa AC-751 vào 2.4.5 phải dựng lại gói và ký lại, và CHANGELOG [2.4.5] thêm AC-751. Hạn chế: app cũ + trang mới (web chạy qua cầu mới nhưng app 2.4.4) thì nút Upload Folder mở bảng mờ thư mục → trang ssh nên không giả định, hoặc ghi chú phải cập nhật app.
- Không chạm Sparkle, không đổi stack. Chạm lõi: có (main.swift) → mọi màn mất bằng chứng e2e; lý do không làm ở phần ssh: bảng chọn thuộc app Swift.

## Falsifier
- F1: trước đổi, bảng chọn của `<input webkitdirectory>` mờ thư mục (đúng như PRD). Sau: chọn được; `files[i].webkitRelativePath` bắt đầu bằng tên thư mục, đủ cấp con.
- F2: input không webkitdirectory (Secrets Choose file…, API import, Explorer ⇪) vẫn mờ thư mục, vẫn chọn được tệp.
- F3: input webkitdirectory không cho chọn tệp lẻ (nếu nhận đề xuất canChooseFiles).
- Test e2e dựng app thật (bảng NSOpenPanel không điều khiển được bằng DOM): QC cần cách dựng, có thể chỉ kiểm tĩnh dòng Swift + thử tay; nên nói rõ với QC.

## Cỡ: S. Không chạm chủ khác ngoài ssh (trang gọi). Không cần stack mới.
