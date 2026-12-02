---
title: "Jig: Bàn phím cho mọi Công cụ"
status: draft
created: 2026-11-06
updated: 2026-11-16
---

# PRD: Bàn phím cho mọi Công cụ

> **Đọc nhanh (20/11).** **Cho ai:** P-OPS dùng phím. P-DEV và P-LEAD là người mới, cần *thấy* được phím (`../personas-jig-2026-11-20.md`). Lời hứa «dùng hoàn toàn bằng bàn phím» không được thành «chỉ dùng được bằng bàn phím».
> **Giải quyết:** Bảng lệnh có mọi hành động. Tab tới được mọi nút. Phím hiện ngay cạnh lệnh và nút. PROD không chỉ báo bằng màu.
> **Trạng thái:** chưa FR nào làm. Thêm 20/11: FR-58 có thêm tiêu chí WCAG 2.2 (viền focus không bị che, VoiceOver), FR-60 hiện phím trên nút và menu cho người dùng chuột.

## 0. Mục đích tài liệu
PRD gốc hứa Jig dùng được hoàn toàn bằng bàn phím. Lời hứa đó đúng với SSH, chưa đúng với Jenkins, Secrets và Setup. Tài liệu này khép khoảng cách đó. `[ASSUMPTION]` là suy luận chưa xác nhận. Số FR nối tiếp `prd-jig-viec-cho-release`. Bằng chứng ở `docs/retro/2026-11-06-ra-soat-ma-1.5.0.md`.

Bản 16/11 siết theo luật vai sản phẩm của Sword (`sw-san-pham`): mỗi FR có tiêu chí **Cho / Khi / Thì** chấm được, thước đo có số, đơn vị,
cách đo và nguồn. Số AC gán khi làm, nối tiếp AC-113.

### Trạng thái FR (đối chiếu mã ngày 16/11/2026)
Chưa FR nào làm. Bảng lệnh (`LENH` trong `shell.html`) có 48 lệnh: hầu hết là của SSH, ngoài ra có `Go to Jenkins`, `Go to Secret`, `Go to SSH`,
`Go to API` và `Open Setup`. Chưa có lệnh nào cho tab của Jenkins, cho Refresh, Approve selected hay đổi Project. Từ 6/11
đã có thêm Công cụ API (AC-101 đến AC-103) cùng nút Merge (AC-110, AC-112), nên phạm vi FR-55 rộng hơn lúc viết. Công cụ Health (AC-100) đã gỡ ngày 16/11.

## 1. Tầm nhìn
Bảng lệnh hiện chỉ có ba lệnh chuyển Công cụ và Open Setup cho phần ngoài SSH. Mọi tính năng mới của đợt 1.2 đến 1.5 (tab Status, Merge requests, Argo, Approve selected, đổi Project) đều phải dùng chuột.

Sau đợt này, Phương đổi Project, mở tab, tick và duyệt mà không chạm chuột. Thao tác ghi vẫn dừng ở hộp xác nhận: phím giúp đi nhanh tới hộp đó, không giúp đi qua nó.

## 2. Người dùng
**P-OPS** (Phương): làm việc bằng bàn phím là lý do dùng Jig thay các trang web. **P-DEV** và **P-LEAD** chưa biết phím của Jig, và P-LEAD dùng chuột nhiều hơn. Theo NN/g, phím tắt là đường tắt người mới bỏ qua được, và nhận ra thì dễ hơn nhớ lại (`../nghien-cuu-persona-tiep-can-2026-11-20.md` §3). Vì vậy mọi FR ở đây phải giữ đường chuột ngang bằng đường phím.

### 2.1 Hành trình chính
- **UJ-10. Phương duyệt một MR không rời bàn phím.** `[ASSUMPTION]` Mở Bảng lệnh, gõ tên Project, gõ `merge`, Enter. Di chuyển trong danh sách, tick bằng Space, chạy Approve selected, gõ mã, Enter. Đổi ý thì Esc và con trỏ về chỗ cũ.

## 3. Thuật ngữ
- **Lệnh Công cụ**: một mục trong Bảng lệnh do Công cụ khai báo, chỉ hiện khi dùng được.

Các thuật ngữ khác giữ nghĩa ở PRD gốc.

## 4. Tính năng

#### FR-55: Bảng lệnh có mọi hành động của Công cụ
Mỗi Công cụ khai danh sách Lệnh Công cụ, Khung hiện trong Bảng lệnh. Realizes UJ-10.

**Tiêu chí chấm:**
1. **Cho** Bảng lệnh mở ở Công cụ bất kỳ. **Khi** gõ tên một tab của Jenkins (Status, Trigger, Tags, Merge requests, Argo, History), của
   Secrets hoặc của API. **Thì** có đúng một lệnh mở tab đó, Enter mở đúng tab. Test liệt kê tab từ trang, không từ danh sách viết tay.
