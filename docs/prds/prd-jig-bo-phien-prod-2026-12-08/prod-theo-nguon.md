# Phần thêm: tab PROD theo cấu hình từng nguồn (2026-12-11)

Nguồn yêu cầu: prompts-jig/prompt-jig-lead-prod-theo-nguon.md (Authority gật qua phiên «Tải code jig-app về»). XÉT sẵn: prompts-jig/xet-prod-theo-nguon/ (setup, secret, vo).
Dải số: AC-410..429, D-80..89, FR-242..249 (dải AC PROD chỉ còn AC-398, AC-399).

Lời Authority (nguyên văn, theo thứ tự):
- «tôi có request luôn hiện tab prod sao giờ có màn nào view được»
- «ở màn này tại soa vẫn không có môi trường prod?» (màn Secrets, profile aeh-nonprod)
- «ví dụ nếu không có link thì không hiện ở argo và jenkins. nhưng nếu aws có file được lưu thì vẫn được chỉnh sửa chỉ là không push không fetch được nếu không có token»
- «oke, gửi cho jig-lead làm luôn»

## Q1 — câu trả lời của Authority
- Q1-P1 (2026-12-11): «Waiting theo Jenkins hoặc Argo, API luôn hiện» — Waiting on me có tab PROD khi có URL Jenkins PROD hoặc URL Argo PROD; API luôn hiện tab PROD.
- Q1-P2 (2026-12-11): «chấp nhận lệch, màn nào theo nguồn màn đó» — mỗi màn hiện tab PROD theo nguồn của riêng nó; các màn được lệch nhau.
- Q1-P3 (2026-12-11): «(a) tệp đã lưu trên Mac, không có thì ẩn» — Secrets hiện tab PROD khi có profile PROD hoặc có tệp env PROD đã lưu trên Mac từ màn Secrets (Files on Mac); không có cả hai thì ẩn tab PROD. Tệp trong repo code không tính.
- Q1-P4 (2026-12-11): «đúng, tab vẫn hiện, nút ghi khoá» — có URL mà token sai/hết hạn: tab PROD hiện, nút ghi khoá theo prodGate (AC-369), kèm lý do và Open Setup.
- Q1-P5 (2026-12-11): «(a) bỏ hẳn, chỉ còn nguồn quyết định» — bỏ cờ PROD của Project (du-an.json prod, ô tick PROD ở form workspace, POST /du-an/prod, AC-461); việc «ô tick PROD ở All projects» huỷ.
- Q1-P6 (2026-12-11): «đồng ý D-80, viết PRD rồi gọi XÉT».

## D-80 (thay D-17, D-29, FR-219)
Tab PROD của mỗi màn đi theo cấu hình nguồn của chính màn đó; các màn được lệch nhau.
- Jenkins: có URL Jenkins PROD. Argo: có URL Argo PROD. Waiting on me: có URL Jenkins PROD hoặc URL Argo PROD.
- Secrets: có profile PROD hoặc có tệp env PROD đã lưu trên Mac (Files on Mac); thiếu token thì vẫn xem và sửa tệp, chỉ khoá Fetch/Push. Không có cả hai thì ẩn.
- API: luôn hiện.
- Có URL mà token sai/hết hạn: tab vẫn hiện, nút ghi khoá theo `prodGate` (AC-369) kèm lý do và Open Setup.
- Bỏ cờ PROD của Project: `"prod"` trong du-an.json, `POST /du-an/prod`, ô tick PROD ở form Workspace (AC-334 hàng PROD giữ cho profile; AC-461 và AC-465 — ô PROD ở All projects — gỡ).
- Dựng trên `prod_access` (C-PROD-1), không dựng cơ chế thứ hai. Mở màn không tự chọn PROD (D-71 giữ).

## FR
- **FR-242** Cầu cho biết mỗi nguồn PROD đã được cấu hình chưa (URL/profile/tệp), tách khỏi trạng thái sẵn sàng (token): `prod_access` thêm phép «đã cấu hình» theo nguồn (`jenkins`, `argo`, `aws`), không gọi mạng.
- **FR-243** Thanh env của từng màn: env của Project không còn PROD; mỗi màn thêm PROD cuối danh sách theo D-80 (Jenkins, Argo, Waiting, Secrets theo nguồn; API luôn).
- **FR-244** Secrets: PROD hiện khi có profile PROD hoặc tệp env PROD đã lưu trên Mac; xem/sửa tệp được khi thiếu token; Fetch/Push PROD khoá theo `prodGate` (AC-382).
- **FR-245** Bỏ cờ PROD của Project: du-an.json `prod` bị bỏ qua (đọc cũ không lỗi), không còn `POST /du-an/prod`, form Workspace và All projects không còn ô tick PROD.
- **FR-246** Có cấu hình mà token hỏng: tab hiện, nút ghi khoá kèm lý do (giữ AC-369/373/379/382); không cấu hình: không có tab, không gọi nguồn PROD.

