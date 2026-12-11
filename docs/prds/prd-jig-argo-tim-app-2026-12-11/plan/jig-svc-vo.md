# Plan jig-svc-vo — PRD argo-tim-app (AC-553, AC-554)

2026-12-11. Worktree jig-app-argo-tim (4124e27, từ origin/v2.2.0). Chỉ đọc mã, chưa sửa.
Thứ tự: AC-555 (jenkins) → **AC-554** → **AC-553** → AC-556 (argo). Không chạm lõi, không đổi stack, không sửa `shell.html`.

## 0. Hiệu chỉnh một điểm của PRD (AC-554, Q1-9)
- `cau/project.py:371` gọi `du_an.set_repos(new, last_group["nhom"], envs)`, nhưng `du_an.py:346` đã giữ `gitlab_nhom` cũ khi Project có sẵn nhóm (`p.get("gitlab_nhom") or group`). Vậy **hôm nay Project có nhóm thì không bị ghi đè**.
- Ghi đè thật chỉ xảy ra khi Project có `gitlab_nhom` rỗng (Project cũ, `man/git/tests/gia_gitlab.py:97` OLD). Khi đó nhóm của repo mới bị nhận làm nhóm Project, và `jenkins_cfm.mr_read` (`jenkins_cfm.py:375-378`) chuyển từ đọc từng repo sang đọc **chỉ nhóm mới**, nên mất MR của các repo cũ.
- AC-554 sửa đúng ca đó. Ca có nhóm thì giữ bằng test hồi quy.

## 1. AC-554 — `/du-an/tim` nhận tên trần; `/du-an/cap-nhat` giữ `gitlab_nhom` — cỡ S

### Tệp:dòng
| Chỗ | Sửa |
|---|---|
| `cau/project.py:280` (`searched`, trước `runner.run_live`) | `s = link.strip()`. Nếu `s` không bắt đầu bằng `http://` hay `https://` thì `s` phải khớp `du_an.REPO_NAME` và không chứa `..`. Sai thì trả `{"loi": "Paste a link from your GitLab, for a repo or a group."}`, tức đúng câu `link` cũ. Trường hợp này không `run_live`, không `log_event TIM jenkins`. Lượt `luot` gặp lỗi này thì gọi `f.stop()` như các lỗi khác. |
| `cau/project.py:291-293` (ánh xạ `loi`) | Thêm hai mã `nhieu` và `khong-ten`. `nhieu` trả `{"loi": "More than one GitLab repo is named <tên>. Pick one.", "nhieu": True, "ung_vien": [...], "con": bool}`. `ung_vien` lọc mỗi phần tử: `gitlab` là chuỗi ≤ 255 ký tự, `link` là chuỗi `https://…` ≤ 500 ký tự, cắt ≤ 10. Cầu không đọc `GITLAB_URL` (nằm trong skill `J.cfg_url`). Link chọn lại đi vào `/du-an/tim`, và `jenkins_cfm` vẫn từ chối host lạ (`jenkins_cfm.py:722-725`). `khong-ten` trả `{"loi": "GitLab has no repo named <tên>, or your token cannot see it."}`. Các mã cũ giữ nguyên chữ. |
| `cau/project.py:295-298` (vòng `own`) | Thêm `h["env_moi"]`: các env của dòng (trừ PROD) chưa có trong `envs` của Project đích (`du_an.find(target)` hay `du_an.current()`), để hộp nói «also adds SIT…». Khoá mới, Setup bỏ qua được (`setup.js` chỉ đọc khoá đã biết). |
| `cau/project.py:368-371` (`_updated`) | `grp = last_group.get("nhom", "")`. Truyền `grp` cho `set_repos` chỉ khi **mọi** repo trong `new` có `gitlab` đều nằm dưới `grp + "/"`. Ngược lại truyền `""`. Kết quả: Project rỗng nhóm mà thêm repo nhóm khác thì vẫn rỗng (MR đọc từng repo). Project có nhóm thì giữ như cũ (`du_an.py:346` không đổi). |

Không đổi: `cau/core.py:67,74` (lõi, chữ ký route giữ nguyên), `du_an.py`, `jenkins_cfm.py`.

