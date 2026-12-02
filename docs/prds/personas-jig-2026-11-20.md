---
type: personas
status: draft
created: 2026-11-20
updated: 2026-11-23
---

# PERSONAS: Jig

> **Ai dùng Jig, họ cần gì, và cái gì chặn họ ngay ngày đầu.** Mọi PRD của Jig trỏ về các mã `P-…` ở đây thay vì tự viết lại mục «Người dùng».
> Khuôn theo `sword/loi/context/PERSONAS.md`. Bằng chứng và nguồn ở `nghien-cuu-persona-tiep-can-2026-11-20.md`.
> Chỉ người dùng **trong tổ chức**. Khách ngoài và mục đích bán đã bỏ theo Phương (PRD 20/11 §5).

## 0. Vì sao có tài liệu này

Đến 20/11 Jig có đúng một người dùng. Mọi PRD viết «Người dùng: Phương». Trong khi đó ba PRD đang hướng ra người khác: `prd-jig-project-may-khac` (UJ-5 «một đồng nghiệp cài Jig»), `prd-jig-de-xuat` (FR-96 «người mới có kết quả Compare đầu tiên trong ≤ 10 phút») và Q-C2 (đồng nghiệp bị macOS chặn lúc mở). Câu Q6 «ai là người dùng thứ hai» vẫn mở từ 6/11.

Nghiên cứu cho thấy khoảng trống lớn nhất của các nhóm làm công cụ nội bộ là **không hiểu nhu cầu người dùng**. Puppet 2024 ghi nhận 41% nhóm gặp khoảng trống này, và 45,3% nhóm platform xếp adoption là khó khăn số một. Vì vậy cần chọn người dùng trước, sau đó mới chọn tính năng.

**Luật chọn:** tối đa 3 persona chính, theo luật Sword. Không bịa thêm cho đủ số. Persona nào chưa có người thật đứng sau thì gắn `[ASSUMPTION]` và nêu câu hỏi để chốt.

## 1. Persona

### Persona 1: Kỹ sư DevOps chính (role: ops) ← persona chính

| Mục | Nội dung |
|---|---|
| Mã | **P-OPS** |
| Chân dung + bối cảnh | Phương. Một người lo hạ tầng cho nhiều Project (ClassForMe và các dòng khác trên Jenkins). Ở màn SSH cả ngày, chạy Claude Code trên Host. Xen giữa là duyệt build, MR và sửa secret. |
| Thiết bị chính | MacBook (Apple Silicon), làm hoàn toàn bằng bàn phím |
| Tần suất dùng | Cả ngày |
| Mức thành thạo | Rất cao. Quen VS Code, tmux, Jenkins, AWS, Argo |
| Năng lực được cấp | Mọi Công cụ, mọi env. **Người duy nhất quyết định và áp dụng thay đổi lên PROD** (Phương chốt 23/11), qua phiên đăng nhập PROD riêng, không dùng lại phiên nonprod. Thêm Project, sửa Hồ sơ tổ chức, phát hành bản Jig |
| KHÔNG được làm | Đi qua hộp xác nhận mà không có mã (FR-18). Jig không tự duyệt, không tự chạy lại thay người này |
| Luồng chính | UJ-1 (sửa cấu hình trên Host giữa hai cuộc họp) · UJ-7 (đầu ngày xem việc chờ) · UJ-10 (duyệt MR không rời bàn phím) |
| Chặn ngày đầu | Không có. Đây là người viết ra Jig |
| Vào từ vòng | Đã dùng từ Jig 1.0 |

### Persona 2: Lập trình viên backend tự lo env của service mình (role: dev)

