---
title: "Jig: Việc chờ tôi và bức tranh release"
status: draft
created: 2026-11-06
updated: 2026-11-16
---

# PRD: Việc chờ tôi và bức tranh release

> **Đọc nhanh (20/11).** **Cho ai:** P-LEAD là người hưởng lợi chính, sau đó là P-OPS (`../personas-jig-2026-11-20.md`). P-QA chỉ vào khi FR-52 mở lại.
> **Giải quyết:** một màn cho «hôm nay có gì chờ tôi» gom mọi Project (FR-50), và thấy mình sắp đưa thay đổi gì lên trước khi duyệt (FR-53).
> **Trạng thái:** FR-54 đã làm. FR-50 làm trước, sau đó tới FR-53. FR-52 tạm dừng theo tab Argo. FR-51 để sau.

## 0. Mục đích tài liệu
Tài liệu này đề xuất giá trị mới sau khi Jig đã đáng tin: một chỗ cho mọi việc cần Phương xử lý, và một bức tranh cho biết bản nào đang chạy ở env nào. Đề xuất đến từ việc đọc mã và nghiên cứu sản phẩm cùng loại. **Q7 đóng 16/11:** Phương cần Waiting on me trước. `[ASSUMPTION]` là suy luận chưa xác nhận. Số FR nối tiếp `prd-jig-project-may-khac`. Nguồn ở `docs/prds/nghien-cuu-san-pham-cung-loai-2026-11-06.md`.

Bản 16/11 siết theo luật vai sản phẩm của Sword (`sw-san-pham`): FR chưa làm có tiêu chí **Cho / Khi / Thì** chấm được, thước đo có số,
đơn vị, cách đo và nguồn. Số AC gán khi làm, nối tiếp AC-113.

### Trạng thái FR (đối chiếu mã ngày 16/11/2026)
| FR | Trạng thái | Bằng chứng |
|---|---|---|
| FR-50 | chưa làm | Q7 đóng 16/11: làm trước |
| FR-51 | chưa làm | Jig đã có thông báo Mac khi build vừa trigger chạy xong (AC-98) (Công cụ Health từng báo khi dịch vụ đổi trạng thái, đã gỡ ngày 16/11). Thông báo cho mục chờ duyệt mới thì chưa có |
| FR-52 | tạm dừng | tab Argo dừng theo Phương từ 9/11; Bảng Release cần dữ liệu Argo |
| FR-53 | chưa làm | Q7 đóng 16/11: sau FR-50 |
| FR-54 | đã làm, rộng hơn | AC-104 (Jig 1.8.3): so theo từng field giữa hai env, không hiện value. AC-111 (Jig 1.8.9): thêm field còn thiếu vào env đích. Theo yêu cầu của Phương ngày 10/11 |

## 1. Tầm nhìn
Jig có đủ dữ liệu rời: build chờ duyệt ở Status, MR ở tab riêng, tag đang chạy ở tab Argo, và mỗi thứ chỉ của một Project. Muốn biết "hôm nay có gì chờ tôi" phải bấm qua từng Project. Muốn biết "bản này đã lên UAT chưa, và đang chạy thật không" phải tự ghép Jenkins với Argo trong đầu.

Argo CD không có khái niệm env hay promotion, còn Jenkins không biết cái gì đang chạy. Ghép hai nguồn đó là việc Jig làm được với dữ liệu sẵn có, không cần mô hình mới.

## 2. Người dùng
**P-LEAD** và **P-OPS**: người duyệt và người theo dõi release của nhiều Project (`../personas-jig-2026-11-20.md`). P-LEAD không ở Jig cả ngày như P-OPS, nên Waiting on me phải là màn đầu tiên của vai này (Q-P3), và chuột cũng dùng được như phím. **P-QA** muốn biết «cái gì đang ở SIT/UAT». Nhu cầu đó chính là FR-52, nhưng chưa có người thật nên chưa thêm FR riêng.

