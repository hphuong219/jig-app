---
title: "Jig: Báo đúng và duyệt có vết"
status: draft
created: 2026-11-06
updated: 2026-11-16
---

# PRD: Jig báo đúng và duyệt có vết

> **Đọc nhanh (20/11).** **Cho ai:** P-LEAD trước, P-OPS sau (`../personas-jig-2026-11-20.md`). Người duyệt không phải là người viết Jig chỉ dùng Jig khi tin được màn hình.
> **Giải quyết:** màn hình không còn báo «không có việc» khi thật ra là đọc lỗi, và mọi thao tác ghi đều để lại vết.
> **Trạng thái:** FR-34 tới FR-39 đã làm. Còn FR-40 (Fetch prod đòi mã) và FR-41 (mỗi đường ghi có một lần chạy thật). FR-41 là điều kiện để giao Jig cho P-LEAD.

## 0. Mục đích tài liệu
Tài liệu này chốt phần việc đầu tiên sau Jig 1.5.0: làm cho những gì Jig hiện ra là đúng, và mọi thao tác ghi đều để lại vết. Mục có dấu `[ASSUMPTION]` là suy luận của tôi, chưa được Phương xác nhận. Số FR nối tiếp PRD gốc (`prd-cfm-devops-console-2026-11-06`), các thuật ngữ ở đó vẫn giữ nguyên. Bằng chứng theo tệp và dòng ở `docs/retro/2026-11-06-ra-soat-ma-1.5.0.md`.

Bản 16/11 siết theo luật vai sản phẩm của Sword (`sword/lop/.claude/skills/sw-san-pham`): FR chưa làm viết lại thành tiêu chí chấm
**Cho / Khi / Thì**, mỗi tiêu chí chấm được bằng một phép thử; thước đo có số, đơn vị, cách đo và nguồn dữ liệu. FR đã làm giữ nguyên
chữ và ghi mã AC. Số AC gán khi làm, nối tiếp AC-113.

### Trạng thái FR (đối chiếu mã ngày 16/11/2026)
| FR | Trạng thái | Bằng chứng |
|---|---|---|
| FR-34 | đã làm | AC-87, Jig 1.7.3 |
| FR-35 | đã làm | AC-88, Jig 1.7.3. Phần Argo giữ như 1.7.4 vì tab Argo tạm dừng (memlog 9/11) |
| FR-36 | đã làm | AC-89, Jig 1.7.3 |
| FR-37 | một phần | AC-75: tick từng mục, gõ mã một lần, mỗi mục kiểm riêng. Các tiêu chí dưới chưa có AC |
| FR-38 | đã làm | AC-90, Jig 1.7.5 |
| FR-39 | đã làm | AC-91, Jig 1.7.5 |
| FR-40 | chưa làm | `sm_fetch` trong `devops_cau.py` chỉ so tên env, chưa đòi mã xác nhận ở prod. Q2 đóng 16/11: chỉ prod |
| FR-41 | chưa làm | chưa có dòng nào trong `.shield/sas-jig/ky.jsonl`, `phat-hanh.sh` chưa in gì. Q13 đóng 16/11: sổ là `ky.jsonl` |

## 1. Tầm nhìn
Jig đã có quyền ghi vào Jenkins, GitLab và AWS. Khi một công cụ có quyền ghi, câu "không có gì chờ duyệt" phải đúng là không có gì chờ duyệt. Hiện tại câu đó còn có thể mang nghĩa "tôi không đọc được".

Rà mã cho thấy ba kiểu sai: lỗi đọc thành danh sách rỗng, dữ liệu của project cũ có thể hiện ở project mới, và thông báo gộp nhiều nguyên nhân khác nhau thành một câu. Retro cũng chỉ ra rủi ro lớn nhất: mọi đường ghi mới chạy với dịch vụ giả do chính tôi viết.

Sau đợt này, Phương tin được màn hình mà không cần mở Jenkins đối chiếu, trả lời được "ai đã duyệt gì, lúc nào", và mỗi đường ghi đều đã có một lần chạy thật.

## 2. Người dùng
**P-OPS** (Phương) duyệt build và MR hằng ngày. **P-LEAD** duyệt gate UAT, PREPROD và MR. PROD do P-OPS áp dụng bằng phiên đăng nhập PROD riêng; P-LEAD chỉ xem PROD và gửi yêu cầu (chốt 23/11, FR-101 và FR-120 của `prd-jig-de-xuat-2026-11-20`). Với P-LEAD, «màn này có nói thật không» là chặn ngày đầu (`../personas-jig-2026-11-20.md` §1). Chân dung, quyền và ma trận nằm ở tệp persona, không viết lại ở đây.