| Mục | Nội dung |
|---|---|
| Mã | **P-DEV** `[ASSUMPTION]`: chưa có tên người thật (Q-P1) |
| Chân dung + bối cảnh | Dev Go của ClassForMe. Thêm biến env vào mã, rồi phải chờ hoặc nhờ DevOps đẩy key lên AWS SM của SIT/UAT. Không biết env nào đang thiếu key, cũng không biết bản nào đang chạy trên SIT. Đây là đúng kiểu việc mà các portal nội bộ (Port) gọi là «self-service thay vì nhắn Slack nhờ DevOps». |
| Thiết bị chính | Mac của công ty. Có thể là Mac Intel, Homebrew ở `/usr/local`, không có Chrome (`cau-hinh-may.md`) |
| Tần suất dùng | Vài lần mỗi tuần, quanh lúc merge một tính năng có biến env mới `[ASSUMPTION]` |
| Mức thành thạo | Cao với mã và terminal. Thấp với Jenkins, AWS SM, Argo. Chưa từng thấy Bảng lệnh của Jig |
| Năng lực được cấp | SSH tới Host mà `~/.ssh/config` của họ có, ví dụ xem log hay chạy Claude Code ở repo (từ 20/11, Phương chốt SSH cho mọi persona). Compare with code ở mọi env (chỉ tên key, không có value). Fill và Push secret ở SIT, UAT. Trigger lên SIT. Approve MR nếu GitLab cho phép. Xem Status, History của mình |
| KHÔNG được làm | Ghi bất kỳ thứ gì ở PREPROD hay PROD. Approve build lên env cao, vì Jenkins `submitter` chặn. Thêm Project, sửa Hồ sơ tổ chức (người này nhập tệp của P-OPS, FR-43) |
| Luồng chính | **UJ-11.** Dev mở MR thêm `ORD_PII_ENCRYPTION_KEY`. Jig, hoặc bình luận trên MR (FR-99), báo SIT và UAT chưa có key này. Dev mở Compare with code, bấm *Add to AWS SM…*, gõ value, Push lên SIT, rồi Trigger SIT. Không phải nhắn P-OPS |
| Chặn ngày đầu | (1) macOS chặn mở app vì app chưa notarize (Q-C2). (2) Phải cài python3 (Q-D1). tmux chỉ được hỏi khi mở Host lần đầu, không chặn Setup (FR-109). (3) Trang Setup có khoảng 55 nhãn trên một trang (FR-96). (4) Thiếu token Jenkins, GitLab và profile AWS SSO theo env. (5) Màn đầu tiên là SSH, không phải việc của họ |
| Vào từ vòng | Sau khi FR-47, FR-96, FR-109 xong |

### Persona 3: Người duyệt release (role: lead)

| Mục | Nội dung |
|---|---|
| Mã | **P-LEAD** `[ASSUMPTION]`: chưa có tên người thật (Q-P1) |
| Chân dung + bối cảnh | Tech lead hoặc người được giao duyệt gate UAT → PREPROD và MR. PROD do Phương áp dụng (23/11); Lan chỉ xem và gửi yêu cầu. Ít khi mở terminal. Câu cần trả lời trước mỗi lần duyệt: «tôi sắp đưa cái gì lên, và màn này có đang nói thật không». Jenkins `input` và GitLab deployment approvals đã có sẵn khung «ai được duyệt», nên Jig không cần phân quyền riêng. |
| Thiết bị chính | Mac. Hay dùng chuột hơn P-OPS |
| Tần suất dùng | Vài lần mỗi tuần, dồn vào ngày release `[ASSUMPTION]` |
| Mức thành thạo | Trung bình đến cao. Biết Jenkins, GitLab. Không quen phím tắt của Jig |
| Năng lực được cấp | SSH tới Host của họ (từ 20/11), ví dụ xem log của service trước khi duyệt. Đọc Secrets (Overview, Compare with code, Compare environments) để biết env có sẵn sàng cho bản sắp duyệt không; không ghi. Waiting on me, Status, Merge requests, History. Approve và Reject build lên UAT, PREPROD khi Jenkins cho phép. Approve, Merge MR. Ở PROD: xem và *Copy request for Phuong*, không ghi (FR-101) |
| KHÔNG được làm | Push secret, Fetch prod, Trigger. Thêm Project |
| Luồng chính | UJ-7 → UJ-8: mở Jig, Waiting on me có 3 mục, mở một mục, hộp duyệt hiện tag đang chạy, tag sắp lên và 4 commit (FR-53). Touch ID (FR-102) thay việc gõ mã. Chiều có người hỏi thì tra lại ở History (UJ-4) |
| Chặn ngày đầu | (1) Như P-DEV, mục 1 và 3. (2) Không tin màn hình nếu Jig từng báo «không có việc» trong khi Jenkins có (FR-35, SM-7). (3) Tên chưa nằm trong `submitter` của Jenkins thì Approve thất bại, và Jig phải nói đúng lý do đó (FR-36) |
| Vào từ vòng | Sau khi FR-50, FR-53 xong |

