# XÉT PRD argo-tim-app — jig-svc-vo (Q1-4 «Add this repo to Project»)

2026-12-11. Worktree jig-app-argo-tim (4124e27, từ v2.2.0). Chỉ đọc, chưa sửa mã.

## 0. Kết luận ngắn
- Hiện có sẵn đường hai bước để thêm một repo vào một Project có sẵn mà **không cần route mới, không chạm lõi**: `POST /du-an/tim` (dò) rồi `POST /du-an/cap-nhat` (lưu repo được tick, giữ nguyên repo cũ).
- Thiếu một mắt xích: Find chỉ nhận **link GitLab** (`jenkins_cfm.py:722-725`). Từ ảnh container chỉ chắc có **tên** repo (đoạn cuối đường ảnh). Cần cho Find nhận một tên trần rồi tra GitLab bằng `projects?search=` (khuôn đã có ở `bo-skill/jenkins/scripts/jenkins.py:679-684`, `glproj`). Việc này thuộc jig-svc-jenkins (`jenkins_cfm.py`), cỡ S.
- Đề xuất luồng: hộp thoại dùng chung `JIG.addRepo()` ở `ui/jig.js` (Khung), mở ngay tại Argo. Không đưa người dùng sang Setup › Workspaces: form đó chọn Project đích theo nhóm GitLab, nên với link của một repo nó sẽ tạo **Project mới** thay vì thêm vào Project đang có (`setup.js:999`, `owner()`).
- Không cần mã xác nhận hay Touch ID: `/du-an/*` không có trong `confirm.CODE` (`cau/confirm.py:20-25`), Setup hôm nay cũng không đòi.
- Cỡ phần Q1-4: L tổng, bốn AC (553 M vo, 554 S vo, 555 S jenkins, 556 S argo). Không đổi stack.

## 1. Đường hiện có để thêm repo vào Project

### Khuôn một repo (du-an.json)
`{repo: {"nhom", "jenkins", "gitlab"}}` (`cau/project.py:370`, `:436`), cộng `tat` tuỳ chọn (Setup «Used»).

| Trường | Bắt buộc | Nguồn hôm nay | Ghi chú |
|---|---|---|---|
| khoá `repo` | có, `REPO_NAME` (`du_an.py:31`) | `path` của project GitLab | Bảng Argo khớp app theo `^<env>-.*<repo>$` (`bo-skill/argo/scripts/argo.py:272-274`), Jenkins và Git dùng cùng tên |
| `jenkins` | có, phải chứa `{env}`, mỗi đoạn qua `CHUNK` (`du_an.py:271-275`) | Find dò (`jenkins_cfm.py:719-785`): chỗ quy ước `guess_pattern` (`:627`) rồi quét rộng (`:688`) | Repo không có job Jenkins thì **không thêm được** (`project.py:366`) |
| `nhom` | có | đoạn áp chót của mẫu job (`jenkins_cfm.py:782`) | thư mục cha trên Jenkins |
| `gitlab` | không (rỗng được) | `path_with_namespace` | Git, Compare, quét mã cần |
| `envs` của Project | có ≥1 env không PROD | gộp env có job của repo (`du_an.py:350-351`, PROD chỉ bật ở form workspace) | thêm repo có thể làm Project có thêm env |
| `gitlab_nhom` của Project | không | giữ cái cũ, Project chưa có thì lấy nhóm của lượt dò (`du_an.py:346`) | |

### Đường gọi
1. `POST /du-an/tim {link, luot, ma}` → `project.searched` (`cau/project.py:271-309`). Chỉ đọc. Trả bảng `hang[]` gồm `repo, gitlab, jenkins, nhom, envs, bang_chung, trong` (`trong`: đã thuộc Project `ma`, `:296-298`). Tiến độ ở `GET /du-an/tim/tien-do?luot=` (`:253`), Cancel `POST /du-an/tim/huy` (`:258`). Lâu nhất 240 s (`:280`): repo không ở chỗ quy ước thì quét mọi product line.
2. `POST /du-an/cap-nhat {repos:[...], ma}` → `project.updated` → `_updated` (`:336-376`). Repo cũ không nằm trong lượt dò giữ nguyên (`:369`), repo được tick thêm vào. Từ chối khi Project đang chạy việc (FR-134, `:350`), khi Project đổi giữa chừng (`:353`), khi lượt dò là của Project khác (FR-39, `:358-362`). Xong thì `after_save` (quét mã nền), `runner.after_project_switch()` xoá đệm của Project (gồm cả `argo-bang:*` và `argo-tim:*` sắp có), ghi Activity `DU-AN cap-nhat` (`:373-375`).
- Cả hai route khai ở `cau/core.py:67,74` (lõi), SCOPE `project_post` (`:87`): đòi `X-Jig-Project` = Project đích và Project đó phải thuộc workspace của cửa sổ (`cau/routes.py` `open_scope`, 403 nếu ngoài). Không mã, không Touch ID, không gõ env.
- `/du-an/them` (`project.py:423-444`) tạo Project **mới**, không dùng cho nút này.

