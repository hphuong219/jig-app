# XÉT PRD «giảm gọi» — màn Secrets — jig-svc-secret (2026-12-17)

Nhánh `release/2.4.4` (02c6c6e). Chỉ đọc mã, không sửa. Mỗi mục ghi: **giữ / sửa thành … / thêm edge … / thêm B-…**, kèm `tệp:dòng`.
Từ viết tắt: «đỏ bây giờ» = falsifier chạy trên mã hiện tại thì đỏ (tức AC đo được việc nó sửa).

## 0. Trả lời bốn câu hỏi

**(a) B-3, câu «other fields differ».** Câu này chỉ xét field khác của **cùng** secret.
- `sm.js:1039` chỉ lấy `mm`, là mục của đúng `s.key`. `sm.js:1043-1044` lấy `them/doi/bot/canh_bao` của riêng `mm`. Các mục khác trong `k.muc` bị bỏ, không hiện ở đâu.
- Vì vậy, khi Save and push một field, người dùng **chưa bao giờ** thấy secret khác lệch. AC-698 không làm mất thông tin nào họ đang thấy.
- Tiền đề của B-3 («có thể thấy secret khác lệch trong cùng lượt») là sai.
- Có một đổi hành vi thật, và theo hướng tốt hơn. Hiện nay skill dry-run gặp AccessDenied, hoặc secret đang chờ xoá, ở **một secret khác** trong tệp thì `_current_value` ném lỗi (`aws_sm.py:631-637`). Cả dry-run hỏng theo: `sm.py:377-378` trả «Could not compare with AWS…», nên Save and push field đúng cũng bị chặn. Có `--keys` thì hết chặn. Xem B-3 viết lại ở §3.

**(b) AC-703, `owner.spawn` và lỗi xuất DevOps.**
- `owner.spawn` có sẵn ở `cau/owner.py:42-49`, do jig-svc-vo làm chủ, không phải lõi. Nó chép contextvars và `du_an.pin()`, và màn Secrets đang dùng nó (`midnight.py:124`, `sm.py:772`, `sm_ds.py:152`). Gọi được ngay, không cần sửa của ai. `cau/export.py` (chủ jig-svc-setup) cũng không đổi.
- **Lỗi xuất hiện nay không báo ở đâu cả.** Giá trị trả về của `export.run_export()` bị bỏ ở cả ba chỗ gọi: `midnight.py:411` (Fetch), `sm.py:589` (Add missing, **không phải Push**), `sm.py:650` (Save). Push không gọi xuất. Chỉ Setup báo lỗi xuất (`cau/export.py:44-45`).
- Như vậy cột «Trước» của B-6 («lỗi xuất hiện ngay trong kết quả») sai, và falsifier thứ ba của AC-703 («xuất lỗi mà người dùng không thấy ở đâu») cũng đỏ trên mã hiện tại.
- Thay đổi người dùng thấy được thật sự lại là chỗ khác. Hiện nay `run_export()` chạy **trong lúc giữ `sm_lock`** (`midnight.py:362-417`, `sm.py:564-592`, `sm.py:637-653`). Trong lúc đang xuất (tối đa 60 s, `export.py:26`), Fetch, Save hay Add missing thứ hai bị từ chối «A fetch or save is already running». Chạy nền thì hết từ chối này.

