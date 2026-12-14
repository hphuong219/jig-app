# XÉT PRD argo-tim-app: phần Setup (jig-svc-setup)

Ngày 2026-12-11. Gốc: worktree `jig-app-argo-tim`, nhánh `feat/argo-tim-app` từ `origin/v2.2.0`. Chỉ xét Q1-4 («Add this repo to Project»). Phần vo do phiên jig-svc-vo trả lời.

## AC chạm màn Setup
- AC-550, AC-551, AC-552: không chạm Setup.
- Q1-4 (AC-553+): Setup bị chạm **chỉ khi** chọn đường «nút ở Argo mở form của Setup, điền sẵn». Đề nghị không đi đường đó (xem mục 3).

## 1. Form Workspace và All projects hôm nay có thêm được repo vào Project không?
Có, nhưng chỉ theo một cách: **Find lại cả nhóm GitLab rồi tick**. Không có ô «thêm một repo».
- `wsForm` (`man/setup/trang/setup.js:878-1017`) có ô «Project link» (`:899`, `#st-gl`) và nút Find/Rescan. Find gọi `/du-an/tim` (`:858`). Kết quả `foundRows` (`:745`) liệt kê các repo **của nhóm đó**, có ô tick; repo không có job Jenkins thì bị khoá (`:752`, `why()` ở `:785`).
- Save gọi `/du-an/cap-nhat {repos, ma}` khi link khớp Project đã có. Nếu không khớp thì gọi `/du-an/them`, tức **tạo Project mới** (`:979`). Project nào là «của mình» thì do `owner()` ở `:998` quyết, so theo `p.nhom` (nhóm GitLab).
- Ở server (của vo): `project.updated` / `_updated` (`cau/project.py:336-376`) chỉ nhận repo nằm trong lượt quét gần nhất **và** có job Jenkins (`:369`). Repo ngoài lượt quét giữ nguyên. Riêng `set_repos(new, last_group.nhom, …)` (`:371`) **ghi đè `gitlab_nhom` của Project** bằng nhóm vừa quét.
- Hộp All projects (`:896-897`, `drawProj` `:942`) chỉ có Rescan code và Delete. Không thêm được repo.
- Kết luận: repo ở **nhóm GitLab khác** (đúng kiểu repo mà «Other apps» tìm ra) không thêm được qua form mà không gây hậu quả. Dán link của repo đó vào thì `owner()` trả null, Save sẽ tạo Project mới. Nếu ép cho khớp thì `gitlab_nhom` của Project bị đổi sang nhóm kia, và link0 (`:885`) cũng đổi theo.

### Route mở Setup có tham số
- Trên base v2.2.0 hiện có `window.jigSetup(lam)` và `window.jigMoWs(kieu)` (`shell.html:651-653`, của vo) → `setup.html:11-12` → `JIG.setup.moWorkspaces(kieu)` (`setup.js:1062`). `kieu` chỉ hiểu `'moi'`, nên không truyền được repo.
- `window.jigMoSetup(dich)` (AC-369, FR-234) **chưa có trên v2.2.0**. Nó nằm ở nhánh `feat/bo-phien-prod-2026-12-08` (`jig-app/shell.html:654`) và chỉ mở được một mục (`moO(sub)`), không mang dữ liệu.
- Muốn điền sẵn thì cần làm hết các việc sau:
  - (a) vo mở rộng `jigMoWs(kieu, dl)` hoặc `jigMoSetup('setup:workspaces:them-repo', dl)`;
  - (b) Setup thêm `moWorkspaces('them-repo', {link})`: mở `wsForm` của workspace đang dùng, điền `#st-gl`, tự Find;
  - (c) sửa `owner()` để một link ngoài nhóm không bị coi là Project mới;
  - (d) vo sửa `_updated` để không ghi đè `gitlab_nhom`.
  
  Tổng cỡ M–L, chạm 2 chủ, mà người dùng vẫn phải chờ Find quét cả nhóm.

