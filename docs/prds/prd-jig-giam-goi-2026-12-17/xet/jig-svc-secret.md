# XÉT «vẫn chậm» — màn Secrets (aws) — jig-svc-secret (2026-12-17)

Nhánh `release/2.4.4` (02c6c6e). Không sửa mã. ĐO = đo được trên .203; SUY = suy từ mã (không có AWS thật ở .203).
Đã có và không đề xuất lại: AC-450 (list/get GetSecretValue song song 8 luồng, sm_boto.py:36,127,154), AC-451 (đệm `sm-ds` cũ ≤ 10 phút trả ngay, làm mới nền, midnight.py:275),
AC-509 (khung Secrets nạp khi mở lần đầu), AC-382 đăng ký phép kiểm PROD lúc cầu nạp (cau/__init__.py:15).
Đã lên PRD nhưng CHƯA làm: AC-516 (dò profile một tiến trình, `sm_boto probe` — không có trong sm_boto.py:232), AC-503 cách 2 (doi_chieu_env.py:27 vẫn `export_env()` đủ mọi token).

## 1. Từng tính năng: request, AWS, tiến trình

Mọi lời gọi AWS = một tiến trình Python mới (`sm_ds._run` sm_ds.py:34-42, `aws.run_sm` client.py:199-212, `sso.sts` sso.py:115-145), mỗi tiến trình dựng `boto3.Session` mới.
ĐO trên .203: `import boto3` 0,11 s; dựng client 0,02 s khi đã có credential, nhưng dựng client GIẢI credential ngay (không có credential thì chờ IMDS 2,0 s).
Với profile SSO, boto3 không có đệm role credential giữa các tiến trình → mỗi tiến trình gọi `sso:GetRoleCredentials` một lần (SUY ~0,3–1 s mỗi tiến trình qua VPN).
(Số «import boto3 ~2,2 s» trong XÉT 12-10 thật ra là thời gian chờ IMDS trên .203, không phải import.)