### Test receipt
- Tệp mới `tests/du_an_tim_ten.py`, Python thuần theo khuôn `tests/pham_vi.py`: thư mục tạm, `du-an.json` giả gồm PAY (`gitlab_nhom: g/pay`) và OLD (`gitlab_nhom: ""`, repo `g/a/x`). `project.runner.run_live` được thay bằng hàm giả có đếm lời gọi. Mỗi ca chấm `AC-554 <tên>`:
  1. Mỗi tên `a/b`, `..x`, `a b`, 101 ký tự, `-x`: `run_live` không được gọi, và câu trả về đúng câu `link` cũ.
  2. Link URL `https://gl.x/aeh/team`: `run_live` nhận đúng chuỗi đó (hồi quy Setup).
  3. Giả in `{"loi":"nhieu","ung_vien":[12 phần tử, 1 phần tử link `javascript:`],"con":false}`: trả `nhieu: True`, `ung_vien` ≤ 10, không có phần tử thiếu `https://`, `con` true.
  4. `khong-ten`: câu có tên repo, không có `ung_vien`.
  5. `env_moi`: dòng có `["SIT","UAT","PROD"]`, Project chỉ có `SIT`: `env_moi == ["UAT"]`.
  6. Q1-9: PAY thêm repo `g/other/y`: `gitlab_nhom` vẫn `g/pay`, repo cũ còn đủ.
  7. Q1-9: OLD thêm repo `g/b/y`: `gitlab_nhom` vẫn `""`. Còn OLD thêm repo `g/a/z` mà mọi repo nằm dưới `g/a`: nhận `g/a` như hôm nay.
  8. Thêm một repo không làm mất repo cũ nằm ngoài lượt quét.
- Hồi quy (chỉ chạy, không sửa): `man/setup/tests/tim_du_an.py` (Setup), `tests/cai_dat.py`, `tests/pham_vi.py`.

### e2e
Dùng chung `tests/e2e_them_repo_wk.sh` của AC-553 (mục 2). Không e2e riêng.

### Phụ thuộc
- AC-555 (jenkins) phải về trước để `jenkins_cfm` in `nhieu`/`khong-ten`. Test của AC-554 dùng tiến trình giả nên viết được trước, nhưng commit sau AC-555 cho đúng thứ tự.
- Không cần chủ khác đổi gì.

### Đơn vị
```toml
[[unit]]
id = "AC-554"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-vo"
title = "POST /du-an/tim nhận tên repo trần (REPO_NAME, không ..), chuyển nhieu/ung_vien/con và khong-ten ra trang, thêm env_moi; /du-an/cap-nhat thêm repo nhóm GitLab khác mà không đổi gitlab_nhom của Project (Q1-9)"
scope = ["cau/project.py", "tests/du_an_tim_ten.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-554 tests/du_an_tim_ten.py"
falsifier = "tên có /, .., khoảng trắng hay dài hơn 100 mà tiến trình tim-du-an vẫn chạy; nhieu mà trả loi không kèm ung_vien, hay ung_vien quá 10 hoặc có link không phải https://; link URL của Setup đổi hành vi; Project gitlab_nhom rỗng thêm repo nhóm khác mà gitlab_nhom thành nhóm đó; Project có nhóm thêm repo nhóm khác mà gitlab_nhom đổi hay mất repo cũ"
after = ["AC-555"]
```

### pham-vi.md, chu.toml, stack
- pham-vi.md: không có dòng mới. Không thêm biến cấp module; `finds`, `last_scan`, `last_group` đã khai.
- chu.toml: `tests/du_an_tim_ten.py` là tệp mới và sẽ MỒ CÔI. Đề nghị lead thêm vào `tep` của jig-svc-vo.
- Stack: không đổi.

## 2. AC-553 — hộp dùng chung `JIG.addRepo` — cỡ M

### Hợp đồng cho Argo (AC-556)
```js
JIG.addRepo({ repo, ma, app, env, anh }) → Promise<
  { ok: true, ma, repo, so }   // đã thêm; repo là path thật của GitLab (có thể khác hoa thường so với gợi ý)
| { huy: true }                // người dùng đóng, Esc, Cancel; không ghi gì
| { loi }                      // cầu từ chối (Project đang chạy việc FR-134, Project đổi, mất mạng…); câu đã hiện trong hộp
>
```
- Đầu vào:
  - `repo`: gợi ý tên (`goi_y`), người dùng sửa được.
  - `ma`: Project đã gọi `/argo/tim`, được chọn sẵn làm Project đích.
  - `app`, `env`, `anh` (mảng đường ảnh): chỉ để hiện ngữ cảnh trong hộp, không gửi đi đâu.
  - Thiếu `ma` thì lấy `jigDuAn()` của shell, rồi tới `JIG_DU_AN`.