**(c) E-S6, Filters theo tiền tố env.** An toàn, nhưng lý do PRD ghi là sai, và lợi gần như bằng 0. Đề nghị **bỏ Filters khỏi AC-702**.
- Secret không mang tiền tố env vốn đã bị loại ở `sm_boto.py:100-102` (`env_of` dùng regex `^env[/-]`, phân biệt hoa thường). Nó không vào `own`, cũng không đếm vào `hidden`. Vậy câu «secret không theo tiền tố env hay khác hoa thường sẽ mất» là sai: lọc hay không thì tập kết quả vẫn như nhau.
- Skill đã ghim dùng đúng cách này với dữ liệu thật: `Filters=[{"Key":"name","Values":[env]}]` rồi lọc lại bằng regex (`aws_sm.py:300-304`, `:461`). Đó là bằng chứng `name` lọc theo tiền tố và không làm sót secret.
- Lợi: `list_secrets` trả 100 secret mỗi trang. Lọc chỉ bớt các secret không mang tiền tố env, vì secret của workspace khác cũng mang tiền tố `sit/`. Account dưới 100 secret thì lợi 0, account vài trăm thì bớt 1-2 trang. GetSecretValue mới là chỗ tốn thời gian.
- Rủi ro: `Values` tối đa 10 giá trị mỗi filter. Dùng cả `sit/` lẫn `sit-` với 5 env là chạm trần. Trên .203 cũng không kiểm được ngữ nghĩa thật vì không có AWS thật (`quyet-dinh` 2026-12-08).
- Nếu vẫn giữ: chép **đúng khuôn của skill** (`Values` = tên env trần, mỗi env một giá trị, ≤ 10), giữ `env_of` lọc lại. Falsifier: `own` và `hidden` khác bản không lọc trên boto3 giả có secret `SIT/x`, `x/sit-y`, `sitx/y`.

**(d) AC-701, nhớ profile `sm-prof-<ws>`.** Đã có.
- Trang ghi khi chọn profile (`sm.js:241`) và đọc lại ở `sm.js:127` và `sm.js:163`.
- Khoá là `wsKey() = JIG.ws().ma || W.du_an || 'all'` (`sm.js:24`). Khi `JIG.ws().ma` có sẵn (shell đã nạp), trang biết khoá trước khi `/sm/profile` trả. Thiếu nó thì khoá phải chờ `W` từ `/sm/profile`. Lúc đó không được gọi `/sm/ds` sớm theo khoá `'all'`, kẻo đọc nhầm profile của workspace khác (xem edge E-S10).

## 1. Từng AC

### AC-698 (Save and push một field chỉ dry-run secret đó)
- **Giữ** việc và tệp: `sm.js:1038`, `midnight.py:423-437`, `sm.py:362-376`. Thêm tham số `keys` vào `sm_push_plan`, truyền `--keys` cho skill. Skill hỗ trợ sẵn ở `aws_sm.py:662-664`, không phải sửa skill.
- **Sửa** falsifier 2 thành: «`muc` có mục khác `s.key`; hoặc `push_plans[ma]["khoa"]` chứa key khác `s.key`».
- **Thêm** falsifier: «một secret khác trong tệp bị AccessDenied hay đang chờ xoá mà Save and push field của secret đúng vẫn báo "Could not compare with AWS"». Bây giờ: đỏ (đây là B-3 mới).
- **Thêm** edge E-S1b: `s.key` không còn trong tệp giữa `/sm/luu` và `/sm/day-thu` (Fetch chen vào). Skill khi đó in «Key chỉ định nhưng không có trong file» và trả `items` rỗng (`aws_sm.py:665,700`). Trang **không được** báo «AWS already has this value» (`sm.js:1040`), mà phải báo lỗi. Hiện nay ca này không xảy ra, vì dry-run cả tệp luôn có mục.
- **Sửa** E-S1: ký tự đặc biệt không xảy ra, vì tên secret đi qua `SECRET_NAME` `[\w/+=.@-]` (`midnight.py:35`), không có dấu phẩy, mà skill tách `--keys` theo dấu phẩy. Thay bằng: cầu kiểm `keys` theo `SECRET_NAME`, tối đa 1 key, phải có trong tệp; sai thì trả «Invalid request.».
- **Test phải đổi**: `man/secret/tests/sm_dien.test.cjs:275` đang khẳng định thân `/sm/day-thu` là `{env:'SIT'}`. Test này của mình, cập nhật trong AC.
- **Đổi hành vi**: xem B-3 viết lại ở §3.

