# PLAN jig-svc-jenkins — AC-555 (FR-291), 2026-12-11

Đọc mã ở worktree `jig-app-argo-tim`, nhánh `feat/argo-tim-app` (từ `origin/v2.2.0`). Số dòng dưới đây là của nhánh này, nên phiên LÀM tìm theo tên hàm nếu số dòng đã trôi.
Hợp đồng vào/ra lấy từ `xet/jig-svc-jenkins.md` §2. Lead đã quyết (PRD §8): bỏ repo archive (`archived=false`) và so `path` không phân biệt hoa thường.

## 0. Tóm tắt
- **Một AC:** AC-555, cỡ **S**.
- **Tệp sửa:** `jenkins_cfm.py`. **Tệp mới:** `man/jenkins/tests/tim_ten.py`. **Sửa:** `man/jenkins/tests/TESTS` (thêm một dòng).
- **Lõi:** không chạm. **Stack:** không đổi (urllib qua `J.GitLab`, Python thuần).
- **Thứ tự:** AC-555 đi **trước** AC-554 (vo). Đường link giữ nguyên, Setup hôm nay chỉ gửi link, nên AC-555 vào trước là an toàn. AC-555 không cần chủ nào làm trước.

## 1. AC-555 — `tim-du-an` nhận tên repo trần

### 1.1 Chỗ sửa (`jenkins_cfm.py`)
| Dòng | Sửa gì |
|---|---|
| `:7` (docstring đầu tệp) | «từ link GitLab» thành «từ link GitLab hoặc tên repo». |
| `:577-591` `repo_from_link` | **Giữ nguyên.** Thêm ngay dưới nó hàm mới `repo_by_name(gl, ten) -> list`. Hàm gọi `projects?search={J.enc(ten)}&simple=true&archived=false&per_page=100&page={n}` với n = 1..3, dừng khi một trang có dưới 100 bản ghi. Giữ bản ghi có `p["path"].lower() == ten.lower()`, xếp theo `path_with_namespace`. Không khớp theo `name` hay theo đuôi. |
| `:719-727` `find_project` (đầu hàm) | Tách hai nhánh. (a) Chuỗi bắt đầu bằng `GITLAB_URL/`: đi đường link như hôm nay, không đổi gì. (b) Chuỗi khớp `P.REPO_NAME` (`du_an.py:31`) và không chứa `..`: đi đường tên. Ở nhánh này kiểm `J.token("GITLAB_PAT")` trước (dùng `getattr(J, "token", None)` vì skill giả của test khác có thể thiếu hàm này). Thiếu token thì in `{"loi":"token"}` và không gọi `need()`. (c) Mọi chuỗi khác in `{"loi":"link"}` như hôm nay và không gọi GitLab. |
| `:728-729` (trong `try`) | Nhánh tên: `found = repo_by_name(gl, ten)`. Nếu `len(found) == 0` thì in `{"loi":"khong-ten"}` rồi `return`. Nếu `len(found) >= 2` thì in `{"loi":"nhieu","ung_vien":[{"gitlab": p["path_with_namespace"], "link": p["web_url"]} …≤10],"con": len(found) > 10}` rồi `return`. Cả hai trường hợp đều return **trước** `say(buoc="gitlab")` và `Clusters()` (`:732`). Nếu đúng 1 bản ghi thì `items = found`, `path = found[0]["path_with_namespace"]`, rồi chạy tiếp phần chung (`group`, `name`, …) y như link repo. `goi_y` (`:792`) vì vậy là `path` thật viết thường. |
| `:786-791` (bắt lỗi) | Giữ nguyên. Kết quả: 401 và 403 cho `token`, mã 0 và `OSError` cho `mang`. 404 không xảy ra ở search. |
| `:832-834` `main` | Không đổi: vẫn `find_project(sys.argv[2])`. |

Dự kiến khoảng 30 dòng mã.

### 1.2 Test
- **Mới: `man/jenkins/tests/tim_ten.py`.** Python thuần, theo khuôn `khong_tu_duyet.py`: thư mục tạm, `HOME` và `DEVOPS_TOOL_HOME` tạm, `devops.env` rỗng (tránh bẫy AC-359 ghi trong trí nhớ màn), `GITLAB_PAT` giả trong env. Mỗi ca in `ok   AC-555 …` hoặc `HONG …`, và tệp thoát 1 nếu có ca hỏng (`bien_lai` đòi mỗi tệp receipt có dòng `ok AC-555`). Các giả:
  - `J.cfg_url` trả `https://gl.x` cho `GITLAB_URL`.
  - `J.GitLab` là lớp giả ghi lại mọi đường `get`. Lớp này trả nhiều trang search (trang 1 đủ 100 bản ghi gần đúng, trang 2 chứa bản trùng), và giả lập lỗi `J.HttpError(401)` cùng `OSError`.
  - `jenkins_cfm.Clusters` và `probe` là bản giả có đếm lời gọi, nhờ vậy đường 1 kết quả đi tới `hang` mà không cần Jenkins.
  - Dòng cuối stdout được bắt bằng `redirect_stdout`.
