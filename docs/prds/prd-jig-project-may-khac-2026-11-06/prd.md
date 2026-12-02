---
title: "Jig: Dùng được cho project và máy khác"
status: draft
created: 2026-11-06
updated: 2026-11-16
---

# PRD: Jig dùng được cho project và máy khác

> **Đọc nhanh (20/11).** **Cho ai:** P-DEV và P-LEAD trên Mac của chính họ (`../personas-jig-2026-11-20.md`). Đây là PRD mở cửa cho người dùng thứ hai.
> **Giải quyết:** người mới cài Jig, đi hết Setup mà không cần hỏi Phương. Project mới chạy được mà không phải sửa mã.
> **Trạng thái:** FR-45, FR-46 đã làm. Còn FR-42, FR-43, FR-44, một phần FR-47 và FR-48. **Thứ tự theo persona:** FR-47 (thiếu công cụ) và FR-43 (nhập Hồ sơ tổ chức thay cho việc tự điền) chặn P-DEV ngay ngày đầu, nên làm trước FR-44 và FR-48.

## 0. Mục đích tài liệu
Tài liệu này chốt phần còn lại của hướng Phương đã nêu: Jenkins, Argo, Secret dùng được trên máy người khác và không bó vào ClassForMe. FR-29 và FR-30 đã làm phần lớn, nhưng rà mã còn thấy luật của ClassForMe và đường dẫn máy Phương trong mã chung. `[ASSUMPTION]` là suy luận chưa xác nhận. Số FR nối tiếp `prd-jig-bao-dung`. Bằng chứng ở `docs/retro/2026-11-06-ra-soat-ma-1.5.0.md`.

Bản 16/11 siết theo luật vai sản phẩm của Sword (`sw-san-pham`): FR chưa làm có tiêu chí **Cho / Khi / Thì** chấm được, thước đo có số,
đơn vị, cách đo và nguồn. FR đã làm giữ chữ, ghi mã AC. Số AC gán khi làm, nối tiếp AC-113.

### Trạng thái FR (đối chiếu mã ngày 16/11/2026)
| FR | Trạng thái | Bằng chứng |
|---|---|---|
| FR-44 | chưa làm | `devops_cau.py:448` còn khai cứng `PT` dùng image tag; `du_an.py` giữ chuỗi env của ClassForMe trong `CFM` |
| FR-45 | đã làm | AC-92, Jig 1.7.5 |
| FR-46 | đã làm | AC-86, Jig 1.7.3 |
| FR-47 | một phần | Setup kiểm Homebrew (`cai_dat.py`), chưa kiểm tmux và ttyd, chưa có AC |
| FR-48 | một phần | dữ liệu skill đã về `~/Library/Application Support/Jig/devops` (`jig_cfg.py`); mã, khoá, socket SSH còn ở `~/.config/fa-cau`, mã nguồn kéo về ở `~/.cache/fa-cau`; cầu còn tự xưng `cfm-devops` (`devops_cau.py:4612`) |
| FR-42 | chưa làm | địa chỉ khai ở nhiều nơi: Jenkins ở `du_an.py:18` và `cai_dat.py:33-34`, Argo ở `argo_sso.py:27` và `cai_dat.py:35`, vùng AWS ở `cai_dat.py:27`. Q12 đóng 16/11: có |
| FR-43 | chưa làm | Q12 đóng 16/11: có |

## 1. Tầm nhìn
Một Project mới phải chạy được bằng dữ liệu khai báo, không cần sửa mã. Hiện tại env PT được khai cứng ở gate, env prod tự thêm vào mọi Project, tên repo trùng ở project khác có thể làm gate trượt, và gói app còn tạo thư mục `~/cfm-bmv` trên máy người dùng.

Một người mới phải đi hết Setup mà chỉ dựa vào những gì Setup nói. Nghiên cứu các sản phẩm cùng loại cho thấy công dựng và nuôi là lý do chính khiến công cụ nội bộ bị bỏ, nên khai báo Project vẫn chỉ bắt đầu từ một link GitLab.

## 2. Người dùng
**P-DEV** và **P-LEAD**, mỗi người dùng Mac của mình với token GitLab, Jenkins và profile AWS SSO của riêng mình. **P-OPS** vẫn là người dùng chính, và là người xuất Hồ sơ tổ chức cho hai vai kia (FR-43). Chân dung, những gì chặn ngày đầu và ma trận quyền nằm ở `../personas-jig-2026-11-20.md`.

Bản 6/11 viết «kỹ sư DevOps của nhóm». Bản 20/11 đổi thành dev và người duyệt, vì nghiên cứu (`../nghien-cuu-persona-tiep-can-2026-11-20.md` §1) cho thấy người hưởng lợi từ self-service là developer, không phải một DevOps thứ hai. Máy của P-DEV có thể là Mac Intel, không có Chrome, không có tmux (`cau-hinh-may.md`). FR-47 phải chạy trên đúng loại máy đó.