Khi Jenkins từ chối vì người dùng không nằm trong `submitter`, FR-36 phải báo đúng là «không có quyền duyệt». Không được gộp lỗi này vào «gate not passed», vì đây là lỗi đầu tiên P-LEAD sẽ gặp.

### 2.1 Việc cần hoàn thành
- Biết chắc có việc chờ hay không, và biết khi Jig không đọc được.
- Khi một lệnh không qua, biết phải làm gì tiếp mà không đoán.
- Duyệt cả lô mà không lo mất kết quả.
- Tra lại việc đã duyệt khi có người hỏi.

### 2.2 Hành trình chính
`[ASSUMPTION]` Hai hành trình suy ra từ mã, cần Phương kể lại một phiên thật.
- **UJ-3. Phương mở Status sau khi token Jenkins hết hạn.** Trước đây thẻ chờ duyệt biến mất như không có việc. Nay Status báo không đọc được Jenkins, kèm lần đọc được gần nhất và đường tới Setup.
- **UJ-4. Phương duyệt lô 8 build rồi bị hỏi lại vào chiều.** Lô chạy, Jig hiện tiến độ từng mục. Một build hết giờ, Jig ghi là không rõ kết quả, không tự gửi lại. Chiều đó Phương mở History, lọc theo repo, thấy đủ mục kèm tag và kết quả gate.

## 3. Thuật ngữ
- **Đường ghi**: thao tác làm đổi trạng thái ở hệ thống ngoài hoặc ghi secret ra đĩa: Trigger, đánh tag, Approve và Reject build, Approve MR, Fetch, Push secret.
- **Lô duyệt**: các build hoặc MR người dùng đã tick để duyệt với một lần gõ mã.
- **Hàng chờ**: danh sách build hoặc MR đang chờ duyệt.
- **Trạng thái đọc**: một trong ba giá trị: có mục, không có mục, không đọc được.
- **Không rõ kết quả**: lệnh ghi đã gửi nhưng Jig không nhận được trả lời, nên có thể đã có hiệu lực.
- **Nhật ký thao tác**: bản ghi nối tiếp của mọi Đường ghi.
- **Lần chạy thật**: một lần người dùng tự bấm Đường ghi trên hệ thống thật và ghi lại kết quả.

## 4. Tính năng

### 4.1 Dữ liệu đúng và không giả rỗng

#### FR-34: Dữ liệu thuộc đúng Project đang chọn
Mọi màn chỉ hiện dữ liệu của Project đang chọn. Realizes UJ-3. **Đã làm: AC-87.**

**Consequences (testable):**
- Lệnh đọc của Project A xong sau khi đã đổi sang Project B thì kết quả bị bỏ, không hiện ở B.
- Lỗi đọc không được giữ như dữ liệu: lần mở sau đọc lại ngay.
- Đăng nhập Argo xong, tab Argo đọc mới ngay, không phải chờ hết thời gian đệm.
- Mọi Hàng chờ có đường làm mới bằng tay.

#### FR-35: Không đọc được thì nói không đọc được
Mọi Hàng chờ và bảng trạng thái phân biệt ba Trạng thái đọc. Realizes UJ-3. **Đã làm: AC-88.**

**Consequences (testable):**
- Khi đọc lỗi, số chờ duyệt không hiện 0 và thẻ không ẩn. Màn nêu nguồn lỗi và thời điểm đọc được gần nhất.
- Tab Argo tách "env này Jig chưa đọc được" khỏi "env này không có app".
- Không app nào có tag của Project thì tab không hiện app của project khác, mà báo chưa khớp được.
- Không có ảnh nào khớp repo thì tag hiện là không rõ, không lấy ảnh đầu tiên.

#### FR-36: Thông báo nói đúng nguyên nhân
Lỗi của Đường ghi và lỗi đọc được phân loại: hết hạn hoặc thiếu quyền, không tới được, quá giờ, bị từ chối, gate trượt có lý do, Không rõ kết quả. Realizes UJ-4. **Đã làm: AC-89.**

