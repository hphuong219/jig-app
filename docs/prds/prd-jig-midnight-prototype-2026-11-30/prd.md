---
title: "Jig Midnight: làm Jig khớp 1:1 với prototype góp ý 30/11"
status: draft; Phương chốt cả 14 câu của §10 ngày 30/11, chờ ký để khai đơn vị
created: 2026-11-30
updated: 2026-11-30
---

# PRD: Jig Midnight, khớp 1:1 với prototype

> **Đọc nhanh.**
> - **Nguồn:** góp ý của Khoa Le Van trên Jig 1.22.0, kèm prototype tương tác. Phương chuyển ngày 30/11, bản gốc ở `~/Downloads/Archive (1)` trên Mac. Bản chép trong thư mục này: `gop-y-goc.md` và `prototype/` (mở `prototype/index.html`).
> - **Điều kiện quan trọng nhất:** màn hình Jig phải **map 1:1 với prototype**. «1:1» được định nghĩa ở §2 và đo bằng máy ở §8: bố cục, component, nhãn, tập giá trị, hằng số, khuôn rỗng và đang tải, chuyển động. Mỗi màn có cặp ảnh prototype ‖ app ở 1440×900 và 1180×760. Chỉ được lệch ở những dòng ghi trong bảng miễn trừ §9.
> - **Phạm vi:** khung chung (theme Midnight, logo, component, chuyển động), Waiting, Jenkins, GitLab, Argo CD, Secrets, SSH, API, Setup. Bỏ vai (FR-109) và hai khoá theo vai.
> - **Chia mã theo màn (Phương yêu cầu 30/11):** mỗi màn một thư mục riêng (trang, đường của cầu, xử lý, test). Sửa một màn không chạm tệp của màn khác; máy kiểm ranh giới (FR-215). Đây là bước đầu tiên, làm trước khi dựng lại màn nào.
> - **Đã chốt 30/11:** Q-M1 và Q-M2 theo prototype (SSH gộp terminal và tệp vào một hàng tab; mã xác nhận chỉ ở chỗ prototype hỏi); Q-M4 **không bỏ** tính năng nào của 1.22; Q-M12 giữ cỡ chữ prototype, nâng tương phản; Q-M3 hộp duyệt build theo prototype; Q-M5 Retrigger Helm là chạy lại stage Helm; Q-M14 **PT có Approval** (thay Q-G4). Bảy câu còn lại (Q-M6 đến Q-M11, Q-M13) theo đề xuất.
> - **Mã:** FR-167 đến FR-215; AC-260 đến AC-313 là số dự kiến, nối tiếp AC-259 (FR-147 đến FR-158, AC-224 đến AC-243 đã dành cho PRD Tests). Chỉ khai vào `.shield/units.toml` khi Phương đồng ý.
> - **Thay PRD cũ ở:** FR-50 tiêu chí 3 (Waiting chỉ đọc), FR-109 (chọn vai), FR-125 (thứ tự rail, nếu Phương chốt bỏ), FR-159 (*Builds awaiting approval* ở trang Jenkins), FR-161 (chu kỳ 15/60 giây), FR-163 (cột Argo), FR-165 («không follow»), FR-166 («không có Actions ở prod»), §6 chuyển động và §7 «Argo PROD chỉ đọc» của `prd-jig-jenkins-argo-mot-env-2026-11-27`. Chi tiết ở §11.
> - **Kiểm kê từng màn** (do một agent mỗi màn đọc hết prototype và đối chiếu mã Jig 1.22.2): `kiem-ke/<màn>.md`. Mục B của mỗi tệp là danh sách nhãn nguyên văn; đó là phần hợp đồng của phép đo P2 (§8).

## 1. Yêu cầu gốc

Toàn văn ở `gop-y-goc.md`. Tóm theo mục:

| Mục góp ý | Ý chính | FR |
|---|---|---|
| §0.1 | Logo chính chủ trên rail và đầu trang; Jenkins trong huy hiệu tròn nền sáng | FR-168 |
| §0.2 | Theme Midnight, mọi màu là token trong một tệp theme; animation tinh tế; viền đỏ PROD | FR-167, FR-169, FR-170 |
| §0.3 | Jenkins và Argo có hai cụm NON-PROD, PROD; mỗi cụm một URL và token; không bao giờ dùng lẫn | FR-172 |
| §0.4 | Không giới hạn ghi theo vai; mọi thao tác ghi có popup; thao tác nguy hiểm gõ tên env | FR-171, FR-173 |
| §1 | Waiting: chỉ GitLab và Jenkins; duyệt build chuyển sang đây; Approval ở PT, UAT, PREPROD, PROD (Q-M14); tích sẵn; đọc lại 30 giây | FR-174 đến FR-178 |
| §2 | Jenkins: một env, sort theo lần trigger, stepper, đọc lại 10 giây, Why failed ngắn, Replay bỏ Security Scans, Retrigger Helm | FR-179 đến FR-185 |
| §3 | GitLab: Close MR, bỏ approve, Merge khoá kèm lý do, bộ lọc, drawer chi tiết | FR-186 đến FR-191 |
| §4 | Argo: tab env, service kèm tag, health, sync, pod, lần sync; Refresh secret key, Delete ReplicaSet, link svc và HTTPRoute, log có search; PROD ghi được | FR-192 đến FR-199 |
| §5 | Secrets: chọn profile theo tên, Sign in SSO, SM của workspace, Hold to reveal từ tệp đã fetch | FR-200 đến FR-204 |
| §6 | SSH: không chia env, hàng host trên Explorer, tràn màn hình, Jump into folder, Explorer đọc lại 10 giây | FR-205 đến FR-208 |
| §7 | Setup: chia tab, bỏ chọn vai, General có bảng endpoint 2×2, Connections tách NON-PROD và PROD | FR-209 đến FR-213 |
| §8 | API: tút UI theo Midnight, không đổi chức năng | FR-214 |
| Phương, 30/11 | «Lần triển khai này chia code theo từng màn hình… sau này có chỉnh sửa cũng không bị tác động đến các màn không chỉnh sửa» | FR-215 |

**Bảy quyết định đã chốt trong buổi góp ý** (bảng cuối của `gop-y-goc.md`). PRD này coi chúng là luật, đứng trên prototype:

| # | Chốt |
|---|---|
| Q-G1 | Argo: nút restart chính là xoá ReplicaSet, chấp nhận gián đoạn service |
| Q-G2 | Argo PROD được ghi, phải gõ tên env PROD |
| Q-G3 | Jenkins: replay bỏ Security Scans theo quy trình `replay` của skill jenkins (Replay API, sửa mainScript); Sonar nằm trong stage Security Scans |
| Q-G4 | Jenkins: Approval chỉ ở UAT, PREPROD, PROD. **Phương sửa 30/11 (Q-M14): PT cũng có Approval**; chỉ SIT không có |
| Q-G5 | Secrets: xem giá trị bằng cách đọc tệp đã fetch trên máy, không gọi AWS |
| Q-G6 | Secrets: chỉ hiện tên profile (người dùng tự đặt trùng AWS Account Name) |
| Q-G7 | SSH: không chia env, layout như hiện tại, tràn màn hình |

## 2. «Map 1:1» nghĩa là gì

Prototype là bản đã ký. Màn hình Jig là bản dựng. Hai bản **khớp 1:1** khi phép đo §8 không ra lệch nào ngoài bảng §9.

**L1. Hợp đồng là cái prototype vẽ ra được.** Mọi thứ người xem tới được bằng cách bấm trên prototype đều là hợp đồng, gồm:
- **Bố cục:** thứ tự các vùng từ trên xuống, thứ tự cột, số cột và bề rộng cột (giá trị `grid-template-columns` ở hai mốc 1440×900 và 1180×760), bề rộng drawer, modal, popover, cột bên kéo được (mặc định, min, max).
- **Component:** dùng đúng loại của `prototype/ui.css` (`.btn` và biến thể, `.badge`, `.seg` có pill trượt, `.tabs` có ink trượt, `.card`, `.row`, `.callout`, `.skel`, `.empty`, `[data-tip]`, drawer, modal, toast).
- **Nhãn tĩnh nguyên văn:** mục B của `kiem-ke/<màn>.md`. Gồm tiêu đề, dòng phụ, nút, đầu cột, tooltip, placeholder, câu rỗng, tiêu đề và nhãn nút của hộp xác nhận, toast.
- **Tập giá trị:** tab, bộ lọc, mục menu theo thứ tự, enum trạng thái và màu của từng giá trị, danh sách bước pipeline.
- **Hằng số:** chu kỳ đọc (10 giây Jenkins, 30 giây Waiting, 10 giây Explorer SSH), ngưỡng tô vàng (build chờ 60 phút, MR 120 phút), thời gian toast 3,2 giây, giới hạn tìm (Go to File 40, Find 60), khuôn chuỗi thời gian (`just now`, `N min ago`, `N h ago`, `N d ago`).
- **Khuôn rỗng và đang tải:** câu, icon, nút của trạng thái rỗng; skeleton đúng số hàng và khung cột.
- **Chuyển động:** keyframe và thời lượng ghi ở mục E của từng kiểm kê; `prefers-reduced-motion` ép về 1 ms.
- **Màu:** chỉ token của `prototype/theme/midnight.css` (FR-167).

**L2. Nhánh prototype không bao giờ chạy thì không là hợp đồng, nhưng phải mặc đồ của prototype.** Prototype không có trạng thái lỗi đọc, 403, phiên hết hạn, workspace nhiều Project, danh sách bị cắt (2 000 tệp, 100 MR), thiếu URL cụm, mất kết nối. Jig giữ câu và hành vi 1.22 cho các nhánh này, vẽ bằng component prototype (`.callout.err`, `.empty`, `.badge`). Phép đo §8 không tính chúng là lệch.

**L3. Phần mô phỏng không làm.** Mục G1 của mỗi kiểm kê liệt kê phần chỉ có để prototype chạy được: dữ liệu giả, `setTimeout`, đồng nghiệp duyệt ngẫu nhiên, URL bịa, badge `Prototype · mock data`, dòng `Prototype: any 4+ characters`, terminal giả. Jig thật lấy dữ liệu thật và chờ phản hồi thật.

**L4. Chỗ prototype trái góp ý, tự mâu thuẫn, hay gỡ một lớp an toàn đang có:** Jig làm theo luật chung (FR-171, §2 L6) và ghi một dòng vào §9. Ví dụ: approve một MR không có hộp hỏi (trái §0.4), toast ghi `by someone else` trong khi hàng ghi tên người.

**L5. Tính năng 1.22 luôn hiện mà prototype không vẽ** (tab History của Jenkins, cột Commit của Argo, Settings của API…): giữ khi góp ý nói «giữ» hay Phương chốt giữ; khi đó đặt ở chỗ ghi trong §9, dùng component prototype. Không giữ thì gỡ. Mỗi tính năng như vậy là một dòng §9 hay một câu ở §10.

**L6. Thứ tự ưu tiên khi hai nguồn nói khác nhau:**
1. Bảy quyết định Q-G1 đến Q-G7.
2. Chữ của góp ý khi nói rõ (ví dụ §0.4 «mọi thao tác ghi đều có popup», §8 «không đổi chức năng»).
3. Prototype.
4. PRD cũ.
5. Mã Jig 1.22.2.

**L7. Prototype đóng băng.** Bản trong `prototype/` là bản đo. Mã băm 16 ký tự đầu của `sha256` ở Phụ lục A. Sửa prototype phải có Phương đồng ý và cập nhật mã băm; phép đo luôn ghi mã băm đã dùng.

## 3. Hiện trạng (đọc mã 30/11, `jig-1.21.4` `7eb3fa4`, Jig 1.22.2)

Chi tiết từng khả năng (CÓ, CÓ MỘT PHẦN, MỚI, kèm tệp và dòng) ở mục F của từng kiểm kê. Tóm các điểm làm thay đổi kế hoạch:

| Điều | Ở đâu | Hệ quả |
|---|---|---|
| Màu và component là `ui/token.css`, `ui/thanh-phan.css`, theme sáng tối theo macOS | `ui/`, `shell.html` | Phải dựng lớp token Midnight và đổi tên token, xem `kiem-ke/khung.md` |
| Duyệt build ở trang Jenkins; Waiting chỉ đọc (FR-50) | `cau/trang/jenkins.js` `veCho`; `cau/trang/cho.js` | Dời duyệt sang Waiting (FR-176) |
| PT được coi là có Approval | `du_an.py:26` `NOT_APPROVABLE = {DEV, SIT}` | Đúng, giữ nguyên (Q-M14) |
| Waiting chỉ đọc cụm nonprod; cầu đọc 300 giây, trang hỏi 60 giây | `jenkins_cfm.py:346`; `cau/waiting.py:19` | Đọc cả cụm prod; chu kỳ 30 giây |
| Bảng Jenkins không đọc stage của từng job; đệm `/bang` 30 giây | `jenkins_cfm.py:156`; `cau/jenkins.py:100` | Stepper mọi hàng và đọc 10 giây cần đường đọc mới (§7) |
| Skill jenkins đi kèm Jig không có lệnh replay | `bo-skill/jenkins/scripts/jenkins.py` | Viết `replay` (FR-182) |
| Argo: mọi đường đọc và ghi chặn cụm prod; token Argo PROD chỉ trong phiên PROD | `argo_token.py:132-136,177`; `cau/argo_xoa.py:114`; `cau/prod_session.py:184` | Client theo cụm (FR-172, FR-199) |
| Skill Argo chỉ đọc Pod và Secret từ resource-tree | `bo-skill/argo/scripts/argo.py:31` `TREE_KINDS` | Delete ReplicaSet cần thêm kind (FR-195) |
| Log Argo cứng `follow=false` | `argo_token.py:377` | Live tail là đường mới (FR-198) |
| Service và HTTPRoute: skill đọc ở managed-resources, không ở resource-tree | `bo-skill/argo/scripts/argo.py:656` `cmd_routes` | Góp ý ghi «resource-tree» là nhầm; đọc theo skill (FR-196) |
| URL cụm ở `to_chuc.py`; ô PROD rỗng thì dùng chung URL nonprod | `to_chuc.py:31-43,196-203` | Trái §0.3; đổi luật (FR-172) |
| Setup là một trang cuộn 13 khối, không tab | `cai_dat.html:275` | Dựng lại theo tab (FR-209) |
| Vai và hai khoá theo vai nằm rải ở cầu, shell, trang, test | `kiem-ke/setup.md` mục F1 | Gỡ có danh sách (FR-173) |
| `role.prod_gate` gánh luôn chốt phiên PROD | `cau/role.py:125-131` | Chuyển chốt phiên sang `prod_session` trước khi xoá `role.py` |
| SSH: hàng Host trên Explorer đã có; terminal là panel dưới, có nút ⋯ Session | `shell.html:122-133`; `ssh/trang.html:8-10` | Chốt theo prototype: một hàng tab chung, bỏ panel dưới; việc của ⋯ Session dời vào menu tab (FR-205) |
| Explorer không tự đọc lại; mỗi thư mục một lời gọi | `cau/ssh/files.py:64-80` | Đọc gộp (FR-208) |
| Secrets có 7 mục; prototype có 5 tab | `cau/trang/secret.html:3` | Fetch gộp vào tab Secrets; Fill secrets, Compare with code, Add missing fields, Paste JSON giữ, đặt theo Q-M6 (FR-204) |
| Hold to reveal làm value đi vào trang | `kiem-ke/secret.md` mục F | Ngoại lệ thứ hai của FR-18, cạnh Fill secrets (FR-203) |
| Mã của nhiều màn nằm chung tệp: `cau/jenkins.py` (723 dòng) phục vụ Jenkins, MR GitLab, Tags và duyệt build; `jenkins_cfm.py` (647 dòng) trộn Jenkins, GitLab và `waiting_on_me`; Explorer SSH nằm trong `shell.html` (1 287 dòng) cùng rail, palette, PROD; mọi đường của mọi màn khai ở `cau/server.py` và ba bảng chung của `cau/routes.py`; `cau/trang/chung.js` giữ cả helper lẫn luật riêng của từng màn (`khoaProdEnv`, `chiXem`) | `cau/`, `shell.html`, `cau/routes.py:19-40` | Sửa một màn dễ làm hỏng màn khác. Chia theo màn trước (FR-215) |

## 4. Yêu cầu

FR viết theo **Cho … thì …**. Nhãn trong `code` là nguyên văn của prototype. Khi FR nói «như prototype» mà không kể hết, danh sách đủ nằm ở mục B và C của kiểm kê màn đó; đo bằng P1 đến P4 (§8).

### 4.0 Chia mã theo màn

#### FR-215: Mỗi màn một thư mục, ranh giới có máy kiểm
Phương yêu cầu 30/11: chia mã theo từng màn để sau này sửa một màn không tác động tới các màn khác.

- **Cho** tám màn (Waiting `cho`, Jenkins `jenkins`, GitLab `git`, Argo CD `argo`, Secrets `secret`, SSH `ssh`, API `api`, Setup `setup`), **thì** mỗi màn một thư mục `man/<màn>/` chứa mọi thứ chỉ màn đó dùng:
  - `trang/`: HTML, JS, CSS của màn;
  - `cau/`: đường (route) và xử lý phía cầu của màn, kèm bảng phạm vi (`PROJECT_GET`, `PROJECT_POST`, `MAC_POST`) của riêng màn;
  - `tests/`: test đơn vị, e2e và `probe` 1:1 của màn;
  - `README.md` ngắn: màn làm gì, đường nào, đọc nguồn nào.
- **Cho** phần dùng chung, **thì** chỉ ba chỗ, và chỉ chứa thứ không thuộc riêng màn nào:
  - `ui/`: theme Midnight, `ui.css`, helper `jig.js` (envTabs, tabs, modal, confirm, drawer, toast, popover, chip đọc tự động, poller, stepper, guard), logo;
  - `nguon/<nguồn>/`: client đọc và ghi theo nguồn dữ liệu: `jenkins`, `gitlab`, `argo`, `aws`, `ssh`. Không có luật giao diện, không có câu chữ của màn;
  - `cau/` lõi: server, bộ định tuyến, runner, config, mã xác nhận, Activity, phiên PROD, workspace.