- **Ca, ứng với 8 falsifier ở XÉT §4:**
  1. Tên `order-api`, search trả `order-api-v2` và `order-api-old`: kết quả phải là `khong-ten`.
  2. Hai project trùng `path`: kết quả `nhieu`. Bộ đếm `Clusters()` và `probe` phải bằng 0 và không có dòng `JIG_TIEN buoc=gitlab`.
  3. Các đầu vào `a/b`, `../x`, `a..b`, `a b`, 101 ký tự và `https://evil.x/a`: kết quả phải là `link`, với 0 lời gọi `GitLab.get`.
  4. Bản trùng nằm ở trang 2: kết quả 1 hàng, và đã gọi `page=2`. Thêm ca có 3 trang đầy: không gọi `page=4`.
  5. Link repo và link nhóm (cùng giả như hôm nay): JSON phải giống hệt bản chạy trên `jenkins_cfm` cũ cho cùng đầu vào. Ghi sẵn JSON mong đợi vào test.
  6. Lỗi 401 và 403: kết quả `token`. `OSError` và mã 0: kết quả `mang`. Thiếu `GITLAB_PAT`: kết quả `token`, không có `SystemExit`, không gọi GitLab.
  7. 12 project trùng: `ung_vien` có đúng 10 phần tử, phần tử nào cũng có `gitlab` và `link`, và `con` là true.
  8. `path` là `Order-API`, tên là `order-api`: khớp 1 hàng, `hang[0].repo == "Order-API"`, `goi_y == "order-api"`.
  - Thêm một ca kiểm query có `archived=false` và `simple=true`.
- **`man/jenkins/tests/TESTS`:** thêm dòng `man/jenkins/tests/tim_ten.py  # AC-555 tim-du-an nhận tên repo trần (FR-291)`.
- **Hồi quy phải xanh (chỉ chạy, không sửa vì không phải tệp của tôi):** `tests/cai_dat.py`. Tệp này chạy `jenkins_cfm.py tim-du-an` thật, với link nhóm và link ngoài host (`:221-226`), trên một skill giả không có `token`. Nhánh link không gọi `J.token`, nên không vỡ. Ngoài ra chạy `make test-man MAN=jenkins`, và chạy `man/setup/tests/tim_du_an.py` một lần (Find của Setup).
- **e2e:** không cần, vì cầu không đổi ở phần của tôi. e2e của luồng Add repo thuộc AC-553/556.

### 1.3 Chủ khác
- **jig-svc-vo, AC-554:** làm **sau** AC-555. Việc của vo:
  - ánh xạ `nhieu` và `khong-ten` ở `cau/project.py:291-293`;
  - chuyển tiếp `ung_vien` và `con`;
  - (nên) kiểm `REPO_NAME` ở cầu trước khi chạy tiến trình con.

  Câu gợi ý cho `khong-ten`: «GitLab has no repo named <tên>, or your token cannot see it.» Chọn xong ứng viên thì trang gửi lại `ung_vien[].link` vào `/du-an/tim`, tức đi đường link.
- **Lead:** `pham-vi.md:66` đã liệt `jenkins_cfm.find_project()`. Không có luồng hay đệm mới, nên không cần sửa.

### 1.4 Khối unit
```toml
[[unit]]
id = "AC-555"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-jenkins"
title = "jenkins_cfm tim-du-an nhận tên repo trần (REPO_NAME, không ..): GitLab projects?search= ≤3×100, archived=false, so path không phân biệt hoa thường; 1 → như link repo, ≥2 → nhieu + ung_vien ≤10 + con, 0 → khong-ten; không gọi Jenkins khi không đúng 1"
scope = ["jenkins_cfm.py", "man/jenkins/tests/tim_ten.py", "man/jenkins/tests/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-555 man/jenkins/tests/tim_ten.py"
falsifier = "Tên order-api mà nhận project order-api-v2 thì sai; ≥2 project trùng mà gọi Clusters()/Jenkins thì sai; tên có /, .., khoảng trắng hay dài hơn 100 mà gọi GitLab thì sai; bản trùng ở trang 2 của search mà trả khong-ten thì sai; link GitLab cũ (repo hay nhóm) cho JSON khác trước thì sai; GitLab 401 hay thiếu GITLAB_PAT mà in thứ khác {\"loi\":\"token\"} thì sai; ung_vien quá 10 phần tử hay thiếu link thì sai; path Order-API mà tên order-api không khớp thì sai"
after = []
```

