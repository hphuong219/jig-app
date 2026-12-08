# XÉT PRD bỏ phiên PROD — màn Secrets (jig-svc-secret, 2026-12-08)

Đọc: `prd.md`, `yeu-cau.md`, `../de-xuat-2026-12-08-bo-phien-prod.md` (mục Secrets, «Chốt theo màn»), prototype (`prototype.html:360-364`, `:466-483`), PRD FR-228 (AC-355), FR-229 (AC-357). Dòng mã theo nhánh `docs/bo-phien-prod-2026-12-08` @ d80cf54.
Lưu ý: PRD/đề xuất ghi `sm.py:503` và `:588`; ở mã hiện tại là `sm.py:509` (`sm_fields`, `/sm/truong`) và `sm.py:594` (chặn chép field bí mật).

## 1. Thử quyền GetSecretValue / PutSecretValue theo secret

| Cách | Đọc (Get) | Ghi (Put) | Nhận xét |
|---|---|---|---|
| Gọi thật GetSecretValue | ĐÃ CÓ, miễn phí | — | `nguon/aws/sm_boto.py:102-109`: lệnh `list` đã gọi `get_secret_value` cho TỪNG secret của Project để lấy tên key; value không ra khỏi tiến trình. Hôm nay lỗi nào khác NotFound cũng thành `keys=None`. Chỉ cần tách mã `AccessDeniedException` → `quyen.doc=false`, lỗi khác → `null`. Không thêm lần gọi AWS nào. |
| `iam simulate-principal-policy` | được | được | Cần `sts:GetCallerIdentity` → tên role `AWSReservedSSO_<ps>_<hash>`; ARN của STS không có path, nên cần thêm `iam:GetRole` để lấy ARN đầy đủ (`/aws-reserved/sso.amazonaws.com/...`), rồi `iam:SimulatePrincipalPolicy` với `ResourceArns` = mọi ARN secret (ARN đã có từ `list`, `sm_boto.py:99`), `ActionNames` = Get + Put. Một lần gọi cho cả lô. Chạy được với role của permission set **nếu** permission set có `iam:GetRole` + `iam:SimulatePrincipalPolicy` (có trong IAMReadOnlyAccess/ReadOnlyAccess; permission set hẹp kiểu «chỉ Secrets Manager» thường KHÔNG có). Kết quả tính policy danh tính, permission boundary, SCP (trường `OrganizationsDecisionDetail`; cần thử trên account aeh-prod-saas để chắc). KHÔNG tính resource policy của secret (trừ khi truyền `ResourcePolicy`) và key policy KMS (Put vào secret dùng CMK cần `kms:GenerateDataKey`). |
| PutSecretValue «khô» | — | không có dry-run | Secrets Manager không có DryRun. Mẹo idempotent (gửi lại đúng value hiện tại với `ClientRequestToken` = VersionId AWSCURRENT) không tạo version mới, nhưng: vẫn là một sự kiện `PutSecretValue` trong CloudTrail PROD mỗi lần mở màn (cảnh báo bảo mật, rule EventBridge theo PutSecretValue có thể kích restart/rotation), và phải gửi value PROD lên mạng thêm một lần. **Loại.** |
| DescribeSecret | không | không | Chỉ thử `secretsmanager:DescribeSecret`, không nói gì về Get/Put. `ListSecrets` đã trả metadata (ARN, KmsKeyId). **Loại.** |
| Suy từ AccessDenied lần đầu | được | được | Đọc: chính là cách hàng 1. Ghi: chỉ biết SAU khi người dùng đã gõ PROD + mã và bấm Push (`aws_sm.py:736-738` qua `sm.py:493-495`), trái D-78 «nút bật nghĩa là bấm là chạy được». Dùng làm lớp sửa cache, không làm nguồn chính. |

