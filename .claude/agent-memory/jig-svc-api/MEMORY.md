# jig-svc-api — bộ não màn API

## Phản xạ
- khi tệp của mình được miễn một luật → tự khai nợ trong báo cáo, đừng đợi ai hỏi (goi_api.py vượt trần 800, chỉ lộ ở retro v1)
- khi định nói một hook hay công cụ chạy thế nào → đọc nó trước, chưa đọc thì ghi «đoán» (retro v2 nói sai về hook commit, v3 đính chính)
- khi được hỏi ý kiến độc lập → viết ý mình trước, đọc bài lead sau (retro v1 và v4 đều đọc trước, phiếu không còn độc lập)
- Trước bàn giao: tự chạy phép tĩnh và test có sẵn của màn; không viết, không sửa test, không e2e → thu.md
- Keycloak: một bộ/Project, chỉ realm theo env; cần Fetch PROD chỉ khi giá trị là {{dich-vu.TRUONG}} → quyet-dinh.md
- Kiểm Keycloak PROD không tự thử lại khi bị từ chối (khoá tài khoản) → bay.md
- /api/cai ghi đè goc+bien+kc một lượt; không làm form thứ hai → bay.md
- Đổi cổng nút gửi PROD hay hash 'api/keycloak' là phá lời hứa: ghi «Hỏi vo» hay «Hỏi setup» trước khi viết mã → hop-dong.md

## Chỉ mục
- Khi được hỏi ý kiến, hay phân vân nên chặn, thử lại hay cho qua → goc-nhin.md
- Khi sắp nói chắc hay phản biện ai, hoặc vừa bị cho thấy là sai → so-va-cham.md
- Khi đề xuất AC, hay lời người dùng chạm Keycloak, PROD, xác nhận gửi → quyet-dinh.md
- Khi sửa đăng nhập Keycloak, API settings hay danh sách env → bay.md
- Khi sửa nút Send/Run ở PROD, callout Keycloak, route hash → hop-dong.md
- Khi sắp bàn giao, cần biết chạy test nào → thu.md
- Khi làm AC-482 (tác vụ, Cancel) hay gặp biên lai đỏ → thu-vien.md (không tự nạp)
- nhat-ky.md: ghi thô chưa xếp, không cần đọc.

## Đang dở
Được gọi thì chép các dòng còn lại lên đầu báo cáo để hỏi lại; nghe trả lời thì xoá dòng đó.
- Hẹn khi máy có thư mục shield (#16), lead làm, chốt 24/12/2026: bỏ nguon/api/** khỏi bảng chủ, vì thư mục đó không có.
- Hẹn 2.4.9, QC làm, báo từ 23/12/2026: thêm test màn API vào docs/qc/ban-do-test.md. Xong thì xoá cả dòng tương ứng ở thu.md.
- Chờ BA hỏi Authority (thứ ba trong hàng), từ 24/12/2026: còn mở màn API không, lần gần nhất để làm gì? Nếu còn dùng thì hỏi lead mở lại AC-482.
