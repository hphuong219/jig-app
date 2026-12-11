# XÉT prod-theo-nguon.md (D-80, FR-242..246): jig-svc-setup, 2026-12-11

Cây: jig-app @00a0a44 (feat/bo-phien-prod-2026-12-08). AC-465 (f9f79f9) chỉ có trên origin/v2.2.0, CHƯA có ở nhánh này.

## 1. AC chạm Setup
- AC-410 (FR-242): cau/prod_access.py, của tôi.
- AC-417 (FR-245): man/setup/trang/setup.js wsForm, của tôi.
- PRD bỏ sót ba chỗ ở Setup vẫn đọc «Project có PROD». Khi vo bỏ PROD khỏi env của Project (AC-411/418), ba chỗ này sai theo D-80. Đề xuất gom thành **AC-419** (mục 4).

## 2. AC-410: prod_access «đã cấu hình» theo nguồn
Hiện tại:
- `cau/prod_access.py:56-65` `dung(ws, nguon)` coi nguồn là áp dụng khi Project của ws khai PROD, hoặc env_profile[ws].PROD đã gán, hoặc (với jenkins/argo) PREPROD dùng cụm PROD. Luật này một nguồn chung cho cả bốn nguồn, không theo URL.
- `:127` `_mot` lấy `dung` làm cổng `khong_dung`.
- `dung` còn được gọi ở `cau/connections.py:106` (vo, chip «PROD n/m ready») và `nguon/aws/prod.py:77` (secret).
- Có cấu hình mà không có PROD trong env thì không có dòng nào: Jenkins PROD có URL, Project không PROD thì dòng thành khong_dung.

Đề xuất:
- Thêm `cau_hinh(ws, nguon) -> bool` và `cau_hinh_ds(ws) -> {jenkins, argo, aws, keycloak: bool}`. Hai hàm chỉ đọc tệp/biến, không tiến trình con, không mạng, không chạm bộ đệm hay luồng.
  - jenkins: `bool(to_chuc.cluster_url("jenkins", "prod"))`.
  - argo: `bool(to_chuc.cluster_url("argo", "prod"))`. Cả hai là URL toàn máy, không theo ws.
  - aws: `env_profile.read()[ws].PROD` HOẶC tệp env PROD đã lưu (Files on Mac). Tệp nằm ở man/secret/cau/sm.py `secret_files("prod")`. cau/ không được nạp man/, nên chủ Secrets cấp hàm qua đăng ký: `register(nguon, fn, nen, quen, co=None)`, trong đó `co(ws)->bool` thuộc chủ nguồn. Đặt hàm ở nguon/aws (không nạp man/), quét theo các Project của ws, không theo Project đang mở (bẫy: `config` là Project hiện tại).
  - keycloak: `co` do chủ API đăng ký. Chưa đăng ký thì False (xem Q-1).
- `dung` = `cau_hinh`, giữ tên để không phải sửa connections.py và nguon/aws/prod.py.
- Bỏ điều kiện env Project/PREPROD trong dung. PREPROD dùng cụm PROD mà không có URL PROD thì vẫn khong_dung; cluster_state đã báo «Not set».
- ly_do của khong_dung theo nguồn: «No Jenkins PROD address. Set it in Setup › General.», …
- `view()` thêm khoá `co` (dict trên). Màn chỉ cần biết tab dùng `cau_hinh_ds`, KHÔNG gọi `view()`, vì view() mở phép kiểm nền (gọi mạng). Nếu gọi view() thì vi phạm FR-246 «không cấu hình: không gọi nguồn PROD»: tuy khong_dung không gọi mạng, có cấu hình thì vẫn bị kiểm mỗi lần mở màn.
- Route: thêm `co` vào GET /setup/prod. Cần một GET rẻ cho thanh env của mọi màn, đề xuất `GET /prod/co`, nhưng chỗ đặt route là việc của vo (AC-411). Route mới làm đỏ AC-202 (MAC_GET ở tests/pham_vi.py:457) nên lead phải thêm dòng.

