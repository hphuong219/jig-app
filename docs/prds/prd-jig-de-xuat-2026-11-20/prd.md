---
title: "Jig: Đề xuất tính năng và giao diện 20/11"
status: draft
created: 2026-11-20
updated: 2026-11-23
---

# PRD: Đề xuất tính năng và giao diện ngày 20/11

> **Đọc nhanh (20/11).** **Cho ai:** chủ yếu là người dùng thứ hai, P-DEV và P-LEAD (`../personas-jig-2026-11-20.md`). Xem bảng §1b.
> **Giải quyết:** người mới vào được Jig và thấy việc của mình trong ≤ 10 phút. PROD khó bấm nhầm. Lỗi nói rõ cách sửa.
> **Trạng thái (23/11 tối):** 20 FR mới (FR-96 tới FR-111, FR-120 tới FR-123): 19 đã làm, chưa phát hành; FR-108 chờ Q-D3. Đối chiếu với prototype v19 ở §3c. §3b chốt các sửa từ feedback persona. Prototype của các luồng theo persona: `../prototype-persona-2026-11-20/`.

## 0. Mục đích tài liệu
Ngày 20/11/2026 có hai tệp đề xuất viết dựa trên Jig 1.14.3, đặt ở `/Users/phuong/de-xuat-jig/` trên Mac:
- `01-de-xuat-kinh-doanh-va-tinh-nang.md`;
- `02-de-xuat-giao-dien-trai-nghiem.md`.

Phương yêu cầu đưa hai tệp vào PRD và **bỏ các mục dùng để kinh doanh**. Đó là các mục 1, 3, 4, 6, 7, 8 của tệp 01, cùng những hạng mục chỉ có lý do là bán cho công ty khác. Danh sách đã bỏ kèm lý do nằm ở §5, để Phương xem lại nếu muốn giữ mục nào.

Mỗi mục còn lại được đối chiếu với PRD đã có và với mã ở Jig 1.14.4:
- đã có FR thì chỉ trỏ về FR đó (§2);
- chưa có thì thêm FR mới, từ FR-96 (§3).

`[ASSUMPTION]` là suy luận chưa được Phương xác nhận. Mã (A1, 3.1…) là mã mục trong hai tệp gốc.

## 1. Bảng trạng thái FR mới