### Persona chờ bằng chứng: QA xem cái gì đang ở SIT/UAT (role: qa)

Chưa tính là persona chính. Ghi lại để ma trận §2 đủ cột và để không vô tình chặn đường của vai này.

| Mục | Nội dung |
|---|---|
| Mã | **P-QA** `[ASSUMPTION]`: bằng chứng mỏng, chưa nguồn nào mô tả QA là người dùng của portal nội bộ |
| Cần gì | Biết build, commit, MR nào đang chạy ở SIT/UAT. Chỉ đọc |
| Phụ thuộc | Bảng Release (FR-52), đang tạm dừng theo tab Argo |
| Khi nào mở lại | Khi FR-52 chạy trên dữ liệu thật **và** có một người QA thật nói cần. Trước đó không viết FR riêng cho vai này |

**Không đưa vào:** engineering manager, khách ngoài tổ chức, người không dùng Mac. Lý do: chưa có bằng chứng cần, hoặc đã bỏ theo Phương.

## 2. Ma trận vai × hành động

Jig **không phân quyền** (`prd-jig-bao-dung` §6). Quyền thật do Jenkins `submitter`, vai GitLab và IAM của AWS SSO quyết, theo token của chính người dùng. Ma trận này là spec cho hai việc:
- Công cụ nào hiện và bật sẵn theo vai chọn lúc Setup (FR-109).
- Phép thử của vai dogfood `breaker`: ô ✗ phải bị chặn, ở Jig hoặc ở hệ thống ngoài, và Jig phải nói đúng lý do.

Ký hiệu: ✓ là luồng của vai. `ngoài` là hệ thống ngoài quyết, Jig chỉ báo lại. `tắt` là ẩn hoặc tắt mặc định nhưng bật được trong Setup. ✗ là không làm.

| Hành động | P-OPS | P-DEV | P-LEAD | P-QA (chờ) | Máy chưa có token |
|---|---|---|---|---|---|
| Mở Host qua SSH, terminal, sửa tệp | ✓ | ✓ | ✓ | ✓ | chỉ cần `~/.ssh/config` |
| Xem Status, Waiting on me | ✓ | ✓ | ✓ | ✓ (đọc) | ✗, chỉ thấy Setup |
| Trigger lên SIT | ✓ | ✓ | ✗ | ✗ | ✗ |
| Approve hoặc Reject build lên UAT, PREPROD | ✓ | ✗ (`ngoài`: Jenkins) | ✓ | ✗ | ✗ |
| Approve build hoặc Merge MR ở PROD | ✓ (phiên PROD riêng) | ✗ | ✗ (gửi yêu cầu cho P-OPS) | ✗ | ✗ |
| Approve, Merge MR | ✓ | `ngoài` (GitLab) | ✓ | ✗ | ✗ |
| Compare with code (tên key, không value) | ✓ | ✓ | ✓ (đọc) | ✗ | ✗ |
| Fill, Push secret SIT, UAT | ✓ | ✓ | ✗ | ✗ | ✗ |
| Push secret PREPROD | ✓ | ✗ | ✗ | ✗ | ✗ |
| Push secret PROD; Fetch prod | ✓ (phiên PROD riêng) | ✗ | ✗ | ✗ | ✗ |
| Xem History | ✓ | ✓ | ✓ | ✗ | ✗ |
| Thêm Project, sửa Hồ sơ tổ chức | ✓ | nhập tệp (FR-43) | nhập tệp (FR-43) | nhập tệp | nhập tệp |