Falsifier (thêm vào PRD):
- F1: giả subprocess/urllib/socket ném lỗi khi gọi; `cau_hinh_ds(ws)` vẫn trả đúng. Nếu chạy tiến trình con hay mở socket thì sai.
- F2: xoá `general.ep.jenkins.prod` (to_chuc.save); ngay sau đó `cau_hinh(ws, "jenkins")` phải False và `view()` dòng jenkins khong_dung. Còn True thì sai (không được đệm).
- F3: Project không PROD, URL Argo PROD có: dòng argo khác khong_dung. Ngược lại, Project cũ `"prod": true`, không URL: dòng argo khong_dung.
- F4: ws không profile PROD, có tệp `aws_secrets_prod*.json` của Project trong ws: aws `co` True. Tệp nằm trong repo code: False. Tệp của Project ngoài ws: False.
- F5: `cau_hinh_ds` không làm tăng `_dang` hay `_cache` (không mở lượt kiểm).
Cỡ: **M**. Gồm prod_access, chữ ký register (`co=`), man/setup/tests/prod_access.py, khối AC-364 của setup_cau.py.
Chủ khác:
- Secrets: hàm `co` aws + `register(..., co=)` ở man/secret/cau/__init__.py:14.
- API: `co` keycloak.
- vo: route GET nhẹ; connections.py không phải đổi nếu giữ tên `dung`.
Không chạm lõi, không cần thêm stack. Làm TRƯỚC AC-411..416, vì các AC đó đọc cờ này.

## 3. AC-417: bỏ ô tick PROD ở form Workspace và All projects
Hiện tại (nhánh này):
- `man/setup/trang/setup.js:948` biến `prod`.
- `:958` hasP/prodOn.
- `:959` envs() chỉ thêm PROD khi prodOn.
- `:990-991` ô `data-ws-prod`, chip PROD ở All projects, câu «This project has PROD jobs: tick PROD to use them.» (seen).
- `:994` onchange.
- `:1043` wantProd/hadProd.
- `:1054-1056` POST /du-an/prod (AC-461).
- `:1060` bỏ tick thì xoá profile PROD.
- `:1083` prodSent → reloadTools.

AC-465 (origin/v2.2.0 f9f79f9) thêm: pp/ownP/lone/tickOf/flips, ô `data-proj-prod` ở projRow, khối `else` POST /du-an/prod theo nhóm, `.st-wsf-prod` ở setup.css, 5 ca test, dòng kiem-ke/setup.md mục G.

Đề xuất:
- Bỏ hết những thứ trên. Hàng «AWS profile per environment» LUÔN có PROD, kể cả All projects, và ô chọn liệt kê mọi profile (giữ AC-334, awsGuess không đoán).
- Muốn tắt PROD của AWS thì chọn «—». Save gửi `workspaces.<id>.PROD = ""`, thay cho dòng :1060.
- Environments chỉ còn chip env của Project.
- Câu «tick PROD» bỏ hoặc đổi: «This project has PROD jobs. Set the Jenkins PROD address in General.». Hỏi Authority.
- Thay `prodSent`: khi profile PROD đổi (đặt hoặc xoá) thì reloadTools(TOOL_FRAMES), vì tab PROD của Secrets đi theo profile.
- Hộp Profiles (`:73` mapEnvs, `:776`) cũng luôn có hàng PROD.

Falsifier:
- G1: mở New, Edit, All projects; có `[data-ws-prod]` hay `[data-proj-prod]` thì sai.
- G2: Save mọi kiểu (không chạm gì, chọn profile PROD, xoá profile PROD) mà có POST /du-an/prod thì sai.
- G3: form không có `[data-aws="PROD"]` khi Project không khai PROD thì sai (mất đường gán profile → Secrets không bao giờ có PROD nếu chưa có tệp).
- G4: chọn «—» ở PROD rồi Save mà không gửi `workspaces.<id>.PROD: ""` thì sai. Đổi profile PROD mà Secrets không nạp lại thì sai.
- G5: `rg -n "du-an/prod" man/setup/trang` còn kết quả thì sai.
Cỡ: **S–M**. setup.js, setup.css, setup_midnight.test.cjs: sửa các ca M-ST15 :600-:616, AC-334 :700-:735, AC-461 :738-:768, cùng 5 ca AC-465 sau khi gộp v2.2.0.
Thứ tự:
- Phải gộp origin/v2.2.0 (có f9f79f9) vào nhánh TRƯỚC khi làm. Nếu không, gộp sau sẽ đem ô `data-proj-prod` về.
- Nên vào cùng đợt với AC-418 của vo. Setup bỏ ô trước mà du_an còn đọc `"prod"` thì Project đã bật PROD không còn chỗ tắt.
Proto: các ca M-ST15 tả form có ô PROD. Bỏ ô này là lệch prototype, nên cần dòng miễn trừ M-ST mới (lead thêm ở §9 Midnight/mien_tru.json) hoặc Authority gật; cập nhật kiem-ke/setup.md mục G.
Không chạm lõi, không cần thêm stack.