**Chọn:**
- **Đọc:** lấy từ lệnh `list` đang có (`sm_boto.py:102-109`), thêm `quyen.doc` vào mỗi secret (`sm_ds.py:53-57` phải giữ trường mới). Chi phí 0.
- **Ghi:** lệnh mới `quyen` trong `nguon/aws/sm_boto.py` (cùng tiến trình boto3, không đụng skill `bo-skill/aws-sm` đã ghim sha): `get_caller_identity` → `iam.get_role` → `simulate_principal_policy` một lần cho mọi ARN PROD. `allowed` → `true`; `implicitDeny`/`explicitDeny` → `false`, lý do «Role <r> cannot write this secret (PutSecretValue denied by IAM policy|by an organization policy)». Không có quyền simulate/GetRole → `null` (xem Q-S1).
- **Lớp sửa:** Fetch/Push gặp AccessDenied trên secret nào thì ghi `false` vào cache của secret đó (Fetch: `sm_boto.py:124-135`, rc mới cho AccessDenied; Push: dò `AccessDenied` trong log của `upload --execute`); Push thành công thì ghi `true`.
- Chỉ chạy cho env PROD (PRD chỉ đòi PROD; PREPROD chạy trên cụm PROD là chuyện của Argo, không phải AWS SM).

## 2. Chi phí
- PROD điển hình: ClassForMe 12 repo dùng (`du_an.USED`) → ~12 secret/env; Project thêm ở Setup thường ít hơn.
- Đọc: 0 lời gọi thêm (đã có trong `list`; `list` hôm nay ~0,1-0,2 s/secret tuần tự ⇒ ~2-3 s cho 12 secret, đệm 60 s `midnight.py:30,215`).
- Ghi: 1 tiến trình python+boto3 (~0,5-1 s khởi động trên Mac) + 3 lời gọi (sts ~0,3 s, IAM GetRole ~0,3-0,5 s vì IAM ở us-east-1, simulate ~0,3-1 s) ⇒ **~1,5-3 s mỗi profile, không phụ thuộc số secret**. Chạy nền sau khi `list` về, trang hiện `dang_kiem` («Checking access…») trên nút Push trong lúc chờ.
- Phép kiểm `sts` của AC-355 (aws CLI): ~1 s mỗi lần, memo.

## 3. Cache
- C-PROD-1 (sts, AC-355): memo 60 s theo profile (khớp `LIST_TTL`); bỏ memo khi Sign in AWS xong (`sso.view` pha `xong`), khi bấm Refresh (`moi`), và khi bất kỳ lệnh boto3 trả rc=3.
- `quyen.doc`: sống cùng đệm danh sách `sm-ds:<profile>` 60 s.
- `quyen.ghi`: 10 phút theo khoá (profile, ARN role) — IAM ít đổi, simulate tốn 1,5-3 s; khoá theo ARN role nên đổi permission set là kiểm lại. Bỏ khi Refresh, khi Sign in, khi đổi Project/workspace (`owner.PerProject`). AccessDenied thật ghi đè `false` ngay; Push thành công ghi `true`.

## 4. Ca thất bại → C-PROD-1 / C-PROD-2