- **Cho** một màn cần dữ liệu của nguồn mà màn khác cũng dùng (Waiting đọc build chờ của Jenkins và MR của GitLab), **thì** màn gọi `nguon/jenkins`, `nguon/gitlab`, **không** gọi mã của `man/jenkins` hay `man/git`. Prototype đang cho `cho.js` gọi `JIG.jk` của `jenkins.js`; ở Jig thật, stepper, guard, poller lên `ui/jig.js`, dữ liệu lên `nguon/`.
- **Cho** đường của cầu, **thì** mỗi màn tự đăng ký đường của mình dưới tiền tố riêng (`/jenkins/…`, `/git/…`, `/cho/…`, `/argo/…`, `/sm/…`, `/ssh/…`, `/api/…`, `/setup/…`). `cau/server.py` chỉ nạp danh sách đường của từng màn, không khai đường nào. Tên đường cũ của 1.22 (`/bang`, `/duyet`, `/mr`…) giữ làm bí danh trong một bản phát hành rồi gỡ.
- **Cho** trang, **thì** shell chỉ dựng khung (rail, topbar, palette, viền PROD) và nạp JS, CSS của màn khi mở màn đó. Lỗi JS của một màn chỉ làm hỏng màn đó: shell bắt lỗi khi dựng màn và hiện thẻ lỗi trong vùng màn, các màn khác vẫn mở được.
- **Cho** CSS của màn, **thì** mọi selector có tiền tố riêng của màn, theo prototype: `.ch-` Waiting, `.jk-` Jenkins, `.gl-` GitLab, `.ag-` Argo, `.sm-` Secrets, `.sh-` SSH, `.ap-` API, `.st-` Setup. JS của màn chỉ thêm một tên toàn cục `JIG.<màn>`.
- **Cho** tách mã hiện có, **thì** chuyển như sau (chi tiết ở §7):
  - `cau/jenkins.py`: phần build, replay, trigger về `man/jenkins/cau`; duyệt build về `man/cho/cau` (FR-176); MR, merge, tag về `man/git/cau`;
  - `jenkins_cfm.py`: lời gọi Jenkins về `nguon/jenkins`, lời gọi GitLab về `nguon/gitlab`, `waiting_on_me` về `man/cho/cau`;
  - Explorer, editor, terminal trong `shell.html` và `ssh/` về `man/ssh/trang`; `cau/ssh/` về `man/ssh/cau`;
  - `cai_dat.html`, `cai_dat.py`, `cau/setup.py`, `cau/connections.py` về `man/setup`;
  - `trang_api.html`, `goi_api.py`, `cau/api.py` về `man/api`;
  - `cau/argo*.py`, `argo_token.py` (phần client) về `man/argo/cau` và `nguon/argo`; `cau/sm.py`, `cau/matrix.py` về `man/secret/cau`, client AWS về `nguon/aws`;
  - luật riêng của màn trong `cau/trang/chung.js` về màn đó; phần còn lại thành `ui/jig.js`.
- **Cho** máy kiểm ranh giới, **thì** `make ranh-gioi` (chạy trong `make test`) đỏ khi:
  - tệp của `man/A` import, `require` hay nạp tệp của `man/B`;
  - `nguon/` hay `ui/` import tệp của `man/`;
  - một đường của cầu được khai ngoài thư mục màn của nó, hay hai màn khai cùng một đường;
  - CSS của màn có selector không mang tiền tố của màn; JS của màn tạo tên toàn cục khác `JIG.<màn>`;
  - một đường của màn không có trong bảng phạm vi của màn (thay quét `server.py` của `tests/pham_vi.py`).
- **Cho** sửa một màn, **thì** `make test-man MAN=<màn>` chạy test của màn đó cùng test hợp đồng của các `nguon/` màn đó dùng; sửa `ui/`, `nguon/` hay `cau/` lõi thì chạy test của mọi màn và cổng 1:1 của mọi màn. `make test-doi` tự suy màn nào bị chạm từ `git diff`.
- **Cho** commit, **thì** mỗi commit chỉ chạm một màn, hoặc chỉ chạm phần chung; mã đơn vị trong message nêu màn. `deploy.sh`, `build-app.sh` chép cả `man/`, `nguon/`, `ui/`.
- **Cho** đợt tách, **thì** làm trước mọi FR khác, **không đổi hành vi**: e2e của 1.22.2 xanh nguyên trước và sau khi tách.

Các FR dưới đây dựng lại từng màn **bên trong thư mục của màn đó**.

### 4.1 Khung chung

#### FR-167: Theme Midnight là nguồn màu duy nhất, có hệ theme
- **Cho** mọi trang của Jig (shell, các màn, Setup, hộp thoại), **thì** màu chỉ đến từ token của một tệp theme, bộ token đúng tên và đúng giá trị như `prototype/theme/midnight.css` (bề mặt `--bg` … `--glass`, viền, chữ `--ink` … `--ink-inv`, nhấn, ý nghĩa `--ok` … `--idle` kèm `-soft`, `-ink`, màu env `--env-sit` … `--env-prod`, màu workspace `--ws-1` … `--ws-5`, `--brand-tile`, bóng, glow, skeleton, selection), cùng nhóm không phải màu (font, cỡ `--fs-xs` … `--fs-2xl`, khoảng `--s-1` … `--s-9`, bo `--r-1` … `--r-full`, chiều cao `--h-row`, `--h-btn`, `--h-btn-sm`, `--h-input`, `--rail-w`, easing, `--d-1` … `--d-3`).
- **Cho** tệp CSS, JS, HTML của trang (trừ tệp theme), **thì** không có mã màu thô (`#hex`, `rgb()`, `rgba()`, `hsl()`); được dùng `color-mix(in srgb, var(--x) N%, transparent)`. Máy kiểm: `make kiem-mau` chạy `rg` trên `ui/`, `cau/trang/`, `ssh/`, `shell.html`, `cai_dat.html`, `trang_api.html`, ra 0 dòng.
- **Cho** người thêm theme, **thì** chỉ cần chép tệp theme thành `theme/<tên>.css`, đổi selector thành `html[data-theme="<tên>"]` và giá trị; không màn nào phải sửa. Setup › Appearance liệt kê theme có trong thư mục (FR-212).
- **Cho** token của Jig 1.22 (`ui/token.css`) có tên khác, **thì** đổi hẳn sang tên Midnight, không giữ hai bộ tên song song. Bảng đổi tên ở `kiem-ke/khung.md` mục 5.
- **Cho** màu Midnight không có (21 màu terminal `--tm-*`, 9 màu tô mã `--t-*` của 1.22), **thì** thêm vào tệp theme Midnight, chọn trên nền `--bg` sao cho đạt tương phản 4.5:1; ghi bảng giá trị vào PRD khi chốt (§9 M-K5).
- **Cho** 9 màu thương hiệu trong `icons-brand.js`, **thì** là ngoại lệ duy nhất của luật không mã thô, khai trong danh sách cho phép của `tests/ui_kiem.py` kèm lý do.
- **Cho** font, **thì** cùng chuỗi như prototype (`"Inter", system-ui, …`; `"JetBrains Mono", ui-monospace, Menlo, …`). Prototype không nạp tệp font nào, nên trên Mac cả hai bên hiện bằng font hệ thống; Jig không nạp thêm font để giữ 1:1.
- **Cho** sàn tiếp cận (Q-M12, chốt 30/11), **thì** cỡ chữ và kích thước nút giữ đúng prototype (`--fs-xs` 11,5 px, nhãn rail 10,5 px, `.btn.sm` 26 px); FR-61 và AC-116 được nới cho theme Midnight. Tương phản nâng vừa đủ sàn, đổi đúng hai chỗ:
  - `--ink-3`: `#6E7896` → `#828BA5` (4,55:1 trên `--surface-3`, 5,34:1 trên `--surface`; trước là 3,53 và 4,14);
  - token mới `--line-control: #636D8C` cho viền `.input`, `.select`, ô tích (3,02:1 trên `--surface-3`; trước `--line-strong` chỉ 1,39 đến 1,77). `--line-strong` giữ nguyên cho viền card, bảng.
  
  Hai giá trị này là lệch có chủ đích (§9 M-K8); `tests/ui_kiem.py` kiểm tương phản trên theme Midnight.
- **Cho** theme (Q-M9), **thì** chỉ có Midnight (nền tối) cho tới khi có theme sáng; bỏ «Same as macOS / Light / Dark» của 1.22. Theme sáng sau này là một tệp theme thêm vào (FR-167).

#### FR-168: Logo chính chủ
- **Cho** rail và đầu trang, **thì** dùng logo chính chủ như `prototype/icons-brand.js` (simple-icons, CC0): Jenkins, GitLab, Argo CD, AWS (`amazonaws`), Postman, và trong pipeline SonarQube, Helm, Kubernetes. Màu là màu thương hiệu `c` trong tệp đó.
- **Cho** logo Jenkins ở kích thước thường, **thì** đặt trong huy hiệu tròn nền `--brand-tile`, glyph 78 % đường kính, như `JIG.brand('jenkins')`. Helm dùng ô vuông nền sáng (`tile`). Stepper dùng bản `mono` (tô `currentColor`) khi prototype dùng `mono`.
- **Cho** mục rail, **thì** thứ tự, nhãn, icon, phím như `prototype/app.js` `NAV`: Waiting (hourglass), Jenkins ⌘1, GitLab ⌘4, Argo CD ⌘6, Secrets ⌘2, SSH ⌘3, API ⌘5; rồi vạch ngăn, Find ⌘⇧P, Setup ⌘,. Đầu rail là ô workspace (chữ đầu, màu workspace), bấm mở hộp `Switch workspace`.
- **Cho** đầu trang mỗi màn, **thì** `page-head` có huy hiệu logo 40×40 (logo 24 px), `h1`, dòng phụ, vùng nút bên phải, như `JIG.pageHead`. SSH không có page-head (FR-205).
- **Cho** khung cửa sổ, **thì** có topbar với crumb `● <Workspace> / <project> / <Màn>` như prototype (Jig 1.22 không có topbar). Chip Connections (FR-104), nút Activity (FR-106) và chip phiên PROD (FR-101) của 1.22 đặt ở mép phải topbar, chỗ prototype để badge `Prototype · mock data` (§9 M-K1). SSH ẩn topbar (FR-205).
- **Cho** kích thước rail, **thì** như prototype: rộng 72 px, ô 60×54, icon 22 px; chữ nhãn 10,5 px như prototype (Q-M12). Sửa test AC-144 đang ghim 52 px.
- **Cho** ô workspace, **thì** hình như prototype (ô màu 44 px, một chữ cái). Bấm mở menu workspace của 1.22 (số việc chờ theo workspace, `All projects`, `Open in new window`, `New workspace…`, `Manage workspaces…`) vẽ bằng popover của prototype, vì hộp `Switch workspace` của prototype chỉ là mô phỏng một danh sách (§9 M-K2).
- **Cho** palette `Find any action` (⌘⇧P), **thì** hình như prototype (modal 560, ô `Type a command…`), tập lệnh và ↑↓, cột phím của 1.22 (~45 lệnh) (§9 M-K4).

#### FR-169: Bộ component và helper dùng chung
- **Cho** mọi màn, **thì** dùng một bộ component dựng theo `prototype/ui.css` và helper theo `prototype/app.js`, không màn nào tự dựng lại:
  - `envTabs`: thanh env `.seg` có pill trượt, chấm màu env; aria `Environment`. Thay `lamThanhEnv` (FR-101) về hình thức, giữ hành vi khoá env khi đang có việc (`ban`).
  - `tabs`: tab gạch chân có ink trượt; nhận HTML trong nhãn (để gắn số đếm, logo).
  - `modal`, `confirm` (có `typeToConfirm`, Enter bấm nút khi đã bật, Esc huỷ, bấm nền huỷ), `drawer` (rộng theo tham số, `min(w, 96vw)`, Esc đóng, bấm nền đóng), `toast` (góc màn, `role=status`, tự tắt sau 3,2 giây, bốn loại ok, err, warn, info), `copy` (chép và toast `Copied: …`), `ago` (khuôn chuỗi §2).
  - Chip «đọc tự động»: vòng đếm ngược, chữ `Updated just now · next in Ns` / `Updated Ns ago · next in Ns`, `… · paused` khi có hộp đang mở, `Reading <nguồn>…` khi đang đọc. Dùng ở Jenkins, Waiting, Explorer SSH.
  - Popover (`position: fixed`, bật lên trên khi gần đáy, Esc, bấm ngoài): đưa lên dùng chung từ `argo.js` của prototype.
- **Cho** cửa sổ 1180×760 và 1440×900, **thì** không màn nào cuộn ngang trang (CONTRACT của prototype).
- **Cho** nút bị khoá, **thì** có lý do bằng chữ (tooltip hay dòng phụ) như Jig 1.22, kể cả chỗ prototype khoá mà không ghi lý do (§9 M-K3).

#### FR-170: Chuyển động
- **Cho** các chuyển động ở mục E của từng kiểm kê, **thì** Jig chạy đúng keyframe và thời lượng đó: hàng vào lần lượt (`rowIn` 320 ms, trễ 28 ms mỗi hàng), skeleton khi tải, pill và ink trượt, số đếm nảy khi đổi, hàng nháy khi đổi trạng thái, hàng rời danh sách (thu chiều cao), modal `pop`, drawer `slideIn`, toast `toastIn`.
- **Cho** `prefers-reduced-motion`, **thì** mọi animation và transition về 1 ms (ui.css:15 của prototype). Setup › Appearance có `Motion: Full / Calm` (FR-212): Calm bỏ chuyển động trang trí (stagger, viewIn), giữ chuyển trạng thái.
- **Cho** hiệu ứng chỉ nên chạy cho phần tử mới, **thì** không chạy lại khi vẽ lại cả khối (prototype nháy cả hàng tab SSH và cả khối terminal mỗi lần vẽ; §9 M-S7).
- Shimmer và hoạt ảnh lặp vô hạn của prototype (skeleton, thanh nối stepper, nhịp bước Approval, ô Degraded, chấm Live) **được làm**, thay luật §6 của PRD 27/11 (§11).

#### FR-171: Luật xác nhận cho mọi thao tác ghi (§0.4)
- **Cho** mọi thao tác ghi (trigger, approve, reject, replay, retrigger, rebuild, merge, close, approve và bỏ approve MR, tag, sync, xoá pod, xoá ReplicaSet, nạp lại secret, fetch, push, xoá tệp, lưu tệp trên host, gửi request ghi), **thì** có hộp xác nhận kiểu `JIG.confirm`, kể cả chỗ prototype ghi ngay không hỏi (§9 M-G1).
- **Cho** thao tác nguy hiểm (restart, xoá, mọi ghi ở PREPROD và PROD), **thì** hộp đòi gõ tên env (`Type <ENV> to confirm`). Chỗ prototype đòi gõ ở cả env thấp hơn (Trigger, Sync, Fetch, Push, Reload secrets ở mọi env) thì làm như prototype.
- **Cho** mã xác nhận (Q-M2, chốt 30/11 theo prototype), **thì** chỉ hỏi ở đúng chỗ prototype hỏi:
  - Jenkins: Replay, Retrigger Helm, Rebuild, Trigger builds (ô `Confirmation code` của hộp guard và bước 2 drawer Trigger);
  - Waiting: Approve, Reject build;
  - API: gửi request ghi ở env không phải PREPROD, PROD (hộp `Confirmation code`, ô `Your code`); PREPROD, PROD gõ tên env thay cho mã.
  
  GitLab (approve, bỏ approve, merge, close, tag), Argo (sync, xoá pod, xoá ReplicaSet, nạp lại secret), Secrets (fetch, push, xoá tệp, reveal), SSH (lưu, xoá tệp) **không hỏi mã**; an toàn của các chỗ này là hộp xác nhận, gõ tên env và phiên PROD. Cầu bỏ kiểm mã ở các đường tương ứng (`/mr/duyet`, `/mr/gop`, `/mr/gop-nhieu`, `/tag/chay`, `/argo/sync`, `/argo/xoa`, `/sm/fetch`, `/sm/day`, `/sm/xoa`, `/sm/luu`) và giữ ở các đường Jenkins, Waiting, API kể trên, để trang và cầu khớp nhau.
- **Cho** câu của thẻ Setup › Security › `Confirmation code`, **thì** liệt kê đúng chỗ còn hỏi mã: prototype ghi «merge, tag, push, edit secrets», trái với chính các màn của nó (§9 M-ST12).
- **Cho** env PROD, **thì** hộp có callout đỏ (`PRODUCTION · Jenkins PROD` ở Jenkins, Waiting; `This is PROD. Users see the restart.` ở Argo) và nút xác nhận kiểu `danger`.
- **Cho** đang làm việc với env PROD (thanh env, tab Jenkins của Waiting ở PROD), **thì** viền đỏ cả cửa sổ như FR-101 (3 px, màu `--env-prod`; góp ý §0.2 «giữ như FR-101»; prototype vẽ 2 px quanh vùng main, §9 M-K6). Viền đi theo env của màn đang mở, không theo env chung khi màn đó không có env (§9 M-W5). Mở lại Jig không tự vào PROD.

#### FR-172: Hai cụm NON-PROD và PROD cho Jenkins và Argo (§0.3)
- **Cho** một env, **thì** cụm của nó: PROD đi cụm PROD; SIT, PT, UAT đi NON-PROD; PREPROD theo lựa chọn `PREPROD uses` ở Setup › General (mặc định NON-PROD).
- **Cho** mọi lệnh đọc và ghi tới Jenkins hay Argo (bảng, approve, replay, retrigger, rebuild, log, sync, why, xoá, log pod, link service), **thì** dùng URL và token của đúng cụm của env. Không bao giờ dùng token NON-PROD gọi cụm PROD hay ngược lại.
- **Cho** ô URL PROD ở Setup › General để trống, **thì** env PROD báo `Not set` kèm đường về General, không dùng chung URL nonprod như 1.22 (`to_chuc.cluster_url`).
- URL lấy từ Setup › General (FR-210), lưu ở `to-chuc.json` như nay; biến môi trường vẫn thắng.

#### FR-173: Bỏ vai và hai khoá theo vai
- **Cho** Setup, **thì** không còn khối `What do you mainly do?`. Rail chỉ do Setup › Tools quyết (FR-213).
- **Cho** cầu và trang, **thì** gỡ `cau/role.py`, `khoa_prod`, `chi_doc_secret`, `/vai`, `/vai/cong-cu`, `/vai/xong`, `PROD_LOCK` và `Copy request for DevOps` (`cau/request.py`). Danh sách đủ chỗ gọi và test sẽ vỡ ở `kiem-ke/setup.md` mục F1.
- **Cho** chốt phiên PROD (`role.prod_gate` hiện gọi `prod_session.refusal()`), **thì** chuyển sang `prod_session` trước khi xoá `role.py`. Ghi PROD vẫn cần phiên PROD (Setup › Security › `Sign in to PROD…`).
- **Cho** cờ «đã xong Setup» của FR-96 (đang ở `vai.json`), **thì** gỡ cùng chế độ Setup theo bước (Q-M8).
- **Cho** mọi người dùng, **thì** ghi được ở mọi env, kể cả PROD và Secrets; an toàn đến từ FR-171 và phiên PROD.

### 4.2 Waiting

#### FR-174: Hai tab GitLab và Jenkins, có số
- **Cho** người dùng mở Waiting, **thì** page-head `Waiting on me`, dòng phụ `Approvals in <WS> that need you — act right here.`, nút `Refresh`; dưới là đúng hai tab theo thứ tự **GitLab**, **Jenkins**, mỗi tab có logo 16 px và ô số (`0` thì xám).
- **Cho** tab, **thì** mặc định Jenkins; nhớ theo hash `#cho/gitlab|jenkins` (hash thắng) và theo store.
- **Cho** số trên rail, **thì** bằng số MR cần tôi approve cộng số build đang chờ ở mọi env có Approval, theo lần đọc gần nhất; 0 thì ẩn; đổi thì nảy (`ch-bump`). Build tôi vừa duyệt trừ ngay. Nguồn lỗi thì hiện `?` như 1.22 (L2).
- Bỏ Secret drift, Argo và mọi mục khác khỏi Waiting.

