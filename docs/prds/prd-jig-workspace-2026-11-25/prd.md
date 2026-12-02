---
title: "Jig: Workspace cho các màn build, secret, waiting"
status: đã chốt hướng 25/11, chờ xem prototype
created: 2026-11-25
updated: 2026-11-25
---

# PRD: Workspace

> **Đọc nhanh.** **Cho ai:** P-OPS và P-LEAD làm nhiều Project (`../personas-jig-2026-11-20.md`).
> **Giải quyết:** gom một hay nhiều Project thành một workspace tự cấu hình; Waiting, Jenkins, Git, Argo, Secrets, API chỉ còn nội dung của workspace đó.
> **Trạng thái:** Phương chốt 25/11: «làm theo đề xuất của bạn. tạo sổ việc cho 1.18->1.20 rồi e2e lúc phát hành 1.20 thôi». Sổ việc: `so-viec.md`. Prototype: `prototype.html`.

## 1. Yêu cầu gốc
Phương, 25/11: «màn SSH không phải thứ tôi muốn gộp workspace. mà là các màn liên quan đến build,secret,waiting. hiện tại nó đang có các tab song song. tôi muốn có thể cấu hình riêng 1 workspace để thao tác. ví dụ tôi tạo 1 workspace chỉ làm việc cho CFM cũng đc. mà 1 workspace gồm 2 dự án cũng đc».

**Đã chốt:** (1) workspace nhiều Project thì gộp khi xem, tách khi ghi; (2) lọc trước (1.18), độc lập thật sau (1.19), gộp danh sách và cửa sổ riêng (1.20); (3) dựng prototype trước khi code giao diện; (4) e2e đủ bộ một lần, trước khi phát hành 1.20.

## 2. Hiện trạng (đọc mã 25/11, HEAD `5eb8d1b`)
| Điều | Ở đâu | Hệ quả |
|---|---|---|
| Một Project đang dùng cho cả app | `du_an._current`; `SERVICES`, `ENV_ORDER`, `SM_ENV`, `ENV_JENKINS`, `AUTO_APPROVE` sửa tại chỗ khi đổi | hai màn không thể ở hai Project |
| Đổi Project thì xoá kế hoạch | `runner.after_project_switch` xoá `memory`, `measured`, `plans`, `sm_plans`, `tag_plans`, `push_plans` | dựng dở kế hoạch duyệt hay đẩy là mất |
| Có job chạy thì không đổi được | `project.released` xem bốn khoá | hai workspace khoá lẫn nhau |
| Đổi Project thì các màn nạp lại | `doiDuAn` ở `cau/trang/chung.js` | mất bộ lọc, chỗ đang xem; riêng API không nạp lại, còn giữ Project cũ tới lần mở sau `[ASSUMPTION: chưa đo, kiểm ở AC-197]` |
| Waiting gom mọi Project, đọc từng Project bằng `JIG_DU_AN` | `cau/waiting.py` | đã có sẵn đường đọc một Project mà không đổi Project đang dùng: 1.19 và 1.20 dùng lại |
| Hàng Project chứa cả Connections và Activity | `veThieu` ở `chung.js` | bỏ hàng phải dời hai nút này |
| Env nhớ chung | `localStorage` `jig-env` | env của workspace này kéo theo workspace kia |

## 3. Thuật ngữ
- **Workspace**: tên, màu, danh sách Project (ít nhất 1), danh sách Công cụ hiện trên thanh bên. Không phải ranh giới quyền: quyền vẫn theo vai (FR-109) và tài khoản Jenkins, GitLab, AWS, Argo.
- **All projects**: có sẵn, mọi Project, mọi Công cụ vai cho phép. Không sửa, không xoá. Chưa tạo workspace nào thì app ở đây và giao diện như 1.16.
- **Trong workspace**: Waiting, Jenkins, Git, Argo, Secrets, API. **Ngoài workspace**: SSH, Setup, Connections, Activity, phiên PROD, token; các thứ này của cả Mac.

## 4. Yêu cầu

### Bản 1.18: tạo, chọn, lọc

