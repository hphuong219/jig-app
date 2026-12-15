# PRD: Argo tìm app ngoài Project (chỉ đọc)

Ngày 2026-12-11 · jig-lead · trạng thái: đã XÉT (argo, vo, setup, jenkins), Q1-1..Q1-9 đã trả lời, Q1 duyệt 2026-12-11 («duyệt Q1, lập Plan đi»); đang lập Plan.

## 1. Mục tiêu và người dùng
- **Persona 1, kỹ sư DevOps (ops)** và **Persona 2, dev backend** (`personas-jig-2026-11-20.md`). Cả hai cần xem nhanh trạng thái (Sync, Health, revision) của một app Argo thuộc repo không nằm trong Project đang mở. Ví dụ: service phụ thuộc, hay service của nhóm khác.
- Hôm nay màn Argo chỉ đọc app của repo trong Project (`man/argo/cau/argo.py:362`). Ô «Search service or tag…» chỉ lọc dòng đã tải (`man/argo/trang/argo.js:208-210`). Muốn thấy app khác thì phải thêm Project vào Workspace, hoặc mở Argo web.
- **Không phải mục tiêu:** thao tác ghi (Sync, Restart, Hard refresh, xoá) với app ngoài Project. FR-165 giữ nguyên cho thao tác ghi.

## 2. Nguyên tắc
- Chỉ đọc. Không có route ghi mới, không nới chặn ghi nào hiện có.
- Không gọi Argo khi chưa đủ chữ để tìm. Kết quả có trần, có đệm ngắn.
- Không chạm lõi: GET không gõ env, không vào `confirm.TYPE_ALWAYS`.

## 3. Yêu cầu
### FR-290: Tìm app Argo của cụm theo chữ
- Cầu `GET /argo/tim?env=&q=`. Liệt kê app của cụm ứng với `env`, có tên khớp `q` (không phân biệt hoa thường).
- `q` dưới 3 ký tự thì trả rỗng và không gọi Argo.
- Tối đa 50 app. Có cờ `con` khi bị cắt.
- Đệm cả danh sách gọn của cụm 20 s (`runner.memo "argo-tim:<cụm>"`), lọc `q` ở cầu (XÉT argo: `runner.memory` không dọn khoá hết hạn; đệm theo q thì mỗi chữ một lần tải). Lệnh con `app-tim` đọc đủ `GET /api/v1/applications` (`?fields` của Argo 3.4 mất health, revision); giữ tên, namespace, project, sync, health, revision. Khai ở pham-vi.md.
- App đã có trong bảng của Project thì không lặp lại.
- Khớp theo tên app **và** tên ảnh container (`status.summary.images`, phần repo của ảnh, «repo service») — Q1-2 (c). Lệnh con giữ thêm danh sách ảnh của app.
- Cụm của env đang chọn, gồm cả PROD (chỉ đọc; token PROD bền như bảng) — Q1-3 (a).

### FR-291: Khối «Other apps» trên màn Argo
- Gõ vào ô tìm hiện có, từ 3 ký tự: bảng vẫn lọc như cũ, và dưới bảng hiện khối «Other apps» gồm tên app, Sync, Health, revision ngắn và link mở Argo web.
- Có Why? và log (đường đọc, nới FR-165 cho app tìm thấy — Q1-1 b). Không có nút Sync, Restart, Hard refresh, xoá, không ô chọn lô.
- Có nút «Add this repo to Project» (Q1-4): gợi ý tên repo từ đoạn cuối tên ảnh; mở hộp `JIG.addRepo` ngay tại Argo (Q1-7), dò thật job Jenkins, nhóm, env như Setup; người dùng xác nhận tên repo, Project đích, kết quả dò; không mã, không Touch ID.
- Không ghi Activity cho lần tìm (Q1-5).
- Đang tải, rỗng và lỗi đều có câu riêng. Lỗi đăng nhập Argo dùng câu sẵn có của màn.

### FR-292: Giữ FR-165 cho thao tác ghi
- Mọi route ghi của Argo (`/argo/sync/mo`, `/argo/sync`, `/argo/xoa*`, `/argo/lam-moi`, `/argo/ban`) vẫn từ chối app ngoài bảng của Project.
- Đường đọc (vi-sao, log, log/song, tải log — Q1-8, hỏi) nhận app tìm thấy qua cổng đọc riêng (`read_target_doc`, `why(doc=True)`); `read_target`/`why` dùng cho đường ghi (`argo_xoa.open_plan`) giữ nguyên chặn. Cầu biết app hợp lệ nhờ khoá `argo-ngoai` theo Project: chỉ `tim()` nạp, chỉ dòng vừa trả cho trang, sống 10 phút, trần 200. Quyền đọc do Argo RBAC quyết, không token riêng (XÉT argo lần 2).

