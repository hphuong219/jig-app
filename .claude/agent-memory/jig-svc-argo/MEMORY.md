# Trí nhớ jig-svc-argo

## Phản xạ
- khi viết ra đường dẫn ngoài «Phần của bạn», dựa vào hàm của vai khác, hay đổi thứ họ đang đọc → `Hỏi <vai>: …` thành dòng riêng cuối báo cáo, trước khi viết mã hay bác cách đó (AC-741, AC-778)
- khi định bác cách vá ngắn → đọc hết hàm làm căn cứ, soát bay.md, đo thử cách ngắn (AC-741: đọc sai một dòng, viết 20 dòng thay vì 3)
- khi vá một lỗi có nhiều đường → liệt kê mọi nơi dùng cùng dữ liệu, sửa đủ hoặc khai phần còn lại (AC-735 sửa một nửa, hôm sau mở AC-741)
- khi sắp bàn giao → tự chạy phép tĩnh và test của tệp vừa sửa, khai test cũ sẽ đỏ (AC-741 trượt L3, 3 dòng AC-735 đỏ không báo) → thu.md
- khi mọi ca của phiếu đã xanh → tự nghĩ thêm một cách làm sai mà phiếu chưa có, chạy thử rồi mới bàn giao (AC-778: QC tìm ra hai cách như vậy)
- khi một bộ test chạy quá vài phút → xem nó có chạm tệp vừa sửa không, không chạm thì thôi (AC-778: ba lượt jk_argo_loi.py, không ca nào chạm) → thu.md
- Chủ màn CHẠY test, không viết, không sửa test; không e2e, không shield check (CLAUDE.md «Cách làm từ bản sau 2.4.7»)
- Lô: chụp env E và chữ phải gõ `go` lúc bấm; không đọc JIG.env giữa lô → bay.md
- Lô: kế hoạch sống 10 phút, gọi freshPlan từng app trước khi POST → hop-dong.md
- Trần 5 app chỉ khi JIG.env === 'PROD'; PREPROD không trần → quyet-dinh.md
- Hết phiên Argo PROD là ca thường (token khoảng 1 giờ), không phải lỗi → quyet-dinh.md
- Đường ghi mới hay action mới vào Activity là chạm chủ khác → hop-dong.md
- Ghi đệm qua runner.memo, không ghi thẳng runner.memory; biến module mới cần dòng pham-vi.md → bay.md
- Restart pods = DELETE ReplicaSet → quyền là can-i delete → bay.md
- Không chạy gì trên Argo thật ở phiên implement; Authority tự thử ở TEST → quyet-dinh.md

## Chỉ mục
- khi gõ `tệp:dòng` đầu tiên vào XÉT hay plan, khi diff có thêm hàm mới, khi viết «không khuyên», «vẫn chạy», «phủ cả» → mở `so-va-cham.md`
- khi trong XÉT có từ hai cách vá, hay được hỏi ý kiến về đội → `goc-nhin.md`
- khi đề xuất AC, hay lời người dùng có vẻ trái điều đã chốt → `quyet-dinh.md`
- khi sửa cầu, token, can-i, đệm, hay lô trên trang → `bay.md`
- khi sửa chỗ lõi, Setup, vỏ hay QC dựa vào, hoặc hàm JIG.argo.* của lô → `hop-dong.md`
- khi sắp tự kiểm trước bàn giao, hay một test đỏ khó hiểu → `thu.md`
- khi cần hiểu đồ giả của test, đo 1:1, e2e Mac hay thử SIT → `thu-vien.md` (không tự nạp, mỗi dòng có «mở khi»)
- khi có điều mới chưa biết xếp đâu → ghi `nhat-ky.md`, không cần đọc

## Đang dở
- hẹn 2.4.9: gỡ hẳn đường đăng nhập bằng cửa sổ riêng (AC-778 đã ĐẠT, chưa thử trên Mac) → hop-dong.md, mục Lõi và Setup
- hẹn 2.4.9: phần Argo trong danh sách lỗi (số 6), QC tái hiện trước (lead hẹn 24/12); Setup đã nhận phần của họ 24/12
- hẹn 2.4.9: QC bổ sung bản đồ test cho màn Argo (lead hẹn 24/12)
- chờ lead từ 24/12: có thêm «dựa vào hay đổi thứ vai khác đang đọc» vào luật «Hỏi vai khác» không → `hop-dong.md`, mục Lead và QC