### 2.1 Việc cần hoàn thành
- Biết có việc chờ mình mà không phải mở từng Project.
- Trước khi duyệt, biết mình sắp đưa thay đổi gì lên env.
- Biết env nào đang chạy bản nào, và chỗ nào lệch.

### 2.2 Hành trình chính
`[ASSUMPTION]` Suy ra từ mã, cần Phương kể lại một phiên thật.
- **UJ-7. Phương mở máy đầu ngày.** Số trên Dock báo 3. Mở Jig, Waiting on me có 2 build UAT của hai Project và 1 MR. Chọn build đầu, Jig chuyển đúng Project và mở hộp duyệt.
- **UJ-8. Phương duyệt lên UAT.** Hộp xác nhận hiện UAT đang chạy tag nào, sắp lên tag nào, 4 commit với tiêu đề. Thấy có commit lạ thì huỷ và mở GitLab xem.
- **UJ-9. Có người hỏi bản của `notification` đã lên PREPROD chưa.** Phương mở bảng Release, thấy PREPROD đã build xong tag đó nhưng Argo vẫn chạy tag cũ.

## 3. Thuật ngữ
- **Waiting on me**: danh sách gộp build và MR của mọi Project mà người dùng có thể duyệt ngay.
- **Bảng Release**: bảng repo theo env, ghép dữ liệu Jenkins và Argo.
- **Lệch release**: tag build thành công gần nhất của env khác tag Argo đang chạy ở env đó.
- **Thay đổi sắp duyệt**: danh sách commit giữa tag đang chạy và tag sắp lên.

Lô duyệt, Hàng chờ, Trạng thái đọc giữ nghĩa ở `prd-jig-bao-dung`.

## 4. Tính năng

### 4.1 Việc chờ tôi

#### FR-50: Waiting on me gom mọi Project
Một màn gộp, đọc nền theo chu kỳ, chỉ đọc. Realizes UJ-7.

**Tiêu chí chấm:**
1. **Cho** 2 Project, Jenkins giả có 1 build chờ duyệt ở mỗi Project, GitLab giả có 1 MR duyệt được. **Khi** mở Waiting on me. **Thì** có đúng
   3 mục, mỗi mục nêu Project, env, repo, người khởi chạy và thời gian đã chờ.
2. **Cho** thêm 1 MR người dùng không có quyền duyệt và 1 build mà Jig không trả lời được. **Thì** hai mục đó không vào danh sách.
3. **Cho** đang ở Project A. **Khi** mở một mục của Project B. **Thì** Jig chuyển sang B và mở đúng hộp duyệt của mục đó; danh sách không có nút duyệt, hộp vẫn đòi mã.
4. **Cho** GitLab giả trả lỗi, Jenkins đọc được. **Thì** màn nêu GitLab không đọc được kèm thời điểm đọc được gần nhất, và số trên Dock là «?», không phải số build.
5. **Cho** chu kỳ đọc mặc định. **Khi** để Jig chạy 1 giờ. **Thì** số lời gọi tới Jenkins và GitLab không quá (60 / chu kỳ phút) × số Project × số nguồn,
   và không lời gọi nào nhận 429. `[ASSUMPTION]` Chu kỳ mặc định 5 phút, đổi được trong Setup.
6. **Cho** build do chính người dùng khởi chạy. **Thì** mục vẫn hiện và có dấu «you started this».