#### FR-175: Tab Jenkins: thanh env có Approval
- **Cho** tab Jenkins, **thì** thanh env `Approval environment` chỉ có env có bước Approval: PT, UAT, PREPROD, PROD giao với env của workspace (Q-M14; prototype bỏ PT, §9 M-W7). Tập env lấy từ cấu hình Project (`du_an.NOT_APPROVABLE`), không gõ cứng. Mỗi nút có chấm màu env và số build đang chờ. Bên cạnh là câu `Only <envs> have an Approval step` và chip đọc tự động `Jig reads builds awaiting approval every 30 s` ở mép phải.
- **Cho** lần mở, **thì** env là env nhớ theo workspace nếu còn hợp lệ; không thì env đầu có build chờ; không thì env đầu. Env chọn ở Waiting không ghi vào env chung.
- **Cho** env không còn build chờ, **thì** khuôn rỗng `No builds waiting for approval on <ENV>` / `Builds paused at Approval on <ENV> show up here. Jig checks again every 30 s.` kèm nút `<n> waiting on <ENV2> ›` cho từng env khác còn build.
- **Cho** env PROD, **thì** đọc cụm PROD (FR-172); 1.22 chỉ đọc nonprod.

#### FR-176: Duyệt build ngay trên Waiting
- **Cho** danh sách build chờ của env đang chọn, **thì** thanh `.ch-bar` dính trên: ô chọn tất cả (có `indeterminate`), `<n> of <N> selected on [ENV]`, gợi ý (`type <ENV> and your code to approve` ở PREPROD, PROD; `approved builds continue to Helm Deploy` ở UAT), nút `Reject <n>` (danger), nút `Approve <n> on <ENV>` (ok). Không có hàng đầu cột.
- **Cho** mỗi hàng, **thì** như prototype: ô tích, tên service, tag, `#id`, badge `new` khi vừa tới, stepper pipeline và câu `Paused at Approval · next: Helm Deploy`, avatar và tên người trigger, thời gian chờ (vàng khi ≥ 60 phút), nút `Log` (drawer log) và `Open in Jenkins`.
- **Cho** thời gian chờ, **thì** tính từ lúc build dừng ở Approval (thời điểm input của wfapi), không từ lúc build bắt đầu như 1.22.
- **Cho** build mới vào hàng chờ (chưa từng thấy trong phiên), **thì** được tích sẵn; mục người dùng đã bỏ tích giữ nguyên qua mọi lần đọc lại. Sắp xếp: chờ lâu nhất trên cùng.
- **Cho** Approve hay Reject, **thì** chỉ áp cho mục đang tích của env đang chọn, qua hộp:
  - Approve: `Approve <N> build(s) on <ENV>`, `These builds continue to Helm Deploy on <ENV>:` và danh sách; nút `Approve <N>`.
  - Reject: `Reject <N> build(s) on <ENV>`, `These builds are aborted at Approval on <ENV>:`; ô `Reason (kept in Jig Activity; Jenkins does not record it)`, tối đa 200 ký tự; nút `Reject <N>` (danger). Lý do bắt buộc ≥ 3 ký tự như 1.22 (§9 M-W2).
  - PREPROD, PROD: gõ tên env. Luôn có `Confirmation code`. PROD có callout đỏ.
  - Xong: hàng trượt ra (420 ms), số giảm, toast `Approved <N> on <ENV> — deploying with Helm. View in Jenkins` / `Rejected <N> on <ENV>`.
- **Cho** lô, **thì** giữ giới hạn 20 mục và một Project mỗi lô (Jig 1.22, L2). Reject nhiều build là mới (1.22 chỉ reject từng build).
- **Cho** hộp duyệt (Q-M3, chốt 30/11 theo prototype), **thì** hộp chỉ có những gì prototype vẽ: tiêu đề, câu, danh sách build, ô lý do (Reject), gõ env (PREPROD, PROD), mã, callout PROD. Bỏ khỏi hộp và khỏi luồng duyệt của Waiting: kết quả gate và việc khoá Approve khi gate chưa qua, cảnh báo thiếu secret và `Approve anyway…`, mục *Changes to approve* (FR-53). Cầu bỏ chặn duyệt theo gate ở đường duyệt của Waiting; Activity vẫn ghi như cũ.
- **Cho** build có input mang tham số hay nhiều input (nhánh dữ liệu prototype không sinh, L2), **thì** hàng không có ô tích, ghi `Answer in Jenkins` kèm link như 1.22.

#### FR-177: Đọc lại 30 giây, giữ lựa chọn — **thay bởi D-F2 (45 s), 2026-12-16**
- **Cho** tab Jenkins đang mở, **thì** đọc lại build chờ mỗi 30 giây; tạm dừng khi có hộp đang mở hay cửa sổ ẩn. `Refresh` đọc ngay cả GitLab và Jenkins, nút thành `Reading…`; xong toast `Read GitLab and Jenkins just now`.
- **Cho** lần đọc mang build mới ở env đang xem, **thì** hàng mới trượt vào nền vàng nhạt với badge `new` và toast `<N> new build(s) waiting on <ENV> — selected for you`.
- **Cho** build đang hiện mà người khác đã xử lý, **thì** hàng mờ, ô tích bỏ và khoá, nút thay bằng badge `Approved by <Name>` / `Rejected by <Name>`, giữ 1,5 giây rồi trượt ra; toast ghi cùng tên người, không ghi `someone else` (§9 M-W3). Cầu phải đọc được người xử lý; không đọc được thì badge `Approved elsewhere` / `Rejected elsewhere`.

#### FR-178: Tab GitLab của Waiting
- **Cho** tab GitLab, **thì** danh sách MR cần tôi approve (mở, không nháp, tôi được duyệt theo `user_can_approve`, tôi chưa duyệt), cộng MR tôi vừa duyệt trong phiên để Merge ngay. Cột: ô tích hoặc ✓ `You approved` · `Merge request` · `Author` · `Pipeline` · `Approvals` (số `x/need` và chấm) · `Waiting` (vàng khi ≥ 120 phút) · `Actions`. Sắp: cập nhật lâu nhất trên cùng.
- **Cho** thanh trên, **thì** ô chọn tất cả, `<n> of <N> selected` hay `All approved — merge the ones that are ready`, gợi ý `approving does not merge · <nhóm GitLab>`, nút `Open GitLab screen`, nút `Approve <n> selected`.
- **Cho** Approve một MR, **thì** có hộp xác nhận (khác prototype, FR-171). Merge: nút khoá kèm lý do (FR-188); hộp Merge như màn GitLab (FR-188).
- **Cho** rỗng, **thì** `Nothing waiting on you in GitLab` / `No merge request needs your approval.` và nút `Open GitLab`.

### 4.3 Jenkins

#### FR-179: Danh sách build của một env, sắp theo lần trigger
- **Cho** người dùng mở Jenkins, **thì** page-head `Jenkins`, dòng phụ `<project> · builds of the environment you pick`; bên phải chip đọc tự động (`Jig reads build status from Jenkins every 10 s`), `Refresh`, nút primary `Trigger builds`. Dưới là thanh env (env của workspace) và seg chế độ `Latest builds` | `Compare environments`.
- **Cho** chế độ Latest builds, **thì**:
  - hàng ô đếm bấm được để lọc: `All builds`, `Running`, `Waiting approval`, `Failed`, `Success`. Ô `Waiting approval` có ở PT, UAT, PREPROD, PROD, ẩn ở SIT (Q-M14); bấm vào thì sang `#cho/jenkins`, tooltip `Approve these in Waiting`. `Failed` gồm cả Rejected;
  - card `Latest builds` có badge env, câu `one row per service · latest trigger first`, công tắc `Triggered by me`, ô `Filter services`;
  - bảng 5 cột: icon trạng thái (hay ô tích Replay) · `Service` (nhãn `web`/`api`, tag ảnh, `#id`, dấu `Replayed #n` hay `helm only`) · `Pipeline` (stepper, FR-180) · `Triggered` (avatar, `You` hay tên đầu, thời gian) · `Actions`. Lưới `20px minmax(170px,1fr) minmax(250px,1.1fr) 112px 336px`; ≤ 1300 px: `20px minmax(150px,1fr) 240px 100px 330px`.
- **Cho** sắp xếp, **thì** mặc định lần trigger mới nhất trên cùng; bấm `Service` (A→Z rồi đảo), `Triggered` (mới→cũ rồi đảo).
- **Cho** lọc ra 0 hàng, **thì** `No builds match.` (hay `No builds match — you have not triggered any here.` khi bật `Triggered by me`) và nút `Clear filters`.
- **Cho** tính năng 1.22 của bảng (Q-M4, chốt 30/11: không bỏ), **thì** giữ, đặt trong khung prototype (§9 M-J8 đến M-J11):
  - thời gian chạy: câu dưới stepper đã có `m:ss` (`Deployed · m:ss`, `Failed at … · m:ss`); build đang chạy thêm `· ~N min left` theo `estimatedDuration`; đầu cột `Pipeline` bấm được để xếp theo thời gian chạy;
  - build đang chạy luôn trên cùng ở cách xếp mặc định;
  - dòng `<n> repos have no build on <ENV>: …` dưới bảng;
  - cột `Project` khi workspace nhiều Project (L2).

#### FR-180: Stepper pipeline và đọc lại 10 giây
- **Cho** mỗi hàng, **thì** stepper các stage của build: Checkout, Build, Unit Test, SonarQube, Security Scans, Docker Push, Approval, Helm Deploy theo prototype; stage thật đọc từ wfapi của từng build (tên và số stage theo pipeline thật; stage không có thì ẩn như `na`). Chỉ SIT không có bước Approval (Q-M14).
- **Cho** trạng thái của một bước, **thì** một trong `todo`, `run` (vòng quay), `done`, `wait` (nhịp), `fail`, `rej`, `skip` (viền đứt), `reuse` (mờ), như prototype; tooltip `<Step> · <trạng thái>`.
- **Cho** câu dưới stepper, **thì** `Step <i>/<n> · <Step> · <m:ss>` khi chạy (đồng hồ đi mỗi giây), badge `Waiting approval` + thời gian khi chờ, `Failed at <Step> · <m:ss>`, `Rejected by <name>`, `Deployed · <m:ss>`.
- **Cho** màn Jenkins đang mở, **thì** đọc trạng thái mỗi 10 giây (góp ý §2); tạm dừng khi có hộp đang mở hay cửa sổ ẩn. Hàng đổi trạng thái nháy và toast (tối đa 3, thừa thì `<k> more builds changed`), số ô đếm nảy.
- **Cho** chuột đang trong vùng hàng, **thì** hàng không đổi chỗ; thứ tự mới áp khi chuột rời (giữ luật 1.22 cả khi focus bàn phím trong bảng).

#### FR-181: Why failed? ngắn gọn
- **Cho** build Failed, **thì** nút `Why failed?` mở khung ngay dưới hàng (nhiều khung mở cùng lúc được): `Failed at <Step>`, một dòng nguyên nhân đậm, vài gạch đầu dòng, vài dòng log trích (dòng lỗi tô đỏ), gợi ý xử lý; nút `Copy error`, `Full log`.
- **Cho** nhận diện nguyên nhân, **thì** cầu đọc log của stage hỏng và phân loại ít nhất: Sonar LCOV (`sonarScan: expected a non-empty readable LCOV report`), Sonar Quality Gate (`Quality Gate failed`), Helm (timeout, `ImagePullBackOff`), unit test, Trivy, lỗi build. Không khớp loại nào thì dòng nguyên nhân là dòng `ERROR` cuối cùng.
- **Cho** gợi ý, **thì** theo loại, nguyên văn prototype (Sonar: `Rebuilding fails the same way: the code has not changed. Replay reruns #<id> …`; Helm: `Retrigger Helm deploys the same image again — no rebuild. Check the image exists in ECR first.`; còn lại: `Fix the code and push, or rebuild if the failure is flaky.`).
- **Cho** nút trên hàng failed, **thì** theo stage hỏng: SonarQube → `Replay, skip Security Scans` (api) / `Replay, skip SonarQube` (web); Helm Deploy → `Retrigger Helm`; khác → `Rebuild`.
- **Cho** khung Why failed, **thì** thêm nút `Ask Claude about this failure` của 1.22 cạnh `Copy error`, `Full log` (Q-M4; §9 M-J9).

#### FR-182: Replay bỏ Security Scans
- **Cho** build FAILED ở stage SonarQube (log có `Quality Gate failed` hay `sonarScan: expected a non-empty readable LCOV report`), **thì** có Replay; build đang chạy hay hỏng ở stage khác thì cầu từ chối.
- **Cho** hàng Sonar hỏng, **thì** thay icon trạng thái bằng ô tích; thanh `<n> build(s) failed at SonarQube · rebuilding will not help, the code is the same. Replay them with the scan stage disabled.` có `Select all <n>` / `Clear` và `Replay <k> selected…`.
- **Cho** người dùng bấm Replay, **thì** hai bước như mọi lệnh ghi:
  1. **Kế hoạch** (`Replay plan · <n> build(s) on <ENV>`, chưa gửi gì): mỗi build có stage bị tắt (`Security Scans` cho pipeline Node, nơi Sonar và Trivy chạy song song; chỉ `SonarQube` cho pipeline static web), diff mainScript (dòng `when { expression { false } }`), số build dự kiến lấy từ `nextBuildNumber`; cảnh báo `These commits skip the Quality Gate…`; web thêm câu cache artifact; job đã có build mới hơn thì câu `Job already has a newer build #<n>…`.
  2. **Duyệt** (hộp `Replay <n> build(s) on <ENV>`, body `POST {build}/replay/run for:` …): mã xác nhận; PREPROD, PROD gõ tên env.
- **Cho** chạy, **thì** `GET {build}/replay/` lấy mainScript, tắt stage, `POST {build}/replay/run`; build mới có cause `Replayed #n`, cùng param cũ. Viết lệnh `replay` trong skill jenkins đi kèm Jig, theo quy trình của skill jenkins (Q-G3). Không dùng param.
- **Cho** xong, **thì** hàng thay bằng build mới đang chạy, bước Sonar (và Security Scans với api) là `skip`, dấu `Replayed #prev`; toast; Activity ghi một dòng mỗi build.

#### FR-183: Retrigger Helm
- **Cho** build hỏng ở Helm Deploy, **thì** nút `Retrigger Helm` (logo Helm, tooltip `Run only the Helm deploy job again, same image`); hộp `Retrigger Helm <svc> #<id> on <ENV>`, body `Starts a new build of <svc> [tag] running only the Helm Deploy job with the same image. Earlier stages are reused.`; mã; PREPROD, PROD gõ env.
- **Cho** build mới, **thì** các bước trước Helm là `reuse`, dấu `helm only`.
- **Cho** cơ chế (Q-M5, chốt 30/11: chạy lại stage Helm), **thì** dùng lệnh `replay` của FR-182 với chế độ chỉ chạy Helm: mainScript của build hỏng, mọi stage trước `Helm Deploy` gắn `when { expression { false } }`, cùng tham số nên cùng `IMAGE_TAG`. Build mới có cause `Replayed #n`; trang vẽ các stage bị tắt là `reuse`.
  - Stage Approval cũng tắt: build gốc đã được duyệt và Helm chạy lại đúng image đó. Kế hoạch ghi rõ `Approval of #<id> is reused`; Activity ghi người bấm.
  - Kế hoạch hai bước như Replay (diff mainScript, số build dự kiến); chỉ cho build FAILED ở `Helm Deploy`, từ chối build đang chạy.
  - Image không còn trên ECR thì Helm hỏng lại; Why failed sẽ báo `ImagePullBackOff` (FR-181).

#### FR-184: Rebuild
- **Cho** build hỏng ở stage khác Sonar và Helm, hay bị Rejected, **thì** nút `Rebuild`; hộp `Rebuild <svc> #<id> on <ENV>`, body `Starts a new build of <svc> [tag] from Checkout with the same parameters.`; chạy như kế hoạch Trigger cùng tag của 1.22.

#### FR-185: Duyệt dời sang Waiting; Compare; Trigger
- **Cho** build đang chờ duyệt, **thì** trang Jenkins chỉ hiện badge `Waiting approval` và link `Review in Waiting` (→ `#cho/jenkins`); bỏ *Builds awaiting approval* khỏi trang Jenkins.
- **Cho** `Compare environments`, **thì** ma trận Service × env, cột env đang chọn tô nền; ô tô khi tag khác env **ngay bên trái**; công tắc `Only differences`; nút `Trigger <n> where <ENV> differs from <SRC>` (env đầu: khoá, tooltip `<ENV> is the first env — nothing to promote from`); rỗng `All environments run the same tags.`
- **Cho** `Trigger builds`, **thì** drawer `Trigger builds on <ENV>` rộng 760 hai bước như prototype (chọn service và tag; kiểm gate và kế hoạch; gõ env và mã; `Trigger <n>`), dùng `/ke-hoach`, `/chay` của 1.22. SIT không có gate và build HEAD main như 1.22 (§9 M-J4).
- **Cho** drawer log (`#id` hay `Full log`), **thì** rộng 720, dòng chảy trực tiếp khi build đang chạy, `— <STATUS> —` khi xong.
- **Cho** tính năng 1.22 (Q-M4 không bỏ), **thì**: History (Activity log, Trigger batches) thành mục thứ ba của seg chế độ `Latest builds` | `Compare environments` | `History`; `Advanced: set params instead of the gate` và `Notify me when a build finishes` ở bước 1 và chân drawer Trigger; khối theo dõi lô vừa trigger dưới bảng (§9 M-J10, M-J11).

### 4.4 GitLab

#### FR-186: Bảng MR có bộ lọc và tìm
- **Cho** người dùng mở GitLab, **thì** page-head `GitLab`, dòng phụ là nhóm GitLab của workspace; nút `Open in GitLab` (mở trang MR của nhóm theo `GITLAB_URL`), `Refresh`. Hai tab `Merge requests` | `Tags`.
- **Cho** tab Merge requests, **thì** seg lọc `Open` · `Needs my approval` · `Mine` · `Merged` · `Closed`, mỗi nút có số; ô tìm `Search repo, title, author` (repo, tiêu đề, nhánh, tên tác giả, `!iid`).
- **Cho** bảng, **thì** 7 cột `20px minmax(0,1fr) 120px 96px 118px 70px 236px` (≤ 1240 px: `20px minmax(0,1fr) 40px 92px 96px 56px 214px`, ẩn tên tác giả và chồng avatar): ô tích · `Merge request` (repo, `!iid`, cờ `Draft`, `Conflicts`, `<N> threads`, `env`; tiêu đề; `src → tgt`) · `Author` · `Pipeline` · `Approvals` (vạch, `n/need`, ≤ 3 avatar) · `Updated` · `Actions`. Sắp: cập nhật gần nhất trên cùng.
- **Cho** Merged, Closed, **thì** đọc thêm MR `state=merged` và `state=closed` (giới hạn số và khoảng thời gian, §7). `Mine` cần `username` của người dùng.
- **Cho** rỗng, **thì** câu theo lọc, nguyên văn `kiem-ke/git.md` B4; có từ tìm thì nút `Clear search`.

#### FR-187: Approve và bỏ approve
- **Cho** MR tôi duyệt được, **thì** nút `Approve`; đã duyệt thì nút `Approved` (tooltip `Click to remove your approval`), bấm lại để bỏ approve (`POST …/unapprove`). MR của tôi mà GitLab không cho tự duyệt: badge `Yours` (theo `user_can_approve`, không theo «là tác giả»).
- **Cho** mỗi lần approve hay bỏ approve, **thì** có hộp xác nhận (FR-171). Đang gửi: `Approving` / `Removing`. Xong: vạch nảy; MR thành mergeable thì nút Merge sáng hai lần; toast `Approved <key> · <n> of <need>[ · ready to merge]. Approving does not merge.` / `Removed your approval from <key>`.
- **Cho** chọn nhiều, **thì** thanh nổi ở đáy: `<n> selected`, `<a> to approve · <m> ready to merge`, `Clear`, `Approve <a>`, `Merge <m>`, ⌘↵. Giữ giới hạn 20 và một Project mỗi lần (L2).