| Thao tác | Request trang | Phía cầu | AWS / tiến trình | Đệm |
|---|---|---|---|---|
| Mở màn | `/sm/profile` **rồi mới** `/sm/ds` (tuần tự: sm.js:105 chờ `readProfiles` trước khi vẽ bất cứ gì; sm.js:302) ; có PROD thì `/sm/prod?moi=1` song song (sm.js:107) | `profiles()` midnight.py:151: đọc `~/.aws/config` + cache SSO; profile của workspace có cache quá hạn → `sso.sts` **tuần tự từng profile** trong vòng lặp (sso.py:101), mỗi lần ≤ 8 s | 0 khi cache SSO còn hạn; k tiến trình `who` nối tiếp khi quá hạn (k = số profile quá hạn) | sts 60 s |
| Danh sách secret (`/sm/ds`) | 1 | `secrets()` midnight.py:265 gọi lại `_profile()` → `profiles()` lần nữa (midnight.py:186-187, 269) | 1 tiến trình `list`: `list_secrets` **cả account, không Filters** (sm_boto.py:97) + `GetSecretValue` **mọi** secret của Project chỉ để lấy tên key (sm_boto.py:117-129) → N+1 (song song 8) | 60 s; cũ ≤ 600 s trả ngay |
| Quyền PROD | `/sm/ds` hỏi lại mỗi 1,5 s khi `dang_kiem_quyen` (sm.js:359) | `_rights` → `sm_ds.check_later` nền (midnight.py:239) | 1 tiến trình `quyen`: sts + iam GetRole + simulate (nối tiếp) | 600 s |
| Kiểm AWS PROD | `/sm/prod?moi=1` mỗi lần mở màn | `prod_row(fresh)` xoá đệm, hỏi sts (midnight.py:57-60) | 1 tiến trình `who` | nền, trang hỏi lại 1,5 s |
| Đổi profile / Refresh | `/sm/profile?moi=1`, `/sm/ds?moi=1` | `sso.forget()` cả bảng sts; `sm_ds.forget` | như mở màn, đệm list bỏ qua → đọc lạnh | — |
| Keys / Show value | `/sm/gia-tri` | đọc tệp trên Mac (midnight.py:297) | 0 | — |
| Fetch (1 hay nhiều) | `/sm/fetch-mot` rồi `/sm/ds` | `secrets()` + `_profile()` (2 lần `profiles()`), `get` (song song 8), ghi tệp, **`export.run_export()` đồng bộ** (midnight.py:411, ≤ 60 s nếu bật xuất DevOps), `start_compare` nền | 1 tiến trình `get` (+1 nếu AccessDenied, midnight.py:374-382) | — |
| Push to AWS (dry-run) | `/sm/day-thu` mỗi lần mở tab/đổi env (sm.js:1171, 1164) | `push_plan` → `profiles()` → `sm.sm_push_plan` (sm.py:362) | 1 tiến trình skill `upload`: sts + **GetSecretValue TUẦN TỰ từng secret của tệp** (aws_sm.py:668-671). PROD: sau đó **chờ** `quyen` (midnight.py:442-444, wait=True) | — |
| Fill › Save and push 1 field | `/sm/luu` → `/sm/day-thu` → `/sm/day` (sm.js:1036-1046) | dry-run **cả tệp của env** để đẩy 1 secret; `--keys` của skill có sẵn (aws_sm.py:662-664) nhưng không dùng | như Push + `upload --execute` (sts + Get + Put cho 1 key) | — |
| Push (execute) | `/sm/day` | sm.py:395 | sts + (Get + Put) mỗi key chọn, tuần tự | — |
| Compare with code (tự chạy sau Fetch/Save/Push; nút ở Config matrix/Fill) | POST rồi GET mỗi 1,5 s (sm.js:649, 1081) | `compare_ref` đọc bảng Jenkins (sm.py:662), 1 tiến trình `doi_chieu_env.py`: Keychain mọi token (doi_chieu_env.py:27), mỗi repo 1–n `commits/<ref>` + archive khi sha mới, pool 4 (doi_chieu_env.py:196) | 0 AWS; GitLab ~12 + archive | archive theo sha 14 ngày |
| Locate (chỉ khi Setup chưa gán) | `/sm/profile` mỗi 4 s khi `dang_do` (sm.js:70) | mỗi env một luồng, mỗi luồng skill `locate` sts + list **mọi** profile (aws_sm.py:290-309) | 4 tiến trình, 12 sts, 12 list (ĐO 12-10); ~12 s thật | 600 s |
| Sign in | `/sm/dang-nhap` | `aws --version` **đồng bộ trong request** (sso.py:204, ≤ 5 s), rồi nền `sts(fresh)` trước khi mở `aws sso login` (sso.py:230) | 1–2 | — |
| Config matrix, Files, Compare envs | `/sm/ma-tran`, `/sm/tep2`, `/sm/so-env` | đọc tệp | 0 | — |

## 2. Điểm nghẽn theo mức ảnh hưởng (cảm giác chậm)