- Hộp tự POST. Bên gọi không POST `/du-an/*`.
- Có `ok` thì hộp đã nạp lại các khung khác. Khung gọi **không** bị nạp lại: bên gọi tự `load(true)` rồi tìm lại.
- Gọi lần hai khi hộp đang mở thì trả lại đúng promise đang chờ, không mở hộp thứ hai.
- Không mã xác nhận, không Touch ID (Q1-7). Không ghi Activity mới: cầu đã ghi `DU-AN cap-nhat`.

### Luồng trong hộp (dựng trên `JIG.modal`, `ui/jig.js:244`)
1. Thân hộp gồm: ô tên repo, chọn Project đích, dòng ngữ cảnh («from image … of app …»), nút Find. Chân hộp có Cancel và Add; Add tắt tới khi có kết quả hợp lệ.
2. Danh sách Project đích:
   - Lấy `JIG.ws().du_an` (`ui/jig.js:426-429`), tên qua `shellCall('jigTenDa', ma)`. Workspace rỗng (All projects) thì chỉ có `ma`.
   - Đổi Project đích thì xoá kết quả cũ, phải Find lại, vì `trong`, `env_moi` và `last_scan` gắn với Project.
3. Find: `luot` = 16 ký tự `[a-z0-9]` (`FIND_ID`, `cau/project.py:239`).
   - Gọi `POST /du-an/tim {link: tên, luot, ma}`, header `X-Jig-Project` = Project đích. Đặt header tường minh: `chung.js:14` không đè header đã có.
   - Song song, đọc `GET /du-an/tim/tien-do?luot=` mỗi 1 s và hiện số thật (giây, env đã dò, «searching all product lines» khi `rong`). Không có phần trăm.
   - Đóng hộp, Esc, Cancel hay `pagehide` lúc đang Find thì gửi `POST /du-an/tim/huy {luot}` (`pagehide` dùng `fetch(…, {keepalive:true})`).
4. Kết quả:
   - `nhieu`: hiện danh sách `ung_vien` (đường GitLab) và cờ «more…» khi `con`. Chọn một thì Find lại bằng `link` của ứng viên.
   - `khong-ten` hay lỗi khác: hiện câu của cầu. Hộp vẫn mở để sửa tên.
   - Có `hang`: hiện dòng của repo gồm đường GitLab, mẫu job Jenkins, env, `bang_chung`, «also adds <env_moi> to <Project>» khi có env mới.
   - Add tắt và có câu khi: `jenkins` rỗng («No Jenkins job found for this repo»), `trong` («Already in <Project>»), hay chưa Find xong.
5. Add gửi `POST /du-an/cap-nhat {repos, ma}`, header `X-Jig-Project` = Project đích.
   - `repos` = repo đã chọn ∪ mọi dòng `trong` của lượt. Thêm các dòng `trong` để `_updated` (`cau/project.py:369`) không gỡ repo đã có mà nằm trong lượt quét.
   - Đang ghi thì Cancel tắt (không huỷ được việc ghi).
   - Cầu trả `loi` (FR-134 việc dở, `CHANGED`, FR-39) thì hiện nguyên câu trong hộp và trả `{loi}` khi người dùng đóng hộp.
6. Xong:
   - `JIG.toast('<repo> added to <Project>', 'ok')`.
   - Nạp lại khung khác: tìm khung gọi trong `top.document` bằng `iframe.contentWindow === window` (id `#<k>-khung`). Gọi `top.jigNapLai(ds)`, với `ds` = các khóa `ct, jk, gt, ar, sm, ap` **trừ** khung gọi **và** trừ khung có `jigDangDo()` khác rỗng (`shell.html:491` nạp `buoc=true`, nên không lọc thì mất việc dở). Không nạp Setup (`cd`), như mặc định của `jigNapLai`.
   - Ngoài shell (trang mở lẻ) thì bỏ bước nạp.
   - Resolve `{ok, ma, repo, so}`.