### AC-699 (dry-run Push song song bằng `sm_boto so`)
- **Giữ** việc và ghim sha skill.
- **Sửa** cách làm, để golden đúng ngay từ cấu trúc mã. `so` **nạp các hàm của skill đã ghim** bằng `importlib` từ `client.SM_PY`: `_current_value`, `_field_diff`, `canon`, `is_empty`, `sha256_file`, `caller_identity`. Chỉ vòng lặp chạy song song, pool 8. Không chép lại các hàm đó. Nạp skill thì không có tác dụng phụ (đầu tệp chỉ có `def`; boto3 nạp trễ ở `boto()`, `aws_sm.py:70`).
- **Sửa** E-S2: skill **không có** status riêng cho AccessDenied, secret đang chờ xoá (InvalidRequest) hay lỗi khác. Nó ném lỗi và cả dry-run hỏng (`aws_sm.py:631-637`, không bắt ở `:668-671`). Golden vì vậy là: một secret hỏng thì cả lệnh rc ≠ 0, cầu trả đúng câu «Could not compare with AWS. See the log. SSO has usually expired.» (`sm.py:378`). Không được đổi thành status theo từng secret; muốn đổi thì phải ghi B-… mới.
- **Giữ** E-S3. Nạp `canon` của skill thì sha giống hệt. Phải giữ `current_sha256` của secret NOT_FOUND là `sha256("null")`, như `aws_sm.py:673`.
- **Thêm** edge E-S2b, khuôn plan: `so` phải ra đủ `kind`, `created_at`, `profile`, `region`, `account` (từ `caller_identity`), `file` (đường tuyệt đối), `file_sha256`, `items[{secret_key,status,detail,current_sha256,binary}]`. Lý do: `sm.py:380-381` và `upload_execute` (`aws_sm.py:709-731`) đọc các khoá này. `caller_identity` hỏng (SSO) thì rc ≠ 0, cùng câu.
- **Thêm** edge E-S2c: skill thiếu (`client.py:24-25`, 127, `MISSING_SKILL`) thì `so` cũng phải hỏng. Như vậy không có chuyện dry-run qua được mà `--execute` không chạy.
- **Thêm** edge E-S2d, test giả: dry-run đang được giả theo đường skill (`CAU_AWS_PY`) ở `tests/sm_prod.py:151,314` (mồ côi), `tests/pham_vi.py:262`, `tests/khung_huy.py:144-151`, `tests/sm_dien.py:30`, cùng các e2e dùng `tests/e2e_secret_midnight_gia.py`, nơi `boto_gia.py` thay `sm_boto`. Chuyển sang `sm_boto so` thì các test này phải giả cả `so`, nếu không sẽ đỏ hoặc mất phép thử. Ai làm `tests/sm_prod.py` (mồ côi): xem §4.
- **Thêm** B-10: khoá `log` của `/sm/day-thu` đổi nội dung (bảng tiếng Việt của skill → bản tóm của `so`). Trang không hiện `log` (`sm.js`: không có chỗ đọc), nhưng đó vẫn là đổi khuôn nội dung. Ghi chú, không cần Q.
- Falsifier «> 1,0 s»: giữ. Ước tính: 36/8 = 5 vòng × 0,1 s + sts + khởi tiến trình ≈ 0,7-0,8 s, nên ngưỡng hơi sát. Bây giờ: đỏ (≈ 3,7 s).

### AC-700 (PROD kiểm quyền ghi song song với dry-run)
- **Sửa** việc. «Khởi `check_later` trước `sm_push_plan`» thì không đủ, vì hai lẽ.
  1. Cần ARN từ danh sách: `_push_rights` gọi `secrets()` ở `midnight.py:442`. Danh sách lạnh (đệm 60 s đã hết) mà gọi `secrets()` **trước** plan thì cộng thêm thời gian list. Phải chạy `secrets()` → `_rights(wait=False)` (tự gọi `check_later`, `midnight.py:239`) **trong một luồng `owner.spawn`, song song với** `sm_push_plan`.
  2. `sm_ds.permissions(wait)` không chờ lượt `check_later` đang chạy (`sm_ds.py:107-118`; `_quyen_chay` chỉ chặn chồng giữa các `check_later` với nhau, `:141-144`), nên sẽ chạy **lượt `quyen` thứ hai**. Phải thêm single-flight ở `sm_ds`: `permissions` gặp lượt đang chạy của cùng `(profile, role)` thì chờ nó.
