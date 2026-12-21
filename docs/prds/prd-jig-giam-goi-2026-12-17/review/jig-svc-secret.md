# Review mã 2.4.4 — jig-svc-secret

Phạm vi: `git diff origin/main...release/2.4.4 --` các tệp `nguon/aws/sm_boto.py`, `nguon/aws/sm_ds.py`, `nguon/aws/sso.py`,
`man/secret/cau/{midnight,sm,xuat_nen,__init__}.py`, `man/secret/trang/sm.js` và `doi_chieu_env.py`.
Các AC trong phạm vi: AC-516, AC-698..AC-705. Dòng dẫn theo `release/2.4.4`. Chỉ đọc mã, không chạy test.

**Kết luận:** không thấy lỗi chặn phát hành 2.4.4.
- Không có deadlock. Thứ tự khoá là `_ten_khoa_lock` rồi `_quyen_khoa`; `forget()` lấy hai khoá lần lượt, không lồng.
- Không có value nào ra khỏi tiến trình `sm_boto`. Không có câu mới nào lộ account id.
- Các thế hệ của `forget()` chặn đúng lượt cũ ghi đè.
- Có 1 điểm **vừa (nghi)** và 6 điểm nhẹ.

## Đã kiểm, đúng

### sso.sts — single-flight (AC-701, E-S10)
- `fresh` luôn mở lượt mới và thay chỗ lượt cũ (`sso.py:140-149`).
- Lượt cũ xong sau không ghi `_sts_memo`, vì `_sts_bay.get(profile) is b` sai. Lượt fresh xong trước thì lượt cũ cũng không đè được.
- `forget()` gỡ `_sts_bay` và tăng thế hệ. Request không fresh đến sau `forget()` tự mở lượt mới, không gộp vào lượt cũ.
- Người chờ có trần `STS_LIMIT+2`.

### sso.remember / sts_gen (AC-516, E-S20)
- Chỉ ghi khi có arn.
- Thế hệ được chụp **trước** probe (`midnight.py:100`).
- Không đè bản nhớ có `luc >= luc0`, nên không đè được lượt fresh mới hơn, kể cả khi lượt đó rc≠0.

### sm_ds.permissions — single-flight (AC-700, E-S8)
- Khoá theo (profile, role).
- Chỉ gộp khi cùng thế hệ và tập ARN là tập con của lượt đang chạy.
- Lượt chủ luôn gỡ `_quyen_bay` trong `finally`.
- `_check` chỉ ghi bản nhớ khi thế hệ chưa đổi.
- Lượt `_rights_early`, `check_later` (do `secrets()` mở) và `_push_rights` dùng cùng tập ARN PROD, nên chỉ chạy một tiến trình `quyen`.
- `_rights_early` không ghi `chan`.

### sm_ds._ten_khoa (AC-702)
- Chỉ giữ ARN, mốc và tên key. Không giữ value, không giữ doc.
- Secret bị từ chối, lỗi hay NotFound thì stamp rỗng, không vào bản nhớ.
- Xoá rồi tạo lại cùng tên sẽ đổi ARN, nên không dùng bản cũ.
- Có trần 4000 mục mỗi profile và 32 profile.
- `forget(pid)` bỏ bản nhớ.
- Lượt list bắt đầu trước `forget` không ghi lại (`sm_ds.py:98-115`).
- Trang chỉ xét `doc === false` (`sm.js:63`), nên `doc: null` của mục lấy từ bản nhớ không làm sai nút.

### sm_boto so (AC-699)
- Chuỗi `detail`, `current_sha256`, khuôn plan, `PLANS_DIR` (`__file__` là `client.SM_PY`), vùng mặc định và `not_in_file` đều y `cmd_upload` của skill (`aws_sm.py:655-703`).
- SystemExit của `caller_identity` chạy ở luồng chính.
- Client dựng một lần trước pool.
- `--execute` vẫn đi skill, và dùng `job_plan["chu"]` đã chụp (`sm.py:425`). Plan một key của Save and push không lẫn vào tab Push.

