# XÉT — prod-theo-nguon (D-80, FR-244, AC-416) — jig-svc-secret — 2026-12-11
Mã đọc: nhánh feat/bo-phien-prod-2026-12-08 (00a0a44, đã có AC-382; AC-383..386 CHƯA làm).

## 1. «Tệp env PROD đã lưu trên Mac» là tệp nào
- Thư mục: `config.ROOT / "resources" / du_an.tag() / "prod"`; ROOT = `~/Library/Application Support/Jig/devops` (jig_cfg.py:24, :44), tag = `sm_tag` của Project đang dùng (du_an.py:452-454).
  Env «prod» luôn có trong `SM_ENV` dù Project không khai PROD (du_an.py:91), nên Fetch PROD/Files on Mac luôn dùng thư mục này.
- Tệp: `aws_secrets_*.json` trong thư mục đó, bỏ `*.moi.json` đang ghi dở = đúng danh sách tab Files on Mac liệt kê cho PROD (`sm.secret_files("prod")`, man/secret/cau/sm.py:77-86; `sm_file` sm.py:95-98; `/sm/tep2` midnight.files).
  Gồm `aws_secrets_prod.json` (tệp làm việc), `.fetch-*`, `.backup-*`, `.tay-*` (bản dựng tay, man/secret/cau/tep_tay.py). Dấu `.aws_secrets_prod.jig` bắt đầu bằng chấm nên không khớp.
- Nhận biết PROD: theo THƯ MỤC env `prod/`, không theo nội dung. Tệp trong repo code không nằm ở đây nên tự nhiên không tính (Q1-P3).
- Theo Project (tag), không theo workspace: Secrets xét Project đang dùng; `prod_access.dung(ws)` xét mọi Project của workspace (cau/prod_access.py:62) → phép «đã cấu hình» của aws nên nhìn mọi tag của workspace.

## 2. Hiện trạng liên quan
- Thanh env của MỌI tab Secrets = `ENVS` = `k.envs` của GET /sm/profile = `midnight.project_envs()` (man/secret/cau/midnight.py:36-37, :167; sm.js:68).
  Dùng ở: bộ lọc env (sm.js:122), Compare envs (:433), Matrix cột (`mxEnvs` :536, :540, :558), Fill (:700, :712), Push (:1089-1091), `hasProd()` → readProd (:30, :91, :254).
- `_has_prod()` (midnight.py:40-43) = Project khai PROD (`p["envs"]`, nay đến từ du-an.json `"prod"`, du_an.py:260, :287) HOẶC `setup_map()["PROD"]` (rơi về bảng '' của All projects, midnight.py:59-64).
- `prod_access.dung(ws,"aws")` (cau/prod_access.py:56-66) = Project của ws khai PROD HOẶC aws-env.json có khoá ws ĐÚNG có PROD (không rơi về '') → lệch với setup_map; `nguon/aws/prod.profile_of` lại có rơi về ''.
- `prod_access._mot` (:127) trả `khong_dung` khi `dung` sai, và `JIG.prodGate` coi `khong_dung` là **on:true** (ui/jig.js:288). → Nếu PROD hiện chỉ nhờ tệp mà dung() vẫn sai, nút Push/«Save and push» PROD BẬT trên trang (cầu vẫn trả `khoa` ở push_plan midnight.py:347-349 vì không có profile, nhưng trang sai falsifier AC-416).
- Không token, phần **sửa tệp** hiện tại: `/sm/luu` (sm_save) không còn chốt (server.py chốt PROD_WRITE đã gỡ, D-77); Fill «Save to file» (sm.js:865-876) không xét prodOk → sửa được. «Save and push» (sm.js:955, :963) và Push (:1118-1120), Fetch (:359, :45) theo prodOk → khoá đúng **khi** prod_row không phải khong_dung.
- Phần **xem/xoá** còn chốt phiên PROD cũ (cau/prod_session.refusal luôn từ chối vì Secrets không còn Sign in, AC-382): reveal midnight.py:254, so-env value goi_y.py:39, xoá tệp sm.py:317, chép field bí mật từ PROD sm.py:594, fetch midnight.py:283, push_plan :350. Gỡ ở AC-386 (sau AC-383/384/394/385). → «xem value tệp PROD khi thiếu token» chưa có tới AC-386; xem danh sách tệp, Compare files, Finder, Fill (`/sm/truong`, chưa che tới AC-394) thì đã được.
- Push tab PROD không profile: thẻ khoá «PROD needs profile ? — Sign in to ? on the Secrets tab» (sm.js:1101) — chữ sai cho trường hợp chỉ có tệp; đúng phải là lý do prodNote + Open Setup.
- Không profile PROD trong Setup mà bảng Setup trống hẳn: `env_map` chạy `locate` cho mọi env của project_envs, cả PROD (midnight.py:136+), và `_by_name` đoán PROD cho profile có chữ «prod» (aeh-prod-saas) (:67-74) → gọi AWS PROD dù «profile PROD» chưa cấu hình; prod_ready vẫn báo `thieu chua_dat` nên Fetch khoá → vô ích, trái tinh thần FR-246.