**Consequences (testable):**
- Token hết hạn lúc gửi báo là token hết hạn, không báo build đã hết chờ.
- Lệnh ghi hết giờ báo Không rõ kết quả, kèm link tới build hoặc MR. Jig không tự gửi lại.
- Gate không chạy được khác với gate trượt: câu "Gate not passed" chỉ dùng khi gate đã chạy và trượt.
- Chuỗi thô của công cụ không hiện trên giao diện (§8 PRD gốc). Giao diện vẫn bằng tiếng Anh.

### 4.2 Lô duyệt đáng tin

#### FR-37: Lô duyệt có tiến độ và không mất kết quả
Lô chạy lần lượt và người dùng thấy từng mục. Realizes UJ-4. **Một phần: AC-75.** Khi làm, đối chiếu từng tiêu chí với AC-75 trước:
tiêu chí nào AC-75 đã chấm thì ghi mã, không viết lại.

**Tiêu chí chấm:**
1. **Cho** lô 3 build, gate của build thứ hai đổi thành trượt sau khi lô đã bắt đầu. **Khi** lô tới build thứ hai. **Thì** Jig đọc lại
   trạng thái ngay trước lệnh gửi, không gửi build đó, ghi lý do «gate đổi giữa lô», rồi đi tiếp build thứ ba.
2. **Cho** một Lô duyệt đang chạy. **Khi** người dùng chọn Project khác. **Thì** Jig không đổi Project và nói lô đang chạy.
3. **Cho** lô đã chạy xong 2 mục. **Khi** tải lại trang. **Thì** màn vẫn hiện kết quả 2 mục đó, và History có 2 dòng tương ứng.
4. **Cho** lô 5 mục. **Khi** người dùng dừng sau mục thứ hai. **Thì** mục 3 đến 5 ghi «chưa gửi», tách khỏi nhóm «bị từ chối».
5. **Cho** một Lô duyệt hoặc việc Trigger đang chạy. **Khi** bấm Cmd+Q. **Thì** app hỏi trước khi thoát, câu hỏi nêu đúng số việc
   đang chạy. **Cho** không có việc nào đang chạy, chỉ có lịch sử. **Khi** bấm Cmd+Q. **Thì** app thoát, không hỏi.

**Out of Scope:** Reject hàng loạt, nâng giới hạn 20 mục. ~~thêm chọn tất cả~~ *(Sửa 23/11: Phương yêu cầu có Select all; xem FR-121 ở `prd-jig-de-xuat-2026-11-20`.)*

### 4.3 Nhật ký thao tác

#### FR-38: Mọi Đường ghi có vết tra được
Tab History hiện Nhật ký thao tác, không chỉ Trigger như hiện tại. Realizes UJ-4. **Đã làm: AC-90.**

**Consequences (testable):**
- Mỗi dòng có thời điểm, Project, thao tác, đối tượng (repo, build hoặc MR, env), tag hoặc sha, kết quả gate nếu có, kết quả.
- Nhật ký không chứa giá trị secret, token hay mã xác nhận.
- Jig chỉ ghi nối tiếp, không có nút sửa hay xoá dòng.
- Lọc được theo Project, env, repo, thao tác. Xuất được ra tệp.
- Dòng đã ghi từ bản cũ vẫn đọc được. `[ASSUMPTION]` Giữ không giới hạn thời gian, vì cỡ nhật ký một người dùng nhỏ.

### 4.4 Không mất việc đang làm

#### FR-39: Hỏi trước khi bỏ việc dở
**Đã làm: AC-91.** Chỉ hỏi khi có chữ gõ dở chưa dùng tới; bảng quét không tính là việc dở (memlog 9/11).

**Consequences (testable):**
- Đổi Project khi đang có chữ điền dở ở Secrets hoặc Setup thì Jig hỏi trước.
- Bảng quét ở Setup bị huỷ khi đổi Project. Không có đường nào ghi kết quả quét của Project này vào Project khác.
- Remove project phải xác nhận và nói rõ phần nào bị xoá, phần nào giữ lại.

#### FR-40: Fetch ở prod đòi mã xác nhận như các Đường ghi khác
README ghi Fetch cần mã xác nhận, còn mã hiện chỉ cần gõ tên env, kể cả prod. **Q2 đóng 16/11, theo Phương: chỉ prod đòi thêm mã.** Các env khác giữ bước gõ tên env như hiện tại.