2. **Khi** gõ `Refresh`, `Sign in to Argo`, `Approve selected`, `Merge selected`. **Thì** mỗi chữ có một lệnh.
3. **Cho** không có mục nào được tick. **Khi** gõ `Approve selected`. **Thì** lệnh không hiện, hoặc hiện kèm lý do «nothing selected» và Enter không làm gì.
4. **Cho** một Công cụ thử mới khai danh sách lệnh của nó. **Thì** lệnh hiện trong Bảng lệnh mà `shell.html` không đổi dòng nào (đúng FR-5).
5. **Cho** lệnh dẫn tới Đường ghi. **Khi** Enter. **Thì** chỉ mở hộp xác nhận, không gửi gì (§5).

#### FR-56: Đổi Project bằng bàn phím
**Tiêu chí chấm:**
1. **Cho** 3 Project trong danh sách. **Khi** mở Bảng lệnh và gõ một phần tên Project. **Thì** có lệnh `Switch to <tên>` cho đúng Project đó;
   thêm hay xoá Project thì danh sách lệnh đổi theo, không phải tải lại app.
2. **Cho** Lô duyệt đang chạy. **Khi** chạy lệnh đổi Project. **Thì** Jig từ chối như khi bấm chuột (FR-37).
3. **Cho** ô token có chữ gõ dở. **Khi** chạy lệnh đổi Project. **Thì** Jig hỏi như FR-39 (AC-91).
4. `[ASSUMPTION]` Phím tắt riêng cho Project là tuỳ chọn (Q11). Nếu làm thì không phím nào trùng phím trong Phụ lục A: test so hai danh sách.

#### FR-57: Esc và Enter nhất quán
**Tiêu chí chấm:**
1. **Cho** hộp xác nhận hoặc form đang mở ở Jenkins, Secrets hoặc Setup, mở bằng một nút. **Khi** bấm Esc. **Thì** hộp đóng, không gửi gì,
   và con trỏ về đúng nút đã mở hộp (`document.activeElement` là nút đó).
2. **Cho** ô mã đã gõ đúng. **Khi** bấm Enter hai lần nhanh (dưới `HAI_MS`). **Thì** cầu nhận đúng một lệnh gửi.
3. **Cho** Lô duyệt đang chạy. **Khi** bấm Esc. **Thì** lô chạy tiếp, mục nào đang gửi vẫn gửi xong. `[ASSUMPTION]`

#### FR-58: Tab tới được mọi nút trong app thật
> **Đo 23/11 (chưa phát hành):** trên Mac để Keyboard navigation mặc định, WKWebView cho Tab bỏ qua mọi nút và ô tick: 40 lần Tab trên trang Jenkins không dừng ở nút nào. Sửa: `app/main.swift` đăng ký `AppleKeyboardUIMode = 2` cho riêng tiến trình Jig ở registration domain (`batTabMoiNut`); người dùng đã đặt ở System Settings thì vẫn theo họ. Sau khi sửa, Tab đi qua hàng tab Project, từng ô tick, Approve và Reject của từng build; Space tick ô đang có con trỏ; viền focus tương phản ≥ 3:1 ở hai theme. Đo bằng `tests/e2e_tab_wk.sh` (chạy trong `tests/e2e_thu.sh` trên Mac, phím là NSEvent thật). **Còn thiếu:** tiêu chí 5 (lớp nổi che phần tử có focus) và 6 (VoiceOver, đo tay).
Việc này phải đo trên WKWebView trước, vì Mac mặc định có thể bỏ qua nút và ô tick khi Tab.

**Tiêu chí chấm** (đo trước khi làm FR khác, kết quả ghi vào memlog):
1. **Cho** Jig trong app thật (WKWebView) trên Mac để «Keyboard navigation» ở mặc định (tắt). **Khi** bấm Tab liên tục từ đầu tab Status.
   **Thì** con trỏ đi qua hàng tab Project, từng ô tick và nút Approve selected; không phần tử nào trong ba loại đó bị bỏ qua.
2. **Cho** ô tick đang có con trỏ. **Khi** bấm Space. **Thì** ô được tick.
3. **Cho** theme sáng và theme tối. **Thì** viền con trỏ có tương phản ≥ 3:1 với nền (đo trên ảnh chụp).
4. Luồng trên có test chạy trong WKWebView của app. Test trên Chrome không tính.
5. *(thêm 20/11, WCAG 2.4.11)* **Cho** phần tử đang có con trỏ. **Thì** không thanh dính, panel hay cụm nút nổi nào (FR-65b) che kín phần tử đó. Test cuộn tới từng phần tử focus được rồi so khung của nó với khung các lớp nổi.
6. *(thêm 20/11)* **Cho** VoiceOver bật. **Khi** một Lô duyệt xong, hoặc kết nối Host đứt. **Thì** VoiceOver đọc câu trạng thái mà con trỏ không phải rời chỗ. Vùng thông báo tạo bằng JS rồi mới đổ chữ vào, vì WebKit thường bỏ qua vùng có sẵn lúc tải trang. Đo tay một lần trên Mac thật, ghi vào memlog.

