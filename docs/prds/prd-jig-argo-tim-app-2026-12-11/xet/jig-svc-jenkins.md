# XÉT PRD argo-tim-app: jig-svc-jenkins (AC-555)

2026-12-11. Worktree jig-app-argo-tim, nhánh feat/argo-tim-app. Chỉ đọc, chưa sửa mã. Không chạy app.

## 0. Kết luận ngắn
- Đồng ý với đề xuất của vo (xet/jig-svc-vo.md mục 2, AC-555). Chỗ sửa đúng là `jenkins_cfm.py` `find_project` (`:719-727`). Không cần lệnh con mới: `tim-du-an <link|tên>` vẫn là một lệnh (`:832-834`), nên `cau/project.py:280` không phải đổi cách gọi.
- Cỡ S. Không chạm lõi, không đổi stack. Có một chủ khác: vo, ở AC-554, phải ánh xạ hai mã lỗi mới và chuyển tiếp `ung_vien`, vì hôm nay `searched` chỉ trả câu chữ (`cau/project.py:291-293`).
- Ba điểm tôi muốn chỉnh so với khuôn `glproj` (`bo-skill/jenkins/scripts/jenkins.py:679-684`): (1) so `path` không phân biệt hoa thường, (2) bỏ repo đã archive, (3) đọc tối đa 3 trang. Lý do ở mục 3.

## 1. Hiện trạng (dẫn mã)
- `find_project` nhận đúng một chuỗi. Chuỗi không bắt đầu bằng `GITLAB_URL/` thì in `{"loi":"link"}` (`jenkins_cfm.py:722-725`).
- Link được cắt ra `path` (`:726`), rồi `repo_from_link` (`:577-591`) đọc `groups/{path}`, 404 thì đọc `projects/{path}`. Tức là mỗi link repo tốn 2 lời gọi GitLab.
- Phần sau, gồm dò Jenkins theo quy ước, quét rộng, `hang[]`, `gitlab_nhom` và `goi_y`, chỉ cần `items` có `path` và `path_with_namespace` (`:730`).
- Lỗi đang có: `J.HttpError` 404 thành `khong-thay`, mã 0 thành `mang`, các mã khác (401, 403…) thành `token` (`:786-788`). `OSError` thành `mang` (`:789-791`).
- Thiếu `GITLAB_PAT`: `J.GitLab()` gọi `need()` (`jenkins.py:293`). Hàm này in hướng dẫn rồi `sys.exit(2)`, nên dòng cuối không phải JSON. Cầu khi đó trả «GitLab or Jenkins token is missing. Set them below first.» (`cau/project.py:290`). Lệch câu chữ nhưng đúng nghĩa.
- `searched` gặp `loi` lạ thì trả «Could not read this link.» và bỏ mọi khoá khác (`cau/project.py:292-293`). Vì vậy `ung_vien` sẽ mất nếu vo chưa làm AC-554.
- Chưa có test nào cho `find_project`. `rg` không thấy ngoài `jenkins_cfm.py`. `tests/e2e_ws_kho.py` dùng Find giả.

## 2. Hợp đồng vào/ra cho `/du-an/tim` (vo, AC-554)
Lệnh vẫn là `jenkins_cfm.py tim-du-an <chuỗi>`. Tiến độ đi trên các dòng `JIG_TIEN`, dòng cuối là JSON.

**Vào** (`jenkins_cfm` tự kiểm, không tin cầu, vì đây là CLI):
- Chuỗi bắt đầu bằng `GITLAB_URL/`: đường link, **giữ nguyên hành vi**.
- Chuỗi khớp `du_an.REPO_NAME` (`du_an.py:31`, `^[A-Za-z0-9][\w.-]{0,99}$`) và không chứa `..`: tên trần, tra GitLab.
- Mọi chuỗi khác, kể cả tên có `/`, khoảng trắng hay URL của host khác: `{"loi":"link"}` như hôm nay, **không** gọi GitLab.

**Ra**:
| Trường hợp | Dòng cuối | Gọi Jenkins? |
|---|---|---|
| Đúng 1 project có `path` trùng tên | Y như link repo: `{"gitlab_nhom": <nhóm chứa repo>, "hang":[…], "goi_y": <tên thường>}` | có |
| ≥2 project trùng | `{"loi":"nhieu","ung_vien":[{"gitlab":"a/b/x","link":"<web_url>"}, …], "con": bool}`, tối đa 10, xếp theo `gitlab` | không |
| 0 project trùng (kể cả search trả gần đúng như `x-v2`) | `{"loi":"khong-ten"}` | không |
| GitLab 401 hay 403 | `{"loi":"token"}` (khoá sẵn có) | không |
| GitLab không tới được (mã 0, `OSError`) | `{"loi":"mang"}` (sẵn có) | không |
| Thiếu `GITLAB_PAT` | Đề xuất: kiểm `J.token("GITLAB_PAT")` trước ở nhánh tên và in `{"loi":"token"}`, không gọi `need()` (theo bẫy AC-359 trong trí nhớ màn). Nhánh link giữ nguyên. | không |

- `ung_vien[].link` lấy từ `web_url` của GitLab (`simple=true` có trả). Trang chọn xong thì gửi lại `link` đó vào `/du-an/tim`, tức đi đường link đã có. Trang không phải tự ghép `GITLAB_URL`.
- Trường hợp 1 project: dùng luôn bản ghi của lần search làm `items` (đã có `path` và `path_with_namespace`), không gọi lại `repo_from_link`. Như vậy tốn 1 lời gọi GitLab, ít hơn đường link.
- Search không có 404: kết quả rỗng là `khong-ten`. Mã 404 chỉ còn ở đường link.
- vo cần thêm câu cho `nhieu` và `khong-ten` ở `cau/project.py:293`, và chuyển `ung_vien`/`con` ra (AC-554). Câu gợi ý cho `khong-ten`: «GitLab has no repo named <tên>, or your token cannot see it.»