## 2. Có phải qua mã xác nhận hay Touch ID không?
Không, cả hôm nay lẫn theo luật hiện có.
- `cau/confirm.py:20-25` (`CODE`) chỉ gồm Jenkins, Waiting và API ghi. `TYPE_ALWAYS` (`:27`) không có `/du-an/*`. `ENV_FROM` cũng không có. Touch ID chỉ là cách nhập mã nhớ của `codes.py`, nên đường nào không cần mã thì cũng không có Touch ID.
- `/du-an/cap-nhat` và `/du-an/them` đi qua `project_post` (`cau/core.py:67,80,87`). Ở đó chỉ có kiểm «việc dở» (`busy`, `outdated`, `project.py:345-351`) và một dòng Activity `DU-AN cap-nhat` (`project.py:375`).
- Ở Setup, xác nhận mạnh nhất cho Project là Delete (`typeToConfirm`, `setup.js:962`). Thêm repo chỉ có Save của form, cộng `hoiBoDo()` khi đang sửa Project đang dùng (`:975`).
- Đề nghị: **không thêm mã và không gõ env**, vì đây là cấu hình máy và không đụng cụm. Chỉ cần một hộp `JIG.confirm` thường nêu repo, Project đích và job Jenkins, cộng `hoiBoDo()` như form. Nếu thêm `/du-an/...` mới vào `CODE` thì phải sửa `confirm.py` (của tôi), `CODE_PLACES`, `tests/xac_nhan.py`, và trang Argo phải có ô mã. Làm vậy tốn mà không đem lại lợi gì.

## 3. Đề xuất: làm ở đâu
**Để vo (server) và Argo (nút, hộp xác nhận) lo. Setup không bị chạm.**
- vo: một route mới, ví dụ `POST /du-an/them-repo {repo, nhom?, du_an}`. Route tự tra một repo (GitLab project và job Jenkins), không cần Find cả nhóm; thêm vào `repos`, **không** đổi `gitlab_nhom`; ghi Activity. Quét mã và Compare chạy nền như `after_save`.
- Argo: nút trong «Other apps» → `JIG.confirm` → gọi route trên → `load()` lại bảng. App đó chuyển từ «Other apps» lên bảng (AC-550 đã bỏ trùng).
- Setup tự thấy repo mới: `show()` gọi `refresh()` khi mở lại (`setup.js:1068`). Ô «Repos in use» (`:910-919`) liệt kê repo mới từ `M.du_an_ds`, không cần sửa.
- Một liên kết phụ có thể để lại, không bắt buộc: trong toast hay hộp xác nhận có link «Manage in Setup» → `jigMoWs('')`, đường đã có.

### Nếu Authority vẫn muốn mở form Setup điền sẵn
Khi đó mới cần AC sau:

| AC | Nội dung | Falsifier | Tệp | Cỡ |
|---|---|---|---|---|
| AC-553 | `JIG.setup.moWorkspaces('them-repo', {link, du_an})` mở `wsForm` của workspace đang dùng (Project `du_an`), điền `#st-gl` bằng link repo, tự Find; repo đó đã tick nếu có job Jenkins; Save gọi `/du-an/cap-nhat` của **Project đó**, không gọi `/du-an/them` | Save tạo Project mới thì sai; `gitlab_nhom` của Project đổi sau Save thì sai; repo cũ của Project bị bỏ thì sai; workspace khác workspace đang dùng bị sửa thì sai; repo không có job Jenkins mà Save bật được thì sai | `setup.js:1062` (moWorkspaces), `:878-899` (wsForm nhận link sẵn), `:998` (owner), `man/setup/tests/setup_midnight.test.cjs` | M |

Điều kiện trước:
- vo cho `jigMoWs` mang dữ liệu (`shell.html:653`);
- vo cho `_updated` giữ `gitlab_nhom` khi repo khác nhóm (`cau/project.py:371`);
- `setup.html:12` chuyển tham số thứ hai (của Setup, sửa cùng AC).

Tổng cả đường này cỡ L, chạm 3 chủ. Không đổi stack.

## Xung đột và rủi ro
- Không suy được repo từ ảnh khi tên ảnh khác tên repo, hoặc ảnh ở registry chung. Khi đó `/du-an/cap-nhat` từ chối vì repo không có trong lượt quét hay không có job (`project.py:369`). Câu lỗi phải nói rõ là repo không có job Jenkins.
- Workspace nhiều Project (`rest`, `setup.js:883`): phải nói rõ thêm vào Project nào. Đề nghị dùng Project đang chọn (`M.du_an.ma` / `CTX.project`).
- Thêm repo vào Project đang dùng giữa lúc có job đang chạy: phải qua `busy()` và `hoiBoDo()` như form.
- Câu cần hỏi Authority (chung với vo): repo khác nhóm GitLab có được thêm vào Project không, và có giữ nguyên `gitlab_nhom` không.