### AC-698
- `_one_key` kiểm list đúng một tên, khớp `SECRET_NAME` (không có dấu phẩy, nên `--keys` không bị tách sai) và có trong tệp.
- `sm_push_plan` so lại tập key của plan (E-S2).
- Tab Push không gửi `keys`.

### AC-703
- Cả ba chỗ gọi xuất chỉ spawn ở đường thành công, sau `finally: sm_lock.release()`.
- Có `runner.task("")`.
- Gọi `export.run_export` theo tên lúc chạy.
- `devops_xuat` không phụ thuộc Project đang dùng, nên lượt chạy thêm của AC-715 (luồng của người gọi đầu) không sai Project.
- Nhật ký chỉ ghi "loi" hoặc tên kiểu lỗi.

### AC-701 (trang)
- PRE chỉ được dùng ở lần `load()` đầu khi cùng `id`, cùng `ws`, không fresh và `p.status === 'ok'`. Profile hết phiên rẽ nhánh trước khi đụng PRE.
- Thiếu `JIG.ws().ma` thì không gọi sớm (E-S9).
- `_mot_lan` chỉ bọc `secrets`, `fetch` và `push_plan`. `/sm/profile` không nhớ.
- Các luồng `owner.spawn` mang bản sao ngữ cảnh (gồm `_locate_one`, `_export_bg`, `run_compare`, `check_later`) không gọi `midnight.profiles`. Riêng `_rights_early` gọi, và dùng đúng bản của request.

### Probe (AC-516)
- Câu lỗi đã che 12 chữ số (`sm_ds.py:153`, `midnight.py:104`).
- `arn` và `account` chỉ đi stdout → `sso.remember`, không vào log hay Activity.
- Tập env và mẫu `^env[/-]` y `cmd_locate`.

### Khác
- AC-704: `SystemExit` của `die()` chỉ làm hỏng repo đó.
- AC-705: bản nhớ theo (realpath, mtime_ns, size); không nhớ `(0,0)`.

## Phát hiện

### S-1 (vừa, nghi; không chặn): làm mới SSO token song song có thể đánh dấu oan một profile là «chưa đăng nhập»
- **Chỗ:**
  - `sm_boto.py:225-252`: probe, mỗi profile một `boto3.Session` trên pool 8, trong một tiến trình.
  - `sso.py:108-112`: AC-701, nhiều tiến trình `who` song song.
- **Kịch bản (nghi):**
  1. Nhiều profile dùng chung một `sso-session`, và access token sắp hết hạn (botocore làm mới khi còn dưới khoảng 15 phút).
  2. 8 luồng hay tiến trình cùng gọi CreateToken rồi cùng ghi `~/.aws/sso/cache/<hash>.json`.
  3. Một luồng đọc đúng lúc tệp đang được ghi dở thì botocore coi như không có token, ném `SSOTokenLoadError`.
- **Hậu quả:**
  - Ở probe, profile bị gán st «sso», nên `aws.measured[env]` thiếu profile đó cho tới hết `LOCATE_TTL` (10 phút).
  - Ở `sso.profiles`, profile hiện «expired» tới lần sts sau (60 giây).
- **Trước 2.4.4:** `locate` và sts chạy tuần tự, không có ghi chồng.
- **Chưa kiểm:** chưa đọc được botocore trong venv (Mac này không có), nên chưa biết `JSONFileCache` có ghi nguyên tử không, và refresh token có bị xoay vòng (dùng một lần) không.
- **AC đề xuất:** «Dò env và sts song song không làm một profile còn phiên bị báo chưa đăng nhập khi token SSO đang được làm mới.»
  - Cách vá gợi ý: gom theo `sso_session`; mỗi session chạy sts của một profile trước, rồi mới song song phần còn lại.
  - **Falsifier:** cache SSO có `expiresAt` = now+5 phút và có refreshToken; CreateToken giả trễ 300 ms và ghi tệp không nguyên tử; 4 profile cùng session → có profile st ≠ ok.
  - **Cỡ:** S.
  - Cần QC xác nhận trên Mac thật trước (thuộc AC-711, đo trên Mac).