#### FR-188: Merge khoá kèm lý do; squash và delete branch
- **Cho** MR chưa merge được, **thì** nút `Merge` khoá, tooltip là lý do. Năm lý do của prototype theo thứ tự: `Draft — mark as ready first`, `Has conflicts — rebase on <tgt>`, `Pipeline failed`, `Pipeline must pass (running|pending)`, `Needs <k> more approval(s)`, `<N> unresolved thread(s)`. Cầu suy từ `detailed_merge_status` và trường MR; các lý do khác GitLab trả mà 1.22 đã có (`need_rebase`, `blocked`, `requested_changes`, `checking`, không có quyền merge) giữ câu 1.22 (L2).
- **Cho** GitLab cho merge mà pipeline chưa qua, **thì** màn Git để mở và ghi rõ tình trạng pipeline ở hộp Merge; Waiting khoá (D-132, Authority 24/12/2026).
- **Cho** hộp Merge, **thì** `Merge <repo> !<iid>` (một) hay `Merge <N> merge requests` (nhiều, kèm `Merged one at a time in this order. Jig stops at the first one that fails.`); hai công tắc `Squash commits` / `One commit on <tgts>` và `Delete source branch` / `After the merge succeeds`; ô `Type <tgts> to confirm`; chân `Jig reads each merge request again before sending. A merge cannot be undone.`; không hỏi mã (Q-M2).
- **Cho** mặc định công tắc, **thì** một MR lấy `squash` và `force_remove_source_branch` của MR. Nhiều MR (Q-M7): một bộ công tắc cho cả lô như prototype; các MR cùng giá trị thì công tắc lấy giá trị đó; khác nhau thì công tắc ở trạng thái `Mixed`, không bấm thì mỗi MR giữ cài đặt riêng (cầu gửi giá trị của từng MR); bấm thì áp một giá trị cho cả lô.
- Gửi `squash` và `should_remove_source_branch` khi merge (1.22 chỉ gửi `sha`).

#### FR-189: Close MR
- **Cho** MR đang mở, **thì** nút icon `Close merge request` trên hàng và nút `Close` trong drawer; hộp danger `Close <repo> !<iid>?`, body `The merge request is closed on GitLab, not merged. The branch <src> stays. Anyone can reopen it on GitLab.`, nút `Close merge request`.
- **Cho** chạy, **thì** `PUT …/merge_requests/:iid` với `state_event=close`; hàng trượt ra nền đỏ nhạt; toast `Closed <key>`; Activity ghi một dòng. GitLab từ chối vì quyền thì câu lỗi của GitLab (L2).

#### FR-190: Drawer chi tiết MR
- **Cho** bấm hàng hay Enter trên hàng, **thì** drawer rộng 720: tiêu đề `<repo> !<iid>`, dòng phụ `<src> → <tgt> · opened by <tên> · updated <ago>`, nút Approve/`Unapprove`, Merge, Close; thân theo thứ tự: tiêu đề MR; badge pipeline, `<n> of <need> approvals`, `Conflicts`, `<N> unresolved threads`, `· Merge blocked: <lý do>`; các chặng pipeline (job thật của pipeline, không phải 4 chặng giả); callout `Jig check · new env variables` (đọc note `MARK` của `jig_mr.py`); `Description`; `Approved by`; `Changes` (`<N> files +add −del`, danh sách tệp có thanh tỉ lệ).
- **Cho** drawer, **thì** thêm link mở MR trên GitLab (FR-106 của 1.22; §9 M-G4).

#### FR-191: Tab Tags
- **Cho** tab Tags, **thì** bố cục prototype: trái `Version` (`auto`), `Repos` `<x> of <y>`, `Select all`, `Uses the commit of the latest SIT build.`, `Build tag list`; phải kế hoạch `Tags to create` (repo, tag, sha, cảnh báo), `Create <N> tags`, hộp gõ `TAG`.
- **Cho** kiểm tra và câu lỗi của 1.22 (ref từng repo, `Version must look like v1.2.3.`, `Commit not found.`, cảnh báo gate UAT), **thì** giữ (L2); ô ref từng repo: §9 M-G6.

### 4.5 Argo CD

#### FR-192: Bảng service của một env
- **Cho** người dùng mở Argo, **thì** page-head `Argo CD`, dòng phụ `Apps of <project> … Jig never prunes; every write asks first.` (bỏ chữ `on each environment`, §9 M-A6); chip token (`Signed in`, tooltip hạn token theo cụm của env); `Refresh`. Dưới: thanh env; bên phải `Reading Argo…` rồi `Read <HH:MM>`, PROD thêm badge đỏ.
- **Cho** ô tóm tắt, **thì** bấm để lọc: `Healthy`, `Progressing`, `Degraded` (> 0 thì vòng sáng), `OutOfSync`, `Missing` (chỉ khi > 0), `All apps`; bấm lại để bỏ lọc.
- **Cho** thanh công cụ, **thì** ô tìm `Search service or tag…` (phím `/`), seg `All | Backend | Web`, số `<n> apps` / `<v> of <n> apps`.
- **Cho** bảng, **thì** 8 cột: mở rộng `›` · `Service` (icon web/backend, tên, namespace) · `Tag` (bấm để copy) · `Health` (chấm, chữ; Degraded, Missing có `Why?`) · `Sync` (`Synced`, `OutOfSync` mở Why?, `Syncing`) · `Pods` (`ready/replicas`, vạch mỗi pod) · `Last sync` · `Actions` (`Sync` khi OutOfSync, Reload secrets, Restart pods, Service links, Pod logs, `⋯`). Lưới `26px minmax(170px,1fr) 156px 128px 112px 64px 88px 232px`; ≤ 1320 px `24px minmax(150px,1fr) 140px 118px 104px 52px 76px 222px`.
- **Cho** menu `⋯`, **thì** `Sync…`, `Why?`, `Ask Claude`, `Reload secrets…`, `Restart pods…`, `Pod logs`, `Open in Argo`.
- **Cho** cột Pods, **thì** đọc số pod Ready trên tổng mỗi app (resource-tree, đọc song song có trần, §7).
- **Cho** rỗng, **thì** `No app matches these filters.` + `Clear filters`, hay `No Argo apps on <ENV>.`; chân `Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.`
- **Cho** tính năng 1.22 (Q-M4, không bỏ), **thì** giữ trong khung prototype (§9 M-A8 đến M-A11):
  - Commit (FR-164): dòng thứ hai của ô `Tag`, 8 ký tự commit của service, tooltip tiêu đề và tác giả; nhãn vàng `not the latest build` khi khác build Jenkins mới nhất; revision Git của manifest ở chi tiết dòng › Resources › `Revision`;
  - câu health (≤ 120 ký tự) là dòng thứ hai của ô `Health` khi khác Healthy;
  - xếp: đầu cột `Service` và `Last sync` bấm được, mũi tên và `aria-sort`; phím `s`;
  - `Compare environments`: seg `Latest` | `Compare environments` bên phải thanh env, cùng kiểu Jenkins prototype; ma trận repo × env như 1.22;
  - phím ↑↓ Enter trên bảng;
  - cột `Project` khi workspace nhiều Project (L2).

#### FR-193: Chi tiết dòng
- **Cho** bấm `›` hay vùng trống của dòng, **thì** mở tại chỗ: trái `Pods · ReplicaSet <rs>` (mỗi pod: chấm, tên, status như `CrashLoopBackOff`, số restart, tuổi, `Logs`, `Delete`); phải `Resources` (Deployment, Secret, Made by ExternalSecret, AWS secret bấm để copy, Revision là revision Git của manifest, Synced by). 0 pod: `No pods for this app right now.`
- **Cho** đang chạy một việc (không phải Sync), **thì** khung tiến độ giữa dòng và chi tiết: tiêu đề, `Step <i> of <n>` / `Finished`, phần trăm, các bước; giữ 2,2 giây sau khi xong.

#### FR-194: Reload secrets («Refresh secret key»)
- **Cho** icon key hay menu `Reload secrets…`, **thì** hộp `Reload secrets of <app>?`: `Pods get the values that are on AWS now. Jig will:` ① `Delete Secret <secret> (made by ExternalSecret <es>)` ② `Wait until ExternalSecret makes it again from <aws>` ③ `Restart <n pods> one at a time, waiting for each new pod to be Ready`; app một pod thêm `This app has one pod, so it is down until the new pod is Ready.`; PROD thêm `This is PROD. Users see the restart.`; `Jig cannot undo this.`; nút `Reload secrets & restart pods`; gõ tên env.
- Tên nhãn trên Jig là `Reload secrets` như prototype và 1.22 (góp ý gọi «Refresh secret key»).
- Chạy bằng `argo_xoa` của 1.22 (trần 60 giây cho Secret, 3 phút mỗi pod; Secret không do ExternalSecret thì khoá kèm câu 1.22).

#### FR-195: Restart pods bằng xoá ReplicaSet (Q-G1)
- **Cho** icon restart hay menu `Restart pods…`, **thì** hộp `Restart pods of <app>?`: `Jig deletes ReplicaSet <rs>. Its <n pods> stop at once; Deployment <app> makes a new ReplicaSet with the same tag <tag> and new pods.`; callout `The service is unavailable until the new pods are Ready (usually 20–60 s). To restart without downtime, open the row and delete pods one by one.`; PROD thêm callout đỏ; nút `Delete ReplicaSet`; gõ tên env.
- **Cho** chạy, **thì** các bước `Delete ReplicaSet` → `New ReplicaSet created` → `Pod <i>/<n> Ready`. ReplicaSet là RS đang có replicas > 0 của Deployment. Deployment dựng lại RS **cùng tên** (cùng `pod-template-hash`), nên câu bước 2 là `ReplicaSet <rs> made again` khi tên trùng (§9 M-A2).
- Thêm `ReplicaSet` vào `TREE_KINDS` của skill Argo và kind ghi của `argo_token.delete_job`; hỏi `can-i` như xoá pod.

#### FR-196: Link service nội bộ và HTTPRoute
- **Cho** icon `Service links`, **thì** popover rộng 420: thẻ `Service` · `internal · ClusterIP` · URL · `Copy` · `Copy port-forward`; thẻ `HTTPRoute` · `external` · URL · `Copy` · `Open`; không có route: `No HTTPRoute. This service is reachable inside the cluster only.`
- **Cho** URL, **thì** lấy theo lệnh `routes` của skill Argo (managed-resources liveState): service `http://<svc>.<ns>.svc.cluster.local:<port><context path>`, route `<scheme>://<host><prefix>`. Không bịa `https` khi route không khai TLS.
- `Copy port-forward` làm như prototype.

#### FR-197: Delete pod, Sync, Why?, Ask Claude, Open in Argo
- **Cho** `Delete` ở hàng pod, **thì** hộp `Delete pod?`, `Jig deletes pod <pod>. Kubernetes makes a new pod in its place.` (+ câu một pod, + PROD); gõ env; bước `Delete pod` → `Wait for new pod` → `Ready`.
- **Cho** Sync, **thì** hộp `Sync <app>?`, `Argo applies Git to <ENV>.`, diff `<tag> → <target>`, `Jig never prunes or deletes resources on Sync.`; gõ env ở mọi env như prototype; theo dõi tới khi xong như 1.22 (tối đa 5 phút).
- **Cho** Why?, **thì** drawer rộng 640 `Why? · <app>`, dòng phụ `<ns> · read now. Nothing here changes the app.`: ba ô Health, Sync, Pods; `Out of sync` (resource lệch); `The cause is in the pod` (pod CrashLoopBackOff, dòng log cuối); `Warning events · last hour`; nút `Ask Claude`, `Logs of <pod>`, `Sync…`, `Open in Argo`. Đọc khi mở (có trạng thái đang đọc và lỗi của 1.22, L2). Thêm hai mục của 1.22 (Q-M4): `Last sync` (pha, câu, lúc bắt đầu và xong, ai sync, resource sync hỏng) và `Unhealthy resources`, đặt sau ba ô tóm tắt; Actions của 1.22 (`Delete Secret only`) ở cuối drawer (§9 M-A10).
- Ask Claude và Open in Argo chạy như 1.22 (dán câu hỏi vào Claude Code; mở URL Argo của đúng cụm).

#### FR-198: Pod logs: live tail, tìm, lọc mức
- **Cho** Pod logs, **thì** drawer rộng 980 `Pod logs · <app>`, dòng phụ `<ns> · values that look like passwords or tokens are replaced with [hidden by Jig]`:
  - thanh 1: Pod ▾, Container ▾, `Previous run`, `Live`/`Paused`, `Download`, `Ask Claude`;
  - thanh 2: `Search log…`, `<i> of <N> lines` / `No line matches`, ↑ (`Previous · ⇧↵`), ↓ (`Next · ↵`), seg `All · Info+ · Warn+ · Error`;
  - khung log: mỗi dòng giờ (giờ của Mac, không UTC), mức, nội dung; nút nổi `Jump to latest`;
  - chân: `<n> lines[ at <level>+] · <pod>` và `Showing the last 200 lines · Show full` / `Showing the whole run · <N> lines`.
- **Cho** mở, **thì** mặc định Live: cầu giữ luồng `follow=true` của Argo, che từng dòng rồi đẩy lên trang (SSE hay đọc theo `sinceTime`); đóng drawer thì dừng tiến trình con. Cuộn lên khi Live thì thành Paused và hiện `Jump to latest`.
- **Cho** tìm, **thì** tô chữ trúng, đếm số dòng trúng, nhảy kết quả bằng Enter / Shift+Enter / ↑↓, cuộn mượt tới giữa khung; có chữ tìm thì không tự cuộn xuống đáy.
- **Cho** lọc mức, **thì** đoán mức bằng regex trên chữ thô (log thật không có trường mức); dòng không đoán được tính là Info.
- **Cho** `Previous run`, **thì** tắt Live, đọc log lần chạy trước. Bật sẵn khi pod có restart (1.22) hay tắt như prototype: §9 M-A4.
- Download và Show full giữ luật 1.22 (che, ~/Downloads, trần 50 000 dòng hay 10 MB, 200 MB tệp). Copy, Wrap, Refresh của 1.22 là ba nút icon ở cuối thanh 1 (Q-M4; §9 M-A11).

#### FR-199: Argo PROD (Q-G2)
- **Cho** env PROD, **thì** bảng, Why?, log, link đọc cụm Argo PROD; Reload secrets, Restart pods, Delete pod, Sync được ghi, luôn gõ tên env PROD và có callout đỏ.
- **Cho** token Argo PROD, **thì** lưu bền trong Keychain (`ARGO_PROD_TOKEN`), có Test, Replace, Forget ở Setup › Connections (FR-211); đăng nhập SSO Argo PROD như nonprod. Ghi vẫn cần phiên PROD (FR-173). (Q-M10).
- Gỡ các chặn cụm prod ở `argo_token.app_list`, `sync_client`, `cau/argo.read_target`, `argo_xoa.run`, trang `argo.js`.

### 4.6 Secrets

#### FR-200: Chọn profile và phiên SSO
- **Cho** tab Secrets, **thì** thẻ profile: nút chọn (logo AWS, `AWS profile`, tên profile), `Environments` (chip env), `Role · Region`, ô phiên (`Signed in` + `<h>h <m>m left`; `Session expired` / `Sign in again`; `Not signed in` / `Sign in to read secrets`).
- **Cho** menu profile, **thì** `AWS profiles in ~/.aws/config for <ws>`; chỉ hiện **tên profile** (Q-G6), badge `shared`, chip env, trạng thái phiên và thời gian còn lại; ↑↓ Esc.
- **Cho** thời gian còn lại, **thì** đọc `expiresAt` của `~/.aws/sso/cache`, đếm lùi mỗi phút, hết thì chuyển `Session expired`.
- **Cho** env của profile, **thì** lấy từ Setup › Workspaces › `AWS environment per env` (một nguồn duy nhất, §9 M-SM5).
- Nhớ profile theo workspace.

#### FR-201: Sign in bằng PKCE, device code khi AWS CLI < 2.22 (FR-229 của prd-jig-aws-sso-pkce-2026-12-08 thay hai gạch đầu dưới đây khi CLI ≥ 2.22: không `--use-device-code`, không thẻ mã, chỉ `Finish sign-in in your browser`)
- **Cho** `Sign in`, **thì** ô phiên thành `Opening browser…` → `Waiting for approval in the browser`, dòng phụ lệnh đang chạy, nút `Cancel`; vùng giữa là thẻ `Approve the request in your browser` có mã thiết bị dạng `XXXX-XXXX` và câu `Check that the browser shows this code, then click Allow.`
- **Cho** cầu, **thì** chạy `aws sso login --sso-session <tên> --use-device-code`, đọc mã thiết bị từ output, không ghi output ra đĩa hay log; trần 300 giây; Cancel huỷ tiến trình. Đăng nhập một sso-session là mọi profile cùng session đều ok.
- **Cho** xong, **thì** ô phiên nháy xanh, toast `Signed in to <id> · session valid for <thời gian thật>`, nạp danh sách. Lỗi hay hết giờ: câu lỗi (L2).

#### FR-202: Danh sách SM của workspace
- **Cho** profile đã đăng nhập, **thì** liệt kê mọi secret của project trong workspace hiện tại trên account, lọc theo tag; secret của workspace khác không hiện, chỉ đếm `· <k> of other workspaces hidden`.
- **Cho** bảng, **thì** ô tìm `Search secret or key name`, công tắc `Group by env`; nhóm env có đường tệp, `Compare`, `Fetch <ENV> to file`; cột `Secret | Keys | Updated | Actions` (`minmax(0,1fr) 64px 84px 232px`), badge `fetched <ago>` (vàng khi tệp thiếu key), nút Copy ARN, `Keys`, `Fetch`.
- **Cho** số key và tên key, **thì** cầu đọc ở AWS và chỉ trả tên (không trả value). Câu thẻ khoá đổi thành `It reads key names only, never shows values.` (§9 M-SM6).
- **Cho** lọc theo workspace (Q-M6), **thì** dùng tag và khuôn tên của skill AWS thật (`ProvisionedBy`, tên `<env>/…`); chữ `project=<smTag>` ở dòng phụ chỉ là nhãn.

#### FR-203: Keys và Hold to reveal từ tệp đã fetch (Q-G5)
- **Cho** `Keys`, **thì** drawer rộng 660 `<name>`, dòng phụ `profile <id> · <n> keys on AWS · updated <ago>`, `Copy ARN`; callout nguồn (`Values from the local file · fetched <ago>` / thiếu key kèm `Fetch again` / `Not fetched yet` kèm `Fetch`); `Filter keys`; mỗi key: tên, loại (`URL`, `number`, `secret`, `JSON`, `text`), value che `••••••••••••` hay badge `not in local file`, nút `Hold to reveal`, copy tên key.
- **Cho** giữ `Hold to reveal` (chuột hay Space, Enter), **thì** trang gọi cầu đọc **một** field từ tệp đã fetch mới nhất của env, không gọi AWS, hiện value; thả, rời chuột, mất focus hay nhả phím thì xoá value khỏi DOM và biến. Value về sau khi đã thả thì bỏ.
- **Cho** cầu, **thì** endpoint `GET` mới thuộc `PROJECT_GET`, `Cache-Control: no-store`, không ghi value vào log hay Activity (ghi tên field được). Đây là ngoại lệ thứ hai của FR-18, cạnh Fill secrets.
- **Cho** chưa fetch hay key không có trong tệp, **thì** nút khoá, tooltip `Fetch first — values are read from the local file` / `Not in local file — fetch again`.
- Reveal không hỏi mã (Q-M2); ở PROD cần phiên PROD như mọi việc chạm PROD.