### Tệp:dòng
| Chỗ | Sửa |
|---|---|
| `ui/jig.js:426-430` (sau `ws()`, cuối đối tượng `JIG`) | Thêm `addRepo(o)` cùng các hàm nhỏ cạnh nó (`addRepoFrames()`, mã lượt). Đặt ở **cuối** đối tượng để không chồng khúc với AC-470 (`feat/chi-bao-tac-vu`, các khúc `@@ -131`, `-403`, `-416`, `-491`, `-501`). |
| `ui/jig.js:420-423` (`post`) | Không đổi chữ ký. `addRepo` dùng `W.fetch` riêng để đặt header Project đích. |
| `ui/ui.css` (`@layer ui`, cạnh luật `.modal-body`) | Chỉ khi cần: `.addrepo-row` (lưới hai cột nhãn/giá trị), `.addrepo-cand` (danh sách ứng viên). Không có svg mới; icon trong nút dùng luật `.btn svg` sẵn có (bẫy AC-314/315). |
| `ui/README.md` | Mục `JIG.addRepo` ghi hợp đồng ở trên. |
| `shell.html` | **Không sửa.** AC-510 (Nhóm 2, chưa commit) đang sửa vùng `:472-640`. `jigNapLai` (`:491`) giữ nguyên ở AC-510, nên không xung đột. |

### AC-470 (JIG.task)
- AC-470 đã commit ở `feat/chi-bao-tac-vu`, chưa có trong v2.2.0.
- Nếu AC-470 vào v2.2.0 trước khi làm AC-553: lượt Find khai bằng `JIG.task({nhan: 'Find repo', chan: true})` để `jigDangDo` và chỉ báo tác vụ thấy nó. Hộp mở trước rồi mới khai tác vụ, nên tác vụ không bị coi là bị hộp đè (`muc` ≥ 1, Q-S7).
- Nếu chưa vào: không phụ thuộc. Ghép sau là một dòng.

### Test receipt
- Tệp mới `tests/them_repo.test.cjs`: DOM giả `tests/dom_gia.cjs` theo khuôn `tests/khung_midnight.test.cjs:1-30`, `fetch` giả ghi lại đường, thân và header, `top` giả có ba iframe (`#ar-khung`, `#jk-khung` bận, `#gt-khung`). Tách tệp riêng để không đụng `khung_midnight.test.cjs` mà AC-470 có thể sửa. Mỗi test có `AC-553` trong tên:
  1. Add gửi `repos` = [repo chọn] (+ dòng `trong`), `ma` = Project đích, header `X-Jig-Project` = Project đích.
  2. Danh sách Project đích chỉ gồm `JIG.ws().du_an`.
  3. Add tắt khi `jenkins` rỗng, khi `trong`, khi đang Find.
  4. Cancel, Esc, đóng hộp lúc Find đều gửi `/du-an/tim/huy` với đúng `luot`, rồi resolve `{huy:true}`.
  5. `nhieu`: hiện ứng viên, chọn một thì Find lại với `link` của ứng viên.
  6. Cầu trả `loi` FR-134: câu hiện trong hộp, không toast ok, không nạp khung.
  7. `ok`: `jigNapLai` nhận `['gt']` (không `ar` vì là khung gọi, không `jk` vì bận), toast có tên repo và Project.
  8. Gọi hai lần lúc hộp mở thì chỉ có một `.backdrop`, cùng một promise.
  9. Chữ của cầu (tên, câu lỗi) được escape: tên `<img>` không thành phần tử.

### e2e (chỉ viết, chạy nền trên Mac ở bước LÀM)
- `tests/e2e_them_repo_wk.sh`, CONG mặc định 8553 (chưa có trong `tests/`). Nạp harness `tests/e2e_ws_cau.sh` (`ws_chep`, `ws_mo`), sau `ws_gia` thì ghi đè `$W/gia/jk.py` bằng bản giả riêng (heredoc trong tệp, để nằm trong scope đơn vị). `tim-du-an` giả:
  - `order-api` → một dòng `g/other/order-api`, env SIT và QA.
  - `dup` → `nhieu` với hai ứng viên.
  - `none` → `khong-ten`.
  - link → một dòng.