## 2. Từ ảnh container / tên app suy ra được tới đâu

- Ảnh: `host/a/b/<tên>:<tag>@sha256:…`. Bỏ `@…`, bỏ `:tag` sau dấu `/` cuối, lấy đoạn cuối → `<tên>`. Đây là ứng viên tên repo. `one_app` đã dựa vào việc tên repo nằm trong chuỗi ảnh (`argo_token.py:99`).
- Đường trước `<tên>` (`a/b`) chỉ trùng đường GitLab nếu registry là registry của GitLab. Với ECR thì không. Không suy được nhóm GitLab chắc chắn từ ảnh → tra GitLab theo tên: `projects?search=<tên>` rồi giữ project có `path == <tên>` đúng chữ.
  - 1 kết quả → chạy tiếp Find như link repo.
  - Nhiều kết quả → người dùng chọn đường GitLab, rồi Find lại bằng link đầy đủ (đường đã có).
  - 0 → «GitLab has no repo named …», người dùng sửa tên.
- `jenkins`, `nhom`, `envs`: **không** suy từ ảnh; Find dò thật trên Jenkins như Setup. Không có job → không thêm.
- Tên app Argo: chỉ dùng để chọn sẵn ứng viên. App thường có nhiều ảnh (sidecar `istio/proxyv2`…): chọn sẵn ảnh có `<tên>` là đuôi của tên app (đúng quy ước `^<env>-.*<repo>$`), không thì ảnh khớp chữ người dùng gõ, không thì để trống cho người dùng chọn. Không lấy ảnh đầu (cùng lý do FR-35, `argo_token.py:97`).
- Người dùng phải xác nhận: tên repo (sửa được), Project đích (nếu workspace có nhiều Project), và xem dòng kết quả (đường GitLab, mẫu job, env, bằng chứng `link/duong/ten/gan/nhieu`) trước khi bấm Add.
- Thêm xong mà app vẫn không vào bảng là có thể xảy ra: tên app không kết thúc bằng tên repo, hoặc luật tag (`argo_token.py:228-229`) loại nó vì có app khác cùng đuôi mang tag Project. Trang phải nói rõ thay vì im lặng.

## 3. Luồng đề xuất

1. Dòng «Other apps» có nút «Add this repo to Project» (Argo). Bấm → `JIG.addRepo({ten, ung_vien, du_an})` (Khung, `ui/jig.js`, dựng trên `JIG.modal` `:244`).
2. Hộp: ô tên repo (chọn sẵn), chọn Project đích (chỉ Project của workspace cửa sổ, mặc định Project của cửa sổ `jigDuAn()`), nút Find. Gọi `/du-an/tim` với header `X-Jig-Project` = Project đích và `ma` = Project đích. Hiện tiến độ thật (`tien-do`), có Cancel (`/du-an/tim/huy`), đóng hộp = Cancel.
3. Kết quả: một dòng (hoặc danh sách để chọn khi trùng tên). Add bị tắt khi: không có job Jenkins, `trong` = đã thuộc Project, Find chưa xong.
4. Add → `/du-an/cap-nhat {repos:[repo], ma}`. Project đích là Project đang hiện mà có việc dở (`hoiBoDo`) thì hỏi như Setup (`setup.js:974`). Không mã, không Touch ID.
5. Xong: toast «<repo> added to <Project>». Gọi `top.jigNapLai(ds)` cho các khung **trừ** khung đang chứa hộp (nạp lại chính nó sẽ xoá hộp và toast), rồi trả `{ok, repo, du_an}` cho Argo; Argo tự `load()` (đệm đã bị xoá phía cầu nên bảng đọc mới) và xoá chữ tìm cũ khỏi «Other apps».
   - Với AC-510 (Nhóm 2, `jig-app-tang-toc-2/.../plan/jig-svc-vo.md:81-103`): `jigNapLai` giữ nguyên ở AC-510, nên luồng này không xung đột. Khi AC-510 về thì nên đổi `jigNapLai` sang cùng luật «khung ẩn về chưa nạp» — để PRD đó, không làm ở đây.
6. Activity: dùng dòng `DU-AN cap-nhat` sẵn có; không thêm loại mới (khỏi chạm `STATUS_KIND`, `HD_TT`).

Vì sao không đưa sang Setup › Workspaces: form đó chọn Project đích theo nhóm GitLab (`setup.js:999` `owner()`), link một repo nên thường thành «Project mới»; form còn sửa cả workspace, AWS profile, PROD trong cùng một Save. Đổi form đó là việc của jig-svc-setup, cỡ M, mà vẫn phải thêm đường «tên → GitLab».