- **Thêm** falsifier: «một `/sm/day-thu` PROD chạy > 1 tiến trình `quyen`». Bây giờ chưa đỏ vì đang tuần tự, nhưng sẽ đỏ nếu chỉ làm đúng chữ của PRD.
- **Thêm** edge E-S9: plan hỏng, hoặc `khoa`, thì luồng quyền đã khởi vẫn chạy xong và ghi đệm (vô hại). Không được ghi `chan` vào job không tồn tại.
- Bây giờ: falsifier 1 đỏ (≈ 2 s).

### AC-701 (mở màn không chờ nối tiếp)
- (a) **Sửa**: khung xương chỉ gồm đầu trang và thân xương, **không vẽ tab**. Tab (`sm.js:111-114`) và `hasProd()` cần `ENVS` của `/sm/profile`. Lối «View in Secrets» (`sm.js:103`, `ui.tab='matrix'`) cũng cần `ENVS`.
- **Thêm** edge E-S11: `W` là biến module, còn giữ của Project trước. Khung xương mà vẽ `project=${W.tag}` (`sm.js:108`) sẽ hiện tag cũ sau khi đổi Project. Ô tag phải để xương cho tới khi có phản hồi.
- (b) **Sửa**: gọi `/sm/ds` sớm, nhưng **chỉ vẽ sau khi `/sm/profile` trả**, khi `pickCur()` vẫn là profile đó và `status==='ok'`. Nếu không thì bỏ kết quả. Làm vậy thì B-4 chỉ còn phần khung xương (xem §3).
  - Phía cầu đã chặn được profile bị gỡ: `secrets()` → `_profile()` (`midnight.py:269-273`) tính lại `profiles()`.
  - Nhưng hai request song song sẽ cùng chạy `sso.sts` cho cùng profile, vì `sso.sts` không có single-flight (`sso.py:114-145`). Phải thêm single-flight, nếu không mỗi lần mở màn tốn 2 tiến trình `who`.
- **Thêm** edge E-S10: thiếu `JIG.ws().ma` (khoá `'all'`) thì không gọi sớm.
- **Thêm** edge E-S12, ràng buộc với AC-665 (đây là chỗ «sửa chỗ này chết chỗ khác»): single-flight của `sts` **không được** cho lời gọi `fresh=True` dùng chung kết quả của lượt không-fresh đang chạy. Sign in (`sso.py:241`) phải luôn chạy `who` mới; test `sm_midnight.py:550-566` đếm `dong("who")==1`. Cũng vậy, `forget()` gọi giữa chừng (Sign in, `prod.py:91`) thì kết quả của lượt đang chạy không được ghi đè vào đệm như còn mới. Mã hiện tại có sẵn chạy đua này (`sso.py:142-144`); single-flight sẽ làm nó lộ rõ hơn.
- (c) **Giữ**, thêm ràng buộc: mỗi việc trong pool chạy trong `contextvars.copy_context()`. Lý do: `sts` dựng env con bằng `owner.child_env` → `du_an.code()` (`owner.py:31-33`). Thứ tự `out` giữ theo `sorted(items)` (`sso.py:90`). Pool ≤ 8 (D-125). Phải giữ hợp đồng với vo: chữ ký và nghĩa của `sso.profiles/sts/forget/session_ok` không đổi (`cau/connections.py:73,78`).
- (d) **Sửa** falsifier «`/sm/fetch-mot` đọc `~/.aws/config` > 1 lần».
  - Mã hiện tại: `fetch` → `secrets()` → `_profile()` → `profiles()` (`midnight.py:351,269`), rồi lại `_profile()` ở `midnight.py:361`. Trong `profiles()` còn có lần gọi `sso.profiles(check=…)` thứ hai khi có profile quá hạn (`midnight.py:159`).
  - Nên ghi rõ: «khi mọi profile còn hạn: ≤ 1 lần `cai_dat.read_aws`; khi có profile quá hạn: ≤ 2 lần». Hoặc truyền `items` vào lần kiểm thứ hai.
  - Nhớ trong một request phải qua contextvar, không dùng dict module (E-0.5), và không giữ sang request sau, vì D-76 S2 dựa vào `new` ở `midnight.py:117-119`.
- **Thêm** falsifier: «mở màn có profile đã nhớ chạy > 1 tiến trình `who` cho cùng profile».
- **Test phải đổi**: `man/secret/tests/trang_thai.cjs:70-71` và `sm_do.test.cjs` (thứ tự request), `make do-1-1 MAN=secret` (E-0.11).
- Bây giờ: falsifier 1 đỏ (≈ 3 s); khung xương: đỏ (`sm.js:105` chờ rồi mới vẽ).