**Tiêu chí chấm:**
1. **Cho** danh sách Fetch đã dựng ở env prod. **Khi** gõ đúng tên env và sai mã xác nhận (hoặc để trống mã). **Thì** thư mục
   `resources/<tag>/<env>` không đổi (không tệp mới, không tệp tạm), và lần sai được tính vào giới hạn thử sai chung với các Đường ghi khác.
2. **Cho** env prod. **Khi** gõ đúng tên env và đúng mã. **Thì** Fetch chạy như hiện tại và Nhật ký thao tác có một dòng `fetch`.
3. **Cho** env không phải prod (SIT, UAT…). **Khi** gõ đúng tên env. **Thì** Fetch chạy, không hỏi mã; hộp xác nhận không có ô mã.
4. **Cho** Project không khai prod (FR-44). **Thì** không env nào của Project đó đòi mã khi Fetch.
5. **Cho** README của Jig. **Khi** đọc mục Fetch. **Thì** README nói: env prod cần tên env và mã xác nhận, env khác chỉ cần tên env.

### 4.5 Chạy thật

#### FR-41: Mỗi Đường ghi có Lần chạy thật
Sổ Lần chạy thật là `.shield/sas-jig/ky.jsonl`, ghi bằng `python3 .sas-jig/sword/sj_dau.py ky AC-n --ghi "đã bấm gì, thấy gì"` (**Q13 đóng 16/11**). Mỗi dòng có mã đơn vị, chữ ghi, hash mã nguồn của app và thời điểm; dòng có hash khác mã hiện tại là dòng đã cũ. Người bấm là Phương, agent không bấm.

Mỗi Đường ghi gắn với một đơn vị AC trong `.shield/units.toml`. Bảng gắn, ô trống điền khi làm FR-41:

| Đường ghi | AC |
|---|---|
| Approve build | |
| Reject build | |
| Lô duyệt build | AC-75 |
| Approve MR | |
| Lô duyệt MR | AC-75 |
| Merge MR, Merge selected | AC-110, AC-112 |
| Push secret | |
| Fetch prod | AC của FR-40 |
| Đăng nhập SSO của người mới | |
| Đọc: tab Argo, Setup trong WKWebView | |

**Tiêu chí chấm:**
1. **Cho** bảng gắn ở trên đã điền đủ. **Khi** chạy `sj_dau.py AC-n` cho từng AC trong bảng. **Thì** bước `ky` của mọi AC đều ✓, tức `ky.jsonl`
   có dòng của AC đó với hash bằng mã hiện tại. Đường nào chưa gắn được AC thì tiêu chí trượt.
2. **Cho** một AC trong bảng mà dòng `ky` mới nhất có hash khác mã hiện tại. **Khi** chạy `phat-hanh.sh`. **Thì** script in tên Đường ghi
   và mã AC đó. `[ASSUMPTION]` Chỉ in, phát hành vẫn chạy tiếp.
3. **Cho** `ky.jsonl` bất kỳ. **Khi** quét bằng test. **Thì** chữ ghi không có tên key secret, tên build thật, token hay mã; chỉ có tên repo.
4. **Cho** lệnh `sj_dau.py ky`. **Thì** chỉ người dùng ra lệnh ghi, sau khi đã nói đã bấm gì và thấy gì; agent không tự ghi dòng thay người dùng.

**Lịch sử:** Từ 16/11 Jig có `.sas-jig/sword/sj_dau.py ky AC-n --ghi "…"`. Lệnh này ghi lần người dùng chạy thật vào `.shield/sas-jig/ky.jsonl`,
gắn với hash mã nguồn của app, nên biết dòng nào đã cũ khi mã đổi. Phương chọn làm sổ ngày 16/11 (Q13).

## 5. Yêu cầu chung của đợt này
- JS của mọi màn được kiểm cú pháp trong `make check`, gồm cả JS nằm trong chuỗi Python và HTML.
- Test không phụ thuộc trạng thái test trước để lại.
- Có ít nhất một luồng WKWebView cho Jenkins, Setup, MR, Argo, vì app thật chạy trên WKWebView chứ không phải Chrome.
- Mỗi màn có giao diện mới được xem ảnh ở màn rộng và màn hẹp.