#### FR-59: Env cao có màu riêng trong hộp xác nhận
Khi đi nhanh bằng bàn phím, màu là chốt cuối để không nhầm env.

**Tiêu chí chấm:**
1. **Cho** hộp xác nhận Trigger, Approve hoặc Merge lên env cao hơn SIT. **Thì** hộp có dấu hiệu env cao, màu lấy từ token ở `ui/`;
   env prod có dấu hiệu khác env cao thường. Env SIT không có dấu hiệu.
2. **Thì** tên env vẫn nằm trong câu xác nhận, nên người không phân biệt được màu vẫn đọc được env.
3. Quét mã: không có mã màu viết thẳng cho dấu hiệu này ngoài token.

#### FR-60: Xem được phím của mọi Công cụ
> **Đã làm 23/11, chưa phát hành:** tiêu chí 1 (Phụ lục A thêm ⌘5, ⌘⇧V, ⌘⇧N, Ctrl+Shift+Tab; test so hai chiều), tiêu chí 3 (chú thích ghi phím ở rail, `+`, ×, Save, Find, Preview/Edit, Hide, Find của Explorer), test ở `tests/phim_nut.test.cjs`. Tiêu chí 2 có từ trước: Bảng lệnh in phím cạnh tên.
**Tiêu chí chấm:**
1. **Cho** danh sách lệnh có phím trong mã. **Thì** mọi phím đó có trong Phụ lục A của PRD gốc và trong màn Keyboard Shortcuts, và ngược lại.
   Test so hai danh sách.
2. **Cho** lệnh có phím. **Khi** lệnh hiện trong Bảng lệnh. **Thì** phím hiện cạnh tên lệnh.
3. *(thêm 20/11, cho P-LEAD và P-DEV)* **Cho** nút hoặc mục menu có lệnh tương ứng có phím. **Khi** rê chuột lên nút, hoặc mở menu. **Thì** phím hiện ở chú thích nút và cạnh mục menu. Test lấy danh sách lệnh có phím rồi đối chiếu với các nút đang hiện trên màn.
4. ~~*(thêm 20/11)* **Cho** người dùng chưa mở Bảng lệnh lần nào. **Khi** mở Jig. **Thì** có một dòng gợi ý *Press ⌘⇧P to find any action* ở chỗ không che việc. Dòng này tắt hẳn sau lần đầu dùng Bảng lệnh.~~ *(Bỏ 23/11 theo feedback persona #16, #22: không có dải gợi ý riêng; phím ⌘⇧P in dưới nút *Find* trên rail. Xem FR-104 và §3b của `prd-jig-de-xuat-2026-11-20`.)*

## 5. Không làm
- Không có phím nào gửi thẳng thao tác ghi. Mọi Đường ghi kết thúc ở hộp xác nhận, vẫn phải gõ mã.
- ~~Không có phím chọn tất cả.~~ *(Sửa 23/11: Phương yêu cầu có Select all; xem FR-121 ở `prd-jig-de-xuat-2026-11-20`.)* Phím là ⌘A khi focus ở trong danh sách.
- Không đổi phím SSH đã có.
- Không có chế độ phím kiểu Vim.

## 6. Phạm vi
**Có:** FR-55 đến FR-60. Thứ tự đề xuất: đo FR-58 trước vì kết quả có thể đổi cách làm các FR khác, rồi FR-57, FR-55, FR-56, FR-59, FR-60.

**Phụ thuộc:** FR-55 nên xong trước `prd-jig-viec-cho-release`, để màn mới có sẵn chỗ khai lệnh.

## 7. Thước đo thành công
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn | Validates |
|---|---|---|---|---|---|
| SM-13 | 0 | lần chạm chuột hoặc trackpad khi đi hết UJ-10 và một lần duyệt build | Phương làm trong app thật, quay màn hình; đếm lần con trỏ chuột di chuyển hay bấm. Một e2e WKWebView chạy cùng luồng chỉ bằng sự kiện phím | video + e2e trên Mac | FR-55 đến FR-58 |

**Thước đo đối trọng:**
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn |
|---|---|---|---|---|
| SM-C6 | 0 | Đường ghi gửi đi mà không qua hộp xác nhận có mã | test gửi mọi lệnh trong Bảng lệnh và mọi phím trong Phụ lục A, rồi đếm lệnh ghi cầu nhận được; Nhật ký thao tác trong 14 ngày dùng thật không có dòng ghi nào Phương không bấm | test + Nhật ký thao tác |

## 8. Câu hỏi mở
1. **Q11.** Có muốn phím tắt riêng cho từng Project không, hay Bảng lệnh là đủ?

## 9. Chỉ mục giả định
- §2.1: UJ-10 suy ra từ mã.
- FR-56: phím riêng cho Project là tuỳ chọn.
- FR-57: Esc không huỷ Lô duyệt đang chạy.