**Đã làm 23/11, chưa phát hành:** lệnh đọc `jenkins_cfm.py cho-toi` chạy cho từng Project bằng biến `JIG_DU_AN` (`du_an.py` đọc biến này, không ghi `du-an.json`, Project đang dùng không đổi); `cau/waiting.py`, `GET /cho-toi`. Tab *Waiting on me* đứng đầu trang Jenkins, màn đầu của Release approver (FR-109). Tiêu chí 1: mỗi mục nêu Project, env, repo, số build hoặc MR, người chạy, thời gian chờ (MR: *updated … ago*, vì GitLab chỉ cho giờ cập nhật trong danh sách); chờ lâu nhất lên trước. Tiêu chí 2: chỉ build có một input không ô tham số ở env có bước duyệt, MR không nháp, chưa duyệt, GitLab cho duyệt (`user_can_approve`); repo đọc lỗi nêu riêng. Tiêu chí 3: danh sách không có nút duyệt; mở mục Project khác thì đổi Project (trang tải lại) rồi mở đúng hộp duyệt, hộp vẫn đòi mã; build gate chưa qua hay PROD bị khoá thì không mở hộp, nói lý do. Tiêu chí 4: nguồn lỗi nêu Project, nguồn, lần đọc được gần nhất; số trên tab và Dock là «?» (`NSApp.dockTile.badgeLabel`, handler `soDock`). Tiêu chí 5: chu kỳ 5 phút mỗi Project (`CAU_CHO_TOI_GIAY`), lỗi giữ 60 giây, Refresh liền tay trong 20 giây không gọi lại; trang hỏi cầu mỗi phút. Tiêu chí 6: *you started this* (so người chạy với `/me` của Jenkins). ↑/↓, Home/End đi giữa các mục. Đo: `tests/cho_toi.py` (15), `tests/cho_toi.test.cjs`, WebKit thật `tests/e2e_cho_wk.sh` (6, ảnh hai theme, kể cả đổi Project và tải lại); `swiftc -typecheck` của `app/main.swift`. **Còn thiếu:** chu kỳ chưa đổi được trong Setup (chỉ biến môi trường); số trên Dock chưa kiểm trên app đã dựng; *Not yours to approve* theo `submitter` (bảng 3b) chưa làm, mục Jenkins không cho duyệt hiện là lỗi khi bấm Approve; yêu cầu PROD đang mở (FR-120) chưa vào danh sách; chưa đo 1 giờ thật với Jenkins, GitLab.

#### FR-51: Thông báo đủ ngữ cảnh
Thông báo Mac khi có mục mới, tắt mặc định. Realizes UJ-7.

**Tiêu chí chấm** (để sau, xem §6):
1. **Cho** thông báo đang bật và có một mục mới vào Waiting on me. **Thì** Mac hiện đúng một thông báo nêu Project, env, repo, số build hoặc MR, người khởi chạy; không có tên key secret.
2. **Khi** bấm thông báo. **Thì** Jig mở đúng mục đó. Thông báo không có nút Approve.
3. **Cho** mục đã báo. **Khi** các lần đọc sau vẫn thấy mục đó. **Thì** không báo lại.
4. **Cho** đọc nền lỗi 3 lần liên tiếp. **Thì** Mac hiện đúng một thông báo «Jig is no longer watching», không lặp mỗi chu kỳ. `[ASSUMPTION]` Ngưỡng 3 lần.

### 4.2 Bức tranh release

#### FR-52: Bảng Release
Repo theo env của Project đang chọn. Realizes UJ-9.

**Tạm dừng** cùng tab Argo (memlog 9/11), mở lại khi Phương mở lại Argo.

**Tiêu chí chấm:**
1. **Cho** Project với 3 repo × 4 env, Jenkins và Argo giả. **Thì** mỗi ô có build gần nhất và kết quả, build thành công gần nhất, tag Argo đang chạy, health.
2. **Cho** một ô có tag build thành công gần nhất khác tag Argo đang chạy, và Argo báo Synced. **Thì** ô được đánh dấu Lệch release; màn ghi «so tag, không so cấu hình».
3. **Cho** Argo không đọc được ở một env. **Thì** các ô của env đó nêu «Argo not read», không đánh dấu là khớp.
4. **Thì** màn ghi thời điểm đọc, và không có nút Sync hay Trigger.