### S-2 (nhẹ; không chặn): lượt sts chủ ném ngoại lệ thì để lại bản ghi chết trong `_sts_bay`
- **Chỗ:** `sso.py:155-164`. Khi `_sts_run` ném, `finally` chỉ `set()` Event, không `del _sts_bay[profile]`.
- **Kịch bản:** lượt chủ ném ngoại lệ, chẳng hạn `owner.child_env` → `du_an.code()` ném (nghi: chưa thấy đường nào ném thật).
  - Từ đó mọi `sts()` không fresh gặp `b` đã set mà không có `"r"`, nên chạy `_sts_run` riêng và không ghi bản nhớ (`sso.py:151-154`).
  - Bản nhớ 60 giây và single-flight của profile đó mất cho tới `forget()` hay một lượt fresh.
- **AC đề xuất:** «Lượt sts chủ ném ngoại lệ thì lượt sau của profile đó mở lượt mới và ghi bản nhớ như thường.»
  - Cách vá: trong `finally`, dưới `_sts_lock`, `if _sts_bay.get(profile) is b: del _sts_bay[profile]`.
  - **Falsifier:** vá `_sts_run` ném một lần → gọi `sts(p)` hai lần → lần hai không ghi `_sts_memo`.
  - **Cỡ:** S.

### S-3 (nhẹ; không chặn): Refresh đến lúc một lượt list đang chạy vẫn nhận keys và doc từ bản nhớ
- **Chỗ:** `midnight.py:323,330`. `secrets(new=True)` gọi `sm_ds.forget(pid)` rồi `runner.memo(..., new)`. Theo docstring của `runner.memo`, Refresh vẫn gộp vào lượt đang chạy.
- **Kịch bản:**
  1. Đang có một `list_secrets` chạy: PRE /sm/ds, làm mới nền của AC-451, hay một request khác.
  2. Lượt đó đã gửi `--nho` với bản nhớ cũ.
  3. Người dùng bấm Refresh, gộp vào lượt đó, và nhận hàng `doc: null` với keys từ bản nhớ.
  - Quyền đọc bị thu hồi chưa hiện ở lần Refresh này, trái falsifier «Refresh không đọc lại doc» của AC-702.
  - Lượt đó không ghi bản nhớ (thế hệ đã đổi), nên Refresh lần sau thì đúng.
- **AC đề xuất:** «Refresh của Secrets luôn chạy một lượt list mới bắt đầu sau `sm_ds.forget`.»
  - Cách vá: đổi khoá memo theo thế hệ của `sm_ds`, hay `runner.delete_buffer("sm-ds:"+pid)` trước memo. Nếu cần lõi đổi ngữ nghĩa thì việc đó là của jig-svc-loi.
  - **Falsifier:** list giả trễ 1 s; gọi `secrets(pid)` ở luồng A, sau 100 ms gọi `secrets(pid, True)` → số lần GetSecretValue của lượt Refresh = 0.
  - **Cỡ:** S.

### S-4 (nhẹ; không chặn): một profile hỏng cấu hình làm hỏng cả lượt probe
- **Chỗ:** `sm_boto.py:225-252`. `one()` chỉ bắt `BotoCoreError` và `ClientError`.
- **Kịch bản (nghi):** một ngoại lệ khác từ một profile sẽ ném lại ở `dict(ex.map(...))`, chẳng hạn `KeyError` khi botocore đọc config SSO hỏng, hay `e.response` thiếu khoá.
  - Cả lệnh rc 1, nên mọi env nhận `loi_do` là dòng traceback cuối, và `aws.measured` giữ bản cũ.
  - Skill `locate` cũ cũng hỏng cả lượt, nên đây không phải hồi quy, nhưng nay một profile kéo theo mọi env.