#### FR-129: Tạo và sửa workspace
- **Cho** Setup › Workspaces, **khi** bấm *New workspace*, **thì** nhập tên (1–40 ký tự, không trùng, không phân biệt hoa thường), chọn màu, tick Project (≥ 1), tick Công cụ (≥ 1); *Create* chỉ mở khi đủ, và có câu nói còn thiếu gì.
- **Cho** một Project, **thì** nằm được trong nhiều workspace. Tối đa 20 workspace.
- **Cho** màu, **thì** có bảy màu, mỗi màu đạt 4,5:1 với chữ trên nó ở cả hai theme. Không có đỏ: đỏ là PROD.
- **Cho** Công cụ vai đang ẩn, **thì** tick được nhưng ghi *off for your role* và không hiện: workspace chỉ ẩn bớt, không mở thêm quyền.
- **Cho** xoá workspace, **thì** hỏi, nói rõ Project và dữ liệu không bị xoá; đang dùng nó thì về *All projects*.
- **Cho** xoá một Project ở Setup, **thì** nó rời mọi workspace; workspace hết Project vẫn còn, ghi *No projects*, không chọn được tới khi thêm Project.
- **Cho** form tạo hay sửa workspace (thêm 25/11 theo Phương: «Không thể add project lúc tạo workspace à»), **khi** bấm *Add a project…*, **thì** mở ngay tại chỗ: dán link GitLab, *Find*, tick repo, tên, mã, AWS tag, *Add project*. Xong thì Project được tick sẵn; tên, màu, các ô đã chọn của workspace còn nguyên. Project đang dùng, kế hoạch, job đang chạy không bị đụng.
- **Cho** đã thêm Project rồi *Cancel* workspace, **thì** Project vẫn còn trong Jig và câu báo lúc thêm nói trước điều đó. Đếm key AWS làm sau ở Setup › Project.
- **Cho** thêm Project bằng nút + hay Setup › Project khi đang ở một workspace, **thì** Project mới vào luôn workspace đó, có câu báo.
- **Cho** `workspace.json` hỏng hay có Project, Công cụ lạ, **thì** mục hỏng bị bỏ, phần còn lại dùng được; không đọc được cả tệp thì về *All projects*, giữ tệp cũ thành bản sao, không ghi đè im lặng.

#### FR-130: Chọn workspace
- **Cho** có ít nhất một workspace, **thì** đầu thanh bên có ô màu hai chữ cái và tên; bấm mở menu: workspace, số Project, số việc chờ của từng workspace, *Manage workspaces…*. Chưa có workspace nào thì không có ô này.
- **Cho** Bảng lệnh ⌘⇧P, **thì** có *Switch workspace to …*, *New workspace…*.
- **Cho** đang có chữ gõ dở hay kế hoạch dở, **khi** đổi workspace khiến Project đổi, **thì** hỏi như FR-39; *Cancel* là ở lại nguyên trạng.
- **Cho** đổi không được (có job chạy, ở 1.18), **thì** workspace và Project **đều** không đổi, và câu báo nêu việc đang chạy. Không có trạng thái nửa vời.
- **Cho** cỡ chữ, *Icons only*, thanh bên ở phải (FR-125), **thì** ô workspace vẫn bấm được ≥ 44 px, tên đọc được bằng trình đọc màn hình.

#### FR-131: Lọc theo workspace
- **Cho** workspace 1 Project, **thì** không có hàng tab Project. Connections và Activity dời vào hàng mục của màn (Jenkins, Git, Secrets: bớt một hàng). Màn không có hàng mục (Waiting, Argo, API) giữ một hàng, ghi tên workspace và Project.
- **Cho** workspace nhiều Project, **thì** hàng tab chỉ có Project của workspace.
- **Cho** Waiting, **thì** danh sách, số trên thanh bên và số ở Dock chỉ tính Project trong workspace.
- **Cho** có việc chờ ở Project ngoài workspace, **thì** cuối Waiting có *N more in other workspaces*, bấm để xem tên Project và mở sang workspace chứa nó. Nguồn ngoài workspace đọc lỗi thì dòng này ghi *could not be read*, không ghi số, và không làm số trong workspace thành «?».
- **Cho** thanh bên, **thì** chỉ hiện Công cụ của workspace; đang đứng ở Công cụ bị ẩn thì chuyển sang Công cụ đầu tiên còn lại. Setup và Find luôn có.

#### FR-132: Mỗi workspace nhớ riêng
- Nhớ: Công cụ đang mở, Project, env, mục đang xem của từng Công cụ. Không nhớ: kế hoạch, mã xác nhận, chữ trong ô bí mật.
- **Cho** lần trước ở PROD, **khi** mở lại workspace hay mở lại app, **thì** về env thấp nhất; không đường nào tự vào PROD.
- **Cho** Project hay env đã nhớ không còn, **thì** lấy cái đầu tiên của workspace.

### Bản 1.19: độc lập thật

#### FR-133: Mỗi yêu cầu mang Project
- **Cho** trang gọi cầu, **thì** gửi mã Project ở header `X-Jig-Project`; cầu chạy cả yêu cầu đó, tiến trình con và luồng nền trong phạm vi Project ấy. Đường **ghi** thiếu header hay sai mã thì từ chối, không rơi về Project mặc định.
- **Cho** hai yêu cầu của hai Project chạy cùng lúc, có repo trùng tên, **thì** không yêu cầu nào thấy repo, env, tag AWS, kế hoạch hay bộ đệm của Project kia.
- **Cho** đổi Project hay workspace, **thì** không nạp lại trang khác, không xoá kế hoạch của Project kia.

#### FR-134: Job không khoá việc chuyển
- **Cho** job đang chạy ở Project A, **khi** chuyển sang B, **thì** chuyển được ngay; job A chạy tiếp, log và báo Mac vẫn về, thanh bên có dấu *running* ở workspace của A.
- **Cho** muốn chạy lệnh ghi ở B khi A đang ghi, **thì** vẫn lần lượt như nay, câu báo nêu tên Project đang chạy.
- **Cho** kế hoạch dựng ở A, **khi** gửi từ B, **thì** cầu từ chối (409), không gửi gì ra ngoài.
- **Cho** xoá Project đang có job, **thì** vẫn từ chối.