**Notes:** `[ASSUMPTION]` Bảng Release thay bảng trong Status, còn tab Argo giữ nguyên. Cần xem ảnh trước khi chốt.

#### FR-53: Thấy thay đổi trước khi duyệt
Hộp xác nhận hiện Thay đổi sắp duyệt. Realizes UJ-8.

**Tiêu chí chấm:**
1. **Cho** UAT đang chạy tag `v1.2.0`, build chờ duyệt lên tag `v1.3.0`, GitLab giả có 4 commit giữa hai tag. **Khi** mở hộp Approve. **Thì** hộp hiện
   tag đang chạy, tag sắp lên, «4 commits», tiêu đề và tác giả của các commit mới nhất, link so sánh trên GitLab.
2. **Cho** Lô duyệt 3 mục. **Thì** mỗi mục hiện một dòng gọn (số commit), mở ra xem được danh sách commit.
3. **Cho** GitLab giả lỗi khi so tag. **Thì** hộp ghi «changes unknown», Approve vẫn bấm được, và hộp không hiện «0 commits». `[ASSUMPTION]`
4. **Cho** tag sắp lên cũ hơn hoặc bằng tag đang chạy. **Thì** hộp có cảnh báo rõ, nêu hai tag.

**Notes:** «tag đang chạy» lấy từ Argo, mà Argo đang tạm dừng. Nếu làm FR-53 trước khi mở lại Argo thì phải chọn nguồn khác cho tag đang chạy
(ví dụ build thành công gần nhất ở env đó), và hộp phải nói rõ đó là tag build chứ không phải tag đang chạy.