## AC (sau XÉT PRD 7 chủ, 2026-12-11 — xet/prod-theo-nguon-*.md)
Lead chốt kỹ thuật: env của Project (`Project.envs`/`JIG_ENVS`) không còn PROD; mỗi màn có danh sách env riêng = env thấp của Project + PROD nếu nguồn của màn đã cấu hình, dựng bằng một hàm chung ở du_an (cầu) và `JIG.withProd(envs, co)` (trang). Cờ «đã cấu hình» tới trang qua hàng C-PROD-1 (`co`) mà `prodGate` đã đọc — không chạm `cau/routes.py`. Cầu kiểm env ghi bằng danh sách của màn, không bằng `ENV_ORDER` của Project.

| AC | Chủ | FR | Cỡ | Sau | Nội dung | Falsifier chính (đủ ở xet/) |
|---|---|---|---|---|---|---|
| AC-410 | jig-svc-setup | FR-242 | M | — | `prod_access.cau_hinh(ws, nguon)`/`cau_hinh_ds(ws)` + trường `co` ở `GET /setup/prod`; jenkins/argo = `to_chuc.cluster_url(..,"prod")`; aws, keycloak qua `register(co=)` do secret/api cấp; `dung()` tính theo `co`, không theo Project PROD | gọi subprocess/socket thì sai; xoá URL mà `co` còn True thì sai; chỉ có tệp PROD mà `dung(aws)` trả `khong_dung` (Push bật) thì sai |
| AC-411 | jig-svc-vo | FR-243 | M | 410 | `du_an`: env Project bỏ PROD, `read()` bỏ khoá `prod` và lọc `"PROD"` cũ trong envs; hàm chung `envs_man(co)`; trang `JIG.withProd`, `envTabs` `setProd`; không tự chọn PROD | du-an.json `"prod": true` mà màn không nguồn có PROD thì sai; mở màn tự chọn PROD thì sai |
| AC-412 | jig-svc-jenkins | FR-243, 246 | M | 411 | Jenkins (thanh env, Status, Compare, Trigger, tag, cầu `build_plan`, `bang`, `waiting_read.approval_envs`) theo `jenkins.envs()`; `cau_hinh=client.prod_configured` | không URL mà có `[data-env="PROD"]` hay gọi `kiem san_sang` thì sai; có URL mà `/jenkins/hang?env=PROD` từ chối thì sai; token 401 mà `[data-trigger]` bật thì sai |
| AC-413 | jig-svc-argo | FR-243, 246 | M | 411 | Argo (`table`, `quyen`, `argo_list`, `find_app`) theo `argo.envs()`; `cum.prod_ready` bỏ `khong_dung` khi có URL; PREPROD trên cụm PROD giữ | không URL mà có tab hay gọi Argo PROD thì sai; có URL, Project không cờ mà Sync PROD «not in the Argo list» thì sai |
| AC-414 | jig-svc-cho | FR-243 | S | 412, 413, AC-376..378 | Waiting: PROD khi Jenkins hoặc Argo PROD đã cấu hình; chỉ Argo thì tab có kèm «Jenkins PROD: Not set» | chỉ Argo PROD mà không có tab thì sai; không nguồn mà có tab thì sai |
| AC-415 | jig-svc-api | FR-243 | M | 411, AC-362/387/388 | API `api.envs()` luôn có PROD thay mọi `ENV_ORDER`; giữ `bien.PROD`/`realm.PROD`; `co` của keycloak | Project không cờ mà thiếu tab PROD thì sai; Save Settings làm mất `realm.PROD` thì sai |
| AC-416 | jig-svc-secret | FR-244 | S–M | 410 | Secrets: PROD khi profile PROD hoặc tệp `resources/<sm_tag>/prod/aws_secrets_*.json`; cấp `nguon/aws/prod.cau_hinh`; không locate/đoán tên cho PROD; thẻ Push PROD dùng prodNote | có tệp, không profile mà không có tab thì sai; không token mà Push bật thì sai |
| AC-417 | jig-svc-setup | FR-245 | S–M | 411, gộp v2.2.0 (AC-465) | bỏ ô tick PROD (Workspace, All projects; gỡ AC-461, AC-465), không POST `/du-an/prod`; hàng profile PROD luôn có; miễn trừ M-ST15 | còn ô tick hay Save gửi `/du-an/prod` thì sai |
| AC-418 | jig-svc-vo | FR-245 | S | 415, 417 | gỡ `du_an.set_prod`, `project.prod_set`; test `tim_du_an.py:141-147` cùng commit | `"prod"` cũ làm hỏng đọc thì sai; sau lần ghi còn khoá `prod` thì sai |
| AC-419 | jig-svc-setup | FR-243 | S | 410, 411 | Setup còn đọc «Project có PROD»: `setup.js` `hasProd`:72, `counted`:226, thẻ Jenkins/Argo PROD :396, `prEnvs`:270, câu :667 | có URL Argo PROD mà phần PROD của thẻ mờ thì sai |
| AC-420 | jig-svc-loi | FR-245 | S | 417 (trước 418, plan loi) | gỡ route `/du-an/prod` ở `cau/core.py:77` và SCOPE :88 | POST `/du-an/prod` còn ra 200 thì sai |