Rủi ro đã biết, không đề nghị sửa ở PRD này: `last_scan` là một bảng mỗi Project (`project.py:22`, `:299`). Nếu cửa sổ khác đang mở form Setup cho cùng Project rồi người dùng Find ở Argo, Save của form Setup sẽ báo «Tick repos from the list…». Sửa triệt để cần `/du-an/cap-nhat` nhận `luot` (một dòng ở `cau/core.py:67`, lõi) — không đề nghị, chỉ ghi lại.

## 4. AC đề xuất

| AC | Chủ | Nội dung | Falsifier | Cỡ |
|---|---|---|---|---|
| AC-553 | vo | `JIG.addRepo(o)` ở `ui/jig.js` (+ `ui.css` nếu cần): hộp tên repo, chọn Project đích, Find qua `/du-an/tim` + `tien-do` + Cancel, Add qua `/du-an/cap-nhat`, xong gọi `jigNapLai` trừ khung gọi, trả kết quả. Test DOM giả `tests/` của vo | Add gửi `repos` khác đúng một repo đã chọn thì sai; sau Add Project mất repo cũ thì sai; danh sách Project đích có Project ngoài workspace cửa sổ thì sai; Add bấm được khi dòng không có job Jenkins hay `trong` thì sai; đóng hộp hay Cancel lúc Find mà không gửi `/du-an/tim/huy` thì sai; header `X-Jig-Project` khác Project đích thì sai; Add xong mà khung gọi bị nạp lại (mất toast) hoặc khung khác không được nạp lại thì sai; Project đang chạy việc mà hộp không hiện câu từ chối của cầu thì sai | M |
| AC-554 | vo | `cau/project.py` `searched` (`:271-295`): `link` không phải URL thì phải qua `REPO_NAME` mới chuyển cho `tim-du-an`; ánh xạ lỗi mới `nhieu` (kèm `ung_vien` ≤ 10 đường GitLab) và `khong-ten` sang câu người dùng | Tên có `/`, `..`, khoảng trắng hay dài hơn 100 mà tiến trình con vẫn chạy thì sai; trùng tên mà trả `loi` không kèm `ung_vien` thì sai; link URL cũ của Setup đổi hành vi (test `tests/cai_dat.py:221-224`, `tests/e2e_ws_kho.py:38`) thì sai | S |
| AC-555 | jenkins | `jenkins_cfm.py` `find_project` (`:719-725`) nhận tên trần: tra `projects?search=` của GitLab, giữ `path ==` đúng chữ; 1 → như link repo; >1 → `{"loi":"nhieu","ung_vien":[…]}` không gọi Jenkins; 0 → `{"loi":"khong-ten"}` | Tên `order-api` mà nhận `order-api-v2` thì sai; trùng tên mà vẫn gọi Jenkins thì sai; tên có `/` mà gọi GitLab thì sai | S |
| AC-556 | argo | Nút «Add this repo to Project» trên dòng «Other apps»: suy ứng viên từ `anh` (bỏ host, tag, digest; lấy đoạn cuối), chọn sẵn theo §2, gọi `JIG.addRepo`; nhận `ok` thì `load()` và bỏ chữ tìm khỏi khối; app vẫn không vào bảng thì một câu nói lý do (tên app không theo `<env>-…<repo>` hay luật tag). `/argo/tim` cần trả thêm `anh` (đã có trong PRD FR-290) | Ứng viên còn `:tag` hay `@sha256` thì sai; chọn sẵn `proxyv2` khi có ảnh khác là đuôi tên app thì sai; nút tự gửi POST nào ngoài qua `JIG.addRepo` thì sai; Add xong app không vào bảng mà trang im lặng thì sai | S |

Thứ tự: AC-555 → AC-554 → AC-553 → AC-556 (Argo chờ AC-553 và AC-551).

## 5. Lõi, chủ khác, stack
- Lõi: **không chạm** (route `/du-an/tim`, `/du-an/cap-nhat` đã có; `cau/core.py:67,74` giữ nguyên).
- jig-svc-jenkins: AC-555 ở `jenkins_cfm.py`.
- jig-svc-argo: AC-556, và `/argo/tim` trả `anh` (đã nằm trong FR-290).
- jig-svc-setup: không cần đổi. (Ghi chú cho chủ Setup, ngoài PRD: `owner()` ở `setup.js:999` coi link một repo là Project mới.)
- Stack: không đổi.
- Test MỒ CÔI cần lead thêm scope nếu e2e: `tests/e2e_ws_kho.py` (Find giả), `tests/ws_khung*` cho `jigNapLai`.

## 6. Câu hỏi Authority (một câu)
Nút «Add this repo to Project» mở hộp ngay tại màn Argo (đề xuất; không mã, không Touch ID, như sửa repo ở Setup hôm nay), hay đưa người dùng sang Setup › Workspaces?