#### FR-204: Fetch, Compare envs, Config matrix, Push, Files
- **Cho** `Fetch` (một secret) hay `Fetch <ENV> to file` (cả env), **thì** hộp `Fetch <svc> (<ENV>) to file` / `Fetch <n> <ENV> secrets to file`, body như prototype (bản cũ giữ `.backup-`, value không hiện trên trang), gõ env ở mọi env; PROD, PREPROD nút danger. Fetch một secret **gộp** vào tệp hiện có, không thay cả tệp.
- **Cho** các tab `Compare envs`, `Config matrix`, `Push to AWS`, `Files on Mac`, **thì** bố cục và nhãn prototype, dữ liệu và kiểm tra 1.22:
  - Compare envs: `From`, `⇄`, `To`, `Compare`; ba ô `must fix`, `review`, `differ as expected`; giữ đủ loại kết luận của 1.22.
  - Config matrix: `Errors only`, `Compare with code`, chi tiết ô bên phải.
  - Push: thanh env **của tab**, không đổi env chung (§9 M-SM9); hàng xoá field (`−N removed`) có cảnh báo và không tích sẵn như 1.22 (§9 M-SM8); gõ env; không hỏi mã (Q-M2).
  - Files on Mac: sắp theo giờ giảm dần như câu `newest first`; giữ các loại tệp của 1.22 (`.fetch-`, `.tay-`, bản thừa).
- **Cho** tính năng 1.22 không có tab riêng trong prototype (Q-M6), **thì** giữ cả bốn:
  - Compare with code: nút `Compare with code` của tab Config matrix, giữ hai chế độ `build` và `main`, một lượt mỗi lần như 1.22;
  - Fill secrets: nút `Fill in Secrets` trong chi tiết ô ma trận mở drawer Fill (giá trị đi qua trang như 1.22, ngoại lệ thứ nhất của FR-18);
  - Add missing fields: nút trong kết quả Compare envs;
  - Paste JSON: trong drawer Fill.

### 4.7 SSH

#### FR-205: Tràn màn hình, hàng host trên Explorer
- **Cho** màn SSH, **thì** không page-head, không topbar crumb; lưới hai cột: Explorer và vùng chính. Explorer mặc định 300 px, kéo 200–520 px, bấm đúp tay kéo về 300, tooltip `Drag to resize · double-click to reset`; ⌘B ẩn hiện (co về 0 trong 320 ms). Vị trí trái phải theo Setup › Appearance `Side panels`.
- **Cho** hàng host, **thì** một nút cao 36 px trên Explorer: chấm trạng thái, tên host, số terminal (huy hiệu, tooltip `<n> terminal(s) on this host`), ▾. Chưa có host: `Choose a host` và `<N> hosts`. Không chia tab env (Q-G7).
- **Cho** ▾, **thì** menu `Filter hosts`, danh sách mọi host (`<id>`, `<ip> · <role>[ · <note>]`, badge `Open` khi có phiên, mũi tên › khi chưa), rỗng `No host matches`, chân `<x> of <y> hosts` và `Add host`. Host đọc từ `~/.ssh/config` như 1.22.
- **Cho** `Add host` (Q-M1 theo prototype), **thì** modal `Add host`: `Host or IP`, `Environment` (env của workspace), câu `Jig connects through the bastion of the environment with your SSH key.`, nút `Add host`; Jig ghi một khối `Host` vào tệp riêng `~/.ssh/jig_hosts` (được `Include` từ `~/.ssh/config`, Jig thêm dòng `Include` một lần khi người dùng đồng ý), `ProxyJump` là bastion của env theo cấu hình Workspace. `[ASSUMPTION]` mỗi env của workspace có một bastion khai trong cấu hình; chưa có thì `Add host` hỏi bastion.
- **Cho** vùng chính (Q-M1, chốt 30/11 theo prototype), **thì** **một hàng tab chung** cho terminal và tệp, xếp theo thứ tự mở: đầu hàng là nút ẩn hiện Explorer (`Hide Explorer ⌘B` / `Show Explorer ⌘B`), rồi các tab (terminal: `● <host>[:<win>]`, `✻` khi là tab Claude; tệp: icon, tên, chấm Unsaved), `+` (`New terminal on this host`), cuối hàng `Ask Claude` · `Clear` · `Detach` khi tab đang chọn là terminal. Bỏ panel terminal dưới, thanh chia, ⌘J và `Move Terminals to Editor Area` của FR-65.
- **Cho** đóng tab terminal, **thì** hộp `Close <host>?` / `Closing ends the tmux window. Use Detach to keep it running.` / `Close window`; `Detach` để tmux chạy tiếp, toast `Detached. tmux keeps <host> running.` Đóng tab tệp có Unsaved: `Discard changes to <tên>?`.
- **Cho** chưa có phiên, **thì** Explorer `Files of the host show here once a terminal is open.` và vùng chính `No terminal open` · `Choose a host from the menu above Explorer to open a terminal.` · `Sessions run in tmux on the host, so closing Jig does not stop them.` (cột Explorer luôn hiện, khác 1.22 chỉ hiện khi có phiên).
- **Cho** việc của nút ⋯ Session 1.22 (gia hạn phiên, lệnh đã lưu, Ports, Disconnect) mà prototype không vẽ, **thì** không bỏ (Q-M4): chuột phải lên tab terminal mở menu `Extend session…`, `Saved commands…`, `Ports…`, `Disconnect`; các lệnh này cũng có trong Bảng lệnh (§9 M-S11).

#### FR-206: Giữ toàn bộ Explorer của 1.22
- **Cho** Explorer, **thì** đầu `Explorer`, số item, `Find` (menu `Go to File… ⌘P`, `Find in Folder… ⌘⇧F`), nút tệp ẩn, `⋯`; hàng đường dẫn `←` Back, `↑` Up, breadcrumb (gộp `…` khi hơn 4 đoạn), `✎` Go to Folder; cây; hàng đợi upload; chân «đọc tự động».
- **Cho** các tính năng 1.22, **thì** giữ: mở tệp trong tab editor (Preview .md, .html; sửa; Unsaved; ⌘S), Download, Open terminal here, Open Claude here, menu chuột phải 12 mục cùng thứ tự kèm vạch ngăn như prototype (`kiem-ke/ssh.md` B4), Go to Folder có Tab gợi ý, kéo thả từ Finder có hàng đợi, điều hướng phím, nhớ thư mục theo Host, cắt 2 000 mục, hộp Delete có cổng 600 ms, CodeMirror.
- **Cho** chuột phải vào chỗ trống hay nút `⋯`, **thì** thêm `Show Hidden Files` và `Refresh now`; không hiện mục `Set as Tree Root` bị khoá (§9 M-S5).
- **Cho** tệp `.env` trên host (Q-M13), **thì** không mở, không tải: bấm thì toast `Jig hides .env on hosts. Use Secrets to read config.`, tải thì `Jig does not download .env files. Use Secrets.`; hàng hiện icon khoá như prototype.
- **Cho** nối host có env PROD (Q-M13), **thì** hộp `Open a terminal on <host>?`, câu `This is a production host.` và gõ `PROD`; không có câu `Everything you type is logged.` vì Jig không ghi lại phím gõ (§9 M-S12).
- **Cho** phím, **thì** chỉ ⌘, không bắt Ctrl (Ctrl+B là prefix tmux; §9 M-S3). Phím trong cây (Q-M11): Enter mở tệp hay thư mục, F2 đổi tên; ⌘⇧R mở ô Go to Folder; bảng tìm thư mục theo tên của 1.22 chuyển vào Bảng lệnh ⌘⇧P (`Find folder…`). Tệp `.md`, `.html` mở ở `Code`, bấm `Preview` để xem.

#### FR-207: Jump into folder, Up, Back
- **Cho** rê hay focus hàng thư mục, **thì** nút `Jump into folder` (cùng `Open terminal here`, `Open Claude here`, `Download as .tar.gz`); bấm thì thư mục thành gốc cây (dùng lại Set as Tree Root), cây trượt vào (`shRoot` 320 ms).
- **Cho** `↑ Up one level`, **thì** lên thư mục cha (khoá ở `/`); `← Back` về gốc trước (khoá khi rỗng). Lịch sử theo Host, trong phiên.

#### FR-208: Explorer tự đọc lại 10 giây
- **Cho** màn SSH đang mở và có Host, **thì** Explorer đọc lại các thư mục đang mở mỗi 10 giây; chân `Updated just now` / `Updated <n>s ago`, tooltip `Explorer reads the open folders every 10 seconds`, nút `Refresh now`.
- **Cho** tạm dừng, **thì** khi cửa sổ ẩn (`Paused · tab hidden`), đang kéo thả (`· dropping files`), đang gõ tên (`· typing a name`), hàng đợi đang hỏi Overwrite (`· waiting for you`); thêm khi ô Go to Folder, menu chuột phải hay hộp Delete đang mở (§9 M-S4).
- **Cho** đọc lại, **thì** giữ thư mục đang mở, lựa chọn, vị trí cuộn, focus, ô đang gõ; tệp mới có nhãn `new` 6 giây, tệp lớn lên nảy cỡ, tệp mất mờ và gạch rồi gỡ.
- **Cho** tệp đang mở bị đổi trên host, **thì** dải `<tên> changed on <host> after you opened it.` + `Reload from Host`.
- **Cho** cầu, **thì** một lời gọi đọc nhiều thư mục bằng một lệnh qua ControlMaster sẵn có (§7).

### 4.8 API

#### FR-214: API theo Midnight, giữ chức năng
- **Cho** màn API, **thì** bố cục prototype: page-head (logo Postman, `API`, dòng phụ, `Import collection`); thanh env; lưới hai cột (cây collection 270 px, ≤ 1280 px 230 px | card request trên, card Response dưới); method tô màu (GET ok, POST warn, PUT info, DELETE err, PATCH run, thêm màu cho HEAD), `GQL`, huy hiệu `W` `Writes data`, chấm trạng thái từng request; URL tô `{{biến}}` (biến thiếu đỏ); dòng resolved; tab `Body/Query · Headers · Variables`; Response có `Pretty · Raw · Headers`, copy, mã trạng thái, ms, cỡ, JSON tô màu; rỗng `Send the request to see the response`; `Send ⌘↵`, đang gửi `Sending…` và skeleton.
- **Cho** 29 chức năng 1.22 mà prototype không vẽ (`kiem-ke/api.md` F1: Settings, sửa method/path/headers/body, Sign-in, Save from response, Checks, Run flow to here, Flow, Import thật, lỗi máy chủ, khoá env khi đang gửi, chọn Project, Activity…), **thì** giữ hết (góp ý §8 «không đổi chức năng»), đặt ở chỗ ghi trong cột «Đặt ở đâu» của bảng F1 đó, dùng component prototype.
- **Cho** luật xác nhận ghi, **thì** theo prototype (Q-M2): env không phải PREPROD, PROD nhập mã; PREPROD, PROD gõ tên env. Mã trạng thái 3 bậc, giá trị biến, Run folder theo 1.22 (§9 M-P2 đến M-P4).
- `cURL` (chỉ dựng được từ mẫu) và callout `token expired / Run Sign in`: §9 M-P5, M-P6.

### 4.9 Setup

#### FR-209: Setup chia tab dọc
- **Cho** Setup, **thì** page-head `Setup`, dòng phụ `Everything Jig needs on this Mac. Tokens stay in the macOS Keychain.`, bên phải `<ready>/<total> ready` (vòng %) và `Check everything`; dưới là nav dọc 228 px (≤ 1280 px: 200 px, ẩn mô tả) và pane.
- **Cho** nav, **thì** 7 tab theo thứ tự: `General` · `Workspaces` · `Connections` · `Security` · `Appearance` · `Tools` · `Sharing`, mỗi tab có icon, mô tả nhỏ, huy hiệu (chấm vàng khi chưa lưu, số khi cần chú ý); hash `#setup/<tab>`, nhớ tab; ↑↓ Home End.
- **Cho** tab có thay đổi chưa lưu, **thì** ô sửa có viền vàng và nhãn `EDITED`; thanh dính đáy `<n> unsaved change(s)` · `Revert` · `Save changes`. Save chỉ lưu tab đang mở. Appearance áp ngay, không qua Save.
- **Cho** `x/y ready`, **thì** đếm đơn vị kết nối (GitLab, AWS, Jenkins NON-PROD và PROD, Argo NON-PROD và PROD; PROD chỉ tính khi workspace có PROD) cộng công cụ bắt buộc có trên máy. `Check everything` kiểm lại thật (không chỉ đếm).
- **Cho** Setup theo bước (FR-96), **thì** gỡ (Q-M8): hộp `Set up Jig · Step n of 4`, `Skip for now`, `Compare with code now`; người mới dựa vào `x/y ready`, huy hiệu tab, `Set in General →`.

#### FR-210: General: bảng endpoint 2×2
- **Cho** General, **thì** thẻ `You` (`Display name`, `GitLab handle` đọc từ GitLab) và thẻ `Organization` (`Import from file…`, `Organization name`, `GitLab address`, `AWS SSO start URL`, bảng `Jenkins & Argo CD endpoints`).
- **Cho** bảng endpoint, **thì** 2 cột `NON-PROD` | `PROD` × 2 hàng `Jenkins` | `Argo CD`; mỗi ô một URL có kiểm hợp lệ khi gõ, nút `Test` (`Testing…`, `✓ Reachable · <ms> ms`, câu lỗi), nút mở link; ô rỗng `Not set`. Dưới bảng: `NON-PROD address is used by` + chip env, `PROD address is used by` + chip env, select `PREPROD uses` (khi workspace có PREPROD).
- **Cho** luật kiểm URL, **thì** giữ luật cầu 1.22 (`to_chuc.normalize`: https, không path, query, user@, ≤ 300 ký tự) và câu lỗi; thêm luật tên máy phải có dấu chấm của prototype (§9 M-ST2).
- **Cho** `Import from file…`, **thì** chọn `jig-org.json`, hiện thay đổi, người dùng Save (FR-43).

#### FR-211: Connections tách NON-PROD và PROD
- **Cho** Connections, **thì** lưới thẻ GitLab, Jenkins, Argo CD, AWS. Jenkins và Argo CD tách hai phần NON-PROD và PROD, mỗi phần: chip env dùng phần đó, URL (lấy từ General), token riêng, trạng thái (`Testing…`, `Not set`, `Connected`, `Not set up`, `Needs attention`), `Test connection`, `Replace`/`Add token`, `Forget`, `Checked <ago>`. URL rỗng: `No <PART> address for <name> yet.` + `Set in General →` (cuộn tới đúng ô).
- **Cho** Argo, **thì** giữ `Sign in to Argo` bằng trình duyệt của 1.22 cho cả hai cụm, cạnh ô dán token (§9 M-ST4).
- **Cho** `Forget`, **thì** hộp `Forget <name> token?`, xoá khỏi Keychain.

#### FR-212: Security, Appearance
- **Cho** Security, **thì** thẻ `Confirmation code` (`Change code`, `Forgot code`, `Remember the code for` `Ask every time` / `5 min` / `15 min` / `1 hour`) và thẻ `Production` (`Sign in to PROD…`, gõ `PROD`, `Return to the lowest env when idle on PROD`, `Idle time` 5 / 15 / 30 phút).
- **Cho** Appearance, **thì** `Theme` (thẻ xem trước dựng từ token; Midnight `In use`, theme khác trong thư mục theme), `Text size` (`Small` / `Default` / `Large`), `Motion` (`Full` / `Calm`), `Rail labels`, `Rail side`, `Side panels` (SSH và API đọc giá trị này), thẻ `Terminal` (Font, Size, preview; `Reset to default` chỉ xoá phần Terminal, §9 M-ST6).
- **Cho** cỡ chữ (Q-M9), **thì** seg `Small` / `Default` / `Large` / `Extra large` (thêm mức 125 % của 1.22 vào cuối, §9 M-ST13). Danh sách font terminal: bốn font của prototype đứng đầu, thêm font 1.22 có trên máy sau đó (Q-M4 không bỏ).

#### FR-213: Tools, Sharing
- **Cho** Tools, **thì** `Tools on this Mac`: bảng Program, Path, Used for, trạng thái (`Found`, `Missing`, `Not needed`), `Install` (modal có lệnh để copy), `Set path…`, `Scan again`; danh sách gồm python3, git, ssh, tmux, aws, kubectl, node, brew, claude, ttyd (thêm git, kubectl, claude so với 1.22; hiện phiên bản).
- **Cho** `Tools on the rail`, **thì** công tắc cho Waiting, Jenkins, GitLab, Argo CD, Secrets, SSH, API; Setup luôn hiện. Công tắc là toàn cục và là nguồn chính quyết rail (thay vai); workspace (FR-131) chỉ ẩn bớt, không bật thêm. Kéo thả ô để đổi thứ tự rail (FR-125 giữ, Q-M9; §9 M-ST14).
- **Cho** Sharing, **thì** như prototype, đường tệp thật của `devops_xuat.py`; giữ ẩn khi máy không có trang DevOps và nút `Turn off and remove the file` của 1.22 (L2).

## 5. AC (dự kiến)

Mọi AC có phần 1:1 đều đo bằng §8 (P1 đến P4 kèm cặp ảnh); cột «Test dự kiến» ghi phần hành vi.