### 1.5 Cỡ, stack
- **Cỡ:** S. Một hàm mới, một nhánh rẽ, một tệp test.
- **Stack:** không cần gì ngoài `docs/stack.md`.

## 2. AC-557 — `mr_read` đọc cả repo nằm ngoài nhóm GitLab của Project (FR-291, Q1-9)

Nguồn: `plan/jig-svc-vo.md` §3. **Chủ: jig-svc-jenkins** đối với phần `jenkins_cfm.mr_read`. Hàm này phục vụ Waiting (`nguon/jenkins/waiting_read.py:99` `read_gitlab`) và việc kiểm lại trước khi ghi MR (`nguon/gitlab/client.py:32` `mr_list` → `runner.run("mr-ds")` → `jenkins_cfm.mr_ds` `:434-435`).
**Màn Git không đọc `mr_read`.** Danh sách MR của màn Git là `nguon/gitlab/gl_cmd.py:192-200` `mr_list`, và hàm này có đúng cùng lỗi (`:199-200`). Tệp đó thuộc **jig-svc-git**, nên cần một AC riêng cho git (đề xuất AC-558). Chỉ làm AC-557 thì Waiting thấy MR của repo nhóm khác, còn màn Git vẫn không thấy.

### 2.1 Chỗ sửa (`jenkins_cfm.py`)
| Dòng | Sửa gì |
|---|---|
| `:352-353` (cạnh `MR_MAX`, `MR_FILTER`) | Thêm hàm `mr_sources(flt) -> list[(tên, repo, đường)]`, dùng chung với git. Hàm trả các nguồn sau: <br>• Project có `gitlab_nhom`: `(nhóm, "", groups/<nhóm>/merge_requests?flt)`, **cộng thêm** `(r, r, projects/<du_an(r)>/merge_requests?flt)` cho mỗi `r` trong `SERVICES` có `P.gitlab(r)` **không** bắt đầu bằng `nhóm + "/"`. Phép so dùng đúng luật của `gl_cmd.in_project` (`gl_cmd.py:51-54`, phân biệt hoa thường) để hai bên không lệch nhau. <br>• Project chưa có nhóm: từng repo có link, như hôm nay. |
| `:372-378` `mr_read` | `source = mr_sources(MR_FILTER)`. Sửa docstring `:373`: «nhóm của Project, cộng repo có link nằm ngoài nhóm». Phần còn lại không đổi. Repo ngoài nhóm đọc lỗi thì ghi vào `loi_repo[<repo>]` như đường từng repo hôm nay, và không làm mất MR của nhóm. Repo ngoài nhóm có ≥ `MR_MAX` MR thì vào `day`. `khong_link` giữ nguyên (`[]` khi có nhóm). |
| `:439-468` `waiting_on_me` (đường 1.22) | Không sửa: hàm gọi `mr_read`, nên tự có thay đổi. |

**Giới hạn lời gọi:** thêm 1 lời gọi danh sách cho mỗi repo ngoài nhóm, chạy chung pool 6 đang có (`:385`). Không có repo ngoài nhóm thì số lời gọi y như hôm nay. Không đặt trần riêng, vì số repo của một Project vốn nhỏ và đã được người dùng thêm từng cái. Không có MR trùng, vì repo trong nhóm đã bị loại khỏi danh sách đọc riêng.

### 2.2 Test
- **Mới: `man/jenkins/tests/mr_ngoai_nhom.py`.** Python thuần. Gồm skill giả (`J.GitLab` ghi lại đường `get`), `K.SERVICES` và `K.P.gitlab`/`K.P.current` giả. Mỗi ca in `ok   AC-557 …`.
  1. Project `g/pay` có `x` (`g/pay/x`) và `y` (`g/other/y`), trong đó `y` có MR mở. `mr_read()["mr"]` phải có MR của `y` với `repo == "y"`.
  2. Cùng Project đó: phải gọi đúng `groups/g%2Fpay/merge_requests?…` và `projects/g%2Fother%2Fy/merge_requests?…`. Không có `projects/g%2Fpay%2Fx/merge_requests`.
  3. Mọi repo đều trong nhóm: chỉ 1 lời gọi danh sách, tức không thêm lời gọi nào.
  4. `y` trả 403: MR của nhóm vẫn có, và `loi_repo == {"y": 403}`.
  5. Project chưa có nhóm: nguồn và kết quả như hôm nay (từng repo có link, `khong_link` đúng).
  6. `waiting_read.read_gitlab` (qua `K.mr_read` thật trên GitLab giả): MR của `y` mà `duoc` là true phải vào `out["mr"]` của Waiting.