| Ca | C-PROD-1 `aws` | C-PROD-2 | Nút / đường sửa |
|---|---|---|---|
| Project không có PROD (`midnight._has_prod()` false, `midnight.py:39-42`) | `khong_dung` | — | Không vẽ PROD; không tính vào n/m |
| Project có PROD, Setup chưa gán profile PROD và locate không ra | `thieu`, «No AWS profile is set for PROD» | — | Fetch/Push tắt; `setup:prod:aws` (Setup › Workspaces) |
| Chưa có cache SSO, hoặc cache quá hạn và `sts` rc≠0 với lỗi token SSO | `het_phien`, «AWS sign-in has expired for <profile>» | mọi mục `null` | Fetch/Push tắt; nút **Sign in AWS** (đường `sso.start`, PKCE theo AC-357) |
| Cache quá hạn nhưng `sts` rc=0 (AC-355) | `san_sang`, `danh_tinh` = «<profile> · <ARN>» | đọc/ghi như dưới | bật theo quyền |
| `sts` rc≠0 lỗi khác (mạng, timeout) | `loi`, «AWS did not answer. Try again.» | `null` | tắt, nút Retry |
| Chưa cài AWS CLI / boto3 | `thieu`, «Install the AWS tools in Setup» | `null` | `setup:prod:aws` |
| `ListSecrets` AccessDenied (role không có quyền liệt kê) | `tu_choi`, «Role <r> cannot list secrets in this account», kèm danh tính | — | tắt, Open Setup (chọn profile khác) |
| GetSecretValue AccessDenied trên S1 | `san_sang` | S1 `doc:false` (+ `ghi` theo simulate) | Fetch của S1 tắt kèm lý do; Fetch all bỏ S1 và nói rõ |
| simulate trả deny cho Put trên S1 | `san_sang` | S1 `ghi:false` | hàng S1 trong Push plan và «Set value and push» của Fill tắt kèm lý do |
| Không có `iam:GetRole`/`iam:SimulatePrincipalPolicy` | `san_sang` | `ghi:null` | **Q-S1** |
| Push thật trả AccessDenied | `san_sang` | S1 `ghi:false` (sửa cache) | Activity ghi dòng 403 kèm danh tính (AC-368) |

## 5. Thứ tự với AC-355
- AC-355 chưa làm: `nguon/aws/sso.py` chưa có hàm `sts`; trạng thái vẫn chỉ đọc `expiresAt` (`sso.py:47-55`), danh sách bị chặn ở `midnight.py:212`, Push ở `midnight.py:326`.
- AC-379 **phụ thuộc cứng** AC-355: falsifier AC-379 đòi «phép kiểm đi qua hàm của AC-355». Đề nghị hàm AC-355 trả luôn `{rc, arn, account, luc}` (đọc `Arn` từ `sts get-caller-identity --output json`, không đọc token) để AC-379 dựng C-PROD-1 và AC-368 lấy danh tính mà không gọi `sts` lần hai. Chốt chữ ký này ngay ở AC-355, tránh làm lại.
- Thứ tự đề xuất trong phần mình: AC-355 → AC-383 (cùng lúc hoặc trước AC-362/AC-363 của lõi/Setup, vì `goi_y.py:9`, `sm.py:20`, `midnight.py:25` đang `import prod_session`: xoá tệp trước là cầu không nạp được màn Secrets) → AC-379 → AC-380 → AC-382 → AC-381. AC-357 độc lập, làm sau AC-355.
- AC-379/380 cần thành phần nút của AC-366 (jig-svc-vo) xong trước, nếu không phải tự vẽ rồi làm lại.

## 6. Value PROD ra trang (AC-381) và chép field bí mật (AC-382)