Thứ tự (đường găng): AC-410 → AC-411 → {412, 413, 415, 416, 419} → 414; 417 → 420 → 418 (lead đồng ý đề nghị của loi: Setup còn gọi route ở setup.js:1056). AC-414 chờ thêm AC-376..378; AC-415 chờ AC-362/387/388. Argo-tim AC-550/552 và N2 AC-513/514 dùng `argo.envs()` khi làm sau AC-413.
Cần lead: dòng pham-vi cho phép kiểm `co` nếu có; miễn trừ M-ST15.

## Q1-gate: DUYỆT 2026-12-11 («duyệt Q1, lập Plan đi») — kể cả các mặc định dưới
- **Q1-P7 (2026-12-11): «(a) tính cả devops.env»** — «có URL» = biến môi trường, Setup hoặc devops.env (kể cả mẫu skill điền sẵn). Câu hỏi: Skill tự tạo devops.env từ mẫu đã điền sẵn URL Jenkins/Argo PROD (`bo-skill/jenkins/scripts/jenkins.py:158,178-186`) → máy đã chạy skill sẽ gần như luôn có tab PROD. (jenkins Q1, argo Q-A1)
- Mặc định lead đề xuất (Authority duyệt cùng Q1-gate):
  - Keycloak tính «đã cấu hình» khi có `kc.server` + `realm.PROD` (không luôn luôn). (setup Q-1, api Q-415-1)
  - Nhớ PROD theo cửa sổ (sessionStorage) được; nhớ lâu dài không bao giờ PROD — D-71 giữ. Waiting/API giữ PROD đã chọn trong cùng cửa sổ. (cho Q-414-2, api Q-415-2)
  - Waiting chỉ có Argo PROD: tab PROD có, phần Jenkins báo Not set. (cho Q-414-1)
  - Jenkins: có URL thì Project không có job PROD vẫn hiện tab (bảng rỗng). PREPROD trên cụm PROD chưa URL: giữ Not set. (jenkins Q2, Q3; argo Q-A3) Argo bỏ `khong_dung` khi có URL. (argo Q-A2)
  - Secrets: bản `.backup-`/`.fetch-`/`.tay-` cũng tính là tệp đã lưu; profile ở bảng All projects tính; bỏ locate/đoán tên PROD; tab Secrets theo Project đang mở, Connections theo cả workspace (lệch chấp nhận). (Q-S1..S4)
  - Setup: có tệp PROD mà chưa profile thì hộp PROD access hiện dòng AWS «thiếu profile»; câu «tick PROD to use them» bỏ hẳn. (setup Q-2, Q-3)
  - Project cũ chỉ có env PROD: giữ Project, env thấp rỗng. Hộp Add host của SSH luôn có PROD. Tab PROD hiện muộn (sau khi đọc C-PROD-1) chấp nhận, không thêm dòng lõi. (vo Q2..Q4)
  - API Import Postman environment cho chọn đích PROD. (api Q-415-3)

## Màn bị chạm
setup (prod_access, form), vo (du_an.py, cau/project.py, cau/routes.py, ui/jig.js), jenkins, argo, cho, api, secret. Lõi: `cau/core.py:77` route /du-an/prod (AC-420, jig-svc-loi).
- Lead (2026-12-11): Q-414-4 (Waiting chỉ có env PROD, chưa nhớ) — không chọn tab, «Pick an environment»; theo D-71 đã duyệt, không hỏi lại. cho.js:126-131 đang nhớ PROD lâu dài (localStorage) → sửa trong AC-414.
- Lead (2026-12-11, sau plan setup): (1) ca `man/argo/tests/argo_prod.py:168` (AC-379 «không cụm prod thì khong_dung») đỏ đúng theo D-80 → mở **AC-421 (jig-svc-argo, S)** sửa ca đó, giao cùng đợt và commit chung với AC-410 («AC-410, AC-421: …»). (2) `man/setup/tests/tim_du_an.py:141-147` do Setup xoá trong AC-417 (theo plan vo; đổi so với ghi trước). (3) AC-417 dùng miễn trừ mới **M-ST18** (trống ở HEAD và v2.2.0); lead thêm dòng §9 PRD Midnight khi giao AC-417 (sau khi gộp v2.2.0). (4) Hợp đồng chốt: `register(nguon, fn, nen=True, quen=None, co=None)`, `cau_hinh(ws, nguon)`, hàng C-PROD-1 có `co` (không vào KHOA, không đệm); hàm chung cầu `du_an.envs_man(co)`.
- Q2 (2026-12-11): «duyệt Q2, làm AC-410 và AC-421 đi» — Plan 15 AC + Stack không đổi DUYỆT.
