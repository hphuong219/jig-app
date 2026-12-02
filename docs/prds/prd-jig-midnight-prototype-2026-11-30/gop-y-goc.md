# Góp ý tính năng và giao diện cho Jig

> Người góp ý: Khoa Le Van · Ngày: 30/11/2026 · Dựa trên Jig **1.22.0** (build 20261130131634)
> Prototype tương tác (mock data) minh hoạ mọi điểm dưới đây: `prototype/index.html` trong repo `jig-dev-tool`.
> Mỗi mục ghi **Yêu cầu**, rồi **Ghi chú cho implement**: phần Jig 1.22 đã có, phần cần viết mới.

---

## 0. Chung cho mọi màn

1. **Icon chính chủ.** Rail và đầu trang dùng logo thật của công cụ (Jenkins, GitLab, Argo CD, AWS, Postman; trong pipeline thêm SonarQube, Helm, Kubernetes) để dễ nhìn, dễ phân biệt. Logo nét mảnh, khó thấy trên nền tối (Jenkins) thì đặt trong huy hiệu tròn nền sáng như logo gốc.
2. **Tút lại UI và animation theo theme Midnight**, và dựng sẵn hệ theme để sau này thêm phong cách khác:
   - Mọi màu là token trong **một tệp theme** (`theme/midnight.css`). Không màn nào được viết mã màu thô. Theme mới = thêm một tệp CSS cùng bộ token.
   - Animation tinh tế: hàng vào lần lượt, skeleton khi tải, trạng thái đổi (running → success) có hiệu ứng, tab có thanh trượt. Tôn trọng `prefers-reduced-motion`.
   - PROD: viền đỏ cả cửa sổ (giữ như FR-101).
3. **Jenkins và Argo CD có hai cụm riêng: NON-PROD (SIT, PT, UAT, PREPROD…) và PROD**, mỗi cụm một URL và một token. Mọi lệnh đọc/ghi tới env **PROD dùng link PROD**, các env còn lại dùng link NON-PROD. Hai link nhập ở Setup › General (mục 7). Không bao giờ dùng token NON-PROD gọi cụm PROD hay ngược lại.
4. **Không giới hạn quyền ghi theo vai.** PROD ghi được như bình thường; **mọi thao tác ghi đều có popup xác nhận** cho chắc. Thao tác nguy hiểm (restart, xoá, PREPROD/PROD) phải gõ tên env, như Jig đang làm.

## 1. Waiting

**Yêu cầu**
- Chỉ còn **2 tab: GitLab và Jenkins** (bỏ Secret drift, Argo…). Tab có số đếm; số trên rail = MR cần tôi approve + build chờ approve.
- **Chuyển phần approve build từ màn Jenkins sang Waiting.**
- Tab **Jenkins**:
  - Approval chỉ có ở **3 môi trường: UAT, PREPROD, PROD**. SIT/PT không có bước Approval.
  - Có **thanh chọn môi trường** (kèm số đang chờ) để làm việc với từng env.
  - Job chờ approve **mặc định đã tích**; chọn tất cả / một phần; **Approve / Reject các job đang tích**. Mỗi job hiện tag, #id, người trigger, thời gian chờ.
  - Danh sách chờ approve **tự refresh 30 giây/lần**, giữ nguyên lựa chọn của người dùng; job mới tới thì được thêm và tích sẵn.
- Tab **GitLab**: MR cần tôi approve, Approve từng MR hoặc hàng loạt, Merge (khoá kèm lý do khi chưa đủ điều kiện).

**Ghi chú cho implement**
- Đã có: `jenkins.pending`, `approved_many`, `rejected` (wfapi/pendingInputActions), mã xác nhận, lý do reject; `/mr`, `/mr/duyet`, `/mr/gop`.
- Cần mới: lọc approval theo env đang chọn; chu kỳ đọc 30s cho danh sách chờ (hiện trang Waiting đọc theo chu kỳ của cầu).

## 2. Jenkins