## 4. AC
| AC | FR | Nội dung | Falsifier |
|---|---|---|---|
| AC-550 | FR-290 | Cầu: lệnh con mới trong `argo_token.py` (giữ ≤5 ảnh mỗi app), hàm tìm ở `man/argo/cau/argo.py`, route GET và SCOPE, đệm 20 s (trần 3 000 app), khớp tên app và đoạn cuối tên ảnh, trần 50, bỏ app đã có trong bảng | Gõ tên app hay tên ảnh thuộc repo ngoài Project mà không ra dòng nào thì sai; `q` dưới 3 ký tự mà vẫn gọi Argo thì sai; trả quá 50 thì sai; hai chữ khác nhau trong 20 s mà gọi Argo lần hai thì sai |
| AC-551 | FR-291 | Trang: khối «Other apps» dưới bảng, gọi `/argo/tim` có debounce; link Argo, Why?, Logs (xem và tải) | Dòng «Other apps» có nút Sync, Restart, Hard refresh, xoá hay ô chọn lô thì sai; gõ 2 ký tự mà trang gọi `/argo/tim` thì sai; kết quả của chữ cũ đè chữ mới (gõ nhanh) thì sai; Workspace nhiều Project mà gọi `/argo/tim` hơn một lần mỗi chữ thì sai; `load()` tự gọi `/argo/tim` thì sai; đổi env mà còn khối của env cũ thì sai; chế độ Compare mà hiện khối thì sai |
| AC-552 | FR-292 | Cổng đọc riêng (`read_target_doc`, `why(doc=True)`, khoá `argo-ngoai`): app tìm thấy đọc được ở vi-sao, log, log/song, log/tai, hoi; vẫn bị từ chối ở sync/mo, sync, lam-moi, xoa/mo, xoa, ban, links; ánh xạ `argo-tv` (N2 AC-511) không nhận app tìm thấy | POST `/argo/sync/mo`, `/argo/lam-moi` hay `/argo/xoa/mo` với app đó trả ok thì sai; vi-sao hay log/tai của app tìm thấy bị từ chối thì sai; app chưa từng qua `/argo/tim` mà đọc được thì sai |
| AC-553 | FR-291 | Khung (jig-svc-vo): hộp dùng chung `JIG.addRepo` trên `JIG.modal` — tên repo, Project đích, kết quả dò (đường GitLab, mẫu job, env), chọn khi trùng tên; Add gọi `POST /du-an/cap-nhat {repos:[repo], ma}`; tiến độ, Cancel; xong `jigNapLai` khung khác | Xem `xet/jig-svc-vo.md` |
| AC-554 | FR-291 | Khung: `POST /du-an/tim` (`searched`) nhận tên repo trần, chuyển `nhieu`/`khong-ten`/`ung_vien` ra; `/du-an/cap-nhat` thêm repo nhóm GitLab khác mà giữ `gitlab_nhom` của Project (Q1-9; hôm nay `cau/project.py:371` ghi đè) | Thêm repo nhóm khác mà `gitlab_nhom` đổi thì sai; các falsifier khác xem `xet/jig-svc-vo.md` |
| AC-555 | FR-291 | Jenkins (jig-svc-jenkins): `tim-du-an <link|tên>` nhận tên trần (`REPO_NAME`, không `..`), tra GitLab `projects?search=` tối đa 3×100, bỏ repo archive, so `path` không phân biệt hoa thường; 1 → như link; ≥2 → `nhieu` + `ung_vien` ≤10; 0 → `khong-ten`; 401/403 `token`, mất mạng `mang`; test `man/jenkins/tests/tim_ten.py`. Cỡ S | Xem `xet/jig-svc-jenkins.md` (8 falsifier) |
| AC-556 | FR-291 | Argo: nút «Add this repo to Project» trên dòng «Other apps», gợi ý repo từ đoạn cuối tên ảnh (`goi_y`, `vao_bang`), gọi `JIG.addRepo`, xong `load(true)` rồi tìm lại; app vẫn không vào bảng thì nói lý do | Xem `xet/jig-svc-argo.md` (gộp AC-553/554 đề xuất của argo) |

Cỡ dự kiến: L (Q1-1 b, Q1-4), ba chủ (argo, vo, jenkins); Setup không bị chạm (xet/jig-svc-setup.md). Không đổi stack, không chạm lõi. Thứ tự đề xuất: N2 AC-511/513/514 và AC-381 trước; rồi AC-550 → 552 → 551; AC-555 → 554 → 553 → 556.