### 2.1 Việc cần hoàn thành
- Thêm một Project khác ClassForMe mà không phải nhờ sửa mã.
- Cài Jig trên máy mới và biết chắc còn thiếu gì.
- Không để Jig ghi dữ liệu ra chỗ mình không biết.

### 2.2 Không phục vụ
Người không dùng Mac. Tổ chức ngoài AEH **được phục vụ** (Q12 đóng 16/11, theo Phương), qua Hồ sơ tổ chức ở §4.3.

### 2.3 Hành trình chính
`[ASSUMPTION]` Suy ra từ yêu cầu, chưa có người dùng thứ hai thật.
- **UJ-5. P-DEV cài Jig trên Mac mới.** Mở Setup, nhập tệp Hồ sơ tổ chức P-OPS gửi (FR-43), chọn vai (FR-109). Setup chỉ đòi những gì cần ngay: token, đăng nhập AWS, mã xác nhận. SSH có cho mọi vai, nhưng tmux chỉ được hỏi khi mở Host lần đầu. Khi Setup báo xong thì mọi Công cụ của vai chạy được, không có gì "xong" mà vẫn hỏng.
- **UJ-6. Phương thêm Project có chuỗi env khác ClassForMe.** Dán link nhóm GitLab, chọn repo, sửa luật env trên bảng quét, lưu. Trigger và Approve đi đúng chuỗi env của Project đó.

## 3. Thuật ngữ
- **Luật env**: phần khai báo của Project về env: thứ tự, env nào có gate và gate lấy từ env nào, env nào dùng image tag hay rc tag, env nào duyệt được trong Jig, có prod hay không.
- **Hồ sơ tổ chức**: địa chỉ GitLab, Jenkins, Argo, AWS SSO và vùng AWS dùng chung cho mọi Project trên một máy.
- **Thư mục dữ liệu**: nơi duy nhất Jig ghi cấu hình, đệm, nhật ký trên máy người dùng.

## 4. Tính năng

### 4.1 Project không cần sửa mã

#### FR-44: Luật env là dữ liệu của Project
*(23/11: Jenkins và Argo có thêm địa chỉ PROD riêng, xem FR-122 ở `prd-jig-de-xuat-2026-11-20`.)* Luật env khai thêm cụm (`nonprod`/`prod`) của từng env.
Luật env đang khai cứng được chuyển thành dữ liệu. ClassForMe giữ nguyên hành vi hiện tại. Realizes UJ-6.

**Tiêu chí chấm:**
1. **Cho** Project thử có chuỗi env `DEV, QA, STAGING` khai bằng Luật env, Jenkins và GitLab giả. **Khi** Trigger lên QA rồi Approve lên
   STAGING. **Thì** gate lấy đúng env nguồn theo Luật env, lệnh gửi đúng job, và không tệp mã hay skill nào bị sửa (`git diff` trống ngoài dữ liệu Project).
2. **Cho** Project không khai prod. **Khi** mở Secrets. **Thì** danh sách env không có prod, và không đường nào lấy env cao nhất làm prod.
3. **Cho** env khai «dùng image tag» trong Luật env. **Khi** Trigger env đó. **Thì** Jig gửi image tag; env khai «rc tag» thì gửi rc tag.
   Không còn tên env nào khai cứng trong mã cho việc chọn tag (quét mã: `"PT"` chỉ còn trong dữ liệu ClassForMe).
4. **Cho** Luật env thiếu thứ tự, hoặc gate trỏ tới env không có. **Khi** lưu Project. **Thì** Jig không lưu và nêu đúng trường sai.
5. **Cho** ClassForMe. **Khi** chạy toàn bộ test hiện có. **Thì** xanh mà không sửa kỳ vọng nào (SM-C3).

**Notes:** skill Jenkins cũng khai cứng danh sách env cho gate, nên việc này chạm cả tầng skill. Tầng skill đóng trong app, phải giữ tương thích với cách gọi hiện tại.

#### FR-45: Luôn tra đúng repo
Mọi lời gọi tới Jenkins và GitLab dùng đường đầy đủ của repo trong Project. **Đã làm: AC-92.**

**Consequences (testable):**
- Hai Project có repo cùng tên thì Trigger, gate, tag của Project nào đi đúng Project đó.
- Không có đường nào chọn repo theo kết quả tìm tên đầu tiên.

#### FR-46: Không ghi dữ liệu ra ngoài Thư mục dữ liệu khi chưa bật
Bản xuất cho màn DevOps của factory-agent chỉ phục vụ máy của Phương, nên phải tắt mặc định. **Đã làm: AC-86.**