1. **Push dry-run tuần tự cả tệp; Save and push một field cũng dry-run cả tệp.** N secret × 1 RTT GetSecretValue nối tiếp (SUY: 36 secret × ~0,15 s ≈ 5–6 s, cộng sts và credential); PROD còn chờ `quyen` nối tiếp sau đó (+1–2 s SUY). Đây là chỗ người dùng chờ có spinner lâu nhất.
2. **Mở màn: thác nước tuần tự, trang trắng.** Trang không vẽ gì tới khi `/sm/profile` xong; `/sm/profile` có thể chạy sts nối tiếp từng profile (mỗi ≤ 8 s); xong mới gọi `/sm/ds`, mà `/sm/ds` tính lại `profiles()`. Từ AC-509 lần mở đầu luôn trả phần này.
3. **`/sm/ds` lạnh** (quá 10 phút, Refresh, đổi profile): list cả account không lọc + GetSecretValue mọi secret chỉ để biết tên key, dù secret không đổi (`LastChangedDate` đã có trong list). SUY 1–4 s tùy số secret của account.
4. **Mỗi lời gọi một tiến trình, credential SSO giải lại mỗi lần** (~0,3–1 s mỗi tiến trình SUY). Cộng dồn ở mọi thao tác trên.
5. **Fetch chờ `export.run_export()` đồng bộ** (chỉ khi bật xuất DevOps; SUY 0,2–vài giây) trước khi trả.
6. **Compare with code** chạy nền sau mỗi Fetch/Save/Push; Config matrix/Fill thấy «đang so» lâu (SUY 10–30 s; chưa đo, stderr đã có từng bước để đo). Keychain đọc 4 token (AC-503 chưa làm), pool GitLab 4.
7. **Locate** khi Setup chưa gán (AC-516 chưa làm). Workspace đã gán (ClassForMe trên Mac) không bị.
8. **Sign in**: `aws --version` trong request + sts trước khi mở trình duyệt (trình duyệt mở chậm 1–3 s SUY).

Phần SSO/công cụ AWS của Setup: không thấy nghẽn nào của màn Secrets nằm ở `jig-svc-setup`. `nguon/aws/sso.py` là phần của Secrets. Hàng AWS ở Connections (`sso.session_ok`, sso.py:169) do jig-svc-vo gọi.

## 3. AC đề xuất

- **AC-S1 (nghẽn 1a, S)** Save and push một field (Fill) dry-run chỉ secret đó: `sm_push_plan(env, profile, known, keys=[key])` truyền `--keys` cho skill (sm.py:376), `/sm/day-thu` nhận `keys` tùy chọn (midnight.py:423-437, sm.js:1038). Tab Push giữ dry-run cả tệp.
  Falsifier: aws giả đếm lời gọi, tệp 36 secret: Save and push 1 field gọi > 1 GetSecretValue trong dry-run là sai; mục trả về có secret khác là sai; «other fields differ» (sm.js:1044) không còn báo khi field khác của CÙNG secret lệch là sai. Phần mình, không chạm lõi.
- **AC-S2 (nghẽn 1b, M)** Dry-run Push song song: thêm lệnh `so` vào `nguon/aws/sm_boto.py` (GetSecretValue pool 8, ra đúng khuôn `upload_plan.json` của skill gồm `current_sha256`, status, detail), `sm_push_plan` dùng lệnh này; `upload --execute` vẫn qua skill (skill kiểm sha). Hoặc sửa thẳng skill nếu Authority bỏ ghim sha (bo-skill/aws-sm thuộc phần mình, nhưng đang ghim).
  Falsifier: boto3 giả trễ 100 ms, 36 secret: dry-run > 1,0 s là sai (trước SUY ≈ 3,6 s); plan khác bản skill (status/detail/sha) trên cùng dữ liệu là sai; `--execute` sau plan mới báo DRIFT oan là sai. Không chạm lõi; cần lead chốt ghim skill.
- **AC-S3 (nghẽn 1c, S)** Push PROD: `quyen` chạy song song với dry-run (bắt đầu `sm_ds.check_later` trước `sm_push_plan`, rồi `permissions(wait)` trúng đệm), midnight.py:428-444.
  Falsifier: giả `quyen` 1 s, dry-run 1 s: `/sm/day-thu` PROD > 1,5 s là sai; `quyen.ghi` của mục khác bản tuần tự là sai.