## 3. AC-416 (đề xuất sửa) — chủ jig-svc-secret, FR-244
Secrets có PROD trong `envs` của GET /sm/profile khi và chỉ khi: Setup gán profile cho PROD (setup_map, cùng luật rơi về '' như profile_of) HOẶC thư mục resources/<tag>/prod của Project đang dùng có ít nhất một `aws_secrets_*.json` (không tính `.moi.json`). Bỏ điều kiện Project khai PROD. PROD không bao giờ được `locate` hay đoán theo tên: profile PROD chỉ đến từ Setup.
Không token / không profile: Files on Mac, Fill «Save to file», Add missing vào PROD dùng được; Fetch PROD, Push PROD, «Save and push» PROD tắt kèm lý do prodNote và Open Setup (thẻ Push PROD dùng prodNote thay thẻ «Sign in to ? on the Secrets tab»).
Falsifier:
1. Tệp `resources/<tag>/prod/aws_secrets_prod.json` có, aws-env.json không có PROD, Project không cờ PROD → `envs` thiếu PROD / không có nút PROD ở thanh env → sai.
2. Xoá hết `aws_secrets_*.json` trong prod/ (chỉ còn `.moi.json` hay `.aws_secrets_prod.jig`), không profile PROD → `envs` còn PROD → sai.
3. du-an.json `"prod": true`, không tệp, không profile → `envs` có PROD → sai.
4. Chỉ có tệp, không token: Fill PROD «Save to file» bị tắt hay `/sm/luu` env prod trả loi → sai; nút Fetch/Push/«Save and push» PROD bật (prodGate on) → sai.
5. Setup trống, có tệp PROD, aws-env.json/~/.aws có `aeh-prod-saas` đã đăng nhập → boto/skill log có locate/list cho env prod, hay profile nào mang PROD trong `envs` → sai.
6. Tệp chỉ có trong repo code (không trong resources/<tag>/prod) → có PROD → sai.
Phụ thuộc: falsifier 4 (nút tắt) cần AC-410 đổi `dung(ws,"aws")`; «xem value» PROD không token cần AC-386 (che theo AC-384/394).

Tệp:dòng sẽ sửa (cho bước PLAN):
- man/secret/cau/midnight.py:36-43 (`project_envs`, `_has_prod` → setup_map PROD hoặc `aws_prod.co_tep(du_an.tag())`), :128-150 (`env_map`: bỏ "PROD" khỏi danh sách `_locate`/`_by_name` khi không ở setup_map).
- nguon/aws/prod.py: hàm mới `co_tep(tag) -> bool` (glob, không tiến trình con, không mạng) và `cau_hinh(ws) -> bool` (profile_of(ws) hoặc co_tep của mọi tag trong ws) để đăng ký vào prod_access theo AC-410; man/secret/cau/__init__.py:14 truyền `co=`.
- man/secret/trang/sm.js:1101 (thẻ khoá Push PROD → prodNote khi !prodOk).
- Test: man/secret/tests/sm_midnight.py (ca AC-382 :630-643 «khong_dung» đổi theo luật mới; thêm 6 falsifier), sm_do.test.cjs (thẻ Push PROD), e2e man/secret/tests/e2e_sm_prod_wk.sh thêm ca chỉ-tệp (chạy trên Mac).
Cỡ: S ở Secrets (M nếu gộp sửa chữ thẻ Push và e2e). Không cần thứ ngoài stack. pham_vi.md: hàm glob không gọi subprocess/Thread nên không cần dòng mới.

## 4. Matrix / Compare có cột PROD khi nào
- Cầu `/sm/ma-tran` luôn trả mọi SM_ENV gồm prod (matrix.py:59); trang chỉ vẽ cột của `ENVS` → cột PROD theo đúng luật AC-416 (profile hoặc tệp). Không cần đổi matrix.py.
- Compare with code PROD đọc tệp trên Mac, không AWS, không chốt (đúng D-80). Có profile mà chưa có tệp: cột PROD hiện, ô «No result» như env khác chưa fetch (giữ).
- Compare envs (tab, sm.js:433) theo ENVS; Add missing (sm.js:456) theo tệp hiện có — không đổi.

## 5. Cần chủ khác
- **jig-svc-setup (AC-410, cau/prod_access.py:56-66, :127):** `dung(ws,"aws")` phải đúng khi có tệp PROD đã lưu dù không profile, để prod_ready trả `thieu chua_dat` («No AWS profile is set for PROD… Setup») thay vì `khong_dung` (prodGate on). Đề xuất `register("aws", …, co=aws_prod.cau_hinh)`: prod_access gọi `co(ws)` của nguồn, không tự biết đường tệp. Bỏ vế «Project khai PROD» (Q1-P5). Thống nhất rơi về bảng '' giữa dung và profile_of/setup_map. Secrets cung cấp `nguon/aws/prod.cau_hinh(ws)` (không mạng, không tiến trình con).
- **jig-svc-vo (AC-411/418):** bỏ PROD khỏi `p["envs"]` — Secrets không còn đọc `p["envs"]` cho PROD sau AC-416 nên thứ tự không bó buộc; `SM_ENV` (du_an.py:91) phải GIỮ "prod" (Fetch/Files/Matrix dùng).
- **jig-svc-loi:** connections.py:106 dùng `dung` — tự theo AC-410, không cần đổi.
- Thứ tự: AC-410 trước (hoặc cùng lượt) AC-416; AC-386 trước khi tuyên «xem value PROD không token».

## 6. Câu hỏi cho Authority
- Q-S1: Chỉ có `.backup-`/`.fetch-`/`.tay-` (không có `aws_secrets_prod.json`) có tính là «tệp đã lưu» không? Đề xuất: CÓ (= Files on Mac có hàng PROD).
- Q-S2: «profile PROD» gồm bảng chung All projects ('') khi workspace chưa có bảng riêng? Đề xuất: CÓ (như profile_of, setup_map hiện nay); dung của prod_access sửa theo.
- Q-S3: Bỏ hẳn `locate`/đoán tên cho PROD (profile PROD chỉ từ Setup)? Đề xuất: CÓ (đóng câu treo «locate PROD chạy nền» từ D-76).
- Q-S4: Workspace nhiều Project: tab PROD của Secrets theo tệp của Project đang mở (đề xuất), còn chỉ báo Connections theo mọi Project của workspace — chấp nhận lệch này?