**Yêu cầu**
- Hiển thị theo **môi trường đang chọn** (SIT, PT, UAT, PREPROD, PROD).
- Danh sách job **sort theo thời gian trigger build gần nhất**.
- Job **đang build** hiện: **tag đang build**, **#id của job**, **đang build tới step nào** (stepper các stage, step hiện tại nổi bật, thời gian chạy).
- **Tình trạng các job build tự refresh 10 giây/lần.** Hàng không đổi chỗ khi con trỏ đang ở trong bảng (giữ luật của 1.22).
- Job **failed**:
  - Có nút **xem lỗi ngắn gọn** (stage hỏng, một dòng nguyên nhân, vài dòng log trích, gợi ý xử lý).
  - Failed ở **SonarQube** → nút **Replay, bỏ qua step Security Scans**.
  - Failed ở **Helm** → nút **Retrigger Helm job** (dùng lại image, không build lại).
- Phần approve chuyển sang Waiting (mục 1). Job đang chờ chỉ hiện nhãn "Waiting approval" + nút "Review in Waiting".
- Ô đếm "Waiting approval" **ẩn ở SIT/PT** (env không có bước Approval).
- Giữ các tính năng 1.22: Triggered by me, Compare environments, trigger theo kế hoạch.

**Ghi chú cho implement**
- Jig 1.22 đã phân cụm Jenkins theo env (`p.k.cum`, token theo cụm `nonprod`/`prod`, `/toi` mỗi cụm) nhưng URL cụm nằm trong cấu hình; cần đọc URL NON-PROD/PROD từ Setup › General và chọn cụm theo env cho mọi lệnh (bảng, approve, replay, retrigger, log).
- Đã có: bảng Latest builds một env + sort (`jenkins.status_table`), `why_failed` (log thô), stage của build (`jenkins_cfm.py`, wfapi/describe), trigger theo kế hoạch, `/toi`.
- Cần mới:
  - Stepper cho mọi hàng: wfapi/describe của từng job trong bảng.
  - Nhận diện stage hỏng là SonarQube hay Helm để hiện đúng nút.
  - Tóm tắt nguyên nhân ngắn (Sonar quality gate, helm timeout / ImagePullBackOff, test, trivy…) thay vì chỉ log thô.
  - Endpoint **Replay skip Security Scans** theo đúng quy trình của skill jenkins (`replay`), **không dùng param** vì job không có param bỏ scan:
    - Chỉ cho build **đã FAILED ở stage SonarQube** (log `Quality Gate failed` hoặc `sonarScan: expected a non-empty readable LCOV report`); từ chối build đang chạy.
    - Lấy mainScript (`GET {build}/replay/`), tắt stage rồi `POST {build}/replay/run` → build mới cause `Replayed #n`, chạy lại đúng param cũ.
    - Stage bị bỏ: SonarQube nằm trong stage cha **Security Scans** → pipeline Node bỏ cả `Security Scans` (Sonar + Trivy song song); pipeline static web chỉ bỏ `SonarQube`.
    - Hai bước như mọi lệnh ghi: **kế hoạch** (stage bị bỏ + diff script, dự kiến #n) rồi mới **duyệt**. Kế hoạch phải cảnh báo: artifact đi tiếp **không qua Quality Gate**; static web SUCCESS sẽ cache artifact nên các build sau cùng commit (kể cả UAT) cũng bỏ Sonar; job đã có build mới hơn thì Replay chạy param cũ nhưng checkout HEAD branch hiện tại.
    - Cho replay nhiều build cùng lúc.
  - Endpoint **Retrigger Helm**.
  - Chu kỳ đọc trạng thái 10s cho màn Jenkins.

## 3. GitLab

**Yêu cầu**
- Hiện chỉ có Merge và Approve. **Thêm Close merge request** (có xác nhận).
- Bấm lại Approve để bỏ approve. Merge khoá kèm tooltip lý do (draft, conflict, pipeline failed/running, thiếu approval, thread chưa resolve).
- Lọc Open / Needs my approval / Mine / Merged / Closed; drawer chi tiết MR (pipeline, file thay đổi, cảnh báo env thiếu biến của `jig_mr.py`).

**Ghi chú cho implement**
- Đã có: `/mr`, `/mr/duyet`, `/mr/gop`, `gop-nhieu`, tag (`/tag/ke-hoach`, `/tag/chay`).
- Cần mới: endpoint **close MR** (`PUT state_event=close`), unapprove, đọc MR merged/closed, dữ liệu chi tiết MR, chọn squash/delete source branch lúc merge.

## 4. Argo CD

**Yêu cầu**
- Có **tab chọn môi trường**. Chọn xong hiển thị **các service của dự án** kèm **tag** và **tình trạng health** (thêm sync, số pod ready, lần sync gần nhất).
- Trên **mỗi dòng service**:
  - **Refresh secret key**: hộp xác nhận phải nói rõ **bao gồm cả việc restart pod**.
  - **Delete ReplicaSet để restart pod.**
  - **Xem và copy link svc (internal)** và **HTTPRoute (external)** của service.
  - **Xem log của các pod và search log** (chọn pod/container, live tail, tìm + đếm + nhảy kết quả, lọc level, download).
- Giữ các tính năng 1.22: Sync, Why?, Ask Claude, Delete a pod, Open in Argo.

**Ghi chú cho implement**
- Argo cần client theo cụm: env PROD gọi Argo PROD (URL + token PROD), env khác gọi Argo NON-PROD. 1.22 chỉ có token nonprod (`argo_token.py`), nên phải thêm đăng nhập/token Argo PROD.
- Đã có: `/argo/app`, sync, `why`, `argo_xoa.py` (Reload secrets = xoá Secret do ExternalSecret sinh rồi restart từng pod; Delete a pod; Restart pods), `argo_log.py` (log, Download), `argo_hoi.py`.
- Cần mới: bảng theo **một env** (hiện là bảng nhiều cột env) + số pod; **Delete ReplicaSet**; đọc **Service và HTTPRoute** từ resource-tree; **live tail + search/level filter**.
- **Đã chốt:**
  - Nút restart trên dòng = **xoá ReplicaSet**, chấp nhận gián đoạn service (20–60s); hộp xác nhận nói rõ điều đó. Delete từng pod vẫn giữ trong chi tiết dòng.
  - **PROD được ghi** (Refresh secret key, Delete ReplicaSet, Sync…), luôn phải gõ tên env PROD và có cảnh báo đỏ. Jig 1.22 hiện chỉ cho ghi nonprod → cần mở thêm token/quyền Argo PROD.

## 5. Secrets (AWS Secrets Manager)

**Yêu cầu**
- **Chọn profile**: chỉ hiển thị **tên profile** (người dùng sẽ tự đặt tên profile trùng AWS Account Name), kèm trạng thái phiên SSO và env của profile.
- Chọn xong mà **chưa login** → nút **Sign in** (SSO device code).
- Chọn xong profile → hiển thị **tất cả SM của dự án trong workspace hiện tại**, **không hiện SM của workspace khác** (lọc theo tag project của workspace).
- **Xem giá trị (Hold to reveal)**: chỉ đọc lại từ **file đã fetch** trên máy, không gọi AWS, nên không vi phạm nguyên tắc "value không đi qua trang". Chưa fetch thì nút bị khoá ("Fetch first"); key có trên AWS mà file cũ chưa có thì hiện "not in local file" và gợi ý fetch lại.
- Giữ các tab 1.22: Compare envs, Config matrix, Push to AWS, Files on Mac.

**Ghi chú cho implement**
- Đã có: `sm_sso`, `aws_sm.py profiles | locate | check-auth`, `sm_plan` / `sm_fetch`, `sm_compare_env`, matrix, push, files.
- Cần mới: liệt kê SM theo tag project trên cả account; endpoint `aws sso login` trả device code và chờ xong; thời gian còn lại của phiên (sso cache `expiresAt`); endpoint **đọc một key từ file đã fetch**; so tên key AWS với file để báo thiếu.

## 6. SSH

**Yêu cầu**
- **Không chia tab môi trường** (SIT, PT…). Giữ **layout như Jig hiện tại**: hàng chọn host (● tên, số terminal, ▾ danh sách) nằm **trên Explorer**, không dành cả một cột chỉ để liệt kê host.
- **Tràn màn hình**, tối ưu cho xem cây thư mục và terminal: không tiêu đề trang, Explorer kéo giãn được, ẩn/hiện bằng ⌘B.
- **Giữ toàn bộ tính năng Explorer hiện có**: bấm tệp mở trong tab editor (Preview .md/.html, sửa, chấm Unsaved, ⌘S); nút trên hàng (Download, Open terminal here, Open Claude here); menu chuột phải (Go to File, Find in Folder, New File/Folder, Upload, Open Terminal/Claude in Folder, Set as Tree Root, Rename, Delete, Copy Path, Download); breadcrumb, Go to Folder (Tab gợi ý); kéo thả từ Finder có hàng đợi upload; điều hướng bằng phím.
- **Thêm nút "Jump into folder"** trên hàng thư mục: thư mục đó **thành root** của cây (kèm ↑ lên một cấp, ← quay lại root trước).
- **Explorer tự refresh 10 giây/lần** khi đang ở màn SSH để thấy file mới: giữ thư mục đang mở, lựa chọn, vị trí cuộn, ô đang gõ tên; tạm dừng khi đang đổi tên/kéo thả/cửa sổ ẩn.

**Ghi chú cho implement**
- Jump into folder dùng lại **Set as Tree Root** đã có; ↑ / ← chỉ là phía trang.
- Refresh 10s chưa có: đọc lại `/ssh/thu-muc` cho các thư mục đang mở và so khác biệt. Nên gom nhiều đường dẫn vào một lệnh `ls` qua ControlMaster sẵn có (hoặc kiểm mtime trước) để không dồn lệnh lên host.

## 7. Setup

**Yêu cầu**
- Bố cục hiện tại lộn xộn, khó dùng → **chia theo tab**. **Appearance** và **Tools** là tab riêng.
- **Bỏ mục "What do you mainly do?"** (chọn vai) — vô nghĩa. Công cụ nào hiện trên rail chỉ do tab Tools quyết; bỏ luôn logic ẩn công cụ theo vai (FR-109). Bỏ `cau/role.py` cùng hai giới hạn gắn với vai (`khoa_prod`, `chi_doc_secret`): **mọi người đều ghi được, kể cả PROD và Secrets**; an toàn đến từ hộp xác nhận trước mỗi thao tác ghi (mục 0, điểm 4).
- Đề xuất (đã dựng trong prototype, tab dọc bên trái, nhớ tab theo địa chỉ `#setup/<tab>`):
  - **General**: tên hiển thị, Organization, và **bảng endpoint Jenkins & Argo CD**: 2 cột NON-PROD | PROD × 2 hàng Jenkins | Argo CD. Mỗi ô một URL (kiểm hợp lệ, nút Test, mở link). Ghi rõ env nào đi link nào theo workspace hiện tại (PREPROD mặc định thuộc NON-PROD).
  - **Workspaces**: workspace, project trong workspace, profile AWS cho từng env.
  - **Connections**: GitLab, Jenkins, Argo CD, AWS. Thẻ **Jenkins và Argo CD tách hai phần NON-PROD / PROD** (URL lấy từ General, token riêng, trạng thái, Test connection, Replace/Forget); PROD chưa điền URL thì báo "Not set" và dẫn về General.
  - **Security**: mã xác nhận, đăng nhập Production.
  - **Appearance**: chọn theme dạng thẻ xem trước (Midnight + chỗ cho theme sau), cỡ chữ, chuyển động, nhãn/vị trí rail, thanh bên, font terminal.
  - **Tools**: công cụ trên Mac (found/missing, đường dẫn, lệnh cài), công cụ nào hiện trên rail.
  - **Sharing**: trang DevOps.
- Đầu trang có "x/y ready" + Check everything; mỗi tab có Save/Revert khi có thay đổi chưa lưu.

## 8. API

- Tút lại UI theo Midnight (logo Postman, tô màu JSON response, env tabs, Send ⌘↵). Không đổi chức năng.

---

## Quyết định đã chốt trong buổi góp ý

| # | Câu hỏi | Chốt |
|---|---|---|
| 1 | Argo: nút restart chính | Xoá ReplicaSet, chấp nhận gián đoạn service |
| 2 | Argo: PROD | Cho ghi (gõ tên env PROD) |
| 3 | Jenkins: replay bỏ Security Scans | Theo quy trình `replay` của skill jenkins (Replay API, sửa mainScript), Sonar nằm trong stage Security Scans |
| 4 | Jenkins: Approval | Chỉ ở UAT, PREPROD, PROD |
| 5 | Secrets: xem giá trị | Đọc từ file đã fetch trên máy, không gọi AWS |
| 6 | Secrets: profile | Chỉ hiện tên profile (tự đặt trùng Account Name) |
| 7 | SSH | Không chia env, layout như hiện tại, tràn màn hình |