- **AC-S4 (nghẽn 2, S–M)** Mở màn không chờ tuần tự: (a) vẽ đầu trang và khung xương trước khi `/sm/profile` trả (sm.js:101-115); (b) nhớ profile đã chọn (`sm-prof-<ws>`) thì gọi `/sm/ds` song song với `/sm/profile`; (c) `sso.profiles(check)` chạy sts các profile song song (sso.py:90-104); (d) `secrets()`/`fetch()`/`push_plan` không tính lại `profiles()` hai lần trong một request (midnight.py:186, 351, 361, 429, 442).
  Falsifier: aws giả, 3 profile cache quá hạn, sts 1 s: `/sm/profile` > 1,5 s là sai (trước SUY 3 s); khung xương xuất hiện sau phản hồi đầu tiên của cầu là sai; một `/sm/fetch-mot` đọc `~/.aws/config` > 1 lần là sai; profile nhớ đã bị gỡ khỏi workspace mà danh sách vẫn hiện secret của nó là sai.
- **AC-S5 (nghẽn 3, M)** `/sm/ds` lạnh không đọc lại key của secret không đổi: cầu giữ {name: (changed, keys, doc)} theo profile (chỉ tên, không value), truyền cho `sm_boto list` (stdin), sm_boto chỉ GetSecretValue secret có `LastChangedDate` khác hay chưa biết; thêm `Filters` name theo tiền tố env (sm_boto.py:97). Refresh (`moi`) đọc đủ.
  Falsifier: hai lượt list liền nhau không đổi gì: lượt 2 có > 0 GetSecretValue là sai; secret đổi `LastChangedDate` mà keys cũ là sai; `hidden` khác bản không Filters là sai; Refresh không đọc lại `doc` là sai. Rủi ro: `doc` (quyền đọc) cũ khi IAM đổi mà secret không đổi — Refresh và AccessDenied thật (sm_ds.learn) gỡ.
- **AC-S6 (nghẽn 5, S)** `export.run_export()` sau Fetch/Save/Push chạy nền (`owner.spawn`) thay vì trong request (midnight.py:411, sm.py:589, 650).
  Falsifier: devops_xuat giả ngủ 3 s: `/sm/fetch-mot` > 1 s cộng thời gian `get` là sai; hai lượt xuất chạy chồng là sai. Phần mình gọi; `cau/export.py` không đổi.
- **AC-S7 (nghẽn 4, L — cần Authority)** Giữ credential SSO giữa các tiến trình: hoặc tiến trình boto3 thường trú (một worker, giao tiếp stdin/stdout), hoặc `JSONFileCache` cho list/get/quyen nhưng KHÔNG cho `who`. Xung đột: AC-665/FR-228 dựa vào việc boto3 không dùng đệm role credential để phát hiện phiên SSO chết. Falsifier: phiên SSO bị thu hồi mà Secrets vẫn báo signed in là sai. Đề nghị đo trước khi quyết.
- **AC-S8 (nghẽn 6, S + cần setup)** Compare with code: pool GitLab 8 (doi_chieu_env.py:142, 196) và AC-503 cách 2 (`export_env(names=("GITLAB_PAT",))`, cần jig-svc-setup thêm tham số trước). Đo trước bằng thời điểm từng dòng stderr. Falsifier: 12 repo giả trễ 300 ms: «Pulling code» > 1 s là sai; tiến trình con có biến token Jenkins/Argo là sai.
- **AC-516** (nghẽn 7): giữ như PRD 12-10, không đổi.
- **AC-S9 (nghẽn 8, S)** Sign in: nhớ phiên bản AWS CLI theo đường `aws` + mtime (sso.py:203-207), không chạy `aws --version` mỗi lần. Falsifier: hai lần Sign in liền nhau chạy `aws --version` 2 lần là sai; đổi bản CLI mà vẫn dùng cờ cũ là sai.

Chạm lõi: không AC nào. Chạm chủ khác: AC-S8 (jig-svc-setup: `to_chuc.export_env` tham số `names`). Stack: không thêm gì (stdlib + boto3 có sẵn); AC-S7 là quyết định kiến trúc. Thêm luồng/subprocess/đệm module ở `nguon/aws` → khai `pham-vi.md` ở PLAN (AC-S2, S3, S5, S6).
Thứ tự gợi ý theo lợi/công: S1 → S4 → S3 → S6 → S2 → S5 → S8 → S9; S7 chỉ sau khi đo trên Mac.
