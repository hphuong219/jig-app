# Yêu cầu: key mới không bị sót, không bị bỏ lúc dán (2026-12-24) — trạng thái: ĐÃ CHỐT

Bản 2.4.8, màn Secrets. Nối tiếp `../prd-jig-compare-key-moi-2026-12-23/prd.md` (2.4.7). Tên các key còn sót: danh sách ngoài repo.

## Nguyên lời Authority
- 18/11: «phần key của prod tôi chọn compare với main không ra các điểm lệch với main»; «ví dụ các field ORD_PII_ tôi chuyển sang fill secret thì không biết để điền»
- 23/11: «nếu tôi có 1 cụm secret ở dạng json thì có cách nào fill nhanh thay vì fill từng key không»
- 23/12: «phần compare code lỗi rồi. không phát hiênj được các env mới»; «sử dụng chức năng compare code with main nhưng không ra các key mới»
- 24/12, về đề nghị dưới đây: «theo đề nghị hết»; về các key còn sót: «đồng ý hết»

## Ai dùng, đang làm gì, vướng ở đâu
**P-OPS**, trước khi đưa một bản lên: mã vừa thêm key mới, phải điền giá trị vào secret của từng env. Có hai chỗ vướng, khác nhau:
1. **Không biết.** Compare không hiện key mới, nên không biết là thiếu. Đây là điều Authority kêu. 2.4.7 đã đỡ phần lớn; còn tám key chưa hiện.
2. **Biết rồi mà không điền được bằng cách dán.** Key Jig chưa nhận ra thì lúc dán JSON bị bỏ, với lý do là mã không đọc, trong khi mã có đọc. Chưa ai kêu chỗ này `[giả định là có gặp]`.

## Vấn đề thật và các hướng
Jig không thấy mã đọc một key thì nói chắc là mã không đọc, rồi làm theo kết luận đó.
- Làm đủ: Jig hiểu mọi cách đọc key. Không hứa được, luôn có kiểu viết mới.
- **Bản nhỏ nhất (đã chốt):** key lạ lúc dán thì hỏi, không bỏ; nhận nốt tám key đang sót.
- Không làm: lần tới có kiểu viết mới, người dùng lại gặp đúng ca 23/12.

## Xong thì người dùng thấy gì
- Dán JSON có key Jig không nhận ra: mỗi key một dòng riêng, chưa tick, nói Jig không thấy mã đọc key này và hỏi có vẫn điền không.
- Tick dòng nào thì key đó được điền. Lưu xong vẫn thấy ngay trong Fill secrets; mở lại Jig thì tìm được ở «All fields», và chưa đẩy lên AWS thì vẫn nằm trong phần sẽ đẩy. Không tick thì không vào. Không có nút tick tất cả.
- Dòng đó cho biết đang dựa vào lần so nào: lúc nào, so với build hay với main. Chưa so lần nào thì nói là chưa so, và vẫn hỏi chứ không bỏ.
- Các dòng cần hỏi không bị chìm giữa những key bình thường.
- Chỗ nào đang ghi chắc là mã không đọc thì đổi thành Jig không thấy mã đọc.
- Compare hiện đủ tám key trong danh sách ngoài repo; key đang hiện đúng thì không mất key nào.
- Dấu hiệu đo: 8/8 key hiện ra; không key nào bị bỏ lúc dán mà không được hỏi.

## Tình huống thật
1. **23/12, có thật.** Mã trên main vừa có key mới, viết theo kiểu Jig chưa biết. Authority so với main, không thấy key. Dán cụm JSON có key đó: phải được hỏi, và điền được.
2. **18/11, có thật.** Key thiếu có hiện, nhưng nằm lẫn giữa hàng chục key khác nên nhìn qua tưởng không lệch. Dán 30 key, trong đó 2 key lạ: phải thấy ngay 2 key đó.
3. **Kết quả so đã cũ `[BA đặt]`.** Vừa thêm key vào main mà chưa so lại, hoặc lần so mới nhất là so với build. Người dùng phải hiểu là cần so lại, không phải key sai.
4. **Dán nhầm `[BA đặt]`.** Key gõ sai một chữ, hoặc JSON của service khác. Không tick thì không key nào trong đó tự vào.

## Không làm lần này
- Nhóm «có thể là env, chưa nhận ra» hẹn từ 23/12: bỏ, vì đo ra toàn báo sai (Authority duyệt 24/12).
- Hứa Compare từ nay không sót. Kiểu viết mới vẫn có thể bị sót mà không báo; ghi chú phát hành phải nói câu này.
- Chỉ ra key lạ nằm ở tệp nào, dòng nào trong mã.
- Đổi cách đẩy lên AWS, hay luật ở PROD.

## Đã hỏi và trả lời
Không hỏi thêm Authority. Các `[giả định]` BA đã chọn:
- P-DEV cũng gặp như P-OPS.
- PROD hỏi y như env khác; bước đẩy lên AWS vẫn đòi gõ tên env như nay.
- Ô Overwrite không kéo theo key lạ; lựa chọn tick không nhớ cho lần dán sau.
- Tám key gồm ba tên đã ghi từ 2.4.7 và năm key thấy thêm sáng 24/12.
- Key nào cần cách đọc vượt cỡ S thì để bản sau và báo Authority còn thiếu mấy key, không giữ bản lại.
- Phải cắt thì giữ hộp dán. Khi đó không được nói đã sửa xong lời kêu 23/12, vì hộp dán chỉ giúp người đã biết tên key.

## Đổi so với ban đầu
- 24/12: bỏ nhóm «có thể là env»; thêm năm key ngoài ba tên ban đầu.

## Hỏi lại sau khi ra bản
Hỏi Authority, sau khi đã thêm một key mới vào mã, không hỏi ngay hôm ra bản:
"Lần gần nhất bạn thêm key mới vào mã rồi so với main, key đó có hiện ra không? Chưa thêm key nào thì cứ nói chưa."
Chưa hỏi được thì ghi là chưa biết. Câu này cũng là câu hỏi lại cho 2.4.7.
Kết quả: chưa biết (2.4.7 ra 23/12, chưa hỏi).