**Đã làm 23/11, chưa phát hành:** lệnh đọc `jenkins_cfm.py thay-doi`, `jenkins.changes`, `GET /thay-doi`. Tag «đang chạy» là tag (`RC_TAG`, PT dùng `IMAGE_TAG`) của build thành công gần nhất cùng job ở env đó, hộp ghi *Tag from the last successful Jenkins build on UAT, not from Argo.* Tag sắp lên lấy từ danh sách chờ duyệt của cầu, không nhận từ trang. Tiêu chí 1: *UAT build tag v1.2.0 (#805) → v1.3.0: 4 commits*, 10 commit mới nhất (sha, tiêu đề, tác giả), *and n more on GitLab*, *Compare on GitLab*. Tiêu chí 2: lô duyệt mỗi build một dòng gọn số commit, mở ra xem danh sách. Tiêu chí 3: Jenkins hay GitLab lỗi thì *changes unknown* kèm câu lỗi, không bao giờ «0 commits»; Approve vẫn bấm được. Tiêu chí 4: tag sắp lên cũ hơn hay bằng thì cảnh báo nêu hai tag. Env chưa có build thành công: *nothing to compare with*. Đệm 2 phút theo build và tag. Đo: `tests/thay_doi.py` (14), `tests/cho_toi.test.cjs` (4 ca FR-53), WebKit thật `tests/e2e_cho_wk.sh`. **Còn thiếu:** dòng tình trạng secret của env đích trong hộp duyệt (bảng 3b, FR-53 vòng 3, 5, 6: *Secrets on UAT: …*, *Ask DevOps for <KEY>*, *Check logs on <host>*); hộp duyệt MR chưa có danh sách commit và tệp đổi; tag «đang chạy» chưa dùng chung cho bảng Status (bảng đó vẫn là build gần nhất).

### 4.3 So key Secret giữa env (để sau)

#### FR-54: So tên key giữa các env
Secrets so tên key giữa hai env của cùng Project, không đọc và không hiện giá trị, không tự sửa.

**Đã làm, rộng hơn chữ ở đây:** AC-104 so từng field mà không hiện value (thiếu, rỗng một bên, trùng giá trị ở field bí mật). AC-111 thêm được field
còn thiếu vào env đích, nên dòng «không tự sửa» không còn đúng: Jig chép value khi người dùng chọn, không ghi đè, không tạo secret mới. Chữ của
FR-54 giữ lại làm lịch sử; hành vi hiện hành xem PRD gốc và memlog 10/11, 12/11.

## 5. Không làm
- Không có mô hình Freight, Stage hay promotion riêng. Jig chỉ ghép dữ liệu có sẵn.
- Không tự promote, không tự sync, không tự duyệt.
- Không diff manifest.
- Không dựng webhook. Cầu chỉ nghe loopback, nên chỉ đọc theo chu kỳ.
- Không gửi thông báo ra ngoài Mac: không Slack, không email.

## 6. Phạm vi
**Phụ thuộc:** FR-34, FR-35 của `prd-jig-bao-dung` phải xong trước, nếu không Waiting on me sẽ báo 0 khi đọc lỗi. FR-52 cần tab Argo đã chạy trên dữ liệu thật, vì giả định tên app chứa tag Project chưa kiểm.

**Có:** FR-50 trước (Q7), rồi FR-53. FR-52 dừng theo tab Argo.

**Để sau:** FR-51, FR-54. Biểu tượng trên thanh menu.

## 7. Thước đo thành công
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn | Validates |
|---|---|---|---|---|---|
| SM-11 | 0 | lần đổi Project chỉ để xem có việc chờ, trong 10 ngày làm việc | Nhật ký thao tác ghi thêm sự kiện đổi Project kèm màn trước và sau; đếm lần đổi Project rồi mở Status mà không làm Đường ghi nào trong 2 phút `[ASSUMPTION]` | Nhật ký thao tác | FR-50 |
| SM-12 | 5/5 | câu «bản X đang ở env nào» trả lời đúng chỉ bằng Bảng Release | chọn 5 cặp repo và tag, trả lời bằng Bảng Release, đối chiếu với Argo | Bảng Release, Argo | FR-52 |

**Thước đo đối trọng:**
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn |
|---|---|---|---|---|
| SM-C4 | 0 lần 429 hoặc token bị khoá; thời gian mở một Công cụ không tăng quá 10% | lời gọi nhận 429 hay 401 do khoá; mili giây từ lúc bấm tới lúc màn có dữ liệu | đếm trong nhật ký cầu 7 ngày trước và sau khi bật đọc nền; đo thời gian mở Status bằng e2e trước và sau | nhật ký cầu + e2e |
| SM-C5 | không đo | số lần duyệt | cố ý không đo: duyệt nhanh hơn không phải mục tiêu, duyệt có hiểu biết mới là mục tiêu | |

## 8. Câu hỏi mở
1. ~~**Q7.** Phương có thật sự cần hai việc này không, và cần cái nào trước?~~ **Đóng 16/11:** Waiting on me (FR-50) trước.
2. ~~**Q8.** Tên app Argo thật có chứa tag Project không?~~ **Đóng 9/11:** Phương xác nhận tên app Argo thật không chứa tag Project. Lọc theo Project cần trường khác (memlog `prd-jig-bao-dung`).
3. **Q9.** Bảng Release thay Status hay nằm ở tab mới?
4. ~~**Q10.** Argo prod có cần đọc không?~~ **Đóng 23/11:** có. Argo PROD ở địa chỉ riêng, đăng nhập trong phiên PROD của P-OPS (FR-122, FR-101 của `prd-jig-de-xuat-2026-11-20`).

## 9. Chỉ mục giả định
- §2.2: UJ-7, UJ-8, UJ-9 suy ra từ mã.
- FR-50: chu kỳ đọc mặc định 5 phút.
- FR-52: Bảng Release thay bảng trong Status.
- FR-53: không đọc được thay đổi thì không chặn Approve.

> **2026-12-16:** chu kỳ đọc lại đổi thành 45 s, SM-JA2 ≤ 60 s — xem `prd-jig-ssh-mat-focus-2026-12-16/prd.md` «Đợt 2» (D-F1..F3).