### AC-702 (liệt kê chỉ đọc lại secret đã đổi)
- **Sửa** khoá đệm: dùng **ARN** (đã có ở `sm_boto.py:114`) thay cho tên secret.
  - ARN mang account và hậu tố ngẫu nhiên, nên xoá rồi tạo lại cùng tên ra ARN khác.
  - Profile bị trỏ sang account khác trong `~/.aws/config` (Setup › Add profiles) cũng không lẫn.
  - Cách làm: cầu truyền `{arn: changed_raw}` qua stdin của `_run` (thêm `input=`, `sm_ds.py:38`).
- **Sửa**: so `LastChangedDate` **đủ độ chính xác** (chuỗi ISO hay float), không dùng `changed` đã cắt về giây (`sm_boto.py:114`, `int(timestamp())`). Lý do: hai lần Put trong cùng một giây thì bản cắt giây không phân biệt được.
- **Thêm** edge E-S7b: secret chưa từng đổi thì `LastChangedDate` vắng và mã đang lấy `CreatedDate` (`sm_boto.py:113`). Đệm phải theo đúng trường đã dùng; khi trường vắng thì coi là «chưa biết» và đọc.
- **Thêm** edge E-S7c: secret có `keys=None` (AccessDenied hay lỗi khác) thì **không đệm**, lượt sau đọc lại. Làm vậy thì khi quyền được cấp thêm, Fetch tự mở lại mà không cần Refresh. Cái giá: mỗi lượt list vẫn tốn 1 lời gọi cho mỗi secret bị từ chối.
- **Thêm** edge E-S7d: đệm này nằm ngoài `runner.memo("sm-ds:")` (`midnight.py:275`). Refresh (`moi`) phải bỏ cả hai. Lượt làm mới nền của AC-451 (`cu_toi_da=600`) dùng đệm ARN như lượt thường. Đệm có khoá (lock) và trần kích thước.
- **Bỏ** phần Filters (xem §0c). E-S6 viết lại theo §0c, hoặc xoá.
- Bây giờ: falsifier 1 đỏ.

### AC-703 (xuất DevOps chạy nền)
- **Sửa** phần «Việc»: chỗ gọi là Fetch (`midnight.py:411`), Save (`sm.py:650`) và **Add missing** (`sm.py:589`), không phải Push.
- **Sửa** falsifier 3: hiện nay lỗi xuất không báo ở đâu cả (§0b). Có ba hướng:
  - (i) đổi thành «xuất lỗi mà không có dòng nhật ký cầu `XUAT loi`». Dòng này không hiện trên trang, nên không phải B-…;
  - (ii) muốn hiện lỗi ở Activity thì cần một kiểu mới trong `STATUS_KIND` của jig-svc-vo (`cau/activity.py`, hop-dong 2026-12-03). Đây là thêm hành vi, phải ghi B-…;
  - (iii) giữ y như hiện nay: không báo.
- **Đề nghị** (iii). Q1-1 khi đó còn một câu: «có muốn **thêm** báo lỗi xuất không?», chứ không phải «lỗi chuyển đi đâu».
- **Thêm** edge E-S8b: luồng nền chạy **sau khi nhả `sm_lock`**, qua `owner.spawn`, để giữ Project của request. `devops_xuat` đọc tệp secret trong lúc Fetch sau đang ghi thì an toàn, vì mọi chỗ ghi đều ghi tạm rồi đổi tên (`sm.py:526-529`, `midnight.py:403-406`).
- **Thêm** edge E-S8c: khoá chồng nằm ở phía Secrets: một cờ đang chạy cộng một cờ «chạy thêm một lượt» (gộp, như `_loc_again` ở `midnight.py:87,103`). Lượt nền mang Project của lượt gọi cuối.
- **Thêm** edge E-S8d: test đang vá `sm.export.run_export` theo tên thuộc tính (`sm_repo_dung.py:106-113`, `tests/cai_dat.py:1222-1272`). Hàm nền phải gọi `export.run_export` lúc chạy, không giữ tham chiếu từ lúc nạp module, để các bản vá này còn hiệu lực.
- **Thêm** B-6 viết lại (§3).