- **Hồi quy sẽ đỏ, phải sửa cùng AC:** `tests/cai_dat.py` `ac72` (`:332-385`). Fixture của test này đặt nhóm `g/nhom` nhưng repo lại là `g/a` và `g/hong`, tức nằm **ngoài** nhóm (`:364-367`). Sau AC-557, hàm sẽ gọi thêm `projects/g%2Fa…` và `projects/g%2Fhong…`. Hậu quả: MR nhân đôi, `loi_repo` có thêm `hong: 403`, thứ tự `goi[0]` không còn chắc chắn do pool. Hướng sửa: đổi fixture thành `'g/nhom/' + r` ở ca có nhóm (đúng ý ban đầu của ca này), giữ nguyên ca `{}` (không nhóm). Tệp này **MỒ CÔI** (`chu.py ai`), nên **lead cần đưa `tests/cai_dat.py` vào scope của AC-557** hoặc giao cho người khác sửa.
- Chạy thêm `make test-man MAN=jenkins`, `tests/cho_toi.py` và `man/cho/tests/cho_duyet.py`. Hai tệp cuối thay `K.mr_read` bằng giả nên không bị ảnh hưởng, chỉ kiểm cho chắc.
- **`man/jenkins/tests/TESTS`:** thêm `man/jenkins/tests/mr_ngoai_nhom.py  # AC-557 MR của repo ngoài nhóm GitLab của Project`.
- **e2e:** không cần, vì cầu và trang không đổi.

### 2.3 Chạm Git, Waiting, chủ khác
- **Waiting (jig-svc-cho):** không phải sửa gì. `read_gitlab` đọc `K.mr_read` (tệp `waiting_read.py` của tôi), và khuôn JSON không đổi.
- **Git (jig-svc-git), đề xuất AC-558, cỡ S:** đổi `gl_cmd.py:199-200` sang `source = JC.mr_sources(flt)` (gl_cmd đã `import jenkins_cfm as JC`). Test ở `man/git/tests/` dùng cùng ca 1–4. AC-558 làm **sau** AC-557 để dùng chung `mr_sources`, nhờ vậy hai màn không lệch luật «trong nhóm». `in_project` không phải đổi.
- **Thứ tự:** AC-557 không phụ thuộc ai, nhưng nên xong trước hoặc cùng AC-556 (người dùng thêm repo nhóm khác từ Argo). Nó cùng tệp với AC-555 nhưng khác hàm, nên commit lần lượt (555 rồi 557) là đủ, không xung đột.
- **Lõi, Setup, Argo:** không chạm. **Stack:** không đổi.

### 2.4 Khối unit
```toml
[[unit]]
id = "AC-557"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-jenkins"
title = "jenkins_cfm.mr_read (Waiting, kiểm lại trước khi ghi MR) đọc thêm MR của repo có link nằm ngoài gitlab_nhom của Project: mr_sources(flt) dùng chung, mỗi repo ngoài nhóm một lời gọi, lỗi ghi loi_repo riêng"
scope = ["jenkins_cfm.py", "man/jenkins/tests/mr_ngoai_nhom.py", "man/jenkins/tests/TESTS", "tests/cai_dat.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-557 man/jenkins/tests/mr_ngoai_nhom.py"
falsifier = "Project g/pay có repo g/other/y có MR mở mà mr_read (và Waiting) không liệt kê thì sai; repo trong nhóm bị đọc riêng (gọi projects/<repo>/merge_requests) hay MR xuất hiện hai lần thì sai; Project mọi repo trong nhóm mà số lời gọi danh sách khác 1 thì sai; repo ngoài nhóm lỗi 403 mà mất MR của nhóm hay không có loi_repo[<repo>] thì sai; Project chưa có nhóm cho kết quả khác trước thì sai"
after = []
```
`tests/cai_dat.py` nằm trong scope chỉ để sửa fixture `ac72`. Lead quyết, vì tệp này mồ côi.

### 2.5 Cỡ
S: một hàm khoảng 10 dòng, một dòng gọi, một tệp test, sửa fixture `ac72`.