### Bản 1.20: gộp và cửa sổ riêng

#### FR-135: Xem gộp
- **Cho** workspace nhiều Project, **thì** Jenkins (Status, Latest builds, History), Git (Merge requests), Argo là một danh sách, mỗi dòng có tên Project, lọc theo Project được. Env là hợp của các Project, theo thứ tự `KNOWN_ENVS`.
- **Cho** một Project đọc lỗi, **thì** chỉ phần của nó báo lỗi kèm tên; phần kia vẫn hiện. Số tổng là «?» khi thiếu nguồn.

#### FR-136: Ghi tách từng Project
- **Cho** tick nhiều dòng để duyệt, merge hay Sync, **khi** các dòng thuộc hai Project, **thì** nút khoá, ghi *Pick items from one project*. Hộp xác nhận ghi tên Project ở dòng đầu.
- **Cho** Trigger, Tags, Secrets (cả bốn mục), API, **thì** không gộp: chọn một Project bằng thanh chọn ở đầu màn.

#### FR-137: Workspace ở cửa sổ riêng
- **Cho** menu workspace › *Open in new window*, **thì** mở cửa sổ ở workspace đó, độc lập với cửa sổ kia; tối đa 4. Tên cửa sổ có tên workspace; cửa sổ ở PROD có viền đỏ riêng của nó.
- **Cho** thoát rồi mở lại app, **thì** chỉ mở cửa sổ chính.
- SSH chỉ ở cửa sổ chính; cửa sổ phụ bấm SSH thì đưa cửa sổ chính ra trước.

## 5. Quyết định kỹ thuật
- **AD-W1, nơi lưu.** `workspace.json` cạnh `du-an.json`, quyền 0600, ghi qua tệp tạm rồi `replace`. Không có secret. Trạng thái nhớ của từng workspace (FR-132) ở `localStorage` `jig-ws-<mã>`.
- **AD-W2, đổi workspace là một lệnh của cầu** (`POST /workspace/doi`): kiểm khoá, đổi Project, ghi workspace đang dùng, theo đúng thứ tự đó; hỏng ở bước nào thì trả nguyên trạng.
- **AD-W3, lọc ở cầu, không ở trang.** Trang không nhận việc của Project ngoài workspace rồi giấu đi; phần *N more* là trường riêng.
- **AD-W4 (1.19), phạm vi Project bằng `contextvars`.** `du_an.scope(ma)` đặt Project của luồng; `SERVICES`, `ENV_ORDER`… thành proxy đọc Project của luồng. Luồng nền chạy trong `copy_context()`. Giữ tên cũ nên ~60 chỗ gọi không phải viết lại, nhưng phải rà từng chỗ mở luồng và từng bộ nhớ toàn cục. Ngoài phạm vi thì đường ghi báo lỗi (hỏng thì đóng).
- **AD-W5 (1.19), kế hoạch mang Project.** `plans`, `sm_plans`, `tag_plans`, `push_plans`, `sync_plans`, `jobs` có trường `du_an`; gửi thì so với Project của yêu cầu.
- **AD-W6 (1.20), workspace theo cửa sổ.** Mã workspace nằm ở URL cửa sổ; cửa sổ chính dùng `workspace.json`.

## 6. Không làm
Phân quyền theo workspace; chia sẻ workspace giữa các máy; workspace chứa Host SSH; gộp màn ghi của nhiều Project; job của hai Project ghi song song.

## 7. Rủi ro
| Rủi ro | Chặn bằng |
|---|---|
| Việc chờ ngoài workspace bị quên | dòng *N more* (FR-131) |
| Duyệt, đẩy nhầm Project | AD-W5, FR-136, header bắt buộc cho đường ghi |
| `contextvars` rơi ở luồng nền, đọc nhầm Project | test hai Project trùng tên repo chạy đồng thời; ngoài phạm vi thì lỗi, không lấy mặc định |
| Lỗi giao diện lộ muộn vì e2e chỉ chạy ở 1.20 | kịch bản e2e viết cùng từng việc; mỗi commit vẫn qua `make check` và shield rc=0; 1.18 và 1.19 không đóng gói |

## 8. Thước đo
| Mã | Thước đo | Nay | Đích | Cách đo |
|---|---|---|---|---|
| SM-W1 | Số lần bấm để từ việc của Project A sang danh sách của B | 1 tab + nạp lại 5 màn | 2 (mở menu, chọn), 0 màn nạp lại (1.19) | đếm ở e2e |
| SM-W2 | Hàng phía trên nội dung ở Jenkins, Git, Secrets, workspace 1 Project | 2 | 1 | đo DOM ở e2e |
| SM-W3 | Yêu cầu chạy lẫn Project trong test đồng thời | chưa đo | 0 trên 1 000 | test cầu |
| SM-WC1 (đối trọng) | Người không tạo workspace: khác biệt giao diện so với 1.16 | 0 | 0 | so DOM ở e2e |