### AC-704 (Compare with code, pool GitLab 8)
- **Giữ** việc (`doi_chieu_env.py:142`, `:196`). `J.GitLab` không giữ kết nối (`jenkins.py:291-297`, mỗi lời gọi một `http`), nên dùng được từ nhiều luồng. Mỗi repo một thư mục `.tam` riêng (`doi_chieu_env.py:49-50`, `:84-85`).
- **Sửa** falsifier 1: trên mã hiện tại nó **không đỏ**.
  - Mã nguồn đã có trong đệm (1 GET mỗi repo): pool 4 → 3 vòng × 0,3 s = 0,9 s, đã dưới 1 s.
  - Kéo lạnh (thêm archive): 3 × 0,6 = 1,8 s → pool 8 còn 2 × 0,6 = 1,2 s.
  - Đề nghị hai ngưỡng: «có đệm: > 0,75 s là sai; lạnh: > 1,4 s là sai». Đo từ dòng stderr «Pulling code» tới dòng kế tiếp, không tính `to_chuc.export_env()` (`doi_chieu_env.py:27`).
- **Sửa** falsifier 3: «429 làm hỏng cả lượt» đã không xảy ra (`doi_chieu_env.py:191-193`, lỗi chỉ gắn vào repo đó). Giữ làm phép chặn lùi, không tính là bằng chứng.
- **Thêm** edge E-S13: RAM đỉnh. Archive giữ nguyên trong bộ nhớ (`body`) trong lúc giải nén, nên 8 luồng là gấp đôi 4. Ghi số đo vào `do.md`. Thứ tự dòng «Code ready» vốn đã không cố định với pool 4, nên không đổi.

### AC-705 (Sign in nhớ phiên bản AWS CLI)
- **Sửa** khoá nhớ thành `(realpath(aws), mtime, size)`. `cai_dat.aws_cli()` thường trả symlink Homebrew; `brew upgrade` đổi đích của symlink, nên phải theo `realpath`. Chỉ nhớ khi đọc ra được phiên bản, không nhớ `(0,0)` (`sso.py:204-207`).
- Bây giờ: đỏ.

### AC-516 (kế thừa)
- **Giữ** nguyên (D-127). Thêm hai edge:
  - E-S14: `sso.remember` (chưa có trong `sso.py`) chỉ ghi khi rc=0, và không ghi đè lượt `fresh` mới hơn (cùng luật E-S12).
  - E-S15: e2e giả `boto_gia.py` phải học `probe`; `e2e_secret_midnight_gia.py` vẫn xanh.

## 2. Edge chung E-0.* áp vào Secrets
- **E-0.2**: `sm_boto.client()` gọi `sys.exit(1)` khi thiếu boto3 (`sm_boto.py:72-73`). `so` phải dựng client **một lần, trước pool**, như `cmd_get` (`sm_boto.py:137-139`). Lỗi đầu tiên theo thứ tự tên quyết định mã thoát, như `sm_boto.py:156`.
- **E-0.3**: luồng mới ở cầu gồm luồng quyền (AC-700), pool sts (AC-701c) và xuất nền (AC-703). Tất cả phải qua `owner.spawn` hoặc `copy_context()`. Tiến trình `sm_boto` không cần, vì Project đi qua `JIG_DU_AN`.
- **E-0.4**: AC-698 vẫn qua `prodOk(E)` ở trang (`sm.js:1033`) và `_write_denied` ở cầu (`sm.py:421`). AC-700 không bỏ `prod_row()` (`midnight.py:428`).
- **E-0.10**, đệm mới thêm ở PRD này và chỗ bỏ:
  - đệm ARN (AC-702): bỏ khi Refresh;
  - single-flight của sts và quyen: không phải đệm, nhưng phải chịu `forget`;
  - nhớ phiên bản CLI (AC-705): bỏ khi `mtime` đổi.
  - Push thành công không cần bỏ đệm ARN, vì `LastChangedDate` tự đổi.