| AC | FR | Nội dung | Ca biên | Test dự kiến |
|---|---|---|---|---|
| AC-260 | FR-167 | Token đúng tên và giá trị Midnight; 0 mã màu thô ngoài tệp theme và danh sách màu hãng | thêm theme thứ hai chỉ bằng một tệp; `color-mix` được phép | `make kiem-mau`, `tests/ui_kiem.py` |
| AC-261 | FR-168 | Rail đúng thứ tự, nhãn, logo, phím; huy hiệu Jenkins; topbar crumb | đổi workspace dựng lại crumb; SSH ẩn topbar | probe khung (§8), e2e phím |
| AC-262 | FR-169 | Helper dùng chung: confirm có gate, Enter, Esc; drawer Esc và bấm nền; toast 3,2 giây; không cuộn ngang ở 1180×760 | chữ rất dài (`hunter-<uuid>`) không tràn | `tests/khung_midnight.test.cjs` |
| AC-263 | FR-170 | Keyframe và thời lượng như kiểm kê E; reduced-motion 1 ms; Calm bỏ stagger | vẽ lại không chạy lại hiệu ứng của phần tử cũ | probe `getAnimations()` |
| AC-264 | FR-171 | Mọi lệnh ghi có hộp; gõ env ở PREPROD, PROD và chỗ prototype đòi; mã chỉ ở Jenkins, Waiting, API env thấp | cầu từ chối khi thiếu env gõ hay mã ở đường cần mã, dù trang gửi thẳng; đường không cần mã không đòi | `tests/xac_nhan.py` (gửi thẳng tới cầu) |
| AC-265 | FR-172 | Env đi đúng cụm; token không lẫn; URL PROD rỗng thì `Not set` | PREPROD theo `PREPROD uses`; biến môi trường thắng tệp | `tests/cum_prod.py` (Jenkins, Argo giả hai cụm, đếm lời gọi theo token) |
| AC-266 | FR-173 | Không còn `/vai`, khối vai, `khoa_prod`, `chi_doc_secret`; ghi PROD cần phiên PROD | người mới chưa từng chọn vai; tệp `vai.json` cũ còn trên máy | `tests/bo_vai.py`; sửa test ở `kiem-ke/setup.md` F1 |
| AC-267 | FR-174 | Hai tab có số; số rail = MR + build chờ | nguồn lỗi hiện `?`; hash thắng store | `tests/cho_midnight.test.cjs` |
| AC-268 | FR-175 | Thanh env chỉ PT, UAT, PREPROD, PROD; PROD đọc cụm prod; rỗng có nút nhảy env | workspace không có PROD; SIT không xuất hiện | e2e Waiting, Jenkins giả hai cụm |
| AC-269 | FR-176 | Tích sẵn; Approve, Reject theo lô; lý do ≥ 3 ký tự; gõ env ở PREPROD, PROD; 20 mục, một Project | build rời hàng chờ giữa lúc mở hộp; thời gian chờ từ lúc input | `tests/cho_duyet.py` |
| AC-270 | FR-177 | Đọc 30 giây, dừng khi có hộp hay cửa sổ ẩn; giữ lựa chọn; build mới tích sẵn và toast; người khác xử lý: badge tên rồi rời | không đọc được người xử lý | `tests/cho_midnight.test.cjs` (đồng hồ giả) |
| AC-271 | FR-178 | Tab GitLab của Waiting; approve có hộp; Merge khoá kèm lý do | MR vừa duyệt ở lại để merge | e2e GitLab giả |
| AC-272 | FR-179 | Một env; ô đếm lọc; `Waiting approval` chỉ ở UAT trở lên và dẫn sang Waiting; sort; `Filter services`; rỗng | `Triggered by me` không có build | `tests/jenkins_midnight.test.cjs` |
| AC-273 | FR-180 | Stepper từ wfapi; câu dưới stepper; đọc 10 giây; hàng giữ chỗ khi chuột trong bảng | pipeline thiếu stage; build có hai input | `tests/jenkins_bang.py`, e2e |
| AC-274 | FR-181 | Phân loại 6 nguyên nhân; gợi ý theo loại; `Copy error`, `Full log` | log không khớp loại nào | `tests/jenkins_vi_sao.py` (log mẫu thật đã che) |
| AC-275 | FR-182 | Replay: kế hoạch rồi duyệt; Node tắt `Security Scans`, web tắt `SonarQube`; nhiều build | build đang chạy hay hỏng chỗ khác: từ chối; mainScript không có stage đó; job có build mới hơn | `tests/jenkins_replay.py` (Jenkins giả có `/replay/`) |
| AC-276 | FR-183 | Retrigger Helm: replay tắt mọi stage trước Helm Deploy, cùng tham số; kế hoạch rồi duyệt | build không hỏng ở Helm: từ chối; build đang chạy; image không còn ở ECR | `tests/jenkins_replay.py` (Jenkins giả có `/replay/`) |
| AC-277 | FR-184 | Rebuild cùng tham số | build Rejected | `tests/jenkins_bang.py` |
| AC-278 | FR-185 | Trang Jenkins không còn duyệt; Compare tô theo env bên trái, `Only differences`; drawer Trigger hai bước | SIT không gate | e2e Jenkins |
| AC-279 | FR-186 | Năm bộ lọc có số; tìm; Merged, Closed đọc được | nhóm nhiều hơn 100 MR | `tests/git_midnight.test.cjs`, GitLab giả |
| AC-280 | FR-187 | Approve và bỏ approve có hộp; `Yours` theo `user_can_approve` | MR đổi sha giữa lúc xem và lúc gửi | `tests/mr_duyet.py` |
| AC-281 | FR-188 | Năm lý do khoá; squash và delete branch được gửi; gõ nhánh đích | nhiều MR khác nhánh đích | `tests/mr_gop.py` |
| AC-282 | FR-189 | Close MR có hộp; `state_event=close`; Activity | GitLab trả 403 | `tests/mr_dong.py` |
| AC-283 | FR-190 | Drawer đủ phần; job pipeline thật; note `MARK` | MR không có pipeline; không có note | e2e GitLab giả |
| AC-284 | FR-191 | Tags như prototype, kiểm của 1.22 còn | version sai khuôn; commit đã có tag | `tests/tag.py` |
| AC-285 | FR-192 | Ô tóm tắt lọc; tìm `/`; Backend, Web; cột Pods | app Missing; 0 pod | `tests/argo_midnight.test.cjs`, Argo giả |
| AC-286 | FR-193 | Chi tiết dòng; khung tiến độ | app nhiều ReplicaSet | e2e Argo giả |
| AC-287 | FR-194 | Reload secrets đủ ba bước, chờ từng pod | Secret không do ExternalSecret; quá trần | `tests/argo_xoa.py` |
| AC-288 | FR-195 | Xoá đúng RS đang chạy; chờ pod mới Ready | RS cũ replicas 0; `can-i` trả no | `tests/argo_xoa.py` (thêm RS) |
| AC-289 | FR-196 | URL service và route từ managed-resources | không có HTTPRoute; route không TLS | `tests/argo_routes.py` |
| AC-290 | FR-197 | Delete pod; Sync gõ env; Why? đủ phần | 403 events | `tests/argo_why.py` |
| AC-291 | FR-198 | Live tail che từng dòng; dừng tiến trình con khi đóng; tìm, lọc mức; giờ theo Mac | luồng đứt giữa chừng; dòng 2 000 ký tự | `tests/argo_log_song.py` (đếm tiến trình con còn sống) |
| AC-292 | FR-199 | Argo PROD đọc và ghi bằng token PROD; luôn gõ PROD | chưa có phiên PROD; token PROD hết hạn | `tests/cum_prod.py` |
| AC-293 | FR-200 | Chỉ tên profile; thời gian còn lại đếm lùi; env từ Setup | cache SSO không có `expiresAt` | `tests/sm_sso.py` |
| AC-294 | FR-201 | CLI < 2.22: device code hiện trên trang (CLI ≥ 2.22: PKCE, không mã, AC-357); output không ra đĩa hay log; Cancel | hết 300 giây (cả hai phiên bản CLI) | `man/secret/tests/sm_midnight.py` (aws giả, `AWS_VER`) |
| AC-295 | FR-202 | Chỉ SM của workspace; đếm phần bị ẩn; tên key không kèm value | account có SM của project khác | `tests/sm_ds.py` (soi phản hồi không có value) |
| AC-296 | FR-203 | Reveal đọc tệp, không gọi AWS; `no-store`; không ghi log; thả là xoá khỏi DOM | chưa fetch; key không có trong tệp; value về sau khi đã thả | `tests/sm_hien.py`, e2e |
| AC-297 | FR-204 | Fetch một secret gộp vào tệp; Push cảnh báo xoá field và không tích sẵn; Push không đổi env chung | Fetch PROD | `tests/sm_fetch.py`, `tests/sm_day.py` |
| AC-298 | FR-205 | Tràn màn hình; kéo 200–520, bấm đúp 300; ⌘B; hàng host; một hàng tab chung; Detach giữ tmux; Add host ghi `~/.ssh/jig_hosts`; việc Session ở menu tab | cửa sổ 1180 với Explorer 520; `~/.ssh/config` không có `Include`; host trùng tên | `tests/ssh_midnight.test.cjs` |
| AC-299 | FR-206 | Mọi tính năng Explorer 1.22 còn; menu đúng thứ tự; chỉ bắt ⌘ | Ctrl+B tới được tmux | e2e SSH hiện có, xanh |
| AC-300 | FR-207 | Jump, Up, Back | ở `/`; lịch sử rỗng | `tests/ssh_cay.test.cjs` |
| AC-301 | FR-208 | Đọc 10 giây, dừng đúng sáu điều kiện; giữ trạng thái; một lệnh ssh mỗi lượt | 20 thư mục mở; host chậm | `tests/ssh_doc_lai.py` (đếm lệnh ssh) |
| AC-302 | FR-209 | 7 tab, hash, dirty, Save, Revert; `x/y ready` đếm thật | rời tab khi chưa lưu | `tests/setup_midnight.test.cjs` |
| AC-303 | FR-210 | Bảng 2×2; kiểm URL; Test; chip env; `PREPROD uses` | URL có path; tên máy không có chấm | `tests/to_chuc.py` |
| AC-304 | FR-211 | Thẻ tách NON-PROD, PROD; `Set in General →`; Forget | token PROD dán vào ô NON-PROD (`sai_cum`) | `tests/ket_noi.py` |
| AC-305 | FR-212 | Security và Appearance áp toàn app; Reset chỉ Terminal | Remember = Ask every time | `tests/setup_midnight.test.cjs` |
| AC-306 | FR-213 | Tools 10 công cụ; rail theo công tắc | tắt hết trừ Setup | `tests/setup_midnight.test.cjs` |
| AC-307 | FR-214 | API theo Midnight; 29 chức năng F1 còn | gửi ghi ở SIT có hộp | e2e API hiện có, xanh |
| AC-308 | FR-167 đến FR-173, FR-209 đến FR-213 | **1:1** khung và Setup | 7 tab × 2 cỡ cửa sổ | §8, `shield-hunter-prototype` |
| AC-309 | FR-174 đến FR-185 | **1:1** Waiting và Jenkins | rỗng, đang tải, hộp, drawer | §8 |
| AC-310 | FR-186 đến FR-199 | **1:1** GitLab và Argo | drawer Why?, Pod logs, popover | §8 |
| AC-311 | FR-200 đến FR-208, FR-214 | **1:1** Secrets, SSH, API | Sign in, Hold to reveal, Explorer ẩn | §8 |
| AC-312 | mọi FR | Lỗi cố ý bị bắt hết; e2e cũ xanh sau khi cập nhật theo FR | dự kiến 30 lỗi cài | `make loi-midnight` |
| AC-313 | FR-215 | Mỗi màn một thư mục; `make ranh-gioi` xanh; lỗi JS của một màn không làm hỏng màn khác; tách xong e2e 1.22.2 xanh nguyên | cài lỗi: `man/cho` import `man/jenkins`, CSS không tiền tố, đường khai trong `server.py`, hai màn cùng đường, `throw` khi dựng màn Argo | `tests/ranh_gioi.py`, `make loi-ranh-gioi`, e2e 1.22.2 |

## 6. Thước đo

| Mã | Thước đo | Nay | Đích | Cách đo |
|---|---|---|---|---|
| SM-M1 | Số lệch prototype ‖ app ngoài §9, mỗi màn | chưa đo | 0 | `shield-hunter-prototype` mỗi màn một agent (§8) |
| SM-M2 | Mã màu thô ngoài tệp theme và danh sách màu hãng | chưa đếm | 0 | `make kiem-mau` |
| SM-M3 | Lời gọi Jenkins mỗi phút mỗi thư mục env khi màn Jenkins mở | ≤ 2 (PRD 27/11 §6) | ≤ 6 lời gọi bảng; wfapi chỉ cho build đang chạy hay vừa đổi | đếm ở Jenkins giả |
| SM-M4 | Từ lúc Jenkins báo build xong tới lúc nhãn đổi | 8,5 giây (đo 30/11) | ≤ 12 giây | e2e Jenkins giả, đồng hồ thật |
| SM-M5 | Số lần bấm để duyệt mọi build đang chờ ở UAT, từ lúc mở Jig | mở Jenkins, tích từng build, Approve, nhập mã | 3: Waiting, `Approve N on UAT`, nút xác nhận (cộng gõ mã, như prototype) | đếm ở e2e |
| SM-M6 | Số lần bấm từ build Sonar hỏng tới lúc Replay đã chạy | làm tay trên Jenkins UI | ≤ 3 | đếm ở e2e |
| SM-M7 | Value secret ra trang ngoài Hold to reveal và Fill secrets; value trong log cầu | 0 | 0 | AC-295, AC-296 |
| SM-M8 | Lệnh ssh mỗi lượt đọc lại Explorer | — | 1, bất kể số thư mục mở | AC-301 |
| SM-M9 | Lần mất thư mục mở, lựa chọn, vị trí cuộn, ô đang gõ qua 30 lượt đọc lại Explorer | — | 0 | e2e SSH |
| SM-M10 | Tệp ngoài `man/<màn>/` bị sửa khi làm một FR chỉ của màn đó | chưa đo (nay sửa Jenkins thường chạm `cau/jenkins.py`, `chung.js`, `shell.html`) | 0 | `git diff --stat` từng commit, `make test-doi` |
| SM-M11 | Test phải chạy khi sửa một màn | toàn bộ | test của màn đó và hợp đồng `nguon/` nó dùng | `make test-man` |
| SM-M-C1 (đối trọng) | P-OPS: số lần bấm thêm ở luồng hằng ngày (trigger SIT, xem log build, mở Host) | 0 | 0 | đếm ở e2e 1.22 và bản mới |

## 7. Quyết định kỹ thuật đề xuất

- **Dùng đúng tên lớp và `data-id` của prototype.** Bộ component mới dùng lớp `.btn`, `.badge`, `.seg`, `.row`… và `data-id` của prototype thay `.j-nut`, `.j-hieu`… Phép đo P1, P2 khi đó so thẳng selector, không cần bảng ánh xạ (`kiem-ke/khung.md` mục 9). Lớp cũ gỡ dần theo từng màn khi màn đó chuyển.
- **Mã dựng màn lấy từ prototype.** `screens/<màn>.js` của prototype là khung render của `man/<màn>/trang/`; thay `MOCK` và `JIG.sleep` bằng lời gọi cầu. Helper `app.js` thành `ui/jig.js`; `ui.css` và `theme/midnight.css` thành nền của `ui/`.
- **Cấu trúc thư mục (FR-215):**
  ```
  cfm-devops-console/
    ui/                theme/midnight.css · ui.css · jig.js · brand.js
    nguon/             jenkins/ · gitlab/ · argo/ · aws/ · ssh/      (client, không câu chữ giao diện)
    cau/               server · routes (nạp đường của các màn) · runner · config · codes · activity · prod_session · workspaces
    man/
      cho/  jenkins/  git/  argo/  secret/  ssh/  api/  setup/
        trang/<màn>.html .js .css
        cau/__init__.py   ROUTES = {...}, SCOPE = {...}
        cau/*.py
        tests/
        README.md
    shell.html         chỉ khung: rail, topbar, palette, viền PROD, nạp màn
  ```
  Mỗi `man/<màn>/cau/__init__.py` khai `ROUTES` (đường → hàm) và `SCOPE` (đường → `project_get`, `project_post`, `mac_post`); `cau/routes.py` gom lại, báo lỗi khi trùng. Shell nạp `man/<màn>/trang/<màn>.js` bằng `import()` khi mở màn, bọc `try` để lỗi một màn chỉ hiện thẻ lỗi tại màn đó.
- **Tách theo nguồn, không theo màn, ở tầng client:** `nguon/jenkins` (bảng, wfapi, replay, input, log), `nguon/gitlab` (MR, approve, merge, close, tag, note `MARK`), `nguon/argo` (client theo cụm, tree, logs, delete, routes), `nguon/aws` (SSO, list, get, put), `nguon/ssh` (ControlMaster, `ls` gộp, tệp). Mỗi nguồn có test hợp đồng với server giả hiện có; màn dùng nguồn chỉ qua hàm công khai.
- **Jenkins 10 giây.** Đệm `/bang` của cầu hạ từ 30 xuống 8 giây; mỗi thư mục env một lời gọi `tree`. Stage đọc bằng `wfapi/describe` chỉ cho build đang chạy hay có số build mới; build đã xong giữ đệm theo (job, số build).
- **Waiting 30 giây.** Phần Jenkins của `/cho-toi` đệm 25 giây, đọc cả cụm prod; phần GitLab giữ đệm 20 giây, đọc lại khi bấm Refresh. Thêm thời điểm dừng ở input và người đã xử lý (wfapi `pendingInputActions`, cause của build).
- **Replay.** Lệnh mới của skill jenkins đi kèm Jig: `replay --build <url> --skip "Security Scans"|"SonarQube" [--plan]`. `--plan` trả mainScript đã sửa và diff; không `--plan` thì chạy đúng script đã duyệt (so băm). Kế hoạch sống 10 phút (`PLAN_TTL`), dùng một lần.
- **Argo theo cụm.** Một hàm chọn client theo env (`to_chuc.cluster` đã có PREPROD) dùng chung cho list, why, log, xoá, sync, routes. Token PROD: Keychain `ARGO_PROD_TOKEN` (Q-M10).
- **Live tail.** Endpoint SSE mới `/argo/log/song`; cầu mở tiến trình con `follow=true`, che từng dòng, đẩy lên; đóng kết nối thì giết tiến trình con; tối đa một luồng mỗi cửa sổ.
- **Pods trên bảng Argo.** `resource-tree` mỗi app, chạy song song tối đa 6, đệm 20 giây như `/argo/app`.
- **Secrets.** Lệnh mới `aws_sm.py list` theo tag trên cả account; tên key đọc bằng `GetSecretValue` trong tiến trình cầu, chỉ trả tên; đệm 60 giây. Reveal: `GET /sm/gia-tri?env=&secret=&field=`, `PROJECT_GET`, `no-store`.
- **Device code.** Đọc mã từ stdout của `aws sso login --use-device-code` bằng regex, giữ trong bộ nhớ, không ghi; stdout còn lại bỏ.
- **Explorer gộp.** `POST /ssh/thu-muc-nhieu` nhận tối đa 20 đường, chạy một lệnh shell qua ControlMaster (`for d in …; do printf '\0%s\0' "$d"; ls -la --time-style=+%s -- "$d"; done`), tách kết quả ở cầu.
- **Setup.** Id màn `setup`, hash `#setup/<tab>`; `#cai-dat` chuyển hướng sang `#setup/general`. Phiên PROD chuyển chốt từ `role.py` sang `prod_session.py`.
- **Đo.** `tests/proto/probe.js` chạy cùng một tệp trên prototype và trên trang Jig, trả JSON P1, P2 (cấu trúc, nhãn, tập giá trị, computed style, `getAnimations()`); `tests/proto/so.py` so hai JSON, in ba nhóm *chỉ prototype có*, *chỉ app có*, *khác chữ*, trừ các dòng §9 có mã `M-…`.

### 7.1 Tech stack nền (đề xuất, Phương hỏi 30/11)

Nguyên tắc: **giữ nền 1.22, siết thêm công cụ kiểm**, không đổi framework. Lý do chính: prototype viết bằng JS thuần với template string. Giữ JS thuần thì mã render của prototype chuyển gần nguyên sang `man/<màn>/trang/`, và 1:1 dễ giữ nhất. Đổi sang React hay Vue là viết lại cả prototype lẫn 1.22, thêm bước build cho mọi lần sửa, và phải đo lại từ đầu.