## 4. Đề xuất AC-419 (Setup, FR-243/246): Connections và General theo URL, không theo Project PROD
Sau AC-411/418, `W.envs` (setup.js:64-67, env của Project) không còn PROD. Khi đó:
- `setup.js:72` hasProd chỉ còn bằng profile PROD.
- `:396` `off = k==='prod' && !hasProd()` làm phần PROD của thẻ Jenkins/Argo mờ «Not used in <ws>». Có URL Jenkins PROD mà không có profile AWS PROD thì thẻ vẫn mờ, trái D-80.
- `:226` units counted của prod theo hasProd: thẻ «x/y connected» không đếm Jenkins/Argo PROD.
- `:270-272` prEnvs/epChips «PROD address is used by» không còn chip PROD.
- `:667` «No PROD env in <ws>» là câu sai.

Đề xuất:
- off của phần PROD = không có URL (nhánh `!url` đã có), và bỏ hasProd ở :396.
- counted = có URL.
- prEnvs luôn có PROD, cộng PREPROD nếu PREPROD uses PROD.
- hasProd chỉ dùng cho AWS.
- Câu hộp rỗng: «No PROD source is set up. Add a Jenkins or Argo PROD address in General, or an AWS PROD profile in Workspaces.»

Falsifier:
- H1: Project không PROD, không profile PROD, có URL Jenkins PROD: phần PROD của thẻ Jenkins có `.off`, hay ô token PROD bị tắt, thì sai.
- H2: không URL nào, không profile: hộp PROD access không có `data-pa-none` thì sai.
- H3: epChips không có chip PROD thì sai.
Cỡ: **S**. Chỉ setup.js và test. Phụ thuộc AC-410 (ds khong_dung theo cấu hình), làm cùng đợt AC-411.

## 5. Cần chủ khác
- jig-svc-secret:
  - hàm `co(ws)` ở nguon/aws: profile PROD hoặc tệp env PROD đã lưu của các Project trong ws, không mạng;
  - `register("aws", …, co=…)`;
  - `_has_prod` (man/secret/cau/midnight.py:40) đổi sang cùng hàm, để Secrets và prod_access một luật.
- jig-svc-api: `co` của keycloak (Q-1).
- jig-svc-vo:
  - AC-418 phải bỏ cả `"PROD"` đã ghi vào `envs` của Project không dựng sẵn. set_prod sửa thẳng envs ở du_an.py:329-331, chứ không chỉ khoá `"prod"` của ClassForMe (du_an.py:260, :287). Falsifier: du-an.json có Project thường `envs:[…,"PROD"]` mà thanh env còn PROD ở màn không nguồn thì sai.
  - Route GET nhẹ cho cờ `co`.
  - cau/project.py:409 prod_set bỏ cùng route.
- lead: thêm dòng pham_vi (route mới, tên module mới) và miễn trừ proto M-ST15.

## 6. Câu hỏi cho Authority
- Q-1: Keycloak (API) trong hộp PROD access và chip «PROD n/m ready». API luôn có tab PROD (AC-415). Nếu keycloak luôn «đã cấu hình» thì mọi máy, kể cả máy không dùng PROD, thấy «PROD 0/1 ready · 1 not checked». Đề xuất: keycloak chỉ tính khi API có cấu hình Keycloak PROD (chủ API định nghĩa); tab API vẫn luôn hiện.
- Q-2: AWS có tệp PROD mà chưa có profile: hộp PROD access hiện dòng AWS «No AWS profile is set for PROD» (tính chưa sẵn sàng), hay ẩn? Đề xuất: hiện, vì có cấu hình thì người dùng cần biết vì sao Fetch/Push khoá.
- Q-3: câu «This project has PROD jobs…» sau khi bỏ ô tick: bỏ hẳn hay đổi thành nhắc đặt URL Jenkins PROD ở General?