- **E-0.11**: thêm đáp giả cho `/sm/ds` gọi sớm và cho `/sm/day-thu` có `keys`, ở `trang_thai.cjs` và `so_dom.cjs`.
- **E-0.12**:
  - AC-691 (Jenkins) phải đưa vào golden cả các trường `rc`, `sha`, `so` của hàng bảng (`jenkins_cfm.py:356`). Secrets đọc chúng ở `sm.py:667-668` (`compare_ref`) và `sm.py:679-680` (`mark_builds`). Danh sách trường golden trong AC-691 (`tt, buoc, dau, tu_choi, hong`) đang thiếu ba trường này.
  - Test bên dùng: `man/secret/tests/sm_cmp_jenkins.py`.

## 3. Thay đổi hành vi (§6): sửa và thêm
- **B-3 sửa thành:** «Trước: Save and push một field chạy dry-run cả tệp. Một secret **khác** trong tệp bị AccessDenied hay đang chờ xoá thì cả dry-run hỏng, và field đúng cũng không đẩy được ("Could not compare with AWS"). Sau: chỉ secret đang sửa được so, nên secret khác hỏng không còn chặn. Câu "other fields differ" vẫn chỉ xét field của cùng secret, như trước (`sm.js:1043-1044`).» Ai quyết: sửa lỗi, không cần Q.
- **B-4 thu hẹp:** chỉ còn khung xương hiện ngay. Danh sách của profile đã nhớ **không** vẽ trước khi `/sm/profile` xác nhận (AC-701b đã sửa). Nếu Authority chấp nhận cách này thì Q1-4 có thể bỏ.
- **B-5 giữ, thêm một ý:** secret AWS từ chối đọc không vào đệm (E-S7c), nên quyền được cấp thêm sẽ hiện ra ở lượt list kế tiếp, không cần chờ Refresh.
- **B-6 sửa thành:** «Trước: Fetch, Save, Add missing chờ xuất DevOps xong (tối đa 60 s). Trong lúc đó Fetch hay Save thứ hai bị từ chối "already running". Lỗi xuất **không** hiện ở đâu (`midnight.py:411`, `sm.py:589,650` bỏ giá trị trả về). Sau: trả ngay, xuất chạy nền, không còn bị từ chối "already running" vì đang xuất. Lỗi xuất vẫn không hiện, như trước.» Q1-1 đổi thành: «có thêm báo lỗi xuất (toast hay Activity) không? Nếu có thì cần vo thêm kiểu vào `STATUS_KIND`.»
- **B-10 (mới, AC-699):** khoá `log` của `/sm/day-thu` đổi nội dung (không còn bảng của skill). Trang không hiện khoá này. Ghi chú.
- **AC ghi «không đổi» mà thật ra có đổi:**
  - AC-699: B-10.
  - AC-704: RAM đỉnh (E-S13), không thấy được trên trang.
  - AC-700, AC-705: không đổi.

## 4. Chủ khác, lõi, stack
- **Lõi:** không cần. `owner.spawn` thuộc vo, chỉ gọi, không sửa. `cau/runner.py` không đụng.
- **jig-svc-vo:** chỉ khi Q1-1 chọn hiện lỗi xuất ở Activity, phải thêm một kiểu vào `STATUS_KIND`.
- **jig-svc-jenkins (AC-691):** thêm `rc`, `sha`, `so` vào golden; chạy lại `man/secret/tests/sm_cmp_jenkins.py`.
- **jig-svc-setup:** không. `cau/export.py` không đổi. Keychain của Compare đi theo AC-503 (D-126).
- **Mồ côi:** `tests/sm_prod.py` (`chu.py ai` báo MỒ CÔI) đang giả dry-run qua skill. AC-699 phải sửa nó. Đề nghị lead giao tệp này cho jig-svc-secret trong `chu.toml`, hoặc cho phép sửa trong phạm vi AC-699.
- **Stack:** không thêm gì (stdlib `concurrent.futures`, `importlib`, boto3 có sẵn).
- **pham_vi:** các AC thêm luồng hay đệm module ở `nguon/aws` (AC-699 không; AC-700, AC-701c, AC-702, AC-705 có) thì khai ở PLAN, theo `bay.md`.