## 5. Màn bị chạm
- Argo (jig-svc-argo): `argo_token.py`, `man/argo/cau/argo.py`, `man/argo/cau/__init__.py`, `man/argo/trang/argo.js` (và `argo.css`), `man/argo/tests/`.
- Lead: `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (route GET mới, đệm cấp module).
- Q1-4: Khung/Project (jig-svc-vo: `du_an.py`, `cau/project.py`, POST /du-an/…) và có thể Setup (jig-svc-setup: form workspace) cho nút «Add this repo to Project». Cỡ lên L, nhiều chủ.

## 6. Câu hỏi mở (Q1)
1. Nới FR-165 cho phần đọc tới đâu: chỉ danh sách và link, hay cho cả Why? và log của app ngoài Project?
2. Tìm theo tên app, theo repo nguồn, hay cả hai?
3. Tìm trong cụm của env đang chọn, hay mọi env của Workspace? Ở cụm PROD có được tìm không?
4. Có cần nút «Thêm repo này vào Project» không, hay để ngoài phạm vi?
5. Có ghi Activity cho lần tìm không? Chủ màn đề nghị không, vì chỉ đọc.
6. Khối «Other apps» là giao diện mới: có cần prototype trước Plan không?

## 7. Rủi ro
- Đo 1:1: trạng thái `rong` (`man/argo/tests/trang_thai.cjs:193`) đã gõ sẵn chữ dài, khối mới sẽ hiện và lệch đo → cần dòng miễn trừ M-A13 ở §9 PRD Midnight và regex trong `tests/proto/mien_tru.json` (scope AC-551).
- Thứ tự: làm sau N2 AC-511 (`find_app`, `table`), AC-512 (khối lệnh con, route), AC-513 (`load()`), và sau AC-381 (PROD, cũng sửa `find_app`).
- Nhóm 2 tăng tốc (P1, P3–P6, P8) cũng sửa `man/argo/cau/argo.py` và `argo.js`. Khớp thứ tự commit với phiên đó.
- `app list` cả cụm có thể chậm. Cần đo, và quyết dùng `--selector`/`-o name` hay lọc phía cầu.

## 8. Q1 — câu trả lời của Authority
- Q1-1 (2026-12-11): «b» — danh sách + link, thêm Why? và log cho app ngoài Project (nới FR-165 cho đường đọc why, log, hỏi; đường ghi vẫn chặn). Cỡ lên L.
- Q1-2 (2026-12-11): «(c)» — tìm theo tên app và tên ảnh container (summary.images), nghĩa «repo service».
- Q1-3 (2026-12-11): theo đề xuất — (a) env đang chọn, có PROD, chỉ đọc.
- Q1-4 (2026-12-11): «có nút» — «Add this repo to Project». Chủ Argo cảnh báo: sửa Project là việc của jig-svc-vo/setup, cỡ L; từ tên ảnh suy repo dễ hơn từ tên app. XÉT lại với vo, setup; cần chốt cách suy repo hay luồng xác nhận thì hỏi Authority một câu.
- Q1-5 (2026-12-11): theo đề xuất — không ghi Activity.
- Q1-6 (2026-12-11): theo đề xuất — (a) dòng miễn trừ M-A13 ở §9 PRD Midnight + regex `tests/proto/mien_tru.json`, không làm prototype.
- Q1-7 (2026-12-11): «mở hộp ngay tại Argo như đề xuất» — hộp `JIG.addRepo` tại màn Argo, không mã, không Touch ID; không đưa sang Setup › Workspaces.
- Q1-8 (2026-12-11): «vẫn đc quyền down» — Download log được cho app tìm thấy; đi qua cổng đọc riêng (`why(doc=True)` cho `argo_log` tải), không nới `why`/`read_target` của đường ghi (trái đề nghị chặn của chủ Argo).
- Nguồn Q1-2..Q1-6: Authority, nguyên văn «Q1-2 chọn (c), Q1-4 có nút. còn lại làm như đề xuất», chuyển qua phiên «Tải code jig-app về».
- Q1-9 (2026-12-11): «có, cho thêm repo nhóm khác, giữ nhóm Project».
- Lead quyết (2026-12-11, chi tiết kỹ thuật): AC-555 lệch khỏi `glproj` hai chỗ — bỏ repo đã archive, so `path` không phân biệt hoa thường (tên ảnh Docker luôn thường).
- 2026-12-11 Q1 duyệt: «duyệt Q1, lập Plan đi».