**Consequences (testable):**
- Trên máy mới, Fetch và lưu không tạo `~/cfm-bmv` và không ghi tệp nào cho trang LAN.
- Khi bật, bản xuất chỉ gồm Project người dùng đã chọn, và Setup nói rõ tên secret sẽ hiện trên trang không đăng nhập.
- `[ASSUMPTION]` Trên máy Phương, tệp xuất vẫn chạy như cũ sau khi Phương bật một lần.

### 4.2 Setup nói thật

#### FR-47: Setup chỉ báo xong khi dùng được
**Một phần:** Setup đã kiểm Homebrew. Realizes UJ-5.

**Tiêu chí chấm:**
1. **Cho** Mac thử thiếu tmux (hoặc ttyd). **Khi** mở Setup. **Thì** Setup báo đúng công cụ thiếu và lệnh cài, và tiến độ không báo xong.
   Có Homebrew mà thiếu cả hai thì báo cả hai.
2. **Cho** PRD gốc. **Thì** câu «không cần Terminal» được sửa: cài Homebrew cần Terminal, Setup nói rõ bước đó.
3. **Cho** token Argo đã hết hạn. **Khi** mở Setup. **Thì** mục Argo không tính là xong và nói phải đăng nhập lại.
4. **Cho** Project lưu khi chưa kiểm AWS. **Khi** mở Secrets của Project đó. **Thì** Secrets nói «chưa kiểm AWS» và chỉ đường tới Setup, không báo lỗi chung.
5. **Cho** tag AWS do Jig đoán. **Khi** lưu Project. **Thì** Jig đòi người dùng xác nhận tag trước, không lưu thầm.
6. **Cho** Setup báo xong trên Mac thử. **Khi** mở lần lượt Jenkins, Secrets, SSH, Argo. **Thì** mỗi Công cụ đọc được, không có Công cụ nào
   báo thiếu cài đặt. Đo trên Mac thật bằng e2e, không trên Chrome.

#### FR-48: Một Thư mục dữ liệu
Dữ liệu đang rải ở `~/.config/fa-cau`, `~/.cache/fa-cau` và thư mục Jig được gom về một nơi.

**Một phần:** dữ liệu skill đã ở `~/Library/Application Support/Jig/devops`.

**Tiêu chí chấm:**
1. **Cho** máy có dữ liệu ở `~/.config/fa-cau` và `~/.cache/fa-cau`. **Khi** mở bản mới lần đầu. **Thì** mã xác nhận, token, Project, lịch sử,
   Host SSH đều dùng được như trước, và Jig chỉ còn đọc, ghi trong Thư mục dữ liệu.
2. **Cho** lần chuyển bị ngắt giữa chừng (giết tiến trình sau tệp thứ nhất). **Khi** mở lại. **Thì** không mất tệp nào, lần mở này chuyển nốt.
3. **Cho** tệp sau khi chuyển. **Thì** quyền mỗi tệp không rộng hơn quyền của tệp gốc (so `stat` trước và sau).
4. **Cho** cầu đang chạy. **Khi** gọi đường nhận diện. **Thì** tên trả về không còn `cfm-devops`, và app vẫn nhận đúng cầu của mình.
5. **Cho** socket ControlMaster của SSH. **Thì** đường đầy đủ vẫn ngắn hơn 104 ký tự. `Application Support` có dấu cách và dài, nên có thể
   phải giữ socket ở chỗ ngắn: ghi rõ ngoại lệ đó thay vì làm hỏng SSH.

### 4.3 Hồ sơ tổ chức

#### FR-42: Địa chỉ hệ thống đổi được trong Setup
*(23/11: Jenkins và Argo có thêm địa chỉ PROD riêng, xem FR-122 ở `prd-jig-de-xuat-2026-11-20`.)*
Q12 đóng 16/11: Jig phục vụ cả tổ chức ngoài AEH. Hồ sơ tổ chức gồm địa chỉ GitLab, Jenkins, Argo, AWS SSO (start URL) và vùng AWS.

**Tiêu chí chấm:**
1. **Cho** mã của Jig, kể cả skill đóng trong app. **Khi** quét các địa chỉ GitLab, Jenkins, Argo, AWS SSO và vùng AWS. **Thì** mỗi giá trị chỉ
   xuất hiện ở một chỗ khai mặc định. Mọi chỗ khác đọc từ Hồ sơ tổ chức. Test quét mã và đếm.
2. **Cho** Hồ sơ tổ chức trỏ tới Jenkins, GitLab, Argo giả ở địa chỉ khác. **Khi** đổi một lần trong Setup rồi mở Jenkins, Secrets, Argo, Setup.
   **Thì** mọi lời gọi đi tới địa chỉ mới (cầu ghi đích lời gọi khi chạy thử), không cần mở lại app.