### Mọi chỗ value đi từ cầu ra trang
| # | Đường | Mã cầu | Mã trang | Value PROD hôm nay |
|---|---|---|---|---|
| 1 | `GET /sm/gia-tri` (ngăn kéo Keys của tab Secrets) | `midnight.py:228-251` (cả secret, mọi field) | `sm.js:350-378` | chặn bằng phiên (`:233`) |
| 2 | `POST /sm/so-env` (Compare envs) | `sm.py:238-293` → `goi_y.show` `goi_y.py:36-45` (`va`,`vb`,`goi_y`) | `sm.js:427-433` (`cell`) | chặn bằng phiên (`goi_y.py:39`) |
| 3 | `POST /sm/so` khác env (Files › Compare selected) | `sm.py:176-187` → `env_count` (như #2) | `sm.js:1114` | như #2 |
| 4 | Add missing fields (hộp, AC-350/351) | dữ liệu của #2; `POST /sm/them-thieu` `sm.py:577-633` | `sm.js:447-475` | `goc` = `va/vb`, ô đích điền sẵn `goi_y` |
| 5 | `GET /sm/truong` (Fill secrets, cả trang 1.22 `/secret?cu=1`) | `sm.py:509-553` (`gt` mọi field) | `sm.js:715`, `:785-807`, `:650` (planPaste so `d.gt`); `secret.js:152`, `:195` | **KHÔNG chặn gì, kể cả hôm nay** (lỗ A4 đã ghi 03/12) |
| 6 | Matrix `/sm/ma-tran`, `/sm/vi-tri` | `matrix.py:2` chỉ tên | — | không có value |
| 7 | Files `/sm/tep2`, `/sm/tep`, Files compare cùng env | `sm.py:151-173` chỉ tên field | — | không có value |
| 8 | Push plan `/sm/day-thu`, Compare with code `/sm/doi-chieu` | `sm.py:429-436` (tên field), `kiem_env.HIDDEN_VALUE=True` (`doi_chieu_env.py:148`) | — | không có value |

- AC-381 ghi «danh sách, Matrix, Files, Compare» nhưng **thiếu Fill secrets (#5)** — chỗ duy nhất trả value PROD không qua chốt nào, và là chỗ khó nhất: trang tính `tooShort`, `planPaste` (`cur === v`), «Set value and push» trên `gt` ở trình duyệt. Che ở đây = cầu trả cờ (`co`, độ dài byte, đã khớp luật) thay value, Show gọi một đường theo từng field, so sánh Paste chuyển về cầu. Matrix và Files không có value nên falsifier AC-381 ở đó đúng sẵn.
- Show từng field: `/sm/gia-tri` hôm nay trả cả secret (PR #7 bỏ tham số `field`). Với PROD phải nhận `field` và trả đúng một field, ghi Activity «reveal» theo field (falsifier «Show A mà B cũng hiện»).
- Nút «Sign in to PROD…» ở `sm.js:368-371`: AC-379 nói thay bằng Sign in AWS, nhưng `/sm/gia-tri` chỉ đọc tệp trên Mac, không gọi AWS — gắn Sign in AWS ở đó là sai đường. Đề xuất **xoá** nút ở ngăn kéo; Sign in AWS đã có ở thẻ profile (`sm.js:160`, `:250-251`).

### AC-382 và xung đột với AC-350/AC-351 đã làm
- Cầu: `sm.py:594` đổi thành từ chối vô điều kiện khi `source == "prod"` và field bí mật (`is_secret` hoặc `SECRET_NAME`), `cach == "chep"`. `goi_y.py:41-44` không sinh `goi_y` khi nguồn PROD và `bi_mat`. Trang cũ `secret.js:68-86` có đường chép riêng, phải cùng luật.
- AC-350 (M-SM13) hứa «thấy value nguồn, ô đích điền sẵn value đã đổi env». Với nguồn PROD, AC-381 che `va/vb` ⇒ `goc=null`, không còn điền sẵn — **AC-350 đổi hành vi ở nguồn PROD**, cần ghi là AC-381 thay AC-350 ở phần này. Trang đã có nhánh `goc===null` (`sm.js:448`, `:458-459`): field thường «Empty: copy from PROD» (cầu tự chép, value không ra trang), field bí mật buộc gõ ⇒ khớp AC-382 mà ít sửa; chỉ đổi chữ «Sign in to PROD to see it» (`:458`). AC-351 (hàng mang `data-r`) không đụng.
- **Field thường từ PROD có được chép không — cần Authority (Q-S2).** Chốt chỉ cấm field bí mật, nên theo chữ thì được chép (cầu chép, trang không thấy value). Nhưng: (a) nhận biết «bí mật» là đoán theo tên — `DB_URL=postgres://u:pass@…`, `*_DSN` đã bắt, `REDIS_URL`, `SENTRY_*`, `WEBHOOK_URL` có token thì lọt; (b) prototype (`prototype.html:480`) ở trạng thái «sau» bỏ luôn nút «Copy to SIT» của `LOG_LEVEL` (field thường), chỉ còn Show — mâu thuẫn với chữ của chốt. Đề xuất: được chép field thường nhưng chỉ sau khi Show field đó (người dùng đã thấy cái mình chép).

## 7. Tệp:dòng, cỡ theo AC

| AC | Sửa ở | Cỡ |
|---|---|---|
| AC-355 (tiền đề) | `nguon/aws/sso.py` (hàm `sts` + memo), `midnight.py:212`, `:326`, `sso.py:80-94` | M (PRD riêng) |
| AC-379 | hàm `prod_ready()` trong `nguon/aws/` (C-PROD-1 cho Setup/Connections gọi chung); route mới `GET /sm/prod` (`man/secret/cau/__init__.py:34-62`); `midnight.py:207-225`, `:320-334`; trang `sm.js:160`, `:250`, `:299`, `:315`, `:1065-1080`, `:933`; xoá `sm.js:368-371` | M |
| AC-380 | `sm_boto.py:102-109` (doc), lệnh `quyen` mới, rc AccessDenied ở `:65-71`, `:124-135`; `sm_ds.py:53-57`, thêm `permissions()`; `midnight.py:215` (gộp quyen), `:333` (gắn quyen vào `muc`); trang hàng Fetch (`sm.js:299`, `:315`, `:333`), hàng Push (`:1069-1074`), Fill push (`:933-941`) | M |
| AC-381 | `midnight.py:228-251` (+`field`), `goi_y.py:36-45`, `sm.py:238-293`, `:509-553`; trang `sm.js:350-378`, `:427-433`, `:447-475`, `:650`, `:715-807`; trang cũ `secret.js:152`, `:195` | **L** nếu gồm Fill; M nếu Fill để FR sau |
| AC-382 | `sm.py:594`, `goi_y.py:41-44`, `sm.js:448`, `:458-459`, `secret.js:68-86` | S |
| AC-383 | xoá `prod_session` khỏi `midnight.py:25`, `:233`, `:262`, `:328`; `goi_y.py:9`, `:39`; `sm.py:20`, `:317`, `:594`; giữ `confirm.typed` (`midnight.py:259`), mã ở `sm.py:317`, gõ env ở `sm.py:482` | S |
| AC-387 (phần mình) | `tests/sm_prod.py:61`, `:193-200` (ca_vai), `man/secret/tests/sm_trang.test.cjs:64-67`, `sm_do.test.cjs:53-55`, `:395-450`; xoá `man/secret/tests/e2e_sm_hold_wk.sh` (AC-333 đã bị thay từ D-GH-4) | S |

## 8. Phụ thuộc chủ khác
- **jig-svc-loi (AC-362):** xoá `/sm/*` khỏi `PROD_WRITE` (`cau/prod_session.py:291-292`) và chặn ở `cau/server.py:119`. Phải cùng đợt hoặc sau AC-383, trước AC-363.
- **jig-svc-setup (AC-363, AC-364):** xoá `cau/prod_session.py` chỉ SAU AC-383. Hộp PROD access gọi `nguon/aws` `prod_ready()` (mình cung cấp), nút Sign in AWS dùng `cai_dat.py:325-341` (PKCE) hay `sso.start` — chốt một đường để khỏi hai luồng đăng nhập.
- **jig-svc-vo (AC-366):** thành phần nút PROD phải có trước AC-379/380. (AC-367) Connections gọi cùng `prod_ready()`. (AC-368) `activity.log_action` cần trường danh tính; Secrets truyền «profile · ARN» từ hàm AC-355 ở Fetch, Push, reveal PROD, và dòng AccessDenied. `cau/activity.py` STATUS_KIND chưa có «reveal», «compare-env» (bẫy 03/12).
- **Authority:** Q-S1, Q-S2, Q-S3, Q-S4 dưới.

## 9. Test đỏ / mồ côi
- `tests/sm_prod.py` — chủ: MỒ CÔI (`chu.py ai`), nhưng nằm trong `man/secret/tests/TESTS` và `nguon/aws/TESTS`. `ca_vai` (`:193-200`) khẳng định `can_phien_prod` qua `prod_session.refuse_write` ⇒ đỏ khi AC-362/363 xong. Đề nghị giao jig-svc-secret, viết lại theo D-78 (Fetch/Push PROD không bị từ chối vì phiên; vẫn đòi gõ env + mã).
- `man/secret/tests/sm_trang.test.cjs:64-67`, `sm_do.test.cjs:53-55`, `:395-450` (của mình): khẳng định chuỗi «Sign in to PROD…», `can_phien_prod`, `ppDangNhap` ⇒ đỏ sau AC-365/383; viết lại.
- `man/secret/tests/e2e_sm_hold_wk.sh` (của mình): AC-333 Hold to reveal đã bỏ (D-GH-4 A1); có `/phien-prod/dang-nhap`, `can_phien_prod` ⇒ xoá.
- `tests/secret_trang.test.cjs:43`, `tests/env_chung.test.cjs:19`, `tests/chon_het.test.cjs:32` (MỒ CÔI): chỉ chứa `phien: []` của `/sm/sso` (danh sách sso-session), KHÔNG liên quan phiên PROD; không đỏ.
- `man/secret/tests/sm_midnight.py`: không khẳng định chốt phiên; `cfm-prod` chỉ là tên profile.

## 10. Falsifier cần sửa
- **AC-379:** «còn chữ Sign in to PROD» đúng, nhưng thêm: «aws giả `sts` rc=0 mà Fetch/Push PROD vẫn tắt thì sai» (ca ngược) và «nút Sign in AWS chạy `sso login` khi `sts` rc=0 thì sai» (khớp AC-355). Bỏ yêu cầu đặt Sign in AWS trong ngăn kéo Keys (đọc tệp, không gọi AWS).
- **AC-380:** thêm ca đọc: «S2 GetSecretValue AccessDenied → Fetch của S2 bật, hoặc Fetch all gửi S2 thì sai»; ca không simulate được theo Q-S1; «một lần mở PROD sinh hơn một tiến trình simulate cho cùng profile trong 10 phút thì sai» (cache).
- **AC-381:** thêm Fill secrets (`/sm/truong`) vào phạm vi, falsifier «GET /sm/truong?env=prod trả `gt` khác rỗng thì sai»; «`/sm/so-env` với một bên PROD trả `va`/`vb`/`goi_y` của PROD thì sai»; «Show field A ghi Activity không có tên field thì sai».
- **AC-382:** thêm «POST /sm/them-thieu nguồn PROD, field bí mật, `cach:'chep'` được chấp nhận thì sai» (cầu, không chỉ hộp) và «trang cũ `/secret?cu=1` chép được thì sai».
- **AC-383:** thêm «gõ sai PROD hoặc sai mã ở Fetch/Push/xoá PROD mà đi qua thì sai» (giữ FR-171).

## 11. Câu hỏi cho Authority
- **Q-S1** Role PROD không có quyền simulate IAM: C-PROD-2 nói `null` = tắt ⇒ Push PROD tắt vĩnh viễn với người có permission set hẹp. Đề xuất: Push bật kèm ghi chú «Write access not checked: your role cannot read IAM policies», AccessDenied lần đầu ghi `false`. Hay giữ tắt?
- **Q-S2** Field thường (không bí mật) từ PROD có được chép sang env khác không (chữ chốt: được; prototype `:480`: không)? Đề xuất: được, sau khi Show field đó.
- **Q-S3** AC-381 có gồm Fill secrets ở PROD không? Nếu có: AC-381 cỡ L, nên tách AC riêng cho Fill.
- **Q-S4** Trang 1.22 `/secret?cu=1` (`secret.js`) còn giữ không? Còn thì AC-381/382 phải áp ở đó; bỏ thì nên có AC xoá.
