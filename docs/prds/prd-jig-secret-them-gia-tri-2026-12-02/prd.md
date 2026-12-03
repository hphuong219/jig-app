---
title: "Jig: hộp Add missing fields — hiện giá trị nguồn để sửa tay, sửa lỗi bấm hàng đầu"
status: Authority duyệt PRD, Plan, Stack 2026-12-02
created: 2026-12-02
---
# PRD: hộp Add missing fields (Secrets › Compare envs)

**Mã:** FR-227, AC-350, AC-351 (`jig-svc-secret`). Chỉ `man/secret/trang/sm.js` + test; không chạm lõi, không đổi stack, không đổi cầu (dùng `GET /sm/gia-tri`, `man/secret/cau/midnight.py:213`, có gate PROD :218, ghi Activity «reveal»). Plan: AC-351 trước (sửa lỗi), rồi AC-350; tuần tự vì cùng tệp. XÉT jig-svc-secret 02/12.

## Hiện trạng
- Hàng trong hộp mang `data-i` (`sm.js:479`, `:487`); `JIG.modal` (`ui/jig.js:251`) coi `[data-i]` là nút chân hộp → bấm hàng 0 = Cancel (hộp đóng), hàng 1 = «Add to file» (POST `/sm/them-thieu` cả hàng đã bỏ tích, bỏ qua ô gõ PROD; trang tự gửi `xac_nhan`, `:500`). Có từ 29461363 (30/11).
- «Copy from <ENV>» chỉ gửi cờ `cach:'chep'` (`:480`, `:497`); cầu tự chép (`sm.py:604-615`); hộp ghi «never shows it» (`:478`). Field bí mật bị cầu từ chối chép (`sm.py:588`), select khoá.

## FR-227
| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-351 | Bấm, bỏ tích, đổi chọn, gõ ở bất kỳ hàng nào (kể cả hàng 0, 1) không đóng hộp, không gọi `/sm/them-thieu`; hộp chỉ đóng bằng Cancel, Esc, bấm nền; «Add to file» chỉ gửi hàng còn tích; PROD vẫn phải gõ PROD | ≥2 hàng, bỏ tích hàng 1 (hay bấm hàng 0) mà hộp đóng hoặc có POST `/sm/them-thieu` |
| AC-350 | Mở hộp thì với mỗi hàng chọn «Copy from S», trang đọc ngay giá trị của S qua `/sm/gia-tri` và HIỆN THẲNG trong ô value sửa được; không sửa thì gửi `chep` (giữ kiểu); sửa thì gửi `moi` + chuỗi đã gõ; đổi sang «Copy from» sau khi mở cũng đọc và điền; nguồn PROD chưa có phiên thì hàng đó báo + nút Sign in to PROD…, không điền, không chặn hàng khác, không cho Add hàng đó với ô rỗng; field bí mật vẫn không chép; bỏ câu «never shows it» | Ô ẩn/trống khi chọn Copy; sửa mà tệp vẫn mang giá trị S; số 5 thành chuỗi "5" khi không sửa; nguồn PROD không phiên mà Add được hàng ô rỗng |

Ghi chú: mỗi lần mở hộp ghi N dòng «reveal» vào Activity (Authority chọn đọc ngay khi mở). §9: nếu đo 1:1 Secrets lệch ở hộp này thì thêm mã M-SM13.
