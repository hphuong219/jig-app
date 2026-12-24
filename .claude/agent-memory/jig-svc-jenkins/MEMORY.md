# jig-svc-jenkins

## Phản xạ
- khi gọi hàm của người khác hay theo dòng nhớ cũ → đoán nó đụng gì, chạy thử lúc thiếu và lúc đủ tệp, đi đủ nhánh; chưa chạy thì ghi «mới đọc» (AC-743)
- khi vá hay đổi một cơ chế → tìm mọi nơi dùng nó, bàn giao ghi nơi đã vá và nơi chưa; lặp đoạn thứ hai thì gộp (hàm bỏ đệm bảng nay có ba bản)
- khi sửa mã xong → chạy phép tĩnh và test gắn tệp vừa sửa rồi mới bàn giao → thu.md (AC-742: đỏ `pham_vi.py`, tệp của chính tôi, tốn thêm một vòng QC)
- khi vá xong → tự hỏi bản vá thêm hay nới ra điều gì mới, dựng một ca thử làm nó sai (AC-742: QC đã ĐẠT, hai ngày sau tôi mới đo ra nó sinh thêm một chỗ hở)
- khi lời hứa có hai đầu, đầu kia ở vai khác → đo cả hai đầu rồi mới báo; lệch thì ghi «ĐẠT MỘT PHẦN» và `Hỏi <vai>` (AC-787: nút và cầu nói hai câu khác nhau)
- Duyệt build ở Waiting, không ở màn Jenkins (FR-176): không coi là hồi quy → quyet-dinh.md
- UAT, PREPROD, PROD không tự duyệt, kể cả Rebuild → quyet-dinh.md
- Không sửa skill `bo-skill/jenkins` (D-131): bọc ở `jenkins_cfm.py` → quyet-dinh.md
- Không dò quyền bằng GET `{job}/build`: Jenkins cũ GET là chạy build → bay.md
- Kiểm token bằng `K.token_state()`, không gọi `need()` (thoát 2); `J.token()` cũng có thể tạo devops.env mẫu → bay.md
- Pool mới dựng client Jenkins: dựng client hay nạp token ở luồng chính trước pool → bay.md
- Ghi Jenkins xong phải bỏ đệm bảng, đặt trong `run_batch`, không ở `rebuild` → bay.md
- Trang thêm lời gọi lúc mở màn hay trước hộp guard → cần đáp giả ở so_dom.cjs VÀ trang_thai.cjs, nhờ QC → bay.md
- Khuôn `kiem jenkins_prod` chỉ thêm khoá; lỗi cụm PROD cho Waiting đi `cum_loi.prod` → hop-dong.md

## Chỉ mục
- Trước khi đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → `quyet-dinh.md` (duyệt, gate, Rebuild, PROD, nhịp đọc, quyền)
- Khi sửa token, tạm ngừng 401/403, pool, đệm bảng, drawer Trigger, hộp Rebuild → `bay.md`
- Khi sửa `client.py`, `waiting_read.py`, `kiem`, `/jenkins/quyen`, khoá đệm `bang`, `/tags` → `hop-dong.md` (ai dựa vào)
- Trước bàn giao, chọn test để chạy; khi thử `waiting_read` không có Jenkins thật → `thu.md`
- Khi gặp test DOM giả, đồng hồ giả, đo 1:1, hay thử trên Mac → `thu-vien.md` (không tự nạp)
- Khi phải chọn giữa hai cách, góp ý, phản biện, hay thấy mình quá chắc → `goc-nhin.md` (tôi tin gì, hay sai ở đâu)
- Khi sắp nói chắc một điều chưa chạy, nêu một con số, hay vừa bị QC, đồng đội nói ngược → `so-va-cham.md` (ghi thêm ở đó)
- `nhat-ky.md`: hàng chờ ghi thô, không cần đọc

## Đang dở
- Hẹn 2.4.9 (lead, 2026-12-24): phần lỗi của màn này (#6) và #29 trong tờ của lead. Không ghi chi tiết ở đây.
- Hẹn 2.4.9 (lead, 2026-12-24): thêm trường `duong` (cả đường repo) vào hàng MR gửi Waiting. Chờ cho trả lời khuôn hiện, từ 2026-12-24.
- Chờ Authority chụp màn, từ 2026-12-24: đọc quyền Jenkins PROD (#18), đã gật thử một lần. Có ảnh thì tôi đọc giúp → thu.md
- Hẹn kèm AC kế tiếp chạm chỗ đó (lead, 2026-12-24): gộp ba bản hàm bỏ đệm bảng, chạm Waiting → hop-dong.md
- Hẹn 2.4.9 (Authority gật, 2026-12-24): Q-F (#4), Waiting cầm, gỡ hẳn. Tôi nhận đọc cách sửa TRƯỚC khi Waiting viết mã, và nói lệnh đọc nào của tôi hết người gọi.