`[ASSUMPTION]` Các dòng của P-DEV và P-LEAD ghi theo cách tổ chức thường chia việc. Phải đối chiếu với `submitter` thật của Jenkins và vai thật trên GitLab trước khi làm FR-109.

**SSH cho mọi persona (Phương chốt 20/11).** Mọi vai đều có Công cụ SSH. Chỉ khác ở chỗ khi nào Jig hỏi công cụ trên Mac: Jig hỏi lúc mở Host lần đầu, không hỏi lúc Setup. Màn SSH của người mới phải tự giải thích, theo FR-68 và FR-110.

## 3. Nguyên tắc dễ tiếp cận rút ra cho mọi PRD

Mỗi nguyên tắc có nguồn ở `nghien-cuu-persona-tiep-can-2026-11-20.md`. PRD nào vi phạm thì ghi rõ lý do.

1. **Không bắt cấu hình thứ người dùng chưa cần tới.** Ví dụ: mọi vai đều có SSH, nhưng tmux chỉ được hỏi khi mở Host lần đầu, không phải lúc Setup. Rút từ Thinnest Viable Platform và progressive disclosure.
2. **Không có bức tường trước giá trị đầu tiên.** Mở app xong là đi thẳng vào việc của vai. Từ lúc mở app tới kết quả đầu tiên không quá 10 phút. Warp đã bỏ bắt đăng nhập vì lý do này.
3. **Setup kiểm sống từng bước.** Bước nào báo ✓ là đã gọi thật dịch vụ đó, giống walkthrough của VS Code chỉ tính xong khi có sự kiện thật (FR-96, FR-47).
4. **Mặc định chỉ đọc ở env cao.** Quyền ghi bật theo từng env (FR-101).
5. **Màn rỗng có lời giải thích và một hành động.** «Không đọc được» phải khác «không có gì» (FR-35, FR-68, FR-110).
6. **Phím tắt là đường tắt, không phải đường duy nhất.** Mọi thao tác bấm được bằng chuột, và phím hiện ngay cạnh lệnh (FR-60). P-LEAD dùng chuột nhiều hơn P-OPS.
7. **Không dùng màu làm tín hiệu duy nhất.** PROD luôn có chữ *PROD*. Viền con trỏ luôn thấy được và không bị panel che (WCAG 2.2: 1.4.1, 2.4.7, 2.4.11, xem FR-58, FR-59).

## 4. Dogfood

| Vai dogfood | Đóng persona | Chạy khi |
|---|---|---|
| `power` | P-OPS | mọi vòng |
| `newbie` | P-DEV trên Mac sạch, không Homebrew, không Chrome | FR-47, FR-96, FR-109 |
| `newbie` + `rushed` | P-LEAD duyệt lô vào ngày release | FR-50, FR-53, FR-102 |
| `breaker` | P-DEV thử Push PROD, Approve UAT | mọi ô ✗ ở §2 |

Buổi cài thật của SM-9 (`prd-jig-project-may-khac`) là dogfood `newbie` với người thật. Buổi đó thay cho một vai giả lập.

## 5. Câu hỏi cần Phương chốt

| Mã | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-P1 | Ai là người thật cho P-DEV và P-LEAD? Gộp thay cho Q6. Chỉ cần một tên cho mỗi vai | SM-9, toàn bộ §2 |
| Q-P2 | P-DEV có được Push secret UAT không, hay chỉ SIT? | FR-109, ma trận §2 |
| Q-P3 | Màn đầu tiên của P-LEAD là Waiting on me (FR-50) hay Status? | FR-109, Q-3.2 |
| ~~Q-P5~~ | Đóng 23/11: PROD do Phương áp dụng bằng phiên đăng nhập riêng | FR-101 |
| Q-P6 | *Save to file* có cần mã | `prd-jig-de-xuat-2026-11-20` §4 |

**Đã thử theo persona:** ba vòng trên prototype và một vòng trên SSH thật (bản 1.14.4). Điểm và phát hiện: `prototype-persona-2026-11-20/feedback.md`.