- Kịch bản WebKit (JS trong heredoc) mở `/#argo`, rồi trong iframe Argo gọi `JIG.addRepo({repo:'order-api', ma:'pay'})`:
  1. Find, rồi Add.
  2. Kiểm `du-an.json`: `pay` có `order-api`, `gitlab_nhom` vẫn `aeh/pay`, có thêm env QA.
  3. Kiểm khung Jenkins được nạp lại, khung Argo thì không (cờ `window.__giu` còn).
  4. Gọi `dup`: chọn ứng viên, Add thành công.
  5. Gọi `none`: câu lỗi, Add tắt.
  6. Lần Find chậm (cờ `co/cham`) rồi Cancel: lượt bị huỷ (`/du-an/tim/tien-do` trả `huy: true`).
- Phủ AC-553 và AC-554. Nút Argo thật là AC-556, nên e2e của Argo gọi lại bộ này hay bộ của nó.

### Phụ thuộc
- AC-554 trước (cần `nhieu`, `ung_vien`, `env_moi`, giữ `gitlab_nhom`).
- AC-556 (argo) chờ AC-553.
- Không cần lõi, Setup hay shell.

### Đơn vị
```toml
[[unit]]
id = "AC-553"
type = "AC"
fr = ["FR-291"]
round_born = 1
chu = "jig-svc-vo"
title = "JIG.addRepo: hộp dùng chung trên JIG.modal — tên repo, Project đích trong workspace, Find qua /du-an/tim có tiến độ và Cancel, chọn khi trùng tên, Add qua /du-an/cap-nhat; xong toast, nạp lại khung khác không bận, trả {ok|huy|loi} cho màn gọi; không mã, không Touch ID"
scope = ["ui/jig.js", "ui/ui.css", "ui/README.md", "tests/them_repo.test.cjs", "tests/e2e_them_repo_wk.sh"]
receipt_cmd = "python3 tools/bien_lai.py AC-553 tests/them_repo.test.cjs"
falsifier = "Add gửi repos khác repo đã chọn (cộng dòng trong) hay header X-Jig-Project khác Project đích; danh sách Project đích có Project ngoài workspace cửa sổ; Add bấm được khi dòng không có job Jenkins, đã trong Project hay Find chưa xong; đóng hộp, Esc hay Cancel lúc Find mà không gửi /du-an/tim/huy; Add xong mà khung gọi hay khung đang bận bị nạp lại, hoặc khung khác không bận không được nạp lại; cầu từ chối (FR-134) mà hộp không hiện câu của cầu; sau Add Project mất repo cũ"
after = ["AC-554"]
needs = ["machine"]
```

### pham-vi.md, chu.toml, stack, prototype
- pham-vi.md: không có dòng mới. Hộp không giữ trạng thái phía cầu.
- chu.toml: `tests/them_repo.test.cjs` và `tests/e2e_them_repo_wk.sh` là tệp mới và sẽ MỒ CÔI. Đề nghị lead thêm vào `tep` của jig-svc-vo cùng `tests/du_an_tim_ten.py`.
- Prototype: hộp mới không có trong prototype Midnight. Đề nghị dòng lệch **M-K12** ở §9 PRD Midnight («JIG.addRepo dựng từ .modal, .field, .input, .callout sẵn có»). Đo 1:1 không mở hộp nên không lệch số đo. Lead chốt số.
- Stack: không đổi (JS module sẵn có, không thư viện mới).

## 3. Cần chủ khác (ngoài PRD, đề nghị lead xếp)
- **jig-svc-jenkins (hay jig-svc-git), đề xuất AC mới, cỡ S.** Q1-9 cho repo nhóm khác vào Project có nhóm. Khi đó `jenkins_cfm.mr_read` (`jenkins_cfm.py:375-378`) chỉ đọc MR của `groups/<gitlab_nhom>`, nên **MR của repo nhóm khác không hiện ở màn Git hay Waiting**. `in_project` (`nguon/gitlab/gl_cmd.py:51-54`) đã nhận repo theo đường, chỉ thiếu nguồn đọc.
  - Sửa: thêm `projects/<repo>/merge_requests` cho mỗi repo có `gitlab` không nằm dưới nhóm.
  - Falsifier: Project `g/pay` có repo `g/other/y` có MR mở mà Git không liệt kê thì sai.
  - Không làm thì sau AC-556 người dùng thêm được repo mà không thấy MR của nó.
- Không cần lõi, Setup hay Argo đổi gì cho AC-553/554. Argo chỉ dùng hợp đồng ở mục 2.