| Lớp | Dùng | Đã có ở 1.22 | Ghi chú |
|---|---|---|---|
| Vỏ app | Swift + WKWebView, Sparkle cập nhật; macOS 13+ | có (`app/main.swift`, `build-app.sh`) | Giữ. Không dùng Electron hay Tauri: thêm runtime nặng, mất Keychain và Touch ID đang dùng |
| Cầu (server cục bộ) | Python 3.12, chỉ thư viện chuẩn: `http.server` (`ThreadingHTTPServer`), `subprocess` cho skill; boto3 trong venv riêng của AWS tools | có | Giữ. Thêm: bộ định tuyến nạp `ROUTES`, `SCOPE` theo màn (FR-215); SSE cho live log Argo bằng stdlib (chunked, `text/event-stream`). Không thêm FastAPI hay Flask: phải cài gói trên mọi Mac, không giải quyết việc gì đang thiếu |
| Client theo nguồn | Python, mỗi nguồn một gói trong `nguon/` gọi skill (jenkins, gitlab, argo, aws) trong tiến trình con như nay | một phần (`jenkins_cfm.py`, `argo_token.py`, `aws_sm.py`) | Token chỉ ở tiến trình con, không qua trang (giữ luật 1.22) |
| Trang | HTML + **ES module thuần** (không framework, không bundler), mỗi màn một module nạp bằng `import()`; template string qua hàm `html` (tagged template) tự escape thay cho `innerHTML` ghép tay | một phần (JS thuần, chưa module) | Hàm escape chung trong `ui/jig.js`; máy kiểm cấm `innerHTML =` với chuỗi chưa qua `html` |
| CSS | CSS thuần: custom property (token theme), `@layer ui, man` để phần chung không đè màn, CSS nesting (Safari 16.5+), tiền tố theo màn | có (custom property) | Không dùng Tailwind hay CSS-in-JS: 1:1 so tên lớp của prototype |
| Thư viện chép sẵn | xterm.js (terminal), CodeMirror 6 + marked (editor, Preview), đường logo simple-icons (CC0) | có (`ssh/vendor`, `ssh_cm/`) | CodeMirror vẫn dựng một lần bằng esbuild trên Mac (`ssh_cm/package.json`); trang không có bước build |
| Kiểu cho JS | JSDoc + `// @ts-check`, kiểm bằng `tsc --noEmit` (chỉ lúc dev, không có bước build) | không | Bắt lỗi gọi sai hàm giữa `ui/jig.js` và màn mà không phải chuyển sang TypeScript |
| Lint, format | Biome bật cả linter, phủ `ui/`, `man/*/trang/`, `ssh/`; Python dùng `ruff` (lint, format) cài bằng `uv tool` | Biome chỉ format `ssh/js` | Chạy trong `make check` |
| Test trang | `node:test` + DOM giả như các `.test.cjs` hiện có | có (70 tệp) | Mỗi màn một bộ trong `man/<màn>/tests/` |
| Test cầu, nguồn | Python + server giả (Jenkins, GitLab, Argo, AWS) trên loopback | có (51 tệp) | Thêm test hợp đồng cho từng `nguon/` |
| E2E và đo 1:1 | WebKit trên Mac: bộ `tests/*_wk.sh` hiện có cho hành vi; Playwright (WebKit) trên Mac chạy `probe.js` P1–P4 và chụp cặp ảnh | e2e có; probe mới | Trình duyệt chỉ chạy trên Mac (CLAUDE.md); .203 chỉ soạn tệp và rsync |
| Máy kiểm tĩnh | `make kiem-mau` (màu thô), `make ranh-gioi` (FR-215), `tests/ui_kiem.py` (sàn cỡ, tương phản), `node --check` | một phần | Chạy trước mọi commit cùng Shield |

**Đã cân nhắc, không chọn:**
- **React, Vue, Svelte + Vite:** phải viết lại prototype và 1.22; thêm bước build, `node_modules` cho mọi lần sửa; lợi ích chính (component, state) đã có đủ ở mức cần qua `ui/jig.js` và module theo màn.
- **TypeScript có build:** cùng lý do; JSDoc + `tsc --noEmit` cho phần lớn lợi ích mà không cần bước build.
- **Web Components (custom element) cho mọi component:** hợp với chia theo màn, nhưng Shadow DOM làm probe 1:1 và token khó đo hơn; chỉ dùng nếu một component cần đóng gói hẳn (chưa thấy).
- **FastAPI / Flask cho cầu:** thêm phụ thuộc phải cài trên Mac, không giải quyết việc gì stdlib không làm được ở quy mô này.
- **Tauri / Electron:** mất WKWebView, Keychain, Touch ID, Sparkle đang chạy ổn.

## 8. Cách đo «1:1»

**Môi trường** (theo CLAUDE.md của factory-agent: trình duyệt chỉ chạy trên Mac):
- Prototype: thư mục `prototype/` của PRD này rsync xuống Mac, phục vụ bằng `python3 -m http.server` trên Mac.
- Jig: bản dựng của vòng đó trên Mac, cầu thật, Jenkins, GitLab, Argo, AWS giả trên loopback như `tests/e2e_jk_argo_wk.sh`.
- **Cùng một trình duyệt cho cả hai bên:** WebKit của bộ e2e trên Mac (Jig chạy trong WKWebView). Hai cỡ: 1440×900 và 1180×760.

**Bốn phép dò** (theo `shield-hunter-prototype`):
- **P1 anatomy:** phần tử có mặt, thứ tự khối, số cột và bề rộng track, số ô trong dải cố định (ô đếm Jenkins, ô tóm tắt Argo, cột bảng). Không đếm phần tử của danh sách sinh từ dữ liệu.
- **P2 nhãn và tập giá trị:** so bằng tập với mục B của kiểm kê; in *chỉ prototype có*, *chỉ app có*, *khác chữ*.
- **P3 hằng số:** chu kỳ đọc (đồng hồ giả), ngưỡng tô vàng, khuôn `ago`, bề rộng drawer, min và max của tay kéo, giới hạn kết quả.
- **P4 khuôn:** ép cùng trạng thái ở hai bên rồi chạy lại P1: rỗng, đang tải, hộp xác nhận mở, drawer mở, PROD.

**Trạng thái phải soi mỗi màn:**

| Màn | Trạng thái |
|---|---|
| Khung | rail, topbar, palette, toast, PROD, Switch workspace |
| Waiting | tab Jenkins có build (UAT, PROD), rỗng, hộp Approve, hộp Reject; tab GitLab có MR, rỗng |
| Jenkins | Latest builds ở SIT và UAT, có build chạy, chờ, hỏng Sonar, hỏng Helm; Why failed mở; kế hoạch Replay; guard; Compare; drawer Trigger hai bước; drawer log; rỗng do lọc |
| GitLab | năm bộ lọc, chọn nhiều, drawer, hộp Merge (một, nhiều), hộp Close; tab Tags trước và sau kế hoạch |
| Argo | có app, lọc ra rỗng, chi tiết dòng, khung tiến độ, menu `⋯`, popover link, ba hộp ghi, Why?, Pod logs (Live, tìm, lọc mức) |
| Secrets | profile ok, expired, none; Sign in hai pha; danh sách nhóm và không nhóm; drawer Keys ba nguồn; Hold; bốn tab còn lại |
| SSH | chưa có host, có host, Explorer ẩn, menu host, menu chuột phải, Go to Folder, hàng đợi upload, tab tệp Unsaved, dải changed |
| API | chưa gửi, đang gửi, có response, lỗi, hộp xác nhận ghi |
| Setup | 7 tab, có thay đổi chưa lưu, Test ok và lỗi, Not set, modal token |

**Báo cáo và cổng:** mỗi màn một agent `shield-hunter-prototype`, khuôn báo cáo của agent đó, kèm cặp ảnh `proto-vs-app_jig_<màn>-<trạng thái>-{proto,app}.png` (ảnh nằm trên Mac, ghi đường tuyệt đối). Một bản phát hành chỉ qua khi màn của nó có **SM-M1 = 0**. Mã băm prototype đã dùng ghi ở đầu báo cáo.

## 9. Miễn trừ: chỗ Jig cố ý khác prototype

Đây là bảng mà phép đo trừ ra (vai trò như `PROTOTYPE.md §4`). Lý do theo luật §2.

| Mã | Màn | Prototype | Jig | Luật |
|---|---|---|---|---|
| M-K1 | Khung | badge `Prototype · mock data` ở topbar | chỗ đó là chip Connections, nút Activity, chip phiên PROD | L3, L5 |
| M-K2 | Khung | hộp `Switch workspace` liệt kê workspace | menu workspace của 1.22 trong popover | L5 |
| M-K3 | Khung | nút khoá không ghi lý do (Setup Test, Sign in PROD…) | có lý do bằng chữ | L4 |
| M-K4 | Khung | palette 10 mục, Enter chọn mục đầu | tập lệnh 1.22, ↑↓, cột phím | L5 |
| M-K5 | Khung | không có màu terminal và tô mã | thêm `--tm-*`, `--t-*` vào Midnight | L5 |
| M-K8 | Khung | `--ink-3` `#6E7896`; viền ô nhập dùng `--line-strong` | `--ink-3` `#828BA5`; viền ô nhập dùng token mới `--line-control` `#636D8C` | Q-M12 |
| M-K9 | Khung | `.callout` không ghim cỡ svg con (chỉ ghim trong CSS màn: `.ag-why-d .callout>svg`, `.modal-body .callout>svg` 16 px) | `ui.css` ghim `.callout>svg` 16 px, không co, cho mọi callout (AC-314); CSS màn vẫn thắng nhờ `@layer man` | L4 (svg của `icon()` không có width/height: không ghim thì tam giác `.ag-note` của Argo cao cả trăm px) |
| M-K10 | Khung | `.empty svg` 40 px trúng cả svg trong nút (prototype không có nút kèm icon trong `.empty`) | `.empty>svg`: chỉ icon minh hoạ 40 px, nút trong `.empty` giữ `.btn svg` 15 px (AC-315) | L4 (nút `Sign in to Argo`, `Try again` của Argo) |
| M-K6 | Khung | viền PROD 2 px quanh main; nhớ PROD sang lần mở sau | 3 px cả cửa sổ; không tự vào PROD | L6 (góp ý §0.2) |
| M-W7 | Waiting, Jenkins | env có Approval là UAT, PREPROD, PROD; PT không có ô `Waiting approval`, không có bước Approval | PT có (Q-M14) | Phương chốt 30/11, đứng trên Q-G4 |
| M-W1 | Waiting | Approve một MR ghi ngay | có hộp | L4 (§0.4) |
| M-W2 | Waiting | lý do Reject tuỳ chọn | bắt buộc ≥ 3 ký tự | L4 |
| M-W3 | Waiting | toast `by someone else`, hàng ghi tên | toast ghi tên | L4 |
| M-W4 | Waiting | lô không giới hạn | 20 mục, một Project | L2 |
| M-W5 | Waiting | tab GitLab viền đỏ theo env chung | không viền ở tab GitLab | L4 |
| M-W6 | Waiting | `Approve  on PROD` khi 0 mục (hai dấu cách) | `Approve on PROD` | L4 |
| M-J1 | Jenkins | 8 bước cố định | stage thật từ wfapi | L3 |
| M-J2 | Jenkins | URL bịa, số build dự kiến +1, `Prototype: any 4+ characters` | URL thật, `nextBuildNumber`, mã kiểm ở cầu | L3 |
| M-J3 | Jenkins | skeleton 420–680 ms mỗi lần đổi env | skeleton chỉ khi đang đọc thật (đổi env lọc dữ liệu đã có) | L3 |
| M-J4 | Jenkins | drawer Trigger chọn tag và gate ở SIT | SIT build HEAD main, không gate | L4 |
| M-J5 | Jenkins | nút xác nhận guard luôn xanh, cả PROD | `danger` ở PROD | L4 (FR-171) |
| M-J6 | Jenkins | đọc lại khi cửa sổ ẩn | dừng khi ẩn | L4 |
| M-J8 | Jenkins | câu dưới stepper không có `~N min left`; không xếp theo thời gian chạy | thêm `· ~N min left`; đầu cột `Pipeline` xếp theo thời gian chạy; BUILDING trên cùng | Q-M4 |
| M-J9 | Jenkins | khung Why failed không có Ask Claude | nút `Ask Claude about this failure` | Q-M4 |
| M-J10 | Jenkins | seg chế độ hai mục | thêm `History` | Q-M4 |
| M-J11 | Jenkins | drawer Trigger không có Advanced params, Notify me; không có dòng repo thiếu build, cột Project | có | Q-M4, L2 |
| M-J12 | Jenkins | Trigger xong tự approve mọi env có bước duyệt | UAT, PREPROD, PROD không tự approve: trạng thái `waiting for approval`, leader có tài khoản Jenkins duyệt ở Waiting hay Jenkins; PT, QA, STAGING giữ như cũ | Khoa 02/12 |
| M-J13 | Jenkins | ô tag drawer Trigger chỉ có tag các env, không gõ tay; hộp Rebuild chỉ một câu | ô tag có tag GitLab mới nhất, ghi chú «· on ENV», mục «Other ref…» gõ tay, câu báo `.jk-tgl` khi GitLab lỗi; hộp Rebuild liệt kê param gốc `[data-rb-params]` và cho sửa | Authority 02/12 (FR-223, FR-224) |
| M-J14 | Jenkins | hàng Latest builds không có cột Argo | cột Argo `div.jk-ag` giữa Pipeline và Triggered: build đang chạy «After build»; build success thì đọc `/jenkins/argo` mỗi 15 giây, một icon mỗi pod (image cũ › image mới), hover hay bấm icon hiện tag (commit khi không có tag), dừng khi Live hay quá 30 phút | Khoa 14/12 |
| M-G1 | GitLab | Approve, Unapprove ghi ngay | có hộp | L4 (§0.4) |
| M-G2 | GitLab | `Yours` theo «là tác giả» | theo `user_can_approve` | L4 |
| M-G3 | GitLab | `Open in GitLab` toast `gitlab.com/…` | mở `GITLAB_URL` thật | L3 |
| M-G4 | GitLab | không có link mở từng MR | link ở hàng và drawer | L5 (FR-106) |
| M-G5 | GitLab | pipeline 4 chặng giả | job thật | L3 |
| M-G6 | GitLab | Tags bỏ ô ref từng repo | giữ ô ref | L4 (comment prototype ghi «giữ khả năng 1.22») |
| M-A1 | Argo | Resources › Revision hiện tag image | revision Git của manifest | L4 |
| M-A2 | Argo | RS mới mang tên mới | cùng tên khi `pod-template-hash` không đổi | L3 |
| M-A3 | Argo | giờ log UTC | giờ của Mac | L4 |
| M-A4 | Argo | `Previous run` luôn tắt khi mở | bật sẵn khi pod có restart (log lần chạy hiện tại của pod crash thường rỗng) | L4 |
| M-A5 | Argo | Why? dựng ngay | đọc khi mở, có đang đọc và lỗi | L2 |
| M-A6 | Argo | dòng phụ `… on each environment` | bỏ cụm đó (bảng chỉ một env) | L4 |
| M-A7 | Argo | chip `Signed in · expires in 6 days` cố định | theo token thật của cụm; không có thì `Not signed in` và đường về Setup | L2, L3 |
| M-A8 | Argo | ô `Tag` một dòng; không có commit | dòng hai là commit, nhãn `not the latest build` | Q-M4 |
| M-A9 | Argo | ô `Health` không có câu; đầu cột tĩnh; không có Compare environments, phím bảng | câu health; xếp `Service`, `Last sync`; seg `Latest` / `Compare environments`; ↑↓ Enter `s` | Q-M4 |
| M-A10 | Argo | Why? không có Last sync, Unhealthy resources, `Delete Secret only` | có | Q-M4 |
| M-A11 | Argo | thanh log không có Copy, Wrap, Refresh | ba nút icon cuối thanh 1 | Q-M4 |
| M-A12 | Argo | bảng không có ô chọn, thanh chọn nhiều; menu More 7 mục | cột ô chọn, ô chọn tất cả, thanh `.selbar` khi có app chọn, hộp xác nhận lô, toast tổng; More thêm `Hard refresh` (8 mục) | Authority 02/12 (PRD argo-lo Q-4), theo design system |
| M-A13 | Argo | ô tìm chỉ lọc bảng; không có khối app ngoài Project | khối «Other apps» dưới bảng khi ô tìm ≥ 3 ký tự: tên, Sync, Health, revision, ảnh khớp, Why? chỉ đọc, Open in Argo, Add this repo to Project…; câu đang tìm, rỗng, cắt 50, lỗi; Why? của app ngoài không có Actions | Authority 11/12 (PRD argo-tim Q1-6 a), theo design system |
| M-SM1 | Secrets | value, mã thiết bị, phiên 8h, thời gian đứng yên đều giả | thật, đếm lùi | L3 |
| M-SM5 | Secrets | env của profile lấy từ profile; Push lấy profile đầu | từ Setup › Workspaces | L4 |
| M-SM6 | Secrets | `It reads names only, never values` | `It reads key names only, never shows values.` | L4 |
| M-SM7 | Secrets | gõ `SIT`, cầu 1.22 so `sit` | gõ chữ hoa như prototype; cầu so chữ hoa | L4 |
| M-SM8 | Secrets | Push tích sẵn hàng `−N removed` | cảnh báo, không tích sẵn | L4 |
| M-SM9 | Secrets | Push đổi env chung của app | env riêng của tab | L4 |
| M-SM10 | Secrets | Files ghi `newest first` mà xếp theo env | xếp theo giờ giảm dần | L4 |
| M-SM11 | Secrets | `AWS console` chỉ toast | mở console theo account, region | L3 |
| M-SM12 | Secrets | value che: `Hold to reveal`, ô Fill có Show, Compare envs chỉ ghi loại value | value hiện thẳng ở drawer Keys, Fill secrets, Paste JSON, Set value, Compare envs; env PROD vẫn cần phiên PROD; nhật ký không có value; câu thẻ khoá còn `It reads key names only.` (thay FR-18, FR-203, M-SM6) | Khoa 02/12 |
| M-SM13 | Secrets | Add missing fields: hộp hẹp, value nguồn ẩn, field bí mật không chép giữa env | hộp rộng có key, value nguồn và ô value đích; ô đích điền sẵn, tên env nguồn trong value đổi sang env đích; field bí mật cũng điền sẵn (thay PRD 3b), từ PROD cần phiên PROD | Khoa 02/12 |
| M-SM14 | Secrets | tab Secrets ghi cả đường dẫn, Group by env, nút copy chép ARN | hàng chỉ ghi tên repo, nút copy chép đường dẫn đầy đủ (ARN ở drawer Keys); thanh env chỉ có env mà profile đang chọn có secret, chọn sẵn env đầu, không có All | Khoa 02/12 |
| M-SM15 | Secrets | không có bộ lọc env ở Secrets, Config matrix, Files | một bộ chọn env dùng chung (All hay một env), nhớ theo Project; Matrix chỉ còn cột env đó, Compare with code chỉ chạy env đó | Authority 02/12 (FR-222) |
| M-S1 | SSH | terminal, host, hệ tệp giả; editor textarea | xterm, PTY, tmux, CodeMirror thật | L3 |
| M-S3 | SSH | bắt Ctrl+B, Ctrl+P, Ctrl+S | chỉ ⌘ | L4 (Ctrl+B là prefix tmux) |
| M-S4 | SSH | không dừng đọc lại khi Go to Folder, menu, hộp Delete mở | dừng | L4 (góp ý «giữ ô đang gõ») |
| M-S5 | SSH | `Set as Tree Root` khoá trong menu `⋯` | ẩn | L4 |
| M-S6 | SSH | Delete đóng tab Unsaved không hỏi | giữ chữ, đánh dấu, `Recreate` như 1.22 | L4 |
| M-S7 | SSH | tab và dòng terminal nháy mỗi lần vẽ lại | chỉ phần tử mới | L4 |
| M-S14 | SSH | hàng tab không có dấu cổng chuyển tiếp | số cổng đang chuyển của Host trên hàng tab, bấm mở Ports | Authority 02/12 (FR-221, AC-338) |
| M-S11 | SSH | không có gia hạn phiên, lệnh đã lưu, Ports, Disconnect | menu chuột phải của tab terminal và Bảng lệnh; Ports đủ thông tin như 1.22: bảng Forwarded (Mac, Host, Direction, Every time, Open in browser, closed/Reopen, Open/Forget), Listening (Port, Program, Look again), ô thêm cổng có nhãn và câu giải thích chiều (FR-221) | L5 (Q-M4 không bỏ); Authority 02/12 |
| M-S12 | SSH | hộp nối host PROD có câu `Everything you type is logged.` | bỏ câu đó | Q-M13 (Jig không ghi phím gõ) |
| M-S10 | SSH | không giới hạn số mục | 2 000 mục, câu `List cut` | L2 |
| M-S13 | SSH | Preview Markdown `.sh-md` tối đa 820 px, dạt trái | giãn hết bề ngang vùng tệp, giữ lề trong | AC-188 (FR-91: người dùng muốn full screen, 1.22 đã sửa) |
| M-P2 | API | mã trạng thái 2 bậc; mọi mã ≥ 300 là `Unauthorized` | 3 bậc; chữ chuẩn HTTP | L4 |
| M-P3 | API | Variables và tooltip hiện value | chỉ tên; value không bí mật của Settings thì hiện | L4 (value không đi qua trang) |
| M-P4 | API | Run folder bỏ request ghi | chạy cả ghi, một lần xác nhận | L6 (§8) |
| M-P5 | API | cURL thiếu body, header | cURL từ mẫu, giữ `{{biến}}`, có body, header; tooltip `Template: variables are not filled in` | L4 |
| M-P6 | API | callout `token expired` + `Run Sign in` | bỏ; 401 gợi ý `Run flow to here` | L3 |
| M-P7 | API | đổi env khi đang gửi | khoá, câu 1.22 | L6 (§8) |
| M-ST1 | Setup | dữ liệu mẫu (tên người, `corp.example`, `Checked 4 min ago`…) | thật | L3 |
| M-ST2 | Setup | luật URL: https, có chấm | luật cầu 1.22 cộng tên máy có chấm | L4 |
| M-ST4 | Setup | Argo chỉ dán `argocd.token` | thêm `Sign in to Argo` bằng trình duyệt | L5 |
| M-ST5 | Setup | phần PROD của thẻ tách không hiện chip PROD | hiện | L4 |
| M-ST6 | Setup | `Reset to default` ở thẻ Terminal xoá cả Appearance | chỉ Terminal | L4 |
| M-ST7 | Setup | `Side panels`, font, cỡ terminal lưu mà không màn nào đọc | SSH, API đọc | L4 |
| M-ST8 | Setup | ô GitLab, AWS ở General không nối Connections | nối | L4 |
| M-ST9 | Setup | phiên PROD sống trong DOM | phiên thật của `prod_session` | L3 |
| M-ST10 | Setup | select profile liệt kê profile mọi workspace | chỉ của workspace | L4 (góp ý §5) |
| M-ST12 | Setup | thẻ `Confirmation code` ghi mã dùng cho «merge, tag, push, edit secrets…» | câu liệt kê đúng chỗ còn hỏi mã (FR-171) | L4 (prototype tự mâu thuẫn) |
| M-ST13 | Setup | cỡ chữ ba mức | thêm `Extra large` (125 %) | Q-M9 |
| M-ST14 | Setup | `Tools on the rail` chỉ có công tắc | kéo thả để đổi thứ tự rail | Q-M9 (FR-125 giữ) |
| M-ST15 | Setup | tab Workspaces có thẻ Projects in … và AWS environment per env | một workspace là một Project: form New, Edit workspace có link Project (Find, Rescan, tiến độ, Cancel), PROD, profile AWS; tab chỉ còn danh sách; Rescan code và Delete from Jig ở form All projects | Khoa 02/12 |
| M-ST16 | Setup | token ở Connections sửa qua nút Add token, Replace mở hộp; lưu rồi mới Test | ô token (và User ID của Jenkins) gõ thẳng trên thẻ, một nút Test and save: cầu thử token chưa lưu, dịch vụ nhận mới vào Keychain, hỏng thì giữ token cũ và báo trên thẻ | Khoa 02/12 |
| M-ST17 | Setup | Sign in to Argo chờ cookie trong Chrome tới hết 5 phút | macOS chặn Jig đọc dữ liệu của Chrome thì báo ngay (không mở tab), mở System Settings và chỉ mục cấp quyền; lỗi đăng nhập Argo hiện thành khung lỗi trên thẻ | Khoa 02/12 |
| M-ST18 | Setup | form Workspace và All projects có ô tick PROD theo từng Project | không còn ô PROD; PROD theo nguồn (D-80): màn nào có nguồn PROD cấu hình thì có PROD; hàng profile AWS PROD luôn có | Authority 08/12 (D-80, AC-417) |
| M-ST19 | Setup | Appearance › Theme: ba thẻ Midnight «Deep navy, indigo glow», Daylight, Phosphor (Coming soon); không có tuyết | hai thẻ Midnight «Pure black, indigo glow» và Frost «Obsidian winter, snowfall» (bỏ Daylight, Phosphor), xem trước vẽ bằng token của chính theme; hàng Snowfall (`label.st-opt.st-snow`, chỉ bật ở Frost) trong Text and motion | Authority 14/12 (PRD theme Frost, D-F2, D-F6) |
| M-ST20 | Setup | Appearance: không có Storm, mưa, sét | thẻ Storm «Obsidian rain, distant lightning» (xem trước token frost + `--st-rain`), hàng Rain, Lightning (`label.st-opt.st-rain`/`.st-lightning`), hàng «Time between strikes» (`div.st-opt.st-set-gap`), chỉ bật ở Storm | Authority 15/12 (PRD theme Storm, D-S2..S5, D-S17) |
| M-ST21 | Setup | Appearance: không có tuyết đọng | hàng «Settled snow» (`label.st-opt.st-dong`) ngay dưới Snowfall, chỉ bật ở Frost khi Snowfall bật; tip «Turn on Snowfall first» | Authority 15/12 (PRD Frost tuyết đọng, D-T12) |
| M-ST19…21 (từ 23/12) | Setup | như ba dòng trên | thẻ theme thay bằng ô chọn `select#st-theme` và một khung xem trước bên cạnh; hàng tuỳ chọn (Snowfall, Settled snow, Rain, Lightning, Time between strikes, các hàng Lunar) nằm dưới ô chọn và chỉ có khi theme đó đang dùng, không còn hiện mờ | PRD theme Lunar 2026-12-23, D-L7 |
| M-ST22 | Setup | Appearance › Layout: hàng «Rail labels» (Icon and label / Icon only) | không có hàng này: rail luôn chỉ icon ở mọi theme, chú thích data-tip hiện cạnh rail | Authority 15/12 (rail chỉ icon) |
| M-ST11 | Setup | Sharing ghi `~/factory-agent/devops/jig.json`, luôn hiện | đường thật; ẩn khi máy không có trang DevOps; nút `Turn off and remove the file` | L2, L3 |

