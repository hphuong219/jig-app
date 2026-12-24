# Thư viện — điều hiếm dùng, không tự nạp

## Đồ giả của test (test do QC viết; đọc để hiểu dòng đỏ)
- mở khi argo_lo đỏ dây chuyền: một test AC-327 đỏ kéo hai test sau đỏ theo; xem cái đầu trước.
- mở khi test toast đỏ trên CI mà máy này xanh: đếm bằng Set phần tử hoặc lọc lớp out, không dùng `.length` (CI đỏ 03/12).
- mở khi test lô phụ thuộc giờ: đồng hồ giả gio.toi() tích luỹ sang các test sau.
- mở khi ô tìm khớp mọi dòng trên DOM giả: chữ tìm trùng ký tự trong tag «rc-1.x.0».
- mở khi vẽ lại dòng ném lỗi trên DOM giả: JOBS giả kind 'rs' hay 'nap' thiếu bước; dùng 'hard' hay 'sync'. [?]
- mở khi đọc lời gọi trong argo_lo: goi[i][3] là header X-Jig-Project [?]; XONG[mã] điều khiển tiến độ xoá.
- mở khi thêm mục menu More: test «8 mục» ở argo_midnight.test.cjs phải đổi, báo QC.
- mở khi thử nhiều Project trong test cầu: du_an.write({...}) rồi du_an.scope(mã); tên repo riêng để không khớp app khác.
- mở khi thử 409 chéo Project: routes.PLANS[đường]().refusal(mã).

## e2e Argo giả (tests/e2e_argo_midnight_*; QC chạy)
- mở khi e2e lô đỏ: app 1 là order-svc, KHÔNG được là ledger (AC-328 cấm mọi lệnh ghi tới ledger sau Hard refresh).
- mở khi cần dựng trạng thái: cờ $W/co/khong-ready-<app> là pod mới không Ready; lech-<app> là OutOfSync tới khi Sync.
- mở khi chuỗi DELETE lệch: 7 lệnh đầu là việc một app, sau đó chỉ một DELETE ReplicaSet của order-svc.

## Máy Mac, đo 1:1, thử SIT
- mở khi e2e Mac: `SAS_JIG_THU_MUC=jig-check/argo-<AC> CONG=86xx python3 .sas-jig/shield/mac.py e2e <tệp>`, thư mục và cổng riêng.
- mở khi chọn cổng: Argo từng dùng 8662, 8663, 8672, 8682.
- mở khi đo 1:1: `MAN=argo TRANG_THAI=<tên> CONG=8663 bash tests/proto/do_1_1_mac.sh`, từng trạng thái, không tat-ca.
- mở khi sửa regex miễn trừ 1:1: thử offline bằng bản chép so.py trên build/do-1-1/argo/*.json. [?]
- mở khi gọi lệnh trên Mac qua ssh: bọc `zsh -lc` mới có node; Mac không có lệnh timeout.
- mở khi muốn thử SIT thật từ xa: không được, Keychain chỉ đọc trong phiên GUI; nhờ người dùng bấm tay.
- mở khi đo lớp phủ của shell trên iframe: elementFromPoint không thấy nó, đo bằng rect.

## Chuyện cũ
- mở khi lỗi «Why? giữ quyền của token cũ» quay lại: AC-734, AC-735, AC-741 (docs/prds/tech-debt/), QC đã ĐẠT.