## 3. Token, trần, khớp tên
- **Token**: `GITLAB_PAT` qua `J.GitLab()`, cùng token Find của Setup đang dùng. GitLab chỉ có một máy, không có cụm PROD, nên không chạm `prod_access` hay C-PROD-1. Kết quả theo quyền nhìn của token (GitLab tự lọc).
- **Lời gọi**: `projects?search=<enc(tên)>&simple=true&archived=false&per_page=100&page=n`, n = 1..3, dừng khi một trang có dưới 100 bản ghi. Đây là trần 300 bản ghi thô, cùng trần với `repo_from_link` (`:586`).
  - Vì sao không dừng ở 1 trang như `glproj`: GitLab search là khớp một phần. Tên ngắn như `api` hay `web` dễ vượt 100 kết quả gần đúng, và repo trùng đúng có thể nằm ở trang 2.
  - Hết 3 trang mà không thấy: trả `khong-ten`. Rủi ro còn lại chấp nhận được, vì người dùng vẫn dán link được.
- **Trần ứng viên**: 10, cờ `con` khi có hơn 10.
- **Khớp**: `p["path"].lower() == tên.lower()`. `glproj` so đúng chữ, nhưng tên ảnh Docker luôn là chữ thường, nên path GitLab `Order-API` sẽ thành ảnh `order-api`. Giá trị `repo` trả ra là `path` thật của GitLab.
  - Không khớp theo `name` (tên hiển thị), không khớp đuôi.
- **archived=false**: repo cũ đã archive cùng tên sẽ gây `nhieu` giả, và cũng không có job để thêm. Đường link vẫn nhận repo archive như hôm nay.
  - Đây là đề xuất của tôi, lead hay Authority bỏ thì chỉ cần xoá một tham số.
- Tên dưới 3 ký tự: GitLab chỉ khớp chính xác chứ không báo lỗi, nên không cần chặn riêng. Trang Argo vốn chỉ gợi ý từ đoạn cuối ảnh.

## 4. AC-555 đề xuất

| AC | Nội dung | Falsifier | Cỡ |
|---|---|---|---|
| AC-555 | `jenkins_cfm.py` `find_project` (`:719-727`) nhận tên trần theo mục 2. Hàm mới `repo_by_name(gl, ten)` đặt cạnh `repo_from_link` (`:577`): search ≤3 trang, `archived=false`, giữ `path` trùng không phân biệt hoa thường. Cụ thể: 1 kết quả thì dùng làm `items` rồi chạy tiếp như link repo. ≥2 thì in `{"loi":"nhieu","ung_vien":[{gitlab,link}]≤10,"con"}`, 0 thì in `{"loi":"khong-ten"}`, và cả hai trường hợp này đều không tạo `Clusters` hay gọi Jenkins. Docstring đầu tệp (`:7`) ghi thêm «hoặc tên repo». | (1) Tên `order-api` mà nhận project `order-api-v2` thì sai. (2) Trùng tên mà vẫn gọi Jenkins (hay `Clusters()`) thì sai. (3) Tên có `/`, `..`, khoảng trắng hay dài hơn 100 mà gọi GitLab thì sai. (4) Repo trùng đúng nằm ở trang 2 của search mà trả `khong-ten` thì sai. (5) Link GitLab cũ (repo hay nhóm) cho JSON khác trước thì sai. (6) GitLab 401 mà in thứ khác `{"loi":"token"}` thì sai. (7) `ung_vien` quá 10 phần tử, hay thiếu `link`, thì sai. (8) Path `Order-API` mà tên `order-api` không khớp thì sai. | S |

**Test**: thêm `man/jenkins/tests/tim_ten.py`, theo khuôn Python thuần của `man/jenkins/tests/*.py`.
- Thay `J.GitLab` bằng GitLab giả có trang 1 và trang 2.
- Thay `J.cfg_url` để có `GITLAB_URL` giả.
- Thay `Clusters`/`probe` bằng bản giả có đếm lời gọi, để chứng minh falsifier (2) và để đường 1 kết quả đi tiếp tới `hang`.
- Phủ đủ 8 falsifier.

Không cần e2e: cầu không đổi ở phần của tôi. Bộ e2e của luồng là việc của AC-553/556.

## 5. Lõi, chủ khác, stack
- **Lõi**: không chạm. `runner.run_live("tim-du-an", …)` và `cau/core.py:67` giữ nguyên.
- **jig-svc-vo**:
  - AC-554 ánh xạ `nhieu` và `khong-ten`, chuyển `ung_vien`/`con` qua `searched` (`cau/project.py:291-293`).
  - Nên kiểm `REPO_NAME` ở cầu trước khi chạy tiến trình con, như vo đã đề xuất. `jenkins_cfm` vẫn tự kiểm lại.
  - AC-555 làm trước thì an toàn: Setup hôm nay chỉ gửi link, nên đường link không đổi.
- **jig-svc-argo**: không có gì từ tôi.
- **Stack**: không đổi, vẫn urllib qua `J.GitLab`.
- **Scope**: `jenkins_cfm.py` đã nằm trong scope của nhiều unit (`.shield/units.toml:637` có `du_an.py, jenkins_cfm.py`). Lead cần gán `man/jenkins/tests/tim_ten.py` vào unit của AC-555.

## 6. Câu hỏi
- Có giữ `archived=false` (đề xuất) và so `path` không phân biệt hoa thường (đề xuất) không? Cả hai lệch khỏi `glproj` của skill. Skill thì giữ nguyên.