## 10. Câu cần Phương chốt

Mỗi câu có đề xuất. Cả 14 câu đã chốt ngày 30/11; FR và §9 đã sửa theo.

| Mã | Câu | Đề xuất | Ảnh hưởng |
|---|---|---|---|
| ~~Q-M1~~ | **Đã chốt 30/11: theo prototype.** SSH: prototype gộp terminal và tệp vào một hàng tab, bỏ panel terminal dưới (FR-65), bỏ nút `⋯` Session, đặt nút Explorer ở hàng tab, menu ▾ liệt kê mọi host kèm `Add host`. Q-G7 lại ghi «layout như hiện tại». Theo prototype hay giữ layout Jig? | Chốt: một hàng tab chung, bỏ panel terminal dưới, menu ▾ mọi host và `Add host`; việc của `⋯` Session chuyển vào menu chuột phải của tab terminal và Bảng lệnh | FR-205, M-S11 |
| ~~Q-M2~~ | **Đã chốt 30/11: theo prototype.** Mã xác nhận: prototype chỉ có ở hộp Jenkins và Waiting (và API env thấp). Giữ mã ở mọi chỗ 1.22 đang hỏi, bỏ theo prototype, hay hỏi ở mọi lệnh ghi? | Chốt: chỉ Jenkins (Replay, Helm, Rebuild, Trigger), Waiting (Approve, Reject), API ghi ở env thấp. Các chỗ khác không hỏi mã | FR-171, M-ST12 |
| ~~Q-M3~~ | **Đã chốt 30/11: theo prototype.** Hộp duyệt build ở Waiting bỏ kết quả gate, cảnh báo thiếu secret, *Changes to approve* (FR-53) | Chốt: hộp như prototype; build có input tham số ghi `Answer in Jenkins` (L2) | FR-176 |
| ~~Q-M4~~ | **Đã chốt 30/11: không bỏ.** Tính năng 1.22 luôn hiện mà prototype không vẽ. | Chốt: giữ hết, đặt trong khung prototype như FR-179, FR-181, FR-185, FR-192, FR-197, FR-198 và §9 M-J8 đến M-J11, M-A8 đến M-A11 | FR-179, FR-181, FR-185, FR-192, FR-197, FR-198 |
| ~~Q-M5~~ | **Đã chốt 30/11: chạy lại stage Helm.** Retrigger Helm | Chốt: lệnh `replay` tắt mọi stage trước Helm Deploy (kể cả Approval), cùng tham số | FR-183 |
| ~~Q-M6~~ | **Đã chốt 30/11: theo đề xuất.** **Secrets:** tag nào lọc SM (prototype ghi `project=<smTag>`, skill khớp `ProvisionedBy`)? Và Fill secrets, Compare with code (hai chế độ), Add missing fields, Paste JSON có giữ không? | Tag và khuôn tên theo skill thật; `project=` chỉ là nhãn trên dòng phụ. Giữ cả bốn: Compare with code là nút ở Config matrix (đã có ở prototype), Fill secrets mở từ `Fill in Secrets` của chi tiết ô ma trận (drawer), Add missing fields là nút trong kết quả Compare envs, Paste JSON trong drawer Fill | FR-202, FR-204 |
| ~~Q-M7~~ | **Đã chốt 30/11: theo đề xuất.** **Merge nhiều MR:** một bộ squash, delete branch cho cả lô (prototype) hay giữ cài đặt riêng từng MR (1.22)? | Một bộ như prototype; mặc định công tắc theo giá trị chung của các MR, khác nhau thì công tắc ở trạng thái `Mixed` và giữ cài đặt từng MR khi không bấm | FR-188 |
| ~~Q-M8~~ | **Đã chốt 30/11: theo đề xuất.** **Setup theo bước (FR-96)** không có trong prototype. Bỏ? | Bỏ; người mới dùng `x/y ready`, huy hiệu tab và `Set in General →` | FR-209, FR-173 |
| ~~Q-M9~~ | **Đã chốt 30/11: theo đề xuất.** **Appearance và rail:** chỉ Midnight (tối) hay giữ sáng tối theo macOS; bỏ cỡ 125 %; thứ tự rail (FR-125); công cụ theo workspace (FR-131) | Chỉ Midnight cho tới khi có theme sáng; **giữ** 125 % thành `Extra large` (đổi đề xuất 30/11 theo Q-M4 «không bỏ»); giữ kéo thả thứ tự trong thẻ `Tools on the rail`; công tắc là toàn cục, workspace chỉ ẩn thêm | FR-167, FR-212, FR-213 |
| ~~Q-M10~~ | **Đã chốt 30/11: theo đề xuất.** **Token Argo PROD** lưu bền trong Keychain (prototype) hay chỉ trong phiên PROD (1.22)? | Keychain như prototype; ghi PROD vẫn cần phiên PROD | FR-199, FR-211 |
| ~~Q-M11~~ | **Đã chốt 30/11: theo đề xuất.** **SSH phím và mặc định:** Enter trên hàng (prototype mở, 1.22 đổi tên), ⌘⇧R (prototype ô đường dẫn, 1.22 bảng tìm thư mục), mở .md, .html ở Code (prototype) hay Preview (FR-91) | Theo prototype: Enter mở, F2 đổi tên; ⌘⇧R mở ô Go to Folder, bảng tìm thư mục chuyển sang Bảng lệnh; mở ở Code | FR-206 |
| ~~Q-M12~~ | **Đã chốt 30/11: đồng ý đề xuất.** Sàn tiếp cận: Midnight có chữ dưới 12 px (`--fs-xs` 11,5, nhãn rail 10,5), nút 26 px, `--ink-3` 4,14:1, viền ô nhập 1,63:1, trái FR-61 và AC-116. Giữ đúng prototype hay nâng tối thiểu? | Giữ cỡ chữ và kích thước nút như prototype (nới FR-61 cho Midnight); nâng `--ink-3` và viền ô nhập vừa đủ 4,5:1 và 3:1, ghi giá trị mới vào §9 | FR-167, FR-168 |
| ~~Q-M13~~ | **Đã chốt 30/11: theo đề xuất.** **SSH thêm từ prototype mà góp ý không đòi:** chặn mở và tải `.env` trên host; gõ `PROD` khi nối host PROD; câu `Everything you type is logged.` | Làm hai việc đầu; bỏ câu «logged» vì Jig không ghi lại phím gõ | FR-205, FR-206 |
| ~~Q-M14~~ | **Đã chốt 30/11: PT có Approval.** | Chốt: env có Approval là PT, UAT, PREPROD, PROD; chỉ SIT không có; giữ `NOT_APPROVABLE = {DEV, SIT}` | FR-175, FR-179, FR-180 |

## 11. PRD cũ bị thay

| PRD | Mục | Thay bằng |
|---|---|---|
| `prd-jig-viec-cho-release-2026-11-06` | FR-50 tiêu chí 3 «danh sách không có nút duyệt»; FR-53 *Changes to approve* trong hộp duyệt | FR-176 (Q-M3) |
| `prd-jig-de-xuat-2026-11-20` | FR-109 chọn vai; FR-101 phần «PROD chỉ đọc mặc định» | FR-173, FR-171 |
| `prd-jig-de-xuat-2026-11-20` | FR-96 Setup theo bước | FR-209 (gỡ, Q-M8) |
| `prd-jig-de-xuat-2026-11-20` | FR-125 thứ tự rail (giữ, dời vào `Tools on the rail`); theme Light/Dark/auto | FR-213, FR-167 (Q-M9) |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | FR-159 *Builds awaiting approval* ở trang Jenkins | FR-185, FR-176 |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | FR-160 cột Duration (thành câu dưới stepper; ghim BUILDING giữ); FR-161 đọc lại 15/60 giây | FR-179, FR-180 |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | FR-163 bố cục cột Argo; FR-164 cột Commit (dời vào ô Tag, giữ nội dung) | FR-192 |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | FR-165 «không follow», Filter lines | FR-198 |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | FR-166 «không có Actions ở prod»; §7 «Argo PROD chỉ đọc» | FR-199 |
| `prd-jig-jenkins-argo-mot-env-2026-11-27` | §6 chuyển động (không shimmer, không lặp vô hạn) | FR-170 |
| `prd-jig-giao-dien-ssh-2026-11-17` | FR-62 nút ⋯ Session, FR-65 panel terminal dưới; bố cục Explorer; phím Enter, ⌘⇧R; FR-91 mở .md ở Preview | FR-205 đến FR-207 (Q-M1, Q-M11) |
| `prd-cfm-devops-console-2026-11-06` | FR-18 «value không hiện trên giao diện ngoài luồng đã có» | thêm ngoại lệ Hold to reveal (FR-203) |
| `nghien-cuu-animation-2026-11-25.md` | §4, §5.3 | FR-170 làm chuẩn cho Midnight |

## 12. Thứ tự phát hành đề xuất

0. **1.22.3, chia mã theo màn:** FR-215, không đổi hành vi; cổng AC-313 và e2e 1.22.2 xanh nguyên. Từ đây mọi FR sau làm trong thư mục màn của nó.
1. **1.23, nền:** FR-167 đến FR-173, FR-209 đến FR-213. Setup đi cùng nền vì URL cụm PROD (FR-172) nhập ở General. Cổng AC-308.
2. **1.24, Waiting và Jenkins:** FR-174 đến FR-185. Đo trước: endpoint `replay` trên Jenkins nonprod, gồm chế độ chỉ chạy Helm. Cổng AC-309.
3. **1.25, GitLab và Argo:** FR-186 đến FR-199. Đo trước: token Argo PROD, `can-i delete` ReplicaSet, `follow=true` qua Argo nonprod. Cổng AC-310.
4. **1.26, Secrets, SSH, API:** FR-200 đến FR-208, FR-214. Đo trước: `--use-device-code` trên Mac, tag `ProvisionedBy` trên account thật, bastion của từng env cho `Add host`. Cổng AC-311.

Mỗi bản: AC-312, SM-M-C1, và chỉ khai đơn vị vào `.shield/units.toml` khi Phương ký.

## 13. Cố ý không làm

- Phần mô phỏng của prototype (L3 và mục G1 các kiểm kê).
- Theme Daylight, Phosphor: chỉ có thẻ `Coming soon` như prototype.
- Exec vào pod, scale, sửa manifest, prune.

## Phụ lục A: mã băm prototype đã đo (16 ký tự đầu của sha256)

| Tệp | sha256 |
|---|---|
| `index.html` | `6019bbb071de1f64` |
| `app.js` | `668237b285d79815` |
| `ui.css` | `6af200919dffa28f` |
| `theme/midnight.css` | `1466dea18ee067f2` |
| `data.js` | `27e282e074b06ce6` |
| `icons-brand.js` | `5ffea08a4a479094` |
| `CONTRACT.md` | `14a34b48b2d0e875` |
| `screens/cho.js` · `.css` | `6572b5120ca47410` · `7ca2688b082aacb4` |
| `screens/jenkins.js` · `.css` | `69fae0aa671d41b3` · `b06797501a1f7941` |
| `screens/git.js` · `.css` | `67796ed4f8d4007a` · `ab0fd1d33397c072` |
| `screens/argo.js` · `.css` | `9f0ed04af63baf30` · `64a021a65cff7a35` |
| `screens/secret.js` · `.css` | `e603522f30fe2c54` · `466a244749b47473` |
| `screens/ssh.js` · `.css` | `931667dfaca30180` · `3e3b144b10e3ca28` |
| `screens/api.js` · `.css` | `bb0e16a6056dc6b9` · `a6e7acc39d0bb9dd` |
| `screens/setup.js` · `.css` | `2fcb2d2415366c25` · `e8743bd4c88fa5f9` |

## Phụ lục B: kiểm kê

Mỗi màn một agent đọc hết prototype của màn đó và đối chiếu mã Jig 1.22.2 (30/11). Khuôn A bố cục, B nhãn nguyên văn, C tập giá trị và hằng số, D luồng và trạng thái, E chuyển động, F đối chiếu Jig, G phần mô phỏng và chỗ vênh.

`kiem-ke/khung.md` · `cho.md` · `jenkins.md` · `git.md` · `argo.md` · `secret.md` · `ssh.md` · `api.md` · `setup.md`

Số dòng `tệp:dòng` trong kiểm kê trỏ vào worktree `factory-agent-jig-ui` (nhánh `jig-1.21.4`, `7eb3fa4`); kiểm lại khi mã đổi.

> **2026-12-16:** chu kỳ đọc lại đổi thành 45 s, SM-JA2 ≤ 60 s — xem `prd-jig-ssh-mat-focus-2026-12-16/prd.md` «Đợt 2» (D-F1..F3).