| FR | Trạng thái | Ghi chú |
|---|---|---|
| FR-96 | đã làm 23/11, chưa phát hành | Setup theo bước (3.4, A3) |
| FR-97 | đã làm 23/11, chưa phát hành | `jig check` chạy ngoài app, gate Jenkins (B1, B6, E1). Chưa chạy trên agent Jenkins thật |
| FR-98 | đã làm 23/11, chưa phát hành | Bỏ qua có lý do, ghi trong repo (B3, 3.3) |
| FR-99 | đã làm 23/11, chưa phát hành | Bình luận trên MR khi bản thêm biến env chưa có (E2, B7). Mới thử với GitLab giả |
| FR-100 | đã làm 23/11, chưa phát hành | Token trong Keychain (C1). Chưa đo với `security` thật trên Mac |
| FR-101 | đã làm 23/11 (thanh env, khoá PROD, phiên PROD), chưa phát hành | Thanh env dùng chung, PROD đỏ, khoá PROD (3.1, C3). Thiếu phiên PROD riêng, khoá theo vai |
| FR-102 | đã làm 23/11, chưa phát hành (Touch ID thật chưa thử tay) | Touch ID thay mã xác nhận, mã làm dự phòng (C4, 2.2 #4) |
| FR-103 | đã làm 23/11, chưa phát hành | Ma trận kiểm env: service × env (3.3) |
| FR-104 | đã làm 23/11, chưa phát hành | Trạng thái kết nối và báo trước token sắp hết hạn (3.4). Thiếu dòng PROD session |
| FR-105 | đã làm 23/11, chưa phát hành | Nút ghi rõ hành động và đích (3.5) |
| FR-106 | đã làm 23/11, chưa phát hành | Bảng hoạt động ⌘⇧A (3.6). Thiếu việc đang chạy, thời lượng |
| FR-107 | đã làm 23/11; sửa 25/11 | Hỏi Claude từ một lỗi (3.8). 25/11: Phương báo «vào claude nhưng k có câu hỏi». Jig chờ dòng *? for shortcuts*, mà Claude Code 2.1.332 có status line riêng hay auto mode thì không in dòng đó; nay nhận ra chính ô nhập ❯ giữa hai đường kẻ |
| FR-108 | chưa làm (chờ Q-D3: đặt appcast ở đâu) | Bật tự kiểm bản mới (D3) |
| FR-109 | đã làm 23/11, chưa phát hành | Thêm 20/11 theo persona: Setup hỏi vai, chỉ bật Công cụ của vai |
| FR-110 | đã làm 23/11, chưa phát hành | Thêm 20/11 theo persona: màn rỗng và màn lỗi có hành động ở mọi Công cụ |
| FR-111 | đã làm 23/11, chưa phát hành | Thêm 20/11 từ feedback P-DEV: xem vì sao build đỏ ngay trong Jig |
| FR-120 | đã làm 23/11, chưa phát hành | Thêm 23/11: yêu cầu áp dụng PROD có cấu trúc, gửi qua chat |
| FR-123 | đã làm 23/11, chưa phát hành (nhóm ⛔ và khoá theo vai làm tối 23/11, §3c) | Thêm 23/11 theo Phương: dán cả cụm JSON hoặc KEY=value vào Fill secrets, có xem trước, không hiện value |
| FR-122 | đã làm 23/11, chưa phát hành (skill Jenkins thật chưa đo) | Thêm 23/11 theo Phương: Jenkins và Argo PROD ở địa chỉ riêng, mỗi env khai cụm, token không đi chéo cụm |
| FR-125 | đã làm 25/11 (Jig 1.16.0) | Thêm 25/11 theo Phương: người dùng tự cấu hình giao diện ở Setup › Appearance |
| FR-126 | đã làm 25/11 (Jig 1.17.0) | Thêm 25/11 theo Phương: tách Git, Argo, Jenkins thành từng tab riêng |
| FR-127 | đã làm 25/11 (Jig 1.17.0; Sync một app; phần sau ở lộ trình) | Thêm 25/11 theo Phương: Argo sẽ có nhiều tính năng hơn, đầu tiên là Sync |
| FR-128 | đề xuất, chờ Phương chốt năm câu | Thêm 25/11 theo Phương: animation tối ưu trải nghiệm. Nghiên cứu: `../nghien-cuu-animation-2026-11-25.md` |
| FR-121 | đã làm 23/11, chưa phát hành | Thêm 23/11 theo Phương: Select all có chốt an toàn (không PROD, chỉ mục duyệt được, tối đa 20) |

### 1b. FR theo persona (thêm 20/11)
Mã persona ở `../personas-jig-2026-11-20.md`. Cột «Chặn ngày đầu» đánh dấu FR mà thiếu nó thì người mới bỏ app trước khi thấy giá trị. Những FR này nên làm trước.

| FR | P-OPS | P-DEV | P-LEAD | Chặn ngày đầu |
|---|---|---|---|---|
| FR-96 Setup theo bước | | ✓ | ✓ | **có** |
| FR-109 Chọn vai | | ✓ | ✓ | **có** |
| FR-110 Màn rỗng có hành động | ✓ | ✓ | ✓ | có |
| FR-104 Chấm trạng thái kết nối | ✓ | ✓ | ✓ | có |
| FR-101 Thanh env, PROD đỏ, chỉ đọc mặc định | ✓ | ✓ | ✓ | |
| FR-102 Touch ID | ✓ | | ✓ | |
| FR-103 Ma trận kiểm env | ✓ | ✓ | | |
| FR-105 Nút ghi rõ hành động và đích | ✓ | ✓ | ✓ | |
| FR-106 Bảng hoạt động | ✓ | ✓ | ✓ | |
| FR-107 Hỏi Claude từ một lỗi | ✓ | ✓ | | |
| FR-97, FR-98, FR-99 `jig check`, bỏ qua có lý do, bình luận MR | ✓ | ✓ | | |
| FR-100 Token trong Keychain | ✓ | ✓ | ✓ | |
| FR-108 Tự kiểm bản mới | ✓ | ✓ | ✓ | |

Chặn ngày đầu nhưng không phải FR: **Q-C2** (notarize, nếu không macOS chặn ngay lúc mở) và **Q-D1** (python3). Với persona mới, hai câu này nặng hơn mọi FR ở trên.

## 2. Mục đã có trong PRD hoặc đã làm

| Mục đề xuất | Đã có ở | Hiện trạng ở 1.14.4 |
|---|---|---|
| A1 gom địa chỉ máy chủ viết cứng | FR-42 | chưa làm |
| A2 dồn luật riêng của CFM vào cấu hình | FR-44 | chưa làm |
| F1 cấu hình tổ chức dùng chung | FR-43 | chưa làm |
| B5 so env giữa các môi trường | FR-54 | đã làm, rộng hơn: AC-104, AC-111; 1.14.4 so được cả secret dạng chuỗi |
| E4 gợi ý thêm key còn thiếu vào AWS SM | FR-54 | đã làm: AC-111, nút *Add missing fields* |
| E3 danh sách kiểm trước release trên một trang | FR-52 Bảng Release | tạm dừng theo tab Argo (9/11) |
| 3.2 màn *Tổng quan* đầu tiên: việc cần xử lý hôm nay | FR-50 Waiting on me | đã làm 23/11, chưa phát hành |
| 3.6 thông báo hệ thống khi build chạy lâu xong | FR-51 | một phần: AC-98 báo khi build vừa trigger chạy xong |
| 3.6 lỗi viết cho người đọc | FR-36 | đã làm: AC-89 |
| 3.5 xem trước thay đổi trước khi ghi | FR-53 | đã làm phần commit 23/11, chưa có dòng secret |
| 3.5 hoàn tác secret | — | đã có: mỗi lần ghi giữ bản `aws_secrets_<env>.truoc-*.json` |
| C5 nhật ký thao tác chỉ ghi nối tiếp | FR-38 | đã làm: AC-90 (`cau/activity.py:40`). Chưa có màn xem, xem FR-106 |
| C6 che value secret | — | đã làm và chặt hơn đề xuất: Compare không bao giờ gửi value ra trang; ô value ở Fill và Push là `password`, có nút *Show* |
| 3.7 bảng phím tắt | FR-60 | chưa làm |
| 3.9 điều hướng bằng bàn phím cho Setup và trang API | FR-58 | chưa làm |
| 3.9 chế độ tối | FR-61 | đã có: `ui/token.css` khai cả hai theme. Đề xuất ghi «chưa rõ» là đọc thiếu |
| 3.5 PROD phải gõ lại tên env | FR-59, AC-101 | Công cụ API đã bắt gõ tên env cao. FR-59 (màu env cao trong hộp xác nhận) chưa làm |
| D5 bản Linux/Windows | lộ trình, backlog 17/11 | giữ ở backlog |
| Tích hợp Claude trong SSH (2.1) | FR-79, FR-86 | đã làm: AC-119, AC-182 |

## 3. FR mới

#### FR-96: Setup theo bước, bước nào cũng kiểm ngay
Nguồn: 3.4, A3. Trang Setup hiện có khoảng 55 nhãn trên một trang.
- **Cho** máy chưa có Hồ sơ tổ chức, **khi** mở Jig lần đầu, **thì** Setup hiện 4 bước theo thứ tự: địa chỉ hệ thống (Jenkins, GitLab, Argo, AWS) → đăng nhập từng dịch vụ → chọn repo của Project → chạy Compare with code lần đầu.
- **Cho** một bước, **khi** bấm *Next*, **thì** Jig gọi thật dịch vụ của bước đó và hiện ✓ hoặc ✗ kèm lý do trong ≤ 10 s. Bước ✗ vẫn bỏ qua được, nhưng ghi rõ «chưa dùng được» ở thanh trạng thái (FR-104).
- **Cho** máy đã xong Setup, **khi** mở lại, **thì** không hiện các bước nữa. Sửa từng mục vẫn ở trang Setup như hiện nay.
- Thước đo: người mới có kết quả Compare đầu tiên trong ≤ 10 phút kể từ lúc mở app, đo bằng mốc giờ trong `activity` `[ASSUMPTION]`.
- Phụ thuộc FR-42 (địa chỉ đổi được) và FR-47 (Setup chỉ báo xong khi dùng được).
- **Đã làm 23/11, chưa phát hành (cùng FR-109):** máy chưa có vai, mã xác nhận hay token thì mở Jig là sang Setup ở chế độ bước (*Set up Jig · Step n of 4*): 1 *Your role* → 2 *Addresses* (khối Organization) → 3 *Sign in* (mã xác nhận, GitLab, Jenkins, AWS; DevOps thêm Argo và công cụ trên Mac) → 4 *Project and first Compare*. Mỗi bước chỉ hiện khối của nó. *Next* gọi thật: bước 2 kiểm từng địa chỉ (chỉ đọc trang công khai, không gửi token), bước 3 gọi GitLab, Jenkins bằng token (FR-104 ghi kết quả), đọc AWS và Argo; mỗi lần gọi tối đa 10 s, kết quả ✓/✗ kèm lý do từng dịch vụ. Có ✗ thì ở lại, *Skip for now* hiện và nhận focus. Bước 4 có *Compare with code now* (chưa có tệp secret thì nói Fetch trước, không chặn) và *Open Jig*. Xong thì cờ ghi vào `vai.json` (cạnh tệp mã), lần mở sau không hiện bước. Đo: `tests/vai.py`, WebKit thật `tests/e2e_vai_wk.sh` (hai lượt: shell như máy mới, và trang Setup đi đủ 4 bước với kiểm giả). **Còn thiếu:** thước đo ≤ 10 phút chưa đo; bước 2 chưa có nhập tệp Hồ sơ tổ chức riêng (vẫn qua khối Organization); token đã dán khi lỗi chưa giữ lại (bảng 3b); mã xác nhận vẫn gõ hai lần.

#### FR-97: `jig check` chạy ngoài app, chặn được build trên Jenkins
Nguồn: B1, B6, E1. Lõi `kiem_env.py` / `doi_chieu_env.py` hiện chỉ chạy được từ trong app.
- **Cho** một repo Go của Project, **khi** chạy `jig check --env uat` trên Mac hoặc agent Jenkins (Linux), **thì** lệnh in cùng kết quả như Compare with code và thoát `0` khi không có lỗi chặn, `1` khi có, `2` khi không đo được.
- **Cho** mỗi phát hiện, **thì** có mức `chan` / `canh_bao` / `thong_tin` và mã lỗi ổn định (ví dụ `ENV-THIEU-BAT-BUOC`), giữ nguyên giữa các bản.
- **Cho** cờ `--json`, **thì** in danh sách phát hiện dạng JSON, không có value secret.
- **Cho** một stage Jenkins mẫu trong repo, **khi** build có biến bắt buộc mà env đích thiếu, **thì** stage đỏ và log có tên biến, tệp:dòng trong mã.
- Không đổi hành vi của Compare with code trong app.
- **Đã làm 23/11, chưa phát hành:** `bin/jig check --env <env> [--secrets FILE] [--ref ENV=FILE] [--service S] [--ignore FILE] [--json] [--gitlab-mr] [repo]` (gọi `jig_check.py`, chỉ cần python3 stdlib và git; không cần cầu hay app; trong gói app ở `Contents/Resources/cau/bin/jig`, `build-app.sh` chép thêm `bin/jig`, `jig_check.py`, `jig_mr.py`). Repo là gốc classforme-viper (`srcroot/`) hoặc repo tách của một service (mang `shared/` riêng; tên service lấy từ `--service`, `JIG_SERVICE`, remote origin hay tên thư mục), mã được đặt lại theo đúng khuôn của Compare with code. Tệp secret mặc định `JIG_SECRETS`, `./aws_secrets_<env>.json`, rồi `$DEVOPS_TOOL_HOME/resources/classforme/<env>/`; env tham chiếu tự tìm cạnh tệp đó như app; luật bỏ qua FR-98 đọc từ `.jig/ignore.json` (đã bỏ qua thì không chặn, hiện `ENV-DA-BO-QUA` kèm lý do). Lõi dùng chung: `doi_chieu_env.py` giờ gọi `jig_check.scan_sources()`, `compare()`, `layout_path()`; `cau/matrix.apply_ignore` gọi `jig_check.apply_rules()`; kết quả so trước và sau khi tách giống hệt trên repo mẫu. Thoát 0 / 1 (có mức `chan`) / 2 (không đo được: thiếu tệp secret, repo, không nhận ra service, tệp hỏng, mã không đọc biến nào). Mỗi dòng log: `BLOCK <mã> <service> <biến> — <nhãn> · <tệp:dòng>`; `--json` là `{so, thoat, phat_hien: [{ma, muc, service, bien, nhom, chu, chi_tiet, vi_tri}]}`, value luôn ẩn (`kiem_env.HIDDEN_VALUE`). Mã lỗi (bảng đủ trong docstring `jig_check.py`): mức `chan` — `ENV-THIEU-BAT-BUOC`, `ENV-GIA-TRI-SAI`, `ENV-MAC-DINH-LOCAL`, `ENV-THIEU-KEY`, `ENV-CHEO-LECH`; mức `canh_bao` — `ENV-THIEU-SO-THAM-CHIEU`, `ENV-KHONG-MAC-DINH`, `ENV-NGOAI-BAT-BUOC`, `ENV-BI-MAT-RONG`, `ENV-NHAM-MOI-TRUONG`, `ENV-CO-DIEU-KIEN`, `ENV-CHEO-CAN-XEM`; mức `thong_tin` — `ENV-MAC-DINH`, `ENV-NGUON-NGOAI`, `ENV-THUA`, `ENV-KHONG-CO-MA`, `ENV-DA-BO-QUA`. Mức theo đúng nhóm *Must fix* / *Review* / *Info* của Compare with code (nên `ENV-THIEU-SO-THAM-CHIEU` là cảnh báo, dù `kiem_env.py` chạy tay coi là lỗi). Stage Jenkins mẫu: `docs/jenkins/jig-check.groovy` (tệp secret là credential *Secret file*, rc 1 hay 2 thì `error()`, stage đỏ). Đo: `tests/jig_check.py` (cạnh `make check`): chạy `doi_chieu_env.py` thật với skill jenkins giả trên repo mẫu và so `dich`, `vang_key`, `kiem_cheo` với `jig check`; dò value giả không lọt ra log, JSON. **Còn thiếu:** chưa chạy trên agent Jenkins thật, chưa có credential tệp secret trên Jenkins (ai cấp, cách làm mới khi secret đổi); tệp:dòng là lần đọc đầu tiên tìm được (tối đa 3), biến ráp động (`CFM_STREAM_*` từ topology, `DB_*` của shared/db, runtime Go) có thể không có vị trí; chưa có `--service` cho nhiều repo tách một lúc; mã lỗi chưa có trang giải thích riêng; luật viết cứng của `kiem_env.py` chưa sang tệp luật (FR-98).

#### FR-98: Bỏ qua có lý do, ghi trong repo
Nguồn: B3, 3.3.
- **Cho** một phát hiện trong Compare with code, **khi** bấm *Ignore with reason* và gõ lý do, **thì** một dòng `{biến, service, env, lý do, người, ngày}` được ghi vào tệp luật của repo `[ASSUMPTION: .jig/luat.json, không phải jig.yaml, vì Jig không có trình đọc YAML]`.
- **Cho** phát hiện đã bỏ qua, **khi** so lại, **thì** nó hiện ở nhóm «đã bỏ qua» kèm lý do, không tính vào mức chặn của FR-97.
- **Cho** luật viết cứng hiện có (ví dụ `IDN_OTP_HMAC_KEY ≥ 32 byte`), **thì** chuyển sang tệp này. Liên quan FR-44.
- **Đã làm 23/11, chưa phát hành:** nút *Ignore on <ENV> only…* (theo bảng 3b) cạnh từng biến ở nhóm *Must fix*, *Review* của Compare with code và ở chi tiết ô của ma trận (FR-103). Bấm là ô hỏi lý do tại chỗ (*Why can X be ignored for svc on ENV?*, ≥ 3 ký tự, Esc thôi), ghi `{bien, service, env, ly_do, nguoi, ngay}` vào `.jig/ignore.json` của repo devops (tên theo bảng 3b) (`DEVOPS_TOOL_HOME`, nơi đã có tệp secret của Project; bỏ qua lại cùng biến thì thay dòng cũ), nhật ký thao tác ghi *ignore*. Kết quả so trả về đã rút biến đó sang nhóm *Ignored · n* kèm lý do, người, ngày; không tính vào số phải sửa và ô ❌ của ma trận, ô ghi *· n ignored* và vẫn bấm được để xem lý do; luật chỉ áp cho đúng env; Fill secrets vẫn đọc kết quả gốc. Đo: `tests/ma_tran.py` (9 kiểm FR-98), WebKit thật trong `tests/e2e_mt_wk.sh`. **Còn thiếu:** chưa chuyển luật viết cứng của `kiem_env.py` sang tệp này; chưa có *Stop ignoring*; người là tài khoản Mac (`getpass`), chưa phải tên GitLab; FR-97 chưa có nên «không tính vào mức chặn» mới áp ở trong app. Tệp ghi trên Mac, người dùng tự commit để chia sẻ.

#### FR-99: Bình luận trên MR khi bản thêm biến mà env chưa có
Nguồn: E2, B7.
- **Cho** một MR trên GitLab mà mã thêm một lần đọc env mới, **khi** stage của FR-97 chạy cho MR đó, **thì** MR có đúng một bình luận liệt kê biến mới và các env chưa có biến đó. Bình luận cũ được sửa lại, không thêm bình luận mới.
- Không có value trong bình luận.
- Phụ thuộc FR-97.
- **Đã làm 23/11, chưa phát hành:** cờ `--gitlab-mr` của `jig check` (`jig_mr.py`). Biến mới = biến mã ở HEAD đọc mà mã ở nhánh đích không đọc (quét cả hai bằng cùng lõi; nhánh đích lấy bằng `git merge-base` + `git archive`, không đổi nhánh làm việc). Env chưa có = env đang kiểm và các env tham chiếu mà tệp secret không đặt (thiếu hoặc rỗng). Bình luận là bảng *Service · Variable · Missing in · Default in code*, có dấu ẩn `<!-- jig-check:new-env-variables -->`; lần sau tìm dấu đó (đọc mọi trang notes) thì PUT sửa, không POST; nội dung không đổi thì không gọi; hết biến thiếu thì sửa thành «No new env variables are missing»; chưa có bình luận và không có gì để báo thì không viết. Đọc biến: MR `gitlabMergeRequestIid` / `CI_MERGE_REQUEST_IID` / `JIG_MR_IID`; project `gitlabMergeRequestTargetProjectId` / `CI_MERGE_REQUEST_PROJECT_ID` / `CI_PROJECT_ID` / `JIG_GITLAB_PROJECT`; API `JIG_GITLAB_URL` / `CI_API_V4_URL` / `GITLAB_URL` (chỉ https, trừ loopback); token `JIG_GITLAB_TOKEN` / `GITLAB_TOKEN` / `GITLAB_API_TOKEN` (header `PRIVATE-TOKEN`, không in); đích `--base` / `CI_MERGE_REQUEST_DIFF_BASE_SHA` / `gitlabTargetBranch` / `CI_MERGE_REQUEST_TARGET_BRANCH_NAME`. Không viết được bình luận thì báo lý do ở stderr và thoát 2 nếu kiểm không có lỗi chặn (có thì vẫn 1). Không có value trong bình luận. Đo: `tests/jig_check.py` với GitLab giả (`http.server` trên 127.0.0.1) đếm POST/PUT: lần đầu 1 POST; chạy lại 0 lời gọi ghi; thêm biến thì 1 PUT, vẫn một bình luận, bình luận của người khác không bị đụng; thiếu token thì không gọi. **Còn thiếu:** chưa thử với GitLab thật và Jenkins GitLab plugin thật (tên biến theo tài liệu plugin, chưa đối chiếu trên job CFM); chưa có token bot GitLab cho Jenkins; agent phải `git fetch` nhánh đích trước (stage mẫu có dòng này), không có thì báo không đo được; biến chỉ đổi chỗ đọc (đã có ở nhánh đích) không tính là mới; chưa hiện trên bình luận các lỗi chặn khác của FR-97.

#### FR-100: Token nằm trong Keychain
Nguồn: C1. Token đang là tệp mode 600 trong `~/.config/fa-cau`, ví dụ `argo-nonprod.token`. Danh sách đủ các tệp cần đếm lại khi làm.
- **Cho** máy đang có token dạng tệp, **khi** mở bản có FR này, **thì** Jig chuyển token vào Keychain (dịch vụ `vn.classforme.jig`) rồi xoá tệp. Không có token nào nằm lại trong `~/.config/fa-cau`, `~/Library/Application Support/Jig`.
- **Cho** Keychain từ chối (người dùng bấm *Deny*), **thì** Jig nói rõ token không lưu được, không âm thầm ghi ra tệp.
- Test không được đọc Keychain thật. Dùng Keychain tạm (`security create-keychain`) trong e2e.
- **Đã làm 23/11, chưa phát hành:** module mới `keychain.py` bọc `/usr/bin/security` (dịch vụ `vn.classforme.jig`, tên mục trùng tên biến skill đọc). Token chuyển: `GITLAB_PAT`, `JENKINS_NONPROD_TOKEN`, `JENKINS_PROD_TOKEN` (FR-122) từ dòng `devops.env` (`~/Library/Application Support/Jig/devops/` hoặc `~/Documents/devops-tool-skill/`), `ARGO_NONPROD_TOKEN` từ `~/.config/fa-cau/argo-nonprod.token` (và tệp ghi dở `.tmp`, `.token.tmp`). Chỗ đọc/ghi đã đổi: `cai_dat.has_token`, `save_token` (Setup › Save token), `migrate_tokens` (cầu chạy một lần lúc khởi động, `cau/main.py`), `argo_sso.save` (đăng nhập SSO và dán token ở `cau/setup.setup_argo`, gồm token app Mac gửi), `argo_token.read_token` (status, `chay`, `doi-chieu`, `app-ds`: Keychain trước, tệp cũ chỉ còn khi chưa chuyển được), `cau/argo.run_argo_login` (argo_login.cjs vẫn ghi tệp 600, cầu chuyển ngay vào Keychain; Keychain từ chối thì xoá tệp vừa ghi và nói *Argo token not saved*). Tiến trình con (jenkins_cfm, argo_token, doi_chieu_env) nhận token qua biến như trước: `to_chuc.export_env` gọi `keychain.export_env`, biến đặt sẵn thắng; cầu không giữ token trong biến của nó. Ghi luôn đi qua `security -i` với dòng lệnh ở stdin và value hex (`-X`), không bao giờ nằm trong argv (`ps`); `security -i` không chắc trả mã lỗi khi bấm *Deny*, nên ghi xong đọc lại, không khớp là chưa lưu. Keychain từ chối: Setup nói *Token not saved: macOS Keychain refused it (Deny). Nothing was written to disk.*; lúc chuyển thì giữ nguyên tệp cũ (không mất token) và Setup hiện *Token not moved to Keychain…*, lần mở sau thử lại. Đo: `tests/keychain.py` (27 kiểm, `security` giả `tests/fake_security.py` lưu vào tệp tạm và ghi argv: chuyển 4 token rồi xoá tệp, đọc ưu tiên Keychain, Deny giữ tệp và không tạo tệp mới, xoá token, token không có trong argv); `JIG_SECURITY_BIN`, `JIG_KEYCHAIN` trỏ test Python vào binary giả, các test token cũ (`cai_dat`, `cum_prod`, `to_chuc`, `ket_noi`…) đổi sang kiểm Keychain giả. **Còn thiếu:** chưa chạy trên Mac với `/usr/bin/security` thật và keychain tạm (`security create-keychain`, `JIG_KEYCHAIN`), nên cú pháp `-i` + `-X` và câu lỗi khi bấm *Deny* thật chưa được đo; các e2e `.sh` chạy cầu trên Mac chưa đặt `JIG_SECURITY_BIN`, nên sẽ đọc Keychain thật của người chạy; chưa có nút xoá token trong Setup (hàm `keychain.delete` đã có); khoá app `cau-app.khoa` và `api.json` (biến Postman, có thể có mật khẩu) vẫn là tệp trong `~/.config/fa-cau`, không thuộc danh sách token của FR này; skill tự ghi token vào `devops.env` thì lần mở sau mới được chuyển.

#### FR-101: Thanh env dùng chung, PROD luôn đỏ
Nguồn: 3.1, C3. Mỗi Công cụ hiện tự chọn env.
- **Cho** mọi Công cụ có chọn env (Secrets, API, Compare with code), **khi** đổi env ở thanh trên cùng, **thì** mọi Công cụ theo env đó. Công cụ đang chạy việc thì từ chối đổi, như đổi Project (AC-71).
- **Cho** env là PROD, **thì** thanh và viền cửa sổ đỏ, có dòng *You are working on PRODUCTION*. Màu từng env lấy từ token, không viết mã màu.
- **Cho** đổi sang PROD, **thì** phải xác nhận (FR-102). **Cho** ô *Return to the lowest env after 15 min idle on PROD* được tick (tuỳ chọn trong Setup, tắt sẵn cho vai *DevOps*; sửa 23/11 theo feedback #18), **khi** 15 phút không thao tác ở PROD, **thì** Jig tự về env thấp nhất của Project. Vai *Developer* và *Release approver* không ghi được PROD nên ô này chỉ đổi env đang xem.
- **Quyết định 23/11 (Phương):** «ở Prod sẽ phải login session khác nên việc apply production sẽ do tôi quyết định». Thay cho dòng «mọi Đường ghi ở PROD phải bật riêng trong Setup» của bản 20/11:
  - **Cho** vai *Developer* hay *Release approver*, **thì** không có Đường ghi nào ở PROD trong Jig, cũng không có công tắc nào để bật. Họ đọc được PROD; nút ghi bị khoá kèm câu *Production is applied by Phuong (DevOps) with a separate PROD sign-in* và nút *Copy request for Phuong*. Mục PROD trong Waiting on me hiện để biết, không chọn vào lô được, không tính vào số trên Dock.
  - **Cho** vai *DevOps*, **khi** một Đường ghi nhắm PROD, **thì** Jig đòi **phiên đăng nhập PROD riêng** (AWS SSO role của prod; Jenkins và Argo prod khi có). Jig không bao giờ dùng lại phiên hay token nonprod cho PROD. Nút *Sign in to PROD…* nằm ngay trong hộp ghi; đăng nhập xong vẫn ở lại hộp, focus vào ô gõ *PROD*.
  - **Cho** phiên PROD, **thì** có hạn theo permission set của AWS IAM Identity Center (mặc định 1 giờ, đặt được 1–12 giờ; nguồn ở `../nghien-cuu-persona-tiep-can-2026-11-20.md` §6). Hết hạn hoặc thoát app là phải đăng nhập lại. Setup và *Connections* (FR-104) ghi *Signed in to PROD until HH:MM* kèm *Sign out of PROD*.
  - **Cho** phiên PROD đang mở, **thì** thanh trên có chip *PROD session · n min left*. **Khi** còn ≤ 10 phút, **thì** chip vàng kèm *renew*, bấm là đăng nhập lại. **Khi** hết hạn, **thì** mọi nút ghi PROD khoá ngay, chữ đang gõ trong hộp được giữ, hộp nói *PROD session ended. Sign in again to continue.*
  - Mỗi Đường ghi ở PROD vẫn gõ tên env như cũ (FR-88). Nhật ký thao tác ghi cả lúc đăng nhập và đăng xuất phiên PROD.
- `[ASSUMPTION]` Trang Jenkins giữ cách chọn env riêng, vì một lô duyệt chạy qua nhiều env.
- **Đã làm 23/11 phần thanh env, chưa phát hành:** Secrets (Fetch, Compare with code, Fill secrets, Push to AWS) và API có một thanh *Environment* ngay dưới hàng mục, thay nút env riêng của từng tab (`lamThanhEnv` trong `cau/trang/chung.js`). Đổi ở thanh thì mọi tab theo; Công cụ khác theo khi mở (env nhớ ở `jig-env`). Đang *Find profiles*, đang *Compare with code*, đang gửi request hay chạy luồng thì từ chối đổi và nói lý do; Fill hỏi khi bỏ bản nháp, bấm Cancel thì không tab nào đổi. PROD: thanh đỏ, *You are working on PRODUCTION*, viền cả cửa sổ đỏ (token `--nang`). API không có PROD thì ghi *No PROD here. Showing UAT.* Jenkins giữ cách chọn riêng. Test: `tests/env_chung.test.cjs`, WebKit thật `tests/e2e_env_wk.sh`. **Còn thiếu:** xác nhận khi đổi sang PROD (FR-102), tự về env thấp sau 15 phút, toàn bộ phiên đăng nhập PROD riêng và khoá ghi PROD theo vai (chờ FR-109), dòng *PROD session* trong Connections; Compare environments vẫn chọn hai env riêng (so hai env nên không theo thanh).
- **Đã làm 23/11 tối (phiên PROD), chưa phát hành:** `cau/prod_session.py`: phiên PROD chỉ nằm trong bộ nhớ cầu (thoát app là mất, token Argo PROD cũng chỉ ở bộ nhớ). *Sign in to PROD…* = `aws sso login` với profile prod (tên có `prod` đứng riêng) → `sts get-caller-identity` → hạn đọc từ `configure export-credentials` (tối đa 12 giờ, không đọc được thì 1 giờ) → kiểm Jenkins PROD khi có token → Argo PROD khi có địa chỉ riêng. Route `GET /phien-prod`, `POST /phien-prod/dang-nhap`, `/dang-xuat`, `/ve-thap`; Activity ghi `prod-sign-in`, `prod-sign-out` (cả lần hết hạn). Chốt `role.prod_gate` ở cầu (server.py cạnh `refuse_prod`, `answer_build`, kế hoạch `/chay`, `/sm/day`) trả `can_phien_prod` với *Production needs its own sign-in. Use Sign in to PROD…* / *PROD session ended. Sign in again to continue.* Giao diện: chip *PROD session · n min left* (≤ 10 phút vàng kèm *renew*), nút ghi PROD khoá khi không có phiên và giữ chữ đang gõ, *Sign in to PROD…* ngay trong hộp, thẻ *Production* ở Setup, dòng PROD session ở Connections, ba lệnh trong Bảng lệnh, tự về env thấp sau 15 phút. Đo: `tests/prod_session.py` (30), `tests/phien_prod.test.cjs` (9). Còn thiếu: đo AWS SSO thật trên Mac, ⌘⌥R, e2e WebKit; `[ASSUMPTION]` ô *Return to the lowest env* bật sẵn cho dev/lead.

#### FR-102: Touch ID thay mã xác nhận, mã làm dự phòng
Nguồn: C4, 2.2 #4. App đã dùng LocalAuthentication cho *Forgot the code*.
- **Cho** Mac có Touch ID, **khi** một Đường ghi cần mã xác nhận, **thì** hộp hỏi Touch ID trước. Bấm *Use code* thì về ô gõ mã như hiện nay.
- **Cho** Mac không có Touch ID hoặc Touch ID lỗi, **thì** hỏi mã như hiện nay, không chặn thao tác.
- Trang web trong app không tự gọi được Touch ID. Chỉ app gửi được kết quả, như cơ chế *Forgot the code*.
- **Đã làm 23/11, chưa phát hành (theo bảng 3b: hỏi khi bấm nút chính, không phải bước riêng; nhớ theo FR-88):** app có handler `touchId` (`TouchIdNhan`, `WKScriptMessageHandlerWithReply`, chỉ nhận khung cùng origin của cầu): `{hoi:'co'}` trả Mac có Touch ID dùng được không; `{hoi:'xac-nhan'}` hỏi **chỉ sinh trắc** (`deviceOwnerAuthenticationWithBiometrics`, không lui về mật khẩu máy), qua thì gọi `POST /ma/touch-id` kèm khoá `X-Jig-App` chỉ app đọc, cầu (`codes.touch_id`) nhớ mã như một lần gõ đúng: 4 giờ, đang nhớ không gia hạn, chưa đặt mã hay đang khoá vì gõ sai thì từ chối, khoá sai thì từ chối và ghi nhật ký. Trang (`chung.js`): Mac có Touch ID thì mọi ô mã (`input[data-ma]`) ghi *Empty: use Touch ID*, nút chính bấm được khi ô trống; bấm nút chính (`j-nut--chinh`, `j-nut--nguy`) hay gửi form với ô mã trống thì hỏi Touch ID trước, qua thì chạy tiếp đúng thao tác đó với mã rỗng; huỷ hay lỗi thì không gửi, câu *Touch ID was cancelled. Type the code instead.*, con trỏ vào ô mã. Đã gõ mã thì không hỏi Touch ID; ô gõ tên env (*PROD*) vẫn đòi mỗi lần. Đo: `tests/touch_id.py` (9), `tests/touch_id.test.cjs` (4), WebKit thật `tests/e2e_tid_wk.sh` (3, Touch ID giả qua `window.touchIdGia`), `swiftc -typecheck` của `app/main.swift`. **Còn thiếu:** Touch ID thật cần ngón tay nên chưa kiểm trên app đã dựng (cần kiểm tay); câu hỏi của macOS ghi *confirm: <nhãn nút>*, chưa ghi đủ env và số mục.

#### FR-103: Ma trận kiểm env
Nguồn: 3.3.
- **Vị trí (chốt 20/11):** ma trận là tab **Overview** đứng đầu Công cụ Secrets. Nó **không thay** các tab đang có: *Fetch*, *Compare with code* (chọn *main* hoặc *Latest build of the environment*, FR-92), *Compare environments* (AC-104, AC-111), *Fill secrets*, *Push to AWS*, *Secret files*. Mỗi ô lỗi có *Open in Fill secrets* dẫn sang đúng env và đúng field. Luồng ghi vẫn là Fill → *Save to file* → *Push to AWS*.
- **Cho** Project có kết quả Compare with code của nhiều env, **khi** mở màn *Config matrix*, **thì** thấy bảng hàng là service, cột là env. Mỗi ô có ✓ / ⚠ n / ❌ n kèm chữ (không chỉ màu); ô chưa so thì «—» kèm ngày so gần nhất.
- **Cho** bấm một ô ❌, **thì** dưới bảng hiện từng phát hiện, mỗi phát hiện trả lời ba câu: cái gì sai; vì sao (tệp:dòng trong mã, cờ liên quan); sửa thế nào (nút *Add to AWS SM…* dùng lại AC-111, *Open code*, *Ignore with reason* của FR-98).
- **Cho** *Errors only*, **thì** ẩn hàng toàn ✓.
- Không gửi value ra trang.
- **Đã làm 23/11, chưa phát hành:** tab *Overview* đứng đầu Secrets và là tab mở sẵn lần đầu, tiêu đề *Config matrix*. Cầu gom kết quả Compare with code mới nhất của từng env (`GET /sm/ma-tran`, `cau/matrix.py`; build hay main, cái nào so sau), chỉ tên biến và nhóm. Ô: *✓ OK*, *⚠ n*, *❌ n · ⚠ n*, *—* khi env chưa so (đầu cột ghi ngày so hay *not compared*); aria-label ghi đủ *order-svc on UAT: 1 to fix, 1 to review*. Bấm ô có chuyện: dưới bảng hiện từng phát hiện (*fix*/*review*, nhóm, tên biến), mỗi biến có *Open in Fill secrets* đổi env bằng thanh env chung, mở Fill secrets, mở thẻ service và đặt con trỏ vào đúng ô; cuối có *Open in Compare with code*. *Errors only* ẩn hàng toàn ✓. Đo: `tests/ma_tran.py` (9), WebKit thật `tests/e2e_mt_wk.sh` (ảnh hai theme). **Còn thiếu:** câu «vì sao» chưa có tệp:dòng trong mã (kết quả so hiện không giữ vị trí); chưa có *Add to AWS SM…*, *Open code*; *Ignore with reason* chờ FR-98; ô chưa ghi *requested REQ-nnnn* (FR-120).
- **Generate, đã làm 23/11 theo yêu cầu của Phương («thêm tool để generate các secret key khi đang điền secret»), chưa phát hành:** mỗi ô field của *Fill secrets* (cả field mới thêm) có *Generate*: menu *32 random bytes · base64* (44 ký tự), *32 random bytes · hex*, *64 random bytes · base64*, *UUID* (v4), *Password · 24 characters* (không nháy, không cách). Sinh trên Mac bằng `crypto.getRandomValues`, điền vào ô như khi gõ (Save to file đếm là đã sửa, field bí mật vẫn che), không qua cầu; câu *Generated a value for X on this Mac. It is saved only when you click Save to file.* ở đầu tab. ↑/↓ trong menu, Esc đóng và trả con trỏ về nút. Đo: WebKit thật `tests/e2e_sinh_wk.sh` (độ dài, định dạng, 32 byte thật, hai lần khác nhau). **Còn thiếu:** chưa gợi ý kiểu theo luật trong mã (ví dụ ≥ 32 bytes); chưa có ở *Set value and push* của Compare environments (đường đó chưa có).

#### FR-120: Yêu cầu áp dụng PROD có cấu trúc
Thêm 23/11 sau quyết định PROD do Phương áp dụng (FR-101). Mẫu trường lấy theo Teleport Access Request, Octopus Manual Intervention, Infisical Change Policy (`../nghien-cuu-persona-tiep-can-2026-11-20.md` §6). Jig không có máy chủ, nên yêu cầu đi qua chat.
- Với yêu cầu về một key, dòng *Keys* ghi kèm **luật giá trị** lấy từ mã (ví dụ *at least 32 bytes, pii.go:44*) và *generate a new one, never copied from another env*, để Phương khỏi hỏi lại (P-DEV vòng 4). Mỗi việc giữ **một** mã REQ dù mở hộp nhiều lần. **Chép chưa phải là gửi** (P-LEAD vòng 5): sau khi chép, dòng ghi *copied REQ-nnnn, not sent yet* kèm nút *I sent it*; chỉ khi bấm nút đó mới ghi *request sent REQ-nnnn · waiting for Phuong*. Gợi ý trong ô *Why* nói về đúng service và env đang xin; khối Markdown bỏ dòng *Keys* khi không có key nào.
- **Cho** vai *Developer* hay *Release approver*, **khi** bấm *Copy request for Phuong* (ô PROD ở Secrets, mục PROD ở Waiting on me, lô có PROD), **thì** mở hộp có: mã `REQ-nnnn`, việc cần làm, service và env, danh sách key **chỉ có tên** kèm *add/change*, bằng chứng điền sẵn (MR, file:dòng, tình trạng ở UAT, kết quả gate), *Why* bắt buộc, *Wanted by*.
- **Khi** chưa ghi *Why*, **thì** không chép được và hộp nói vì sao.
- **Khi** bấm *Copy request (Markdown)*, **thì** clipboard có một khối Markdown đủ các trường trên, không có value nào; Activity ghi một dòng; ô tương ứng trên ma trận ghi *requested REQ-nnnn* để người khác khỏi xin trùng.
- Câu cuối của khối: *Reply with REQ-nnnn Done / Abort + note.* Jig không theo dõi trạng thái yêu cầu (không có máy chủ); khi Phương áp dụng xong, ô tự xanh sau lần so kế tiếp.
- **Đã làm 23/11, chưa phát hành (cùng phần khoá PROD theo vai của FR-101):** `cau/request.py` (`GET/POST /yeu-cau`, `/yeu-cau/danh-dau`), hộp dùng chung `hoiYeuCau` ở `cau/trang/chung.js`. `[ASSUMPTION]` Nhãn là *Copy request for DevOps* (theo bảng 3b) thay *for Phuong*, để không ghim tên người vào app. Developer và Release approver: ô PROD của ma trận chỉ có câu khoá và *Copy request for DevOps* (không *Open in Fill secrets*, không *Ignore*); build PROD ở Jenkins có Approve, Reject khoá kèm câu, không tick vào lô, có *Copy request for DevOps*; Fill, Push ở PROD có dải khoá và nút ghi khoá; cầu từ chối mọi Đường ghi nhắm PROD (`role.refuse_prod`: Fetch plan, Push, Save, Add missing, Trigger, API). Hộp: *Request for DevOps · REQ-nnnn* (mỗi việc một mã), What, Service and env, Keys chỉ tên kèm add/change và *generate a new one, never copied from another env*, Evidence điền sẵn (lần so, tình trạng ở UAT; build: URL, gate, người chạy), *Why* bắt buộc (gợi ý theo service và env), *Wanted by*. *Copy request (Markdown)* chép khối không value, kết bằng câu *Reply with…*; dòng ghi *copied REQ-n, not sent yet* và nút *I sent it* (nhận focus) → *request sent REQ-n · waiting for DevOps*; Activity ghi cả hai; ô ma trận ghi *requested REQ-n*. Esc đóng, focus về nút đã mở, Tab vòng trong hộp. Đo: `tests/vai.py` (9 kiểm FR-120), WebKit thật `tests/e2e_yc_wk.sh`. **Còn thiếu:** luật giá trị lấy từ mã (*at least 32 bytes, pii.go:44*) chưa có vì kết quả so chưa giữ luật và vị trí; bằng chứng chưa có MR, file:dòng; Waiting on me chưa có; API chưa có nút yêu cầu (cầu vẫn từ chối PROD); phiên đăng nhập PROD riêng của DevOps chưa làm.

#### FR-121: Select all trong các danh sách chọn nhiều, có chốt an toàn
Thêm 23/11 theo yêu cầu của Phương: «đang chưa có nút select all cho các màn có multi select». Thay quyết định «không có nút chọn tất cả» ở FR-31, FR-32 (PRD gốc), FR-37 (`prd-jig-bao-dung`) và §5 của `prd-jig-ban-phim-cong-cu`. Lý do cũ, ghi ở memlog 6/11: «skill đòi người dùng chỉ định từng build của người khác». Lý do đó vẫn được giữ: hộp xác nhận liệt kê từng mục trước khi gửi. `[ASSUMPTION]` Cần đối chiếu với skill Jenkins rằng danh sách trong hộp là đủ để coi là «chỉ định từng build».
- **Cho** danh sách Waiting on me (và Status, Merge requests trong app thật), **thì** đầu danh sách có ô *Select all you can approve (n)*. Ô có ba trạng thái: chưa chọn, chọn một phần, chọn hết. Bấm khi đang chọn một phần thì chọn hết; bấm lần nữa thì bỏ hết.
- **Cho** *Select all*, **thì** chỉ chọn những mục người dùng duyệt được: không gồm mục Jenkins không cho duyệt (FR-50), không gồm mục đã xong, **không gồm mục PROD** (PROD luôn chọn từng cái, FR-101), **không gồm build mà env đích đang thiếu secret nó đọc** (FR-53; thêm 23/11 sau khi P-LEAD duyệt nhầm qua Select all ở vòng 5), tối đa 20 mục (giới hạn của FR-31). Dòng đầu nói rõ điều đó.
- **Cho** focus đang ở trong danh sách (không phải trong ô nhập chữ), **khi** bấm ⌘A, **thì** chọn hoặc bỏ chọn như ô *Select all*; Bảng lệnh có *Select all you can approve*.
- **Cho** lô đã chọn, **khi** bấm *Approve*, **thì** hộp xác nhận liệt kê từng mục (repo, tag hoặc MR, env, số commit) và vẫn đòi xác nhận như duyệt lẻ. Mục người dùng tự tick mà env đích thiếu secret thì dòng của nó ghi *❌ secret missing on <env>*, và hộp có cảnh báo chung: duyệt lô không được nói khác với duyệt lẻ. Kết quả MR ghi *Approved (2 of 2), not merged*. *Reject* hàng loạt vẫn không có.
- **Cho** danh sách *Secret files*, **thì** cũng có *Select all*; *Compare selected files* nói rõ cần đúng hai tệp.
- **Đã làm 23/11, chưa phát hành:** trang Jenkins chưa có màn Waiting on me (FR-50 chưa làm), nên *Select all you can approve (n)* đặt ở hai danh sách đang có: *Builds awaiting approval* (mục Status) và *Open merge requests*. Ô ba trạng thái (aria-checked *mixed*), một phần thì chọn hết, hết thì bỏ hết. Build: chỉ build có gate qua, không PROD (PROD vẫn tick tay được), tối đa 20; MR: không nháp, chưa duyệt, được duyệt. ⌘A khi focus ở trong danh sách (không ở ô chữ); Bảng lệnh có *Select all you can approve*. Hộp xác nhận lô liệt kê từng build một dòng (repo #số · tag · env · người chạy), vẫn đòi mã; kết quả MR ghi *Approved (n of m), not merged.* *Secret files* có ô Select all ở đầu bảng, *Compare selected files* ghi *Compare needs exactly two files (n selected).* Đo: `tests/chon_het.test.cjs` (6), WebKit thật `tests/e2e_chon_wk.sh` (⌘A phím thật, ảnh hai theme). **Còn thiếu:** chưa loại build mà env đích thiếu secret và chưa có dòng *❌ secret missing on <env>* (chờ FR-53); dòng trong hộp chưa có số commit (FR-53); chưa có Waiting on me gom mọi Project (FR-50).

#### FR-122: Jenkins và Argo của PROD ở địa chỉ riêng
Thêm 23/11 theo Phương: «Jenkins và Argo Prod đều ở 2 link khác nhau, nhưng hiện tại chỉ add được link nonprod». Hôm nay mã chỉ có một địa chỉ cho mỗi dịch vụ: `to_chuc.py:30` (`jenkins`, biến `JENKINS_NONPROD_URL`), `to_chuc.py:34` (`argo`, `ARGO_URL`/`ARGO_NONPROD_URL`); token chỉ có `JENKINS_NONPROD_TOKEN` (`cai_dat.py:31`); lời gọi viết cứng `J.Jenkins("nonprod")` (`jenkins_cfm.py:45`, `jenkins_cfm.py:180`…). Skill Jenkins đã nhận tên cụm, nên thêm cụm `"prod"` là theo đúng cách của skill.
- **Cho** Hồ sơ tổ chức (FR-42, FR-84), **thì** Jenkins và Argo có hai ô: *Nonprod* và *PROD*. GitLab và cổng AWS giữ một ô (PROD khác ở account và role, chọn lúc đăng nhập phiên PROD). Ô PROD để trống nghĩa là tổ chức dùng chung một Jenkins hay một Argo cho mọi env.
- **Cho** thứ tự lấy địa chỉ của FR-84, **thì** thêm biến `JENKINS_PROD_URL`, `ARGO_PROD_URL` (thắng giá trị ở Setup), và tệp `.jigprofile` (FR-43) mang cả hai cụm, không mang token.
- **Cho** Luật env của Project (FR-44), **thì** mỗi env khai cụm của nó (`nonprod` hay `prod`). Mặc định PROD là `prod`, các env khác là `nonprod`. Mọi lời gọi Jenkins, Argo chọn địa chỉ theo cụm của env đó; màn Builds ghi đang đọc từ cụm nào.
- **Cho** token, **thì** mỗi cụm có token riêng (`JENKINS_PROD_TOKEN`, phiên Argo PROD riêng), cất trong Keychain (FR-100). Token của cụm này **không bao giờ** được gửi tới địa chỉ của cụm kia; test gọi thử với địa chỉ chéo và đếm header `Authorization`.
- **Cho** vai *DevOps*, **thì** đăng nhập Jenkins PROD, Argo PROD và AWS prod role là **một** bước *Sign in to PROD…* của phiên PROD (FR-101); *Connections* có dòng *Jenkins PROD*, *Argo PROD*, gắn với phiên đó.
- **Cho** nút *Check* cạnh mỗi địa chỉ PROD, **thì** gọi một yêu cầu đọc nhẹ, không gửi token nonprod.
- Đóng Q10 của `prd-jig-viec-cho-release`: Argo PROD có, ở địa chỉ riêng, đăng nhập trong phiên PROD.
- **Đã làm 23/11, chưa phát hành:** `to_chuc.py` có hai ô *Jenkins PROD URL* (`JENKINS_PROD_URL`) và *Argo PROD URL* (`ARGO_PROD_URL`) ngay sau Argo trong Setup › Organization; trống sẵn, dòng ghi *Same as nonprod: <địa chỉ>*, placeholder *Empty: PROD uses the nonprod address*; cùng luật địa chỉ (chỉ https), biến môi trường thắng Setup, dòng devops.env được đọc. `cluster(env)`: PROD là `prod`, mọi env khác `nonprod`; `cluster_url(dịch vụ, cụm)`: cụm prod chưa đặt riêng thì dùng chung địa chỉ nonprod; tiến trình con xuất `JENKINS_PROD_URL`, `ARGO_PROD_URL` cho skill. *Check* ô PROD trống không gọi mạng, nói PROD dùng địa chỉ nào; có địa chỉ thì đọc nhẹ không token như ô nonprod. Token *Jenkins PROD* riêng (`JENKINS_PROD_TOKEN`, cùng khuôn token nonprod) trong khối Jenkins của Setup, *Save and test* gọi `kiem jenkins_prod`. Chốt chặn cụm `jenkins_of` ở `jenkins_cfm.py`: client skill của cụm phải trỏ đúng địa chỉ của cụm, sai thì dừng trước mọi lời gọi và Setup nói *Jig stopped before sending the PROD token…*. *Connections* có dòng *Jenkins PROD* khi đã có token PROD. Đo: `tests/cum_prod.py` (17, skill giả ghi địa chỉ và token của từng lời gọi: token PROD chỉ tới địa chỉ PROD, client trỏ nhầm thì 0 lời gọi), WebKit thật `tests/e2e_cum_wk.sh` (6, ảnh hai theme). **Còn thiếu:** chưa có lời gọi Jenkins, Argo nào chạy theo cụm của env ngoài *Check*, vì Project chưa khai env PROD có job Jenkins (`du_an.ENV_JENKINS` vẫn lấy env cao nhất cho prod); Luật env của Project chưa khai cụm từng env (đang mặc định theo tên); đăng nhập Argo PROD và phiên PROD (*Sign in to PROD…*, FR-101) chưa làm, nên chưa có dòng *Argo PROD*; token vẫn ở devops.env như token nonprod, chưa vào Keychain (FR-100); `.jigprofile` (FR-43) chưa có trong mã; chưa đếm header `Authorization` với skill Jenkins thật (test dùng skill giả).
- **Đã làm 23/11 tối (theo cụm), chưa phát hành:** mọi lời gọi Jenkins trong `jenkins_cfm.py` chốt cụm theo env hay theo URL build (`pin`, `Guarded`, `cluster_of_url`): client cụm này không gửi được URL cụm kia, token cụm kia bị bỏ khỏi biến môi trường của tiến trình. Argo theo cụm (`argo_token.scope`, `cau/argo.child_env` chỉ đưa token Argo PROD khi đang trong phiên PROD). Builds ghi *Reading from Jenkins …*. Token Jenkins PROD nằm trong Keychain (FR-100). Đo: `tests/cum_prod.py` có hai Jenkins giả trên hai cổng loopback, đếm `Authorization` theo cổng. Còn thiếu: PROD chưa là env Jenkins của Project (`du_an.KNOWN_ENVS`), tab Argo chưa đọc PROD, skill Jenkins thật chưa đo.

#### FR-123: Dán cả cụm giá trị (JSON hoặc KEY=value) vào Fill secrets
Thêm 23/11 theo Phương: «nếu tôi có 1 cụm secret ở dạng json thì có cách nào fill nhanh thay vì fill từng key không». App hiện chỉ cho điền từng ô (`cau/trang/secret.js`), nhưng backend đã nhận nhiều field một lần (`sm_save(env, replace: dict, confirm_code)` ở `cau/sm.py:586`). Vì vậy việc này chỉ là điền sẵn bản nháp, không thêm đường ghi mới.
- **Cho** tab Fill secrets, **khi** bấm *Paste JSON…*, **thì** mở hộp có: chọn service đích (mặc định là service đang có field cần điền; mỗi service là một AWS secret `classforme/<env>/<service>`), ô dán **che chữ** kèm *Show*, *Choose file…* (`.json`, `.env`), ô *Overwrite fields that already have a value* (tắt sẵn), nút *Preview*.
- **Cho** nội dung dán, **thì** nhận JSON phẳng `{"KEY": "value"}` hoặc dòng `KEY=value` (bỏ `export`, bỏ dòng `#`, bỏ nháy bao ngoài). JSON hỏng, giá trị lồng nhau, dòng không đúng dạng: báo đúng chỗ hỏng và **không điền gì**.
- **Khi** bấm *Preview*, **thì** mỗi key xếp vào một nhóm, mỗi nhóm kèm lý do:
  - *✓ fill a missing / empty field*, *✓ replace a value that is too short*;
  - *— skipped: already has a value* (trừ khi tick Overwrite);
  - *— skipped: not read by the code*;
  - *— skipped: empty value*;
  - *⛔ breaks a rule* (luật giá trị viết trong mã, FR-103).
  Cột giá trị chỉ ghi số byte, **không bao giờ hiện value**.
- **Khi** bấm *Fill N fields*, **thì** chỉ các key nhóm ✓ vào bản nháp của Fill; hộp đóng, chữ đã dán bị xoá khỏi bộ nhớ, Nhật ký thao tác chỉ ghi số field và tên service. Sau đó vẫn đi *Save to file* → *Push to AWS* như cũ (mã xác nhận, gõ tên env ở bước Push).
- **Cho** vai *Release approver*, **thì** nút bị khoá. **Cho** PROD, **thì** chỉ P-OPS trong phiên PROD (FR-101).
- **Merge, không thay cả secret (chốt 23/11 khi Phương hỏi).** Chỉ các key dán vào mới có thể đổi; mọi key khác của service giữ nguyên. Đây đúng là hành vi của `sm_save`, vốn chỉ ghi các field được gửi (`by_secret_key[k]["secret_value"][f] = v`). Hộp nói câu này ngay đầu và ở dòng tổng kết.
- **Cho** tệp trên Mac chưa fetch hôm nay, **thì** hộp ghi lúc fetch gần nhất và có *Fetch first*. Lý do: *Push to AWS* ghi secret của service từ tệp (`sm_push_plan`, `cau/sm.py:404`), nên tệp cũ có thể đưa giá trị cũ trở lại. Push đã cảnh báo và bỏ tick sẵn mục sẽ xoá hay làm rỗng field trên AWS; skill cũng tự dừng nếu value trên AWS đổi sau lần chạy thử.
- Không có chế độ «thay toàn bộ secret của service». Muốn thay hết thì người dùng phải tick *Overwrite* và chỉ thay được những key mã đọc. Câu hỏi Q-P10 nếu cần chế độ đó.
- **Đã làm 23/11 (nhánh `jig-fr123`):** hộp *Paste JSON…*, đọc JSON phẳng và dòng `KEY=value`, xem trước theo nhóm kèm số byte, *Fill N fields* vào bản nháp, nhật ký `paste-fill` chỉ có số field và tên service, dòng *Fetch first* khi tệp không sửa hôm nay. Đọc và xếp nhóm chạy trên trang, chữ dán không qua cầu. **Còn thiếu:** nhóm *⛔ breaks a rule* cho value mới dán (luật kiểu bool/duration/int nằm ở `kiem_env.py`, chưa đưa ra trang; value sai vẫn bị bắt ở lần Compare tự chạy sau *Save to file*); khoá nút cho vai *Release approver* chờ FR-109; PROD chỉ trong phiên PROD chờ FR-101. Field có value sai luật (nhãn *invalid value* từ Compare) được thay mà không cần tick *Overwrite*.
- `[ASSUMPTION]` Không cảnh báo khi value dán trùng value của env khác; muốn bắt trùng thì dùng lại phép so «same value in secret field» của AC-104 sau khi push.

#### FR-125: Người dùng tự cấu hình giao diện (Setup › Appearance)
Thêm 25/11 theo Phương: «sao tôi không thể tự cấu hình giao diện đc», rồi «làm đi, xong phát hành luôn» cho bốn mục đã đề xuất. Thay câu trả lời Q15 (theme chỉ theo macOS): theo macOS nay là mặc định.
- **Cho** Setup › Appearance (hay lệnh *Appearance* ở Bảng lệnh), **khi** đổi một mục, **thì** thấy ngay ở mọi màn và cửa sổ terminal riêng, không cần Save, không tải lại; có câu xác nhận; nhớ qua lần mở sau trên Mac này.
- **Theme:** *Same as macOS* (mặc định), *Light*, *Dark*; đổi cả thanh tiêu đề, menu và terminal.
- **Size of everything:** *Small* 90 %, *Default* 100 %, *Large* 110 %, *Extra large* 125 %, áp cho cả chữ, biểu tượng và hàng. Cửa sổ nhỏ nhất lớn theo. Sàn cỡ chữ FR-61 tính ở *Default*; *Small* là lựa chọn của người dùng.
- **Left bar:** *Icons and names* hay *Icons only* (rộng 44 px, tên vẫn đọc được bằng trình đọc màn hình và ở title); thứ tự Waiting, Jenkins, Git, Argo, Secrets, SSH, API đổi bằng nút ↑ ↓ hay kéo. Find, Setup luôn ở đáy; phím ⌘ của từng Công cụ không đổi. Công cụ vai đang ẩn vẫn xếp được, có ghi *off for your role*.
- **Vị trí (thêm 25/11 theo Phương: «thêm tính năng có thể cấu hình các vị trí của side bar»):** *Tool bar position* và *Explorer position*, mỗi thanh *Left* hay *Right*; bốn cách đặt, đổi là thấy ngay, tay kéo rộng Explorer đi theo mép giữa.
- **Terminal:** phông (chỉ liệt kê phông có trên Mac, luôn có Menlo và phông hệ thống) và cỡ 11 đến 20, áp tại chỗ cho terminal đang mở, không nạp lại, không mất chữ; có dòng xem trước.
- **Cho** *Reset to default*, **thì** mọi mục về mặc định. **Cho** dữ liệu hỏng hay giá trị lạ, **thì** về mặc định của mục đó.
- **Cho** mở bằng trình duyệt ngoài app, **thì** Theme và Size khoá kèm lý do.
- Chưa làm (đã bàn, để sau): chọn chỗ của session SSH, mật độ hàng, màu nhấn.
- **Đã làm 25/11:** `cau/trang/chung.js` (`gdDoc`, `gdLuu`, `gdNghe`; `localStorage` khoá `jig-giao-dien`), `cai_dat.html`, `shell.html`, `ssh/js/pty.js`, `ssh/js/theo-term.js`, `app/main.swift` (`GiaoDien`: `NSApp.appearance`, `pageZoom`, nhớ ở UserDefaults). Đo: `tests/giao_dien.test.cjs` (10), `tests/e2e_gd_wk.sh` trên WebKit thật (14) với đúng lớp `GiaoDien` của app.

#### FR-126: Tách Git, Argo, Jenkins thành từng tab riêng
Thêm 25/11 theo Phương: «đưa vào plan để tách git,argo,jenkins thành từng tab riêng»; chốt 25/11: «cứ tách mặc định như bạn muốn. Tags thuộc git. Argo sẽ phát triển nhiều tính năng hơn. đầu tiên là sync». Trước đó cả ba nằm chung trang Jenkins (*Builds* ở thanh công cụ), trong bảy mục: Waiting on me, Status, Trigger, Tags, Merge requests, Argo, History.

**Đích:** ba Công cụ riêng ở thanh công cụ, mỗi cái một trang của cầu, mở nhanh, nhớ mục đang xem riêng:

| Tab mới | Mục chuyển vào | Nguồn |
|---|---|---|
| *Jenkins* (thay *Builds*) | Status, Trigger, History | Jenkins |
| *Git* | Merge requests, Tags | GitLab |
| *Argo* | Argo (đăng nhập, Running now, phiên bản theo env) | Argo CD |
| *Waiting* (giữ) | Waiting on me, gộp việc chờ của cả Jenkins và GitLab | Jenkins, GitLab |

- **Cho** một Công cụ chưa đăng nhập hay đang lỗi, **thì** chỉ tab đó báo lỗi kèm *Fix in Setup*; hai tab kia vẫn dùng được. Đây là lợi ích chính so với nay.
- **Cho** thanh project, thanh env, Connections, Activity, phiên PROD, **thì** có ở cả ba tab và dùng chung một trạng thái (`chung.js`).
- **Cho** bấm *Review…* ở Waiting, **thì** mở đúng tab: build sang Jenkins, MR sang Git.
- **Cho** Setup › Appearance, **thì** thứ tự thanh công cụ có thêm Git, Argo; cấu hình cũ giữ nguyên thứ tự đã chọn, mục mới xếp sau Jenkins.
- **Cho** vai (FR-109), **thì** Developer: Jenkins, Git, Secrets, SSH; Release approver: Waiting, Jenkins, Git, Secrets, SSH; DevOps: tất cả.

**Chốt 25/11:** phím giữ số đang quen, Git ⌘4, Argo ⌘6 (Waiting không có phím riêng, có *Go to Waiting* ở Bảng lệnh). *Tags* thuộc Git. Thứ tự mặc định: Waiting, Jenkins, Git, Argo, Secrets, SSH, API; người dùng đổi ở Setup › Appearance.

**Đã làm 25/11, chưa phát hành:**
- Bốn trang của cầu: `/cho` (Waiting), `/jenkins` (Status, Trigger, History), `/git` (Merge requests, Tags), `/argo`. Mỗi trang một tệp `cau/trang/<tên>.{html,js}`, phần chung `cau/trang/cong_cu.js`, cùng một CSS. Mã cũ chuyển nguyên văn: đối chiếu từng dòng, 22 dòng phải sửa đã rà riêng; các chốt (mã xác nhận, gõ tên env hay nhánh, khoá PROD, Touch ID) đi nguyên theo trang.
- Git và Argo chỉ nạp khi mở lần đầu. Waiting và Jenkins nạp ngay vì số trên rail, Dock và báo build xong cần chúng.
- *Review…* ở Waiting: build sang Jenkins, MR sang Git (`jigDenMuc` của shell). Mục của Project khác thì đổi Project trước; ý định quá 30 giây bị bỏ, nên huỷ đổi Project rồi tải lại trang không tự mở hộp duyệt.
- GitLab lỗi thì chỉ Git báo lỗi. Tạo tag ở Git xong thì ô ref của Trigger đọc lại tag.
- Vai: Developer = Jenkins, Git, Secrets, SSH; Release approver = Waiting (màn đầu), Jenkins, Git, Secrets, SSH; DevOps = tất cả. Công cụ khác bật lại một lần bấm ở Setup. Thứ tự lưu từ bản năm mục giữ nguyên, Git và Argo vào ngay sau Jenkins.
- Đo: `tests/cho_toi.test.cjs`, `chon_het`, `jenkins_proto`, `ma_nho_trang`, `giao_dien`, `phim_nut`, `phim`, `tests/vai.py`; WebKit thật `tests/e2e_tb_wk.sh`, `e2e_cho_wk.sh`, `e2e_chon_wk.sh`; luồng thật `tests/e2e_cai_dat.cjs`.

#### FR-127: Argo — Sync và các tính năng sau
Thêm 25/11 theo Phương: «Argo sẽ phát triển nhiều tính năng hơn. đầu tiên là sync. sau đấy chia thêm».
- **Cho** một app Argo nonprod trong bảng, **khi** bấm *Sync…*, **thì** Argo so lại với Git rồi hộp hiện: bản Git sẽ lên kèm tên commit, từng resource lệch, resource không còn trong Git (được giữ, không prune), app có tự sync không, sync nào đang chạy. Mở hộp không ghi gì.
- **Cho** hộp Sync, **thì** nút chỉ mở khi gõ đúng tên env và có mã xác nhận (hay Touch ID); kế hoạch hết hạn 10 phút và chỉ gửi được một lần.
- **Cho** lúc gửi, **thì** Jig đọc lại app: bản Git khác bản đã xem, hay đang có sync chạy, thì không gửi. Không prune, không force. App một nguồn không tự sync thì ghim đúng bản đã xem.
- **Cho** sau khi gửi, **thì** theo dõi tới khi Argo xong và app Healthy (tối đa 5 phút): pha, câu của Argo, từng resource hỏng; lâu hơn 15 giây thì báo Mac. Gửi rồi mà không có câu trả lời thì ghi *result unknown* kèm đường mở app, không nói là hỏng.
- **Cho** PROD, **thì** không có Sync: trang không có nút, cầu chặn theo env, tiến trình con chỉ mang token nonprod. Activity ghi mọi lần (app, env, bản, kết quả).
- **Đã làm 25/11, chưa phát hành:** `cau/argo.py` (sync_plan, sync_run, sync_state), `argo_token.py` (app-xem, sync), `cau/trang/argo.*`; lọc *Needs attention*; đăng nhập xong thì bảng đọc lại ngay. Đo: `tests/argo_sync.py` (23, Argo giả qua HTTP: 400, 401, 403, 503, đứt mạng sau khi gửi, đổi bản giữa chừng), `tests/argo_sync.test.cjs` (9), WebKit thật `tests/e2e_tb_wk.sh`, skill thật với Argo giả `tests/e2e_cai_dat.cjs`. **Chưa đo:** Argo thật của CFM (test không được gọi hệ thống thật), gồm quyền sync của tài khoản và sync window.
- **Lộ trình đề xuất**, mỗi dòng một FR riêng: (1) xem diff từng resource và dry run trước khi Sync; (2) Sync nhiều app cùng một env, tuần tự, dừng ở app đầu tiên hỏng; (3) sự kiện và log pod của app Degraded, kèm *Ask Claude*; (4) lịch sử và *Rollback* về bản trước; (5) Refresh cứng, restart Deployment; (6) đọc Argo PROD trong phiên PROD (chỉ xem).

#### FR-128: Chuyển động (đề xuất)
Thêm 25/11 theo Phương: «agent để nghiên cứu thêm về các animation có thể thêm vào tối ưu trải nghiệm». Nghiên cứu đầy đủ, có nguồn: `../nghien-cuu-animation-2026-11-25.md`. Kết luận: động ở chỗ hiếm và có nghĩa (báo trạng thái, việc dài, kéo thả, đích vừa nhảy tới); terminal, Bảng lệnh, menu, đổi tab, đổi Công cụ và mọi thứ PROD đứng yên. Việc đầu tiên không phải thêm animation mà là hết nhảy: dải kết nối và dòng báo của SSH đang đẩy terminal 44 px, mỗi lần là một lần chương trình trên Host vẽ lại.
- **Đợt 1** (2–3 ngày): token và mục *Motion* ở Appearance; dòng báo và dải *Reconnected* nổi; toast xếp chồng; Explorer trượt nội dung, bố cục nhảy một lần.
- **Đợt 2** (2–3 ngày): nháy chỗ vừa nhảy tới, vùng thả khi kéo tab, chấm kết nối, số Waiting tăng.
- **Đợt 3** (3–4 ngày): thanh tiến độ build theo ước lượng của Jenkins, vạch việc dài sau 400 ms, ô vừa đổi ở bảng Argo và Latest builds.
- **Câu hỏi:** Q-M1 thêm *Motion: System / Reduced / Off*, mặc định System? Q-M2 Bảng lệnh, menu, đổi tab, đổi Công cụ đứng yên hoàn toàn? Q-M3 *Reconnected* và dòng báo chuyển sang nổi (sửa lời FR-66)? Q-M4 bảng chờ duyệt hoãn tự nạp khi chuột hay con trỏ đang ở trong, hay đang có ô tick (nay 60 giây thay cả khối, có thể bấm nhầm Approve; suy luận, chưa đo)? Q-M5 thứ tự ba đợt. Khuyến nghị: đồng ý cả năm; Q-M4 lên đợt 1 vì là chuyện an toàn.

#### FR-104: Một chỉ báo kết nối, chỉ lên tiếng khi có chuyện (sửa 20/11)
Nguồn: 3.4. Sửa 20/11 theo Phương («hai thanh trạng thái, tối ưu được không») và theo feedback persona (`../prototype-persona-2026-11-20/feedback.md` #4, #22). Bản đầu đặt bốn chấm cạnh nhau; cộng với trạng thái Phiên SSH thì thành hai thanh.
- **Cho** mọi màn, **thì** thanh trên cùng có đúng **một** chỉ báo *Connections*. Mọi dịch vụ dùng được thì nó ghi *All connected*, chấm xanh. Có chuyện thì nó ghi đúng chuyện nặng nhất, ví dụ *GitLab not working* (đỏ) hay *AWS: SSO expires in 23 h* (vàng). Màu luôn đi kèm chữ.
- **Cho** bấm chỉ báo, **thì** mở danh sách từng dịch vụ (Jenkins, GitLab, AWS, Argo) với trạng thái và lúc kiểm. Mục vàng có *Renew*, mục đỏ có *Fix in Setup* mở đúng ô của dịch vụ đó.
- **Cho** màn SSH, **thì** không có thanh thứ hai: tên Host, *Open Claude here* và *Session ▾* nằm trên chính thanh này. Khi *Connected* thì không có chip trạng thái (giữ FR-63); trạng thái đầy đủ nằm trong chú thích của nút tên Host.
- **Cho** một dịch vụ lỗi, **thì** Setup hiện cùng lỗi đó (✗ kèm lý do và lúc bắt đầu lỗi), không được ghi *Ready*. Chỉ báo, màn lỗi (FR-110) và Setup đọc chung một trạng thái.
- **Cho** token hoặc phiên SSO còn ≤ 24 giờ (khi dịch vụ cho biết hạn), **thì** mục chuyển vàng và có *Renew*.
- Kiểm nhẹ: mỗi dịch vụ ≤ 1 lần / 5 phút, không gọi khi app ẩn.
- **Cho** vai *DevOps*, **thì** danh sách *Connections* có thêm dòng *PROD session*: *Not signed in* hoặc *Signed in until HH:MM*, kèm *Sign in…* / *Sign out*.
- Không có dải gợi ý riêng (*Tip: press ⌘⇧P*). Phím nằm dưới nút *Find* trên rail (FR-60).
- **Đã làm 23/11, chưa phát hành:** trạng thái chung ở cầu (`cau/connections.py`, `GET /ket-noi`): Setup kiểm GitLab, Jenkins thì ghi vào đó, chỉ báo đọc lại; tự kiểm chỉ khi kết quả cũ hơn 5 phút và app đang hiện, *Check now* kiểm ngay. AWS đọc hạn SSO từ trường `expiresAt` của cache SSO (≤ 24 giờ thì vàng). Một nút *Connections* ở cuối hàng trên cùng sẵn có của mỗi màn: hàng Project của Jenkins, Secrets, API; hàng tiêu đề Setup; cụm *Session ▾* của SSH (khi ổn chỉ còn chấm xanh, giữ FR-63) và góc màn *Open a Host*. Không thêm thanh nào. Bấm là hộp từng dịch vụ: lỗi ghi *since HH:MM*, vàng có *Renew*, đỏ có *Fix in Setup* mở đúng ô của dịch vụ. Test: `tests/ket_noi.py`, `tests/ket_noi.test.cjs`, WebKit thật `tests/e2e_kn_wk.sh`. **Còn thiếu:** dòng *PROD session* chờ FR-101; màn lỗi FR-110 chưa đọc trạng thái này (vẫn theo lỗi của từng lần gọi); *Renew* của AWS mở Setup ở ô AWS, chưa tự đăng nhập lại; `[ASSUMPTION]` Argo vàng khi còn ≤ 30 phút (phiên Argo chỉ 24 giờ) và Argo chưa đăng nhập không làm đỏ dòng chính; tên Host chưa lên hàng tab (FR-62 sửa 20/11).

#### FR-105: Nút ghi rõ hành động và đích
Nguồn: 3.5.
- **Cho** mọi Đường ghi (đẩy secret, merge, trigger, xoá tệp trên Host), **thì** nút chính ghi động từ, số lượng và đích, ví dụ *Push 3 fields to UAT*, *Merge 2 MRs*. Không còn nút chỉ ghi *Save* hay *OK*.
- **Cho** thao tác không hoàn tác được, **thì** hộp xác nhận nói điều đó **trước** khi bấm.
- Đo: rà mọi nút có handler gọi Đường ghi, 0 nút mang nhãn chung chung.
- **Đã làm 23/11, chưa phát hành:** nút xác nhận ghi động từ, số lượng và đích lúc hộp mở: *Trigger 3 builds on SIT*, *Approve 1 build on UAT*, *Approve 2 MRs*, *Merge 2 MRs*, *Save 2 fields to file*, *Push 5 keys to uat*, *Send POST to UAT*, *Run 4 requests on UAT*. Hộp Push to AWS và Merge thêm câu không hoàn tác được. Nhãn tĩnh trong HTML giữ nguyên cho lúc chưa mở. Test ở `tests/nut_ghi.test.cjs` và `tests/secret_trang.test.cjs`.

#### FR-106: Bảng hoạt động
Nguồn: 3.6. Nhật ký FR-38 đã có nhưng chưa có màn xem.
- **Cho** bấm ⌘⇧A hoặc chọn *Activity* trong bảng lệnh, **thì** mở bảng các việc đang chạy và đã chạy hôm nay (build, fetch, push, merge), mỗi dòng có trạng thái, giờ bắt đầu, thời lượng, env.
- **Cho** bấm một dòng, **thì** mở log của việc đó.
- Đọc từ nhật ký FR-38, không thêm nguồn ghi thứ hai.
- Màn trống có hướng dẫn, ví dụ «Chưa có việc nào hôm nay» kèm nút mở Jenkins.
- **Đã làm 23/11, chưa phát hành:** ⌘⇧A (phim.js và menu của app) hoặc lệnh *Activity* mở bảng bên phải *Activity today*, đọc `/nhat-ky` lấy dòng hôm nay, mới trước. Mỗi dòng có giờ, việc, env (PROD viền đỏ), kết quả bằng chữ, đích (*api-one #41*, *web-two !482*). Ô lọc theo mục, repo, env, việc, không phân biệt dấu. Dòng build Jenkins là nút, bấm mở log qua `/log` kèm *Open in Jenkins*; dòng MR có *Open in GitLab*. Màn trống có *Open Jenkins*, màn lỗi có *Retry*. Esc lui về danh sách rồi đóng, trả focus. Test ở `tests/hoat_dong.test.cjs`, WebKit thật ở `tests/e2e_hd_wk.sh`. **Còn thiếu:** việc *đang chạy* và *thời lượng* (nhật ký FR-38 chỉ ghi lúc xong, không có mốc bắt đầu; muốn có phải đọc trạng thái build từ Jenkins); tên người làm (nhật ký chưa có trường người, máy chỉ một người dùng); dòng fetch, push, save chưa có log để mở.

#### FR-107: Hỏi Claude từ một lỗi
Nguồn: 3.8. Jig đã mở được tab Claude ở Host (AC-119, AC-182).
- **Cho** một phát hiện của Compare with code hoặc một build thất bại, **khi** bấm *Ask Claude*, **thì** Jig mở tab Claude ở thư mục repo trên Host và gõ sẵn câu hỏi gồm: tên biến hoặc job, tệp:dòng, đoạn log lỗi (≤ 200 dòng). Không có value secret hay token.
- Người dùng tự bấm Enter. Jig không tự gửi.
- *Draft a fix*: Claude soạn bản vá; MR chỉ tạo sau khi người dùng duyệt. `[ASSUMPTION]` Làm sau phần hỏi.
- *Release summary*: để sau, phụ thuộc FR-52.
- **Đã làm 23/11, chưa phát hành:** `cau/ssh/ask.py`, `POST /ssh/hoi-claude`, `ssh/js/hoi-claude.js`, `top.hoiClaude` ở shell. Trang dựng câu hỏi từ đúng thứ đang hiện; cầu che value sau tên kiểu `*TOKEN*`, `*PASSWORD*`, `*SECRET*`, `*KEY*` (`=` hoặc `:`), `Bearer …`, `glpat-…`, `AKIA…` thành `[hidden]`, cắt 200 dòng; mở tab Claude (cùng đường nút Claude, AC-119), chờ ô nhập của Claude (`? for shortcuts`) tối đa 30 giây rồi dán bằng bracketed paste, không Enter. Chưa thấy ô nhập (hỏi tin cậy thư mục, chưa đăng nhập) thì không dán mù: chép câu hỏi vào clipboard và nói rõ. Chưa mở Host thì giữ câu hỏi, mở ô tìm Host, Host nối xong thì hỏi đúng một lần. Nhật ký chỉ ghi số dòng. *Compare with code*: nút *Ask Claude about <service>* trong chi tiết service có Must fix hoặc Review; câu hỏi có service, ref và commit đã so, tệp secret, từng nhóm phát hiện với tên key. Đo: `tests/hoi_claude.py` (10), `tests/hoi_claude.test.cjs` (6), WebKit thật `tests/e2e_hoi_wk.sh` (claude giả nhận đúng một lần dán `ESC[200~…ESC[201~` qua tmux Mac và tmux Host, không có Return, không có value). **Còn thiếu:** tab Claude mở ở thư mục Explorer đang trỏ (hoặc home), chưa phải thư mục repo vì Jig chưa biết repo nằm đâu trên Host; phát hiện của Compare chưa có tệp:dòng (kiem_env.py không ghi vị trí), nên câu hỏi nhờ Claude tự tìm; *Draft a fix* chưa làm.

#### FR-108: Tự kiểm bản mới
Nguồn: D3. Sparkle đang tắt tự kiểm; người dùng nhận tệp `.jigupdate` qua tay.
- **Cho** có nguồn appcast nội bộ, **khi** mở app hoặc mỗi 24 giờ, **thì** Jig kiểm bản mới và hỏi cài. Vẫn kiểm chữ ký EdDSA như hiện nay.
- **Cho** chưa có nguồn appcast, **thì** giữ cách `.jigupdate` hiện nay.
- Câu hỏi mở: đặt appcast ở đâu (Q-D3).

#### FR-109: Setup hỏi vai, chỉ bật Công cụ của vai
Thêm 20/11, từ `../personas-jig-2026-11-20.md` §3, nguyên tắc 1. Nguồn: Thinnest Viable Platform, progressive disclosure (`../nghien-cuu-persona-tiep-can-2026-11-20.md` §3). Vai không phải phân quyền: Jig chỉ ẩn, hiện và chọn mặc định. Quyền thật vẫn do Jenkins, GitLab và AWS quyết.
- **Cho** máy chưa Setup, **khi** mở Jig, **thì** bước đầu của FR-96 là chọn một trong ba vai: *Developer*, *Release approver*, *DevOps*. Mỗi vai ghi rõ Công cụ sẽ bật và màn đầu tiên. Có dòng *You can change this later in Setup*.
- **Cho** mọi vai, **thì** SSH có trên rail (Phương chốt 20/11: SSH cho mọi persona). **Cho** vai *Developer* hoặc *Release approver*, **thì** Setup không kiểm tmux, ttyd. **Khi** mở Host lần đầu mà Mac thiếu công cụ, **thì** màn SSH nói thiếu gì, đưa lệnh cài kèm nút *Copy*, và có nút *Check again*. Kiểm xong là mở Host ngay, không phải mở lại app. Sau FR-77 (gỡ ttyd) chỉ còn tmux.
- **Cho** người không quen Terminal (P-LEAD gần bỏ cuộc ở bước `brew install tmux`), **thì** màn đó có thêm *Continue without tmux* (nói rõ: *terminals stop when you disconnect or quit Jig*) và *Ask DevOps* (chép sẵn câu nhờ cài). Chọn đi tiếp không tmux thì hộp Disconnect đổi câu theo (FR-113 của PRD giao diện SSH). Nút mặc định chờ Q-S3.
- **Cho** vai *Release approver*, **thì** có Secrets ở chế độ chỉ đọc (cần đăng nhập AWS với profile read-only); mọi lối ghi, kể cả nút ghi nhanh trong ô lỗi, đều khoá và có dòng *Read only* trên mọi tab.
- **Cho** `~/.ssh/config` không có Host nào, **khi** mở SSH, **thì** màn rỗng giải thích Jig đọc Host từ tệp này, và có nút *Open ~/.ssh/config* (FR-110).
- **Cho** vai đã chọn, **khi** Setup xong, **thì** màn đầu tiên là: *Developer* → Secrets › Overview (FR-103); *Release approver* → Waiting on me (FR-50); *DevOps* → màn hiện nay.
- **Cho** vai *Developer* hoặc *Release approver*, **thì** mọi Đường ghi ở PROD tắt sẵn (FR-101). Nút tương ứng hiện nhưng bị khoá, kèm lý do bằng chữ, không ẩn đi.
- **Cho** Công cụ đang ẩn, **khi** bật lại ở Setup, **thì** chỉ cần một lần bấm. Setup lúc đó mới kiểm công cụ cần cho Công cụ vừa bật.
- **Cho** máy đã Setup (P-OPS hiện nay), **khi** cập nhật lên bản có FR này, **thì** vai mặc định là *DevOps* và không hiện bước nào mới.
- Thước đo: P-DEV có tệp Hồ sơ tổ chức (FR-43) điền ≤ 3 ô trước kết quả Compare đầu tiên (token GitLab, token Jenkins, mã xác nhận), không tính đăng nhập AWS SSO. Đếm trong e2e Setup.
- **Đã làm 23/11, chưa phát hành:** `cau/role.py`, `GET/POST /vai`, `/vai/cong-cu`, `/vai/xong`. Khối *Your role* đầu Setup: ba thẻ radio (←/→ đổi), mỗi thẻ ghi Công cụ sẽ bật và màn đầu, có *You can change this later in Setup*. Công cụ theo vai: Developer = Jenkins, Secrets, SSH (màn đầu Secrets › Overview); Release approver = Jenkins, Secrets chỉ đọc, SSH (màn đầu Jenkins › Status, vì Waiting on me FR-50 chưa có); DevOps = mọi Công cụ (màn hiện nay). Công cụ không thuộc vai ẩn khỏi rail; phím tắt tới nó báo *API is off for your role. Turn it on in Setup › Your role.*; Setup có *Turn on API* một lần bấm. Máy đã có mã xác nhận hay token: vai DevOps, không hiện bước mới. Release approver: dòng *Read only: …* dưới hàng mục Secrets (mọi tab), mọi nút ghi khoá kèm lý do ở title (Push, Save to file, Delete, Add missing, Ignore), cầu cũng từ chối các đường ghi đó (`role.refuse_write`); Fetch và so sánh vẫn được. Cầu thử của e2e đặt `CAU_VAI_MAC_DINH=ops` để giữ hành vi cũ; app thử tay (`tests/thu_tay.sh`) để trống nên hiện các bước. Đo: `tests/vai.py` (14), WebKit thật `tests/e2e_vai_wk.sh`. **Còn thiếu:** khoá Đường ghi ở PROD cho Developer và Release approver ở Jenkins, Secrets, API (làm cùng FR-120); SSH chưa tách việc kiểm tmux theo vai (FR-109 dòng 2, màn thiếu công cụ đã có từ FR-110 và AC-83); Waiting on me chưa có nên Release approver chưa có màn đầu đúng PRD; *Ask DevOps*, *Continue without tmux* chưa làm.

#### FR-110: Màn rỗng và màn lỗi có hành động ở mọi Công cụ
Thêm 20/11, mở rộng FR-68 (đang chỉ áp cho màn SSH) ra Jenkins, Secrets, API, Waiting on me. Nguồn: NN/g empty states.
- **Cho** một danh sách hoặc bảng không có mục, **thì** màn nói đúng một trong ba trạng thái của FR-35: *đang đọc*, *không có mục*, *không đọc được*. Màn kèm một câu lý do và đúng một nút hành động chính, ví dụ *Open Setup*, *Retry*, *Trigger a build*.
- **Cho** dữ liệu đang tải, **thì** không hiện chữ kiểu *No items*.
- **Cho** lỗi do quyền ở hệ thống ngoài (Jenkins `submitter`, vai GitLab, IAM), **thì** câu báo nêu hệ thống nào từ chối và ai cấp được quyền, ví dụ *Jenkins: you are not an approver for this job. Ask your DevOps to add you.*
- Đo: e2e cho từng màn với dữ liệu giả rỗng và dữ liệu giả lỗi. Đạt khi 0 màn thiếu nút hành động.
- **Đã làm 23/11, chưa phát hành:** hàm chung `trangThaiDs` (`cau/trang/chung.js`) vẽ một câu và một nút. Áp vào Waiting on me (khung không còn biến mất khi rỗng), Merge requests, Activity, History ở Jenkins; Fill secrets và Secret files ở Secrets (*Go to Fetch*, *Retry*); danh sách request ở API (*Import…*, *Clear search*). Lúc đang đọc ghi *Reading …*, không ghi *No …*. Lỗi quyền 403 nêu hệ thống và người cấp quyền (`GRANT` ở `cau/runner.py`): Jenkins thì DevOps, GitLab thì Maintainer. Test: `tests/ma_nho_trang.test.cjs` (4 ca FR-110, dữ liệu giả rỗng và giả lỗi), `tests/cai_dat.py`. **Còn thiếu:** lỗi quyền của AWS (IAM) vẫn chỉ hiện trong log của Fetch; các bảng phụ (Compare, Builds) chưa rà.

#### FR-111: Xem vì sao build đỏ, ngay trong Jig
Thêm 20/11 từ feedback P-DEV (#5): build đỏ là ngõ cụt, người dùng quay sang nhắn DevOps.
- **Cho** build thất bại ở Builds, Waiting on me hay thông báo, **khi** bấm kết quả, **thì** hộp hiện stage lỗi, thời lượng, ≤ 40 dòng log cuối, có *Open in Jenkins* và *Ask Claude about this failure* (FR-107).
- **Cho** *Ask Claude*, **thì** câu hỏi gõ sẵn có job, số build, stage và dòng lỗi, không có câu tham chiếu tới thứ không hiện trên màn. Claude mở trên Host qua SSH (mọi vai đều có SSH); chưa có tmux thì đi theo luồng FR-109.
- **Đã làm 23/11, chưa phát hành:** hộp build (`#bx`, mở từ History và khung theo dõi build sau Trigger) đã có stage lỗi, thời lượng, log cuối; nay đọc 40 dòng (trước 50, `WHY_LINE`), nút *Open in Jenkins* và *Ask Claude about this failure* (FR-107). Bấm Ask Claude thì hộp đóng, sang SSH. Đọc log lỗi thì không có Ask Claude. Đo: `tests/cai_dat.py` (40 dòng), `tests/hoi_claude.test.cjs`, WebKit thật `tests/e2e_hoi_wk.sh`, ảnh hai theme. **Còn thiếu:** bấm thông báo Mac chưa mở thẳng hộp của build đó; chưa có Waiting on me (FR-50); bảng Status chưa có lối mở hộp cho build đỏ.

### 3b. Sửa theo feedback persona 20/11
Từ `../prototype-persona-2026-11-20/feedback.md`. Prototype v2 đã làm hết các mục dưới; ở đây chỉ chốt thành tiêu chí.

| FR | Thêm hoặc đổi | # feedback |
|---|---|---|
| FR-57 (`prd-jig-ban-phim-cong-cu`) | Mở hộp thoại: focus vào ô cần gõ (*Type PROD*) hoặc nút chính; Tab không ra khỏi hộp; Esc trả focus về nút đã mở hộp. Xong một thao tác thì focus sang bước kế tiếp, không rơi về đầu trang | 1, 2 |
| FR-53 | Tag *đang chạy* lấy từ đúng một nguồn cho mọi màn (hộp duyệt, Builds, Bảng Release). Hai màn không bao giờ ghi hai giá trị khác nhau cho cùng env | 3 |
| FR-50 | Mục mà Jenkins không cho người dùng duyệt (`submitter`) được đánh dấu *Not yours to approve* ngay trong danh sách và không chọn được vào lô `[ASSUMPTION: đọc được danh sách submitter qua API của input step]`. Mốc giờ đọc ghi theo từng nguồn | 6, 21 |
| FR-101 | *Sửa 23/11:* PROD chỉ do Phương áp dụng, qua phiên đăng nhập PROD riêng (xem FR-101). Bỏ ý «bật duyệt PROD ngay trong hộp» và cảnh báo tự duyệt cho vai khác, vì vai khác không duyệt PROD trong Jig. Thanh env không hiện ở tab Overview của Secrets. Tự về env thấp sau 15 phút là tuỳ chọn, tắt sẵn cho DevOps | 7, 8, 14, 18 |
| FR-102 | Touch ID được hỏi khi bấm nút chính, không phải một bước riêng. Đã xác nhận thì nhớ theo FR-88 (4 giờ hoặc tới khi thoát app); PROD vẫn gõ *PROD* mỗi lần | 11 |
| FR-103 | Sau Push, ô ghi *key added · deploy to load*; sau deploy thì ghi *loaded since #n*. Ở PROD, vai không ghi được thì có *Copy request for DevOps*, và không có *Ignore* cho lỗi must-fix | 10, 12 |
| FR-98 | *Ignore on <env> only*. Tệp là `.jig/ignore.json` (tên tiếng Anh, thay `.jig/luat.json`). Ô ghi *· n ignored* | 13 |
| FR-106 | Mỗi dòng Activity có tên người làm. Hộp MR có danh sách người đã duyệt và *Open in GitLab* | 9 |
| FR-55, FR-60 | Bảng lệnh xếp khớp nguyên từ lên trước, tìm được theo tên service. Danh sách Waiting đi bằng ↑/↓, Enter mở, Space chọn, ⌘↵ duyệt. ⌘/ mở bảng phím. ⌘⇧P in dưới nút *Find*; bỏ dòng gợi ý của FR-60 tiêu chí 4 | 15, 16 |
| FR-103 (vòng 3, nghiên cứu 23/11) | Năm trạng thái, mỗi trạng thái có ký hiệu **và** chữ: ❌ thiếu (gồm chuỗi rỗng khi mã không có mặc định), ⛔ sai luật (độ dài, định dạng viết trong mã), ◌ có nhưng chưa kiểm được (mã không có luật), ⏳ đã push chưa deploy, ✓ đạt; ⚠ là mục cần xem. Chú giải nằm ngay dưới bảng. Phát hiện đã *Ignore* đếm trên ô và khôi phục được. ✓ nghĩa là có key **và** qua luật giá trị viết trong mã; luật không biết thì không đoán. Mọi tab (Overview, Compare with code, Compare environments, Fill, Push) đọc **một** nguồn và tính lại sau mỗi lần ghi, không bao giờ hai tab nói ngược nhau. Thay đổi đã lưu vào file mà chưa push hiện ngay trên ô (*fixed in Mac file, not pushed*) và thành badge trên tab *Push to AWS*. So với build đang chạy thì không tính key do MR ra đời sau build đó, kèm một câu giải thích | DEV, LEAD, OPS vòng 2–3 |
| FR-103, FR-54 (vòng 3) | Field bí mật **không bao giờ** chép giữa các env; Compare environments đưa *Set value and push to <env>…*, field thường mới có *Copy to <env> file…*. Màn Push ghi đúng *add* hay *change* | OPS, DEV vòng 3 |
| FR-103 (vòng 3) | Nút ghi nhanh trong ô lỗi là **một** đường và nói rõ nó làm gì: *Set value and push to <env>…* = lưu file trên Mac **và** đẩy đúng field đó lên AWS. Tab Fill giữ đường sửa nhiều field: *Save to file* → *Push to AWS*. Có *Generate 32 random bytes* cho khoá | DEV vòng 2–3 |
| FR-53 (vòng 3, vòng 5) | Hộp duyệt build **luôn** có dòng tình trạng secret của env đích, kể cả PROD; Project chưa so thì ghi *Secrets on PROD: not checked* thay vì để trống. Hộp duyệt build có dòng tình trạng secret của env đích (*Secrets on UAT: ❌ 1 must fix (ORD_PII_ENCRYPTION_KEY)* + *View in Secrets*); dòng Gate ghi *(tests only, not secrets)* | LEAD vòng 3 |
| FR-92 (vòng 3) | Lựa chọn *Latest build* ghi rõ build nào (*Build running on UAT: #806 · v1.13.2*); có thêm *Build waiting for approval: v1.14.0-rc3* khi có build chờ lên env đó | LEAD, OPS vòng 3 |
| FR-88, FR-101 (vòng 3) | Hộp xác nhận nói một giọng: tên env gõ mỗi lần (*asked every time, even when the code is remembered*), mã thì *Code remembered until HH:MM*. Fetch PROD ghi đúng câu đó | OPS, DEV vòng 2–3 |
| FR-48 (vòng 3) | Tệp backup trên Mac dùng tên tiếng Anh (`.backup-<ngày>-<giờ>.json`, thay `.truoc-…`) và hiện trong *Secret files* ngay sau mỗi Fetch | LEAD, DEV vòng 3 |
| FR-53, FR-120 (vòng 6) | Build mà env đích thiếu secret: nút chính, nhận focus sẵn, là *Ask DevOps for <KEY>*; *Approve anyway* là nút phụ. Hộp duyệt có *Check logs on <host>*. Hộp duyệt MR có danh sách commit và tệp đổi. Vòng yêu cầu khép kín: dòng Waiting hiện mọi yêu cầu đang mở (cả yêu cầu secret), hộp duyệt hiện trạng thái kèm *I sent it* → *Mark Done / Mark Abort*, không mời gửi trùng | LEAD vòng 6 |
| FR-121 (vòng 6) | Lô có mục thiếu secret: nút duyệt khoá, có *Remove <repo>* ngay trong cảnh báo | LEAD vòng 6 |
| FR-106, FR-55 (vòng 6) | Activity có ô lọc (người, mục như «!482», env). Bảng lệnh có *Review <repo> <tag>* cho từng mục đang chờ. Mọi mốc giờ hiển thị lấy từ một nguồn và không bao giờ ở tương lai | LEAD vòng 6 |
| FR-57, FR-60 (vòng 6) | ⌘1–⌘4 đưa focus vào phần tử đầu của màn; sau Done, Trigger, Disconnect focus sang mục kế, không về đầu trang. ⌘↵ ghi trên thanh lô. Phím mới: ⌘⌥←/→ chuyển Host, ⌘⇧[ ] chuyển tab terminal (theo Phụ lục A), ⌘⌥R gia hạn phiên PROD | OPS vòng 6 |
| FR-101 (vòng 6) | Mọi lệnh ghi lên PROD dùng chung khung PROD (dải đỏ, nút đỏ), kể cả Trigger. Có Host `prod-logs` chỉ đọc cho vai DevOps để kiểm sau deploy | OPS vòng 6 |
| FR-96 | Giữ token đã dán khi báo lỗi; ghi rõ mã xác nhận là mã tự đặt; link tới trang tạo token. Thước đo «≤ 3 ô» đang trượt (đo được 4 ô vì mã gõ hai lần), nên cân nhắc chỉ gõ mã một lần và có *Show* | 20 |

### 3c. Đối chiếu prototype v19 với app (23/11 tối)

Bốn lượt đối chiếu chỉ đọc mã, mỗi phần tử nhìn thấy được của prototype một dòng (Jenkins 72, Secrets 84, SSH 49, Setup và khung 64 dòng). Lần đầu: Jenkins 11 đủ / 32 khác / 19 thiếu; Secrets 21 / 38 / 23; SSH 7 / 17 / 14; Setup và khung 3 / 38 / 15. Sau đó đã làm, chưa phát hành:
- **Jenkins:** Waiting on me có mốc giờ đọc theo nguồn, số *yours to approve*, *Fix <nguồn> in Setup*, *Review…*, chip env theo mức, gate và REQ trên dòng. Hộp duyệt có dải PRODUCTION, nút đỏ chỉ ở PROD, *Gate: … (tests only, not secrets)*, *Secrets on ENV* đọc từ ma trận, *Ask DevOps for KEY* / *Approve anyway*. Select all và lô loại, cảnh báo build thiếu secret; kết quả lô liệt kê từng mục, có *Done*. Reject bắt buộc lý do; lý do chỉ vào Activity vì bước input của Jenkins không nhận lý do (nhãn ô nói đúng điều này). ⌘↵ duyệt mục đã chọn. Trigger PROD có dải đỏ. REQ có *Mark Done* / *Mark Abort*. Cầu từ chối duyệt build PROD với vai không ghi PROD. Test: `tests/jenkins_proto.test.cjs`, `tests/tu_choi.py`.
- **Secrets:** ma trận đủ ❌ ⛔ ◌ ⏳ ✓ *loaded since #n* và *fixed in Mac file, not pushed*, chú giải, mũi tên + Enter, mọi ô bấm được; chi tiết Key / What / Why (tệp:dòng, *Open code* trên GitLab) / Fix; hộp *Set KEY on ENV*; badge *n not pushed*, dải *Go to Push / Discard*, dải *Next: Trigger*; Fill lọc mặc định *Fields the code needs*, chặn khoá < 32 byte; Fetch PROD hỏi mã; tệp backup `.backup-`; không bao giờ chép value bí mật giữa env (cả ở cầu); Ignore must-fix ở PROD ẩn với mọi vai, cầu chặn với vai không ghi PROD. Test: `tests/ma_tran_trang.test.cjs`, `tests/ma_tran.py`, `tests/sm_dien.py`. `[ASSUMPTION]` ◌ là ô không lỗi mà có biến do nguồn ngoài tệp secret cấp (Jig không kiểm được).
- **SSH:** màn *One thing before <host>* khi Mac thiếu tmux (Copy, check again, Ask DevOps, Back); *Resume*, *Open ~/.ssh/config*; *Restoring/Connecting … on <host>*; *⇤ Hide* / *⇥ Explorer*, lệnh *Hide/Show Explorer*; ⌘⌥←/→ và bảng ⌘O ghi Host đang mở; *Disconnect <h>*; toast tệp chỉ đọc; *+ Terminal*; *(Claude Code too)*; hộp xem trước Ask Claude; *n results*. Test: `tests/ssh_doi_chieu.test.cjs`, `tests/ssh_mo_config.py`.
- **Setup và khung:** thanh env *Viewing PRODUCTION · read only* theo vai, ẩn ở Overview; hộp REQ có dải PROD, *Wanted by* dạng danh sách, *Preview*; Bảng lệnh xếp nguyên từ trước, *Switch project*, *Environment*, ⌘, ⌘/ ⌘R *Refresh*; *⌕ Find ⌘⇧P* trên rail; nút *Activity ⌘⇧A*, Activity ghi tên người (tài khoản macOS); Connections có *Close* và câu chu kỳ; Setup có *n of m ready*, năm trạng thái mỗi bước, *Open Jig with n steps not ready*, *gets* theo vai, giữ token khi lỗi. Test: `tests/khung_proto.test.cjs`.
- **Phiên PROD (FR-101) và cụm (FR-122):** xem dòng «Đã làm» dưới hai FR.

Còn chờ Phương chốt hoặc chưa làm:
- *Not yours to approve*: `prd-jig-viec-cho-release` FR-50 bảo loại khỏi Waiting, §3b bảo hiện nhãn và khoá ô.
- Nhãn *Request for Phuong* (đang là *for DevOps*); cột *Running now* ở Builds (cần một nguồn chung với hộp duyệt); *Check logs on host* / Host `prod-logs` (cần cấu hình Host log); kiểm `submitter` của Jenkins.
- Q-P6 (mã ở *Save to file*), Q-S3 (*Continue without tmux*), Q-D3 (FR-108 appcast).
- Chưa làm: bảng phím tắt dạng bảng bên, *Discard* thật ở Secrets, MR trong *Why*, câu hoàn tác của Push (chưa xác minh AWSPREVIOUS), env PROD trong Luật env của Project (`du_an.KNOWN_ENVS`) để Jenkins PROD thật sự được gọi, tab Argo đọc PROD, `.jigprofile`.
- Chưa đo trên Mac: mọi e2e WebKit của các thay đổi trên, `swiftc -typecheck` (menu Go, phím mới), `security` thật (FR-100), AWS SSO thật (FR-101).

## 4. Câu hỏi cần Phương chốt

| Mã | Câu hỏi | Ảnh hưởng |
|---|---|---|
| Q-3.2 | Đổi menu theo công việc release (Tổng quan · Release · Cấu hình · Kiểm thử · Máy chủ · Kết nối) thay cho theo công cụ? | Đổi toàn bộ điều hướng. Chưa viết FR. FR-50 đã có màn Tổng quan |
| Q-B4 | Có cần đọc env từ ConfigMap/Secret của K8s hay Helm values, ngoài AWS SM? | CFM đang dùng AWS SM. Vault không dùng |
| Q-C2 | Có mua Apple Developer ID ($99/năm) để ký và notarize không? | Đồng nghiệp hết bị macOS chặn lúc mở; hiện phải làm theo `Read first.txt` |
| Q-D1 | Đóng gói Python kèm app? | Máy mới không cần cài python3; app nặng thêm khoảng 40–60 MB `[ASSUMPTION]` |
| Q-D3 | Appcast của FR-108 đặt ở đâu (GitLab Pages nội bộ, S3)? | FR-108 |
| Q-F6 | Quét lệch env mỗi đêm và báo qua YouSee/Slack? | Cần một máy chạy liên tục (agent Jenkins), không chạy trong app Mac được. Phụ thuộc FR-97 |
| ~~Q-P5~~ | ~~Tự duyệt PROD~~ **Đóng 23/11:** PROD do Phương áp dụng bằng phiên đăng nhập riêng; P-LEAD và P-DEV không duyệt hay ghi PROD trong Jig (FR-101) | FR-101 |
| Q-P6 | *Save to file* (chỉ ghi file trên Mac, chưa đụng AWS) có cần mã xác nhận như hiện nay không? Prototype v8 bỏ, vì mã đã hỏi ở bước *Push to AWS* (DEV vòng 3: «một bước thừa») | Fill secrets, Compare environments |
| Q-P7 | PROD có mở trong **cửa sổ riêng** (như Granted mở profile riêng cho mỗi role) không, hay chỉ cần chip và màu đỏ trong cửa sổ hiện tại? | FR-101 |
| Q-P8 | P-LEAD và P-DEV có cần **đọc** Jenkins PROD, Argo PROD (token chỉ đọc) để thấy mục PROD trong Waiting on me và tình trạng PROD không? Prototype giả định P-LEAD đọc được, P-DEV không | FR-122, FR-50 |
| Q-P9 | Có Jenkins PROD rồi thì Compare with code ở PROD so với **build của Jenkins PROD**, hay vẫn *(uses preprod build)* như FR-92? | FR-92 |
| Q-P10 | Có cần chế độ «thay toàn bộ secret của service» khi dán JSON (xoá các key không có trong bản dán) không? Mặc định hiện là merge theo từng key | FR-123 |
| Q-3.7 | Bảng lệnh hiểu câu tự nhiên («deploy order uat»)? | Cần khớp mờ hoặc gọi mô hình; chưa có bằng chứng cần |

## 5. Đã bỏ vì phục vụ kinh doanh

| Mục gốc | Nội dung | Lý do bỏ |
|---|---|---|
| 01 §1, §3 | Định vị «Release guard», bảng giữ/bỏ để bán | Định vị thương mại |
| 01 §2.3 | Điểm chặn khi bán | Phân tích để bán. Các ý có giá trị dùng nội bộ đã chuyển thành FR-100 và các câu Q-C2, Q-D1 |
| 01 §4 | Lộ trình tách khỏi CFM, chạy thử với khách, gói trả phí | Lộ trình thương mại |
| 01 §6 | Mô hình kinh doanh, giá | Kinh doanh |
| 01 §7 | Quyền sở hữu mã, trách nhiệm pháp lý, thị trường | Kinh doanh. Ý chỉ đọc mặc định ở PROD giữ lại trong FR-101 vì lý do an toàn |
| 01 §8 | Việc làm ngay: hỏi công ty, gom sự cố làm bằng chứng bán | Kinh doanh |
| A4 | Bỏ collection Postman của CFM khỏi bản phát hành | Chỉ cần khi giao cho công ty khác |
| B2 | Plugin Node/TS, Python, Java/Spring | Mã của CFM là Go; chỉ cần khi bán cho công ty khác |
| B7 (SARIF, JUnit) | Định dạng cho GitHub, CI của khách | Phần cần cho GitLab nằm ở FR-99 |
| C7 | Mô hình mối đe doạ, kiểm định bảo mật bên ngoài | Phục vụ vòng đánh giá của doanh nghiệp mua |
| D2, 3.9 (tiếng Việt) | Tách chuỗi, thêm tiếng Việt «cho thị trường trong nước» | Lý do là thị trường; giao diện tiếng Anh là lựa chọn đã có |
| D4 | Báo lỗi, đo sử dụng | Phục vụ sản phẩm bán đại trà |
| E1 (phần GitHub Actions) | Mẫu GitHub Actions | CFM dùng Jenkins/GitLab; phần Jenkins giữ ở FR-97 |
| E5 | Tài liệu cài < 15 phút, repo mẫu cho khách | Cho khách chạy thử |
| E6 | Bảng chỉ số lỗi đã chặn | «Bằng chứng để bán» |
| F2, F3, F4, F5 | Máy chủ nhóm, phân quyền theo env, SSO doanh nghiệp, giấy phép | Gói Team/Enterprise |
| 3.3 (một phần), 3.8 | Lý do «để demo và bán», «điểm khác biệt khi bán» | Bỏ lý do, giữ tính năng (FR-103, FR-107) vì dùng được nội bộ |

## 6. Ghi chú đối chiếu hai tệp gốc với mã

- 01 §2.1 ghi «tmux riêng `fa-cau`»: đúng với tmux ở Mac. Từ AC-114, Host còn có tmux riêng `-L jig`.
- 01 §2.1 ghi «tối đa 6 phiên, tự ngắt sau 4 giờ»: đúng với 1.14.3.
- 02 §2.2 #6 «chế độ tối chưa rõ»: `ui/token.css` đã khai hai theme (FR-61). Phần còn thiếu chỉ là đo tương phản màu `--vua` ở theme tối; gộp vào FR-58 khi làm.
- 02 §2.2 #5 đếm `aria-*` theo tệp (shell 40, API 22, Setup 6): chưa đo lại. FR-58 đo bằng Tab trong app thật nên là thước đo đúng hơn.
