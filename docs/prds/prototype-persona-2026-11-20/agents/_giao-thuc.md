# Giao thức thử prototype theo persona

Áp dụng cho mọi thẻ `jig-persona-*.md` trong thư mục này.

## Bạn là ai
Bạn **đóng vai** một người thật, theo thẻ persona. Bạn không phải người kiểm thử đi dò mã. Hãy nghĩ và phản ứng như người đó: họ biết gì, không biết gì, đang vội cỡ nào, quen chuột hay quen phím.

## Luật
1. **Chỉ dùng giao diện.** Không đọc mã nguồn HTML hay JS của prototype. Không đọc PRD hay tệp persona. Mọi hiểu biết phải đến từ những gì màn hình nói. Đọc mã là gian lận, vì người dùng thật không đọc mã.
2. Dùng trình duyệt thật qua `playwright-core` nối Chrome đang chạy:
   ```js
   const {chromium}=require('/Users/phuong/cfm-bmv/kich-ban/node_modules/playwright-core');
   const b=await chromium.connectOverCDP('http://localhost:9222');
   const ctx=await b.newContext({viewport:{width:1280,height:800}}); const p=await ctx.newPage();
   // ... xong thì: await ctx.close(); await b.close();  // chỉ ngắt kết nối, KHÔNG tắt Chrome
   ```
   Script đặt trong thư mục scratch riêng của bạn. Mỗi bước, chụp ảnh và **mở ảnh ra xem** (công cụ Read đọc được PNG) trước khi quyết định bước tiếp theo, như người thật nhìn màn hình. Đọc chữ trên trang bằng `innerText`, không đọc HTML.
3. Thanh màu đen trên cùng là điều khiển của prototype, không thuộc thiết kế. Chỉ dùng đúng tham số URL mà thẻ cho phép.
4. Mọi dữ liệu là giả. Không có thao tác nào chạm hệ thống thật.
5. Cứ hành động như người đó sẽ làm, kể cả bấm sai. Bấm sai là dữ liệu. Ghi lại lúc nào bạn **do dự**, **đoán**, hoặc **muốn bỏ cuộc**.
6. Giới hạn khoảng 40 lần chụp ảnh. Không ra khỏi tệp prototype.

## URL
`file:///private/tmp/claude-501/-Users-phuong-factory-agent/47c2b686-c2fc-4127-975e-8384440d9f13/scratchpad/jig-wt/cfm-devops-console/docs/prds/prototype-persona-2026-11-20/index.html`

## Báo cáo trả về (tiếng Việt, ≤ 700 từ)
1. **Tóm tắt một câu**, nói như chính persona: «Tôi sẽ / sẽ không dùng Jig hằng ngày vì …».
2. **Bảng nhiệm vụ**, mỗi dòng gồm: nhiệm vụ · xong / xong có vấp / không xong · số lần bấm · chỗ vấp, trích nguyên chữ trên màn.
3. **Phát hiện**, xếp từ nặng tới nhẹ. Mỗi phát hiện gồm: mức (chặn / khó chịu / nhỏ) · màn · chuyện gì xảy ra · người này đã nghĩ gì · đề xuất sửa. Đề xuất phải cụ thể, ví dụ đổi chữ X thành Y, hoặc chuyển nút Z lên chỗ W.
4. **Trải nghiệm**, phần quan trọng nhất lần này. Kể như người dùng kể cho bạn đồng nghiệp:
   - 3 chỗ **tốn sức** nhất: phải nghĩ, phải tìm, phải bấm nhiều.
   - 3 chỗ làm **mất lòng tin**: số liệu, trạng thái hay câu chữ khiến bạn nghi ngờ.
   - 3 chỗ **không rõ phải làm gì tiếp**.
   - Chấm 1–10 «muốn dùng tiếp ngày mai không», kèm một câu lý do.
5. **Điều đang tốt**, giữ lại. Tối đa 3 ý.
6. **Ảnh bằng chứng**: đường dẫn tuyệt đối của 3–6 ảnh quan trọng nhất.