- **AC đề xuất:** «Một profile ném ngoại lệ bất kỳ ở probe chỉ làm profile đó st=auth; profile khác vẫn được đếm.»
  - **Falsifier:** boto giả ném `ValueError` cho profile B → profile A vẫn có trong `env.sit`.
  - **Cỡ:** S.

### S-5 (nhẹ; không chặn): không còn profile SSO nào thì dò xoá sạch `aws.measured` và không báo gì
- **Chỗ:** `sm_ds.py:136-137` và `midnight.py:105-106`.
- **Kịch bản:**
  - `~/.aws/config` không còn profile SSO thì `probe` trả tập rỗng cho mọi env, nên `aws.measured[e] = set()` và `loi_do` rỗng.
  - Trước đây skill in `STATUS=NO_PROFILE`, không có `RESULT=`, nên trang có `loi_do` và `measured` giữ nguyên.
  - Hệ quả thực tế nhỏ: không có profile thì cũng không có nguồn. Chỉ mất câu báo.
- **AC đề xuất:** không cần. Nếu Authority muốn giữ câu báo: «Không có profile SSO thì `loi_do` của mọi env là "No AWS SSO profile in ~/.aws/config."»
  - **Cỡ:** S.

### S-6 (nhẹ, có từ trước; không chặn): log dry-run Push mang account id, có thể cả ARN của role và email
- **Chỗ:** `sm_boto.py:352` (`[LỖI] key: ClientError: <msg>`) và dòng `DRY-RUN upload -> account=…`. Log đi qua `sm_ds.plan_upload` → `sm.py:381` `{"loi", "log"}` → trang.
- **Kịch bản:** AccessDenied của GetSecretValue có câu «User: arn:aws:sts::<12 số>:assumed-role/<role>/<email> is not authorized…».
- **Không phải hồi quy:** skill cũ in cùng nội dung qua traceback. Probe thì đã che account id, còn đường này không che.
- **AC đề xuất (tuỳ Authority):** «Log Push trả cho trang che 12 chữ số như `loi_do`.»
  - **Falsifier:** ClientError giả có ARN đủ account → `log` không chứa 12 chữ số liền.
  - **Cỡ:** S.

### S-7 (nhẹ, nghi; không chặn): repo hỏng bằng `die()` ở Compare with code chỉ báo «1»
- **Chỗ:** `doi_chieu_env.py:139,193`. `str(SystemExit(1))` là "1". Câu của `die()` đã ra stderr của tiến trình, không vào `loi` của repo.
- **AC đề xuất:** «Repo hỏng do skill dừng thì `loi` có câu đọc được (dòng stderr cuối hay "the Jenkins skill stopped").»
  - **Cỡ:** S.
- **Nghi kèm:** D-126 ghi «GitLab ≤ 8 lời gọi đồng thời». `POOL=8` là của riêng tiến trình so, nên cùng lúc màn Git hay Waiting gọi GitLab thì tổng số lời gọi vượt 8. Cần lead xác nhận D-126 tính theo tiến trình hay theo Mac.

## Mã khớp AC
- **AC-698, AC-699, AC-702, AC-703, AC-704, AC-705, AC-516:** khớp. Không thấy thừa.
- **AC-700:** PRD ghi «`_rights(wait=False)` trong luồng spawn». Mã dùng `_rights(wait=True)` trong `_rights_early` (`midnight.py:513-520`). Kết quả tương đương: một lượt `quyen`, ghi bản nhớ. Lệch câu chữ, không lệch hành vi.
- **AC-701 (b):** khớp. (c) và (d) khớp. Chỗ còn lại là S-1.

## Chạm chủ khác
- **S-3:** nếu chọn đổi ngữ nghĩa «Refresh gộp lượt đang chạy» thì thuộc lõi (jig-svc-loi, `cau/runner.memo`). Vá trong phần mình thì không cần lõi.
- **S-1:** cần QC đo trên Mac thật (jig-svc-qc, AC-711).