3. **Cho** máy mới của người AEH. **Khi** mở Setup lần đầu. **Thì** Hồ sơ tổ chức đã có sẵn giá trị của AEH, người dùng không phải điền ô nào.
4. **Cho** địa chỉ sai dạng (không phải `https://`, hay vùng AWS không có thật). **Khi** lưu. **Thì** Jig không lưu và nêu đúng ô sai.
5. **Cho** đổi Hồ sơ tổ chức khi đang có token của tổ chức cũ. **Thì** Jig nói token cũ không dùng cho địa chỉ mới, và không gửi token cũ tới địa chỉ mới.

#### FR-43: Chia sẻ Hồ sơ tổ chức
**Tiêu chí chấm:**
1. **Cho** máy A có Hồ sơ tổ chức và 2 Project. **Khi** xuất ra tệp rồi nhập trên máy B. **Thì** máy B có đúng Hồ sơ tổ chức và 2 Project đó;
   Project trùng mã trên B thì Jig hỏi trước khi ghi đè.
2. **Cho** tệp xuất. **Khi** quét bằng test. **Thì** không có token, mã xác nhận, profile AWS hay tên tài khoản của người xuất.
3. **Cho** tệp hỏng hoặc của bản Jig khác dạng. **Khi** nhập. **Thì** Jig không đổi gì và nêu lý do.

## 5. Không làm
- Không có máy chủ chung, tài khoản hay đồng bộ đám mây. Lens và Warp đều bị phàn nàn vì ép đăng nhập.
- Không có hệ plugin hay danh mục dịch vụ kiểu Backstage.
- Compare with code vẫn chỉ có ở ClassForMe.
  - Từ 1.21 đã mở cho Project khác ClassForMe: xem `../prd-jig-compare-project-khac-2026-11-27/prd.md` (FR-141 đến FR-146).
- Không hỗ trợ GitHub, GitLab CI thay Jenkins, hay Windows và Linux.

## 6. Phạm vi
**Có:** FR-42 đến FR-48. Thứ tự đề xuất:
1. FR-46, vì đây là rủi ro lộ tên secret trên máy người khác.
2. FR-47, FR-45.
3. FR-44 cùng một Project thật thứ hai để kiểm.
4. FR-48.

5. FR-42 rồi FR-43, sau FR-44, vì Luật env và Hồ sơ tổ chức cùng nằm trong form Setup.

## 7. Thước đo thành công
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn | Validates |
|---|---|---|---|---|---|
| SM-9 | 0 câu hỏi, 3/3 Công cụ đọc được | số lần người dùng thứ hai phải hỏi Phương; số Công cụ (Jenkins, Argo, Secret) đọc được dữ liệu của họ | người dùng thứ hai (Q6) cài từ `.dmg` trên Mac của họ, Phương ngồi cạnh chỉ ghi lại câu hỏi, không giúp | biên bản buổi cài | FR-47 |
| SM-10 | 4/4 màn, 0 tệp mã sửa | màn chạy được (quét, Status, MR, Argo) trên Project thật thứ hai; số tệp mã phải sửa | thêm Project thật (Q5) chỉ qua Setup, mở từng màn; `git diff` mã sau khi thêm | Jig trên Mac của Phương + git | FR-44, FR-45 |

Việc ghi trên Project thứ hai do người dùng tự bấm.

**Thước đo đối trọng:**
| Mã | Đạt khi | Đơn vị | Cách đo | Nguồn |
|---|---|---|---|---|
| SM-C2 | ≤ mức của 1.5.0 | số trường bắt buộc khi thêm Project có cùng Luật env với ClassForMe | đếm trường bắt buộc trên form thêm Project ở 1.5.0 và ở bản mới; Luật env phải có mặc định từ kết quả quét | form Setup |
| SM-C3 | 0 | số kỳ vọng test phải sửa cho ClassForMe | `make check` và e2e hiện có chạy trên bản mới, `git diff tests/` không đổi kỳ vọng | test của Jig |

## 8. Câu hỏi mở
1. ~~**Q12.** Có cần phục vụ tổ chức ngoài AEH không?~~ **Đóng 16/11:** có. FR-42, FR-43 vào phạm vi.
2. **Q5.** Team đang dùng những project nào? Nên chọn Project thật thứ hai nào cho SM-10? Jenkins có `eduai`, `teachly-agentic`, `acn4e-viper` và các dòng khác.
3. **Q6.** Ai là người dùng thứ hai cho SM-9? **20/11:** gộp vào Q-P1 của `../personas-jig-2026-11-20.md`, tức một người thật cho P-DEV và một cho P-LEAD. SM-9 làm với P-DEV trước, vì vai này gặp nhiều chỗ chặn ngày đầu nhất.

## 9. Chỉ mục giả định
- §2.3: UJ-5, UJ-6 suy ra từ yêu cầu.
- FR-46: máy Phương bật tệp xuất một lần rồi chạy như cũ.