## 6. Không làm
- Không nhiều cấp duyệt, không chính sách duyệt, không phân quyền trong Jig.
- Không tự chạy lại lệnh nào, kể cả khi Không rõ kết quả.
- ~~Không có nút Merge.~~ Bỏ ngày 11/11: Q3 đã đóng, Merge có ở AC-110 và AC-112. Người bấm Merge vẫn là người dùng.
- Không đưa Nhật ký thao tác lên máy chủ hay nơi dùng chung.

## 7. Phạm vi
**Có:** FR-34 đến FR-41. Thứ tự đề xuất:
1. FR-41 lần đầu, chạy trên bản 1.5.0 để biết thật giả trước khi sửa thêm.
2. FR-34, FR-35, FR-36, vì đây là nền của PRD `prd-jig-viec-cho-release`.
3. FR-37, FR-38.
4. FR-39, FR-40.

**Để sau:** Reject trong Lô duyệt, nhắc khi Nhật ký thao tác lớn.

## 8. Thước đo thành công
Mỗi thước đo ghi: số đạt · đơn vị · cách đo · nguồn dữ liệu.

| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn | Validates |
|---|---|---|---|---|---|
| SM-6 | 100% | Đường ghi trong bảng gắn của FR-41 có dòng `ky` khớp mã của bản đang phát hành | `sj_dau.py AC-n` cho từng AC trong bảng, đếm bước `ky` ✓ | `.shield/sas-jig/ky.jsonl` | FR-41 |
| SM-7 | 0 | lần Jig báo «không có việc» trong khi Jenkins có build chờ, trong 14 ngày dùng thật liên tiếp | mỗi lần Phương thấy lệch thì ghi một dòng; cuối kỳ đối chiếu với lần đọc của Status trong nhật ký cầu `[ASSUMPTION]` | ghi chép của Phương + nhật ký cầu | FR-34, FR-35 |
| SM-8 | 5/5 | câu «ai duyệt gì, lúc nào» trả lời đúng chỉ bằng History | chọn ngẫu nhiên 5 lần duyệt trong 14 ngày từ Jenkins và GitLab, tra từng lần trong History, so người, thời điểm, tag | History (JSONL) đối chiếu Jenkins, GitLab | FR-38 |

**Thước đo đối trọng:**
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn |
|---|---|---|---|---|
| SM-C1 | ≤ mức của 1.5.0 | số lần bấm + số ô phải gõ để duyệt một build, từ Status tới lúc gửi | đếm theo kịch bản duyệt một build trong `tests/e2e_*.cjs` ở 1.5.0 và ở bản mới. Mức 1.5.0 chưa đo: đo trước khi làm FR-37 | e2e trên Mac | FR-37, FR-40 (FR-39, FR-40 được thêm hộp hỏi) |

## 9. Câu hỏi mở
1. ~~**Q1.** SIT `UNSTABLE` có chặn Approve không?~~ **Đóng 10/11:** gate nhận SUCCESS hoặc UNSTABLE ở env nguồn, lên PROD vẫn chỉ SUCCESS (AC-107, Jig 1.8.6).
2. ~~**Q2.** Fetch có cần mã xác nhận ở mọi env, hay chỉ ở prod?~~ **Đóng 16/11:** chỉ prod (FR-40).
3. ~~**Q3.** Có cần nút Merge trong Jig không?~~ **Đóng 11/11:** Phương: «tôi là người ấn merge không phải bạn». Nút Merge từng MR (AC-110, Jig 1.8.8) và Merge selected (AC-112, Jig 1.9.0).
4. **Q4.** "Multi approval" có đúng là duyệt nhiều mục một lần không? AC-75 đã làm theo cách hiểu này và đang chạy, nhưng Phương chưa xác nhận. Nếu là nhiều cấp duyệt, FR-37 phải viết lại.
5. ~~**Q13.** Sổ Lần chạy thật là tệp markdown hay `ky.jsonl`?~~ **Đóng 16/11:** `.shield/sas-jig/ky.jsonl` ghi bằng `sj_dau.py ky` (FR-41).

## 10. Chỉ mục giả định
- §2.2: UJ-3, UJ-4 suy ra từ mã.
- FR-38: nhật ký giữ không giới hạn thời gian.
- FR-41: `phat-hanh.sh` chỉ in, không chặn.
- SM-7: thời gian đo 14 ngày; cách đo dựa trên ghi chép của Phương.
- FR-41 tiêu chí 2: `phat-hanh.sh` chỉ in, không chặn.
