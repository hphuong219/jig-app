# PLAN PRD tăng tốc Nhóm 2 — jig-svc-secret (2026-12-10)

AC của mình: **AC-516** (FR-276, P3; Q1-12 «làm luôn»). Chỉ đọc mã, không sửa.
Mã đối chiếu: `origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c), đã chứa Nhóm 1 (`origin/perf/tang-toc-2026-12-08` 6c45270, `merge-base --is-ancestor` đúng).
Chọn nhánh này vì `sso.sts` và `_sts_memo` (AC-355) chỉ có ở đó. Số dòng bên dưới lấy theo nhánh này. AC-382 và AC-383 sẽ sửa `midnight.py` trước AC-516, nên phiên LÀM tìm chỗ sửa theo **tên hàm**, không theo số dòng.
Baseline ở 3ffdc3c: `python3 man/secret/tests/sm_midnight.py` XANH (0 hỏng), `python3 man/secret/tests/sm_boto_song_song.py` XANH.

---

## AC-516 — dò profile cho mọi env trong một tiến trình `sm_boto probe` · cỡ M

### Chữ AC (theo prd.md:84 và XÉT §1)
Khi Setup › Workspaces chưa gán profile (`setup_map()` rỗng), Midnight dò env của mọi profile SSO bằng **một** tiến trình `sm_boto.py probe`:
- mỗi profile gọi `sts` đúng một lần;
- mỗi profile gọi `list_secrets` (paginate) đúng một lần, với `Filters=[{"Key":"name","Values":[mọi env]}]`; kết quả chia theo `^env[/-]` (`env_of`);
- các profile chạy song song trên pool `LUONG` của AC-450.

Kết quả ghi `aws.measured[env]` như skill `locate`: mọi env đã dò đều được ghi, kể cả tập rỗng.

Khi dò hỏng:
- giữ `aws.measured` cũ;
- **mọi env của lượt đó nhận cùng một câu lỗi** (`loi_do`), đã che account id;
- đây là thay đổi D-76 S3, đã ghi trong prd.md:84.

Đệm `LOCATE_TTL` giữ 600 s. Refresh đến khi đang dò thì dò thêm đúng một lượt (D-76 S2).
Profile nào có `sts` thành công thì ghi đệm bằng `sso.remember(profile, arn, account)`. Chỉ ghi khi rc=0. Nhờ vậy AC-382 vẫn gọi `sso.sts()` như cũ và trúng đệm 60 s.
`/sm/do` (route 1.22, lead chốt giữ) vẫn dùng `sm.sm_measure` với `locate` của skill. Skill `bo-skill/aws-sm` không sửa (đang ghim sha).

### Tệp:dòng sẽ sửa hoặc tạo
1. `nguon/aws/sm_boto.py`
   - Docstring `:1-13`: thêm dòng mô tả lệnh `probe`.
   - Thêm `cmd_probe(a)` ngay sau `cmd_get`, tức sau `:148`.
     - Đầu vào là các cặp `--profile P --region R` (append, cùng thứ tự) và `--envs sit,pt,uat,preprod`.
     - Mỗi profile chạy trong `ThreadPoolExecutor(max_workers=LUONG)`. Mỗi profile tạo một `boto3.Session`, rồi gọi `client("sts").get_caller_identity()` một lần. Thành công mới gọi `client("secretsmanager").get_paginator("list_secrets").paginate(Filters=…)`, đếm theo `env_of` của `:31`.
     - Phân loại lỗi:
       - `sso_error` của `:68` trả 3 thì profile mang `st:"sso"`. Bỏ qua như skill, không phải lỗi dò.
       - `ClientError` của list (AccessDenied) thì profile mang `st:"ok"` và `loi_list: <Code>`. Profile này không có env nào.
       - Lỗi khác mang `st:"auth"`.
     - In JSON `{"p": {P: {"st", "arn", "account", "envs": {"sit": n, …}}}}`. Không in value, không in tên secret.
     - Thiếu boto3 thì `client()` đang in «install boto3» và exit 1. Tách phần import ra dùng lại, giữ đúng câu đó.
   - `main()` `:151-167`: thêm subparser `probe` (`--profile` và `--region` dạng `action="append"`, `--envs`), rồi chuyển sang gọi `cmd_probe`.
2. `nguon/aws/sm_ds.py`
   - Docstring `:1-4`.
   - Thêm `probe(items: list[dict], envs: list[str]) -> dict` sau `get_values` (`:61-66`). Hàm này đi qua `_run("probe", …, limit=240)`. Trần 240 s giống `client.run_sm` để không đổi trần cũ.
   - rc≠0 hoặc JSON hỏng thì trả `{"loi": <câu>}`:
     - dùng `_fail()` của `:33-40` cho rc 3, rc 124 và «install boto3»;
     - rc 127 (không chạy được) hoặc lỗi khác ra câu chung;
     - che `\b\d{12}\b` giống `sm.py:332`.
   - Thành công thì trả `{"env": {env: [profile có n>0]}, "sts": [(P, arn, account) với st=="ok"]}`, và chỉ giữ các trường đã biết.
3. `nguon/aws/sso.py`
   - Sau `sts()` `:107-138`, thêm `remember(profile, arn, account) -> None`. Hàm ghi `_sts_memo[profile] = {"rc": 0, "arn", "account", "luc": time.time()}` dưới `_sts_lock`, và bỏ qua khi `arn` rỗng.
   - Docstring đầu tệp `:5-6` thêm một câu nói về hàm này. Không thêm biến module.
4. `man/secret/cau/midnight.py`
   - `_locate_one(env)` `:76-94` đổi thành `_locate_one(envs: list[str])`, giữ tên hàm để pham-vi chỉ phải sửa chữ.
     - Mỗi vòng gọi `sm_ds.probe(sso.profiles(), envs)`.
     - Thành công thì ghi `aws.measured[e.lower()] = set(env.get(e.lower(), []))` cho mọi `e` trong `envs`, rồi gọi `sso.remember(...)` cho từng profile trong `sts`.
     - Hỏng thì `why` là cùng một câu cho mọi env, và giữ `aws.measured`.
     - Khối `finally` xử lý từng env như cũ (`_loc_err`, `_loc_again`, `_loc_run`, `_loc_at`). Lượt sau chỉ dò lại các env có `_loc_again`.
   - `_locate()` `:97-112`: vòng `for e in todo: owner.spawn(_locate_one, e)` của `:109-110` đổi thành `if todo: owner.spawn(_locate_one, todo)`, tức một luồng mỗi lượt cho mỗi Project. Docstring `:98-99` sửa theo.
   - `LOCATE_TTL` (chú thích `:56`): sửa câu «~20 giây mỗi env» thành «một lượt sts và list mỗi profile».
   - `env_map` và `profiles` không đổi. `profiles()` `:143-144` gọi `sso.profiles(check=set(m))` sau lượt dò sẽ trúng đệm `remember`, nên không phải sửa.
5. `man/secret/cau/sm.py:326-337` `sm_measure`: **không đổi**, vì `/sm/do` 1.22 còn dùng. Chỉ thêm chú thích một dòng «Midnight dò bằng sm_ds.probe (AC-516)».

### Test receipt (tệp phải chứa chuỗi `AC-516`)
- `man/secret/tests/sm_midnight.py`. Viết lại khối D-76 `:224-326`:
  - Đổi monkeypatch từ `sm.sm_measure` sang `sm_ds.probe`. Bản giả `gia_probe(items, envs)` ghi lại `envs` của mỗi lần gọi, ngủ 0,2 s rồi trả bảng env.
  - Thêm các ca sau:
    - (AC-516 a) lượt đầu của 4 env gọi `probe` **đúng 1 lần**, với `envs` = 4 env. Bản cũ gọi 4 lần, mỗi env một lần;
    - (AC-516 e) Setup đã gán thì `probe` không được gọi. Mở rộng ca `:222`;
    - (S3 viết lại) `probe` trả `{"loi": "Not finished after 240 s."}` thì `loi_do` có **cùng câu** cho SIT, PT, UAT và PREPROD, `"301877645120"` bị che, và `aws.measured` cũ còn nguyên;
    - (S2 giữ) Refresh lúc đang dò thì có đúng một lượt thêm. Lượt thêm chỉ mang các env có `_loc_again`;
    - (AC-516 d) với `probe` giả trả `sts=[("cfm-prod", arn, acct)]`: sau lượt dò, `sso.sts("cfm-prod")` không chạy aws giả. Đếm bằng `aws.log` của aws giả có sẵn ở `:153` (AWS_STS). Gọi `sso.remember(p, "", "")` thì không ghi gì.
  - Ca S5 `:607-616` (`Dua`) giữ nguyên, sửa chú thích «luồng locate nền» thành «luồng probe nền».
- `man/secret/tests/sm_boto_song_song.py`. Thêm ca `AC-516` dùng boto3 giả có sẵn (`:43-60`), bổ sung client `sts`:
  - 3 profile và 4 env cho **1 tiến trình** (gọi thẳng `sb.main()`). Mỗi profile có đúng 1 `get_caller_identity` và đúng 1 lần `paginate`; `Filters` chứa cả 4 env;
  - (b) bảng profile → env giống bản tham chiếu, tức chạy `cmd_locate` của skill trên cùng dữ liệu giả cho từng env;
  - profile SSO hết hạn mang `st:"sso"` và không có env; AccessDenied ở list cho ra `loi_list` mà không chặn profile khác;
  - stdout không có value và không có tên secret.
- **Script đo trước và sau (D-110):** tạo `man/secret/tests/do_probe.py`.
  - Script ghi gói `boto3`/`botocore` giả vào thư mục tạm, đặt `PYTHONPATH` và `AWS_CONFIG_FILE` giả với 3 profile SSO đã đăng nhập, rồi đếm lời gọi qua tệp log.
  - **trước:** chạy `bo-skill/aws-sm/scripts/aws_sm.py locate --env E` cho 4 env song song, như `_locate` cũ;
  - **sau:** chạy `nguon/aws/sm_boto.py probe` một lần.
  - In ra số tiến trình, số `sts`, số `paginate` và thời gian.
  - Số đo trước (ĐO ở XÉT, boto3 giả trễ 100 ms): **4 tiến trình, 12 sts, 12 list, 0,66 s**. Ngưỡng sau: **1 / 3 / 3**. Không đặt ngưỡng thời gian, vì `_locate` đã song song (Q1-12).
- Lệnh:
  - `python3 man/secret/tests/sm_midnight.py`
  - `python3 man/secret/tests/sm_boto_song_song.py`
  - `python3 man/secret/tests/do_probe.py`
  - `make test-man MAN=secret` (chỉ chạy một lần trước commit)
- `man/secret/tests/TESTS` và `nguon/aws/TESTS`: thêm dòng `man/secret/tests/do_probe.py  # AC-516 …`.

### e2e (phiên LÀM chỉ viết, phiên khác chạy trên Mac)
- `tests/e2e_secret_midnight_gia.py:31-56` (`boto_gia.py`): thêm nhánh `probe`. Nhánh này ghi `boto.log` và trả `p` theo `KHO`, mỗi env có số secret. Không có nhánh này thì `boto_gia` exit 1 và mọi env hiện `loi_do`.
- `tests/e2e_secret_midnight_wk.sh:68` (AC-293, «SIT,PT,UAT theo tên nonprod») và `tests/e2e_eduai_wk.sh:88`: trước đây hai e2e này đặt `CAU_AWS_PY=khong-co`, nên `locate` hỏng và trang rơi về đoán theo tên.
  - Sau AC-516, `probe` của `boto_gia` chứng minh env theo KHO. KHO chỉ có SIT, nên thẻ profile có thể còn mỗi `SIT` thay vì `SIT,PT,UAT`.
  - Có hai cách. Cách 1: `probe` giả trả `p` rỗng, giữ đường đoán tên, và e2e giữ nguyên chữ mong đợi. Cách 2: sửa chữ mong đợi ở `:68`.
  - **Đề xuất cách 1**, vì ít đổi e2e và vẫn đi qua đường `probe` thật của cầu. Thêm một `kiem AC-516` đọc `boto.log`: đúng **1** dòng `probe` cho lượt mở đầu, và không có dòng `locate`.
- `tests/e2e_secret.sh:68`, `tests/e2e_gop_cau.sh:79`, `tests/gia_eduai.py:36` chỉ giả `locate` của skill (`CAU_AWS_PY`), cho trang 1.22 `/sm/do` hoặc màn cũ.
  - Phiên LÀM phải `rg -n 'dang_do|loi_do|profile' ` trong ba tệp đó. Nếu một tệp mong bảng env của Midnight khi Setup chưa gán, thì tệp đó cần `CAU_AWS_BOTO_PY` có `probe`.
  - Lệnh chạy: `CONG=… /bin/bash tests/e2e_secret_midnight_wk.sh` và `tests/e2e_eduai_wk.sh` trên Mac, qua `mac-check.sh`.

### Phụ thuộc, thứ tự
- PRD này: không phụ thuộc AC khác của Nhóm 2. AC-509 (nạp muộn) độc lập: `probe` vẫn bắt đầu khi `/sm/profile` được gọi lần đầu (Q1-8 chấp nhận).
- PRD bỏ phiên PROD:
  - **AC-355** (đã có, edee3cb) cho `sso.sts` và `_sts_memo`;
  - **AC-382** (chưa làm) cho `nguon/aws/prod.py` gọi `sso.sts()`. Nếu AC-382 không có profile PROD trong `env_profile`, nó đọc `aws.measured["prod"]`, nên `probe` phải giữ khoá env **viết thường** như cũ;
  - nên làm sau cả **AC-383**, vì AC-383 cũng sửa `midnight.py`; tránh rebase chồng.
- Nhóm 1: AC-450 (`LUONG`, pool trong `sm_boto.py`) phải có trên nhánh gốc. Đây là điều kiện chung của §7: PR #16 merge xong rồi rebase.
- Thứ tự: AC-355 → AC-382 → AC-383 → (PR #16 merge, rebase) → **AC-516**.
- Cỡ **M**: khoảng 5 tệp mã của mình, cộng 3 test và 1 script đo, cộng 2–3 e2e trong `tests/`.

### Khai đơn vị (`.shield/units.toml`)
```toml
[[unit]]
id = "AC-516"
type = "AC"
fr = ["FR-276"]
chu = "jig-svc-secret"
title = "Dò profile cho mọi env trong một tiến trình sm_boto probe; ghi đệm sso.sts bằng sso.remember (rc=0)"
scope = ["nguon/aws/sm_boto.py", "nguon/aws/sm_ds.py", "nguon/aws/sso.py", "nguon/aws/TESTS",
         "man/secret/cau/midnight.py", "man/secret/cau/sm.py",
         "man/secret/tests/sm_midnight.py", "man/secret/tests/sm_boto_song_song.py", "man/secret/tests/do_probe.py", "man/secret/tests/TESTS",
         "tests/e2e_secret_midnight_gia.py", "tests/e2e_secret_midnight_wk.sh", "tests/e2e_eduai_wk.sh"]
receipt_cmd = "python3 tools/bien_lai.py AC-516 man/secret/tests/sm_midnight.py man/secret/tests/sm_boto_song_song.py man/secret/tests/do_probe.py"
falsifier = "boto3 giả đếm lời gọi, 4 env, 3 profile đã đăng nhập: lượt dò > 1 tiến trình, > 3 sts hoặc > 3 list_secrets (trước 4/12/12) là sai; bảng profile→env khác locate của skill trên cùng dữ liệu là sai; probe hỏng (rc 124/127, thiếu boto3) mà loi_do không báo cùng câu cho mọi env đang dò, hoặc aws.measured cũ bị xoá, là sai; trong 60 s sau lượt dò sso.sts(p) của profile đã dò chạy aws CLI là sai; Setup đã gán mà vẫn gọi probe là sai; e2e giả e2e_secret_midnight_gia.py có > 1 dòng probe ở lượt mở đầu là sai"
after = ["AC-382", "AC-383", "AC-450"]
```
(`tests/e2e_secret.sh`, `tests/e2e_gop_cau.sh`, `tests/gia_eduai.py`: thêm vào scope chỉ khi phiên LÀM thấy cần sửa.)

### Dòng cần khai trong `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
Số dòng theo nhánh PROD.
- `:36` dòng `sm_boto.cmd_list()`, `sm_boto.cmd_get()`: thêm `sm_boto.cmd_probe()` (AC-516), với chữ «pool `LUONG` mỗi profile một việc: sts, rồi list_secrets lọc theo env; chỉ in tên profile, arn, account, số secret theo env».
- `:51` dòng `sm_ds._run()`: thêm `sm_ds.probe()` (AC-516: một tiến trình `sm_boto probe` cho mọi env và mọi profile SSO, trần 240 s).
- `:57` dòng `midnight._locate()`, `midnight._locate_one()`: thay «bằng `locate` của skill (`sm.sm_measure`): `owner.spawn` mỗi env một luồng» bằng «bằng `sm_ds.probe()` (AC-516): `owner.spawn` **một luồng mỗi lượt** cho các env đến hạn, mang phạm vi Project của yêu cầu». Phần còn lại giữ nguyên: `_loc_run` theo env, đệm 10 phút, chỉ tên profile.
- `:123` dòng `sso._sts_memo`, `sso._sts_lock`: thêm «`sso.remember()` (AC-516) ghi kết quả sts mà `probe` đã có, chỉ khi rc=0».
- Không có biến module mới, không có hàm mới gọi thẳng subprocess hay Thread. `tests/pham_vi.py` (AC-201) phải XANH sau khi lead sửa các dòng trên.

### Đổi stack
Không. Chỉ dùng stdlib và boto3 đã có trong venv, `concurrent.futures` đã có từ AC-450.

### Rủi ro
- boto3 và aws CLI làm mới token theo cách khác nhau, nên `remember` chỉ ghi khi rc=0. Ghi cả kết quả hỏng thì Fetch có thể bị tắt oan.
- Filters `name` của list_secrets so khớp tiền tố và tối đa 10 giá trị. Project có hơn 10 env thì phải chia lô. Hiện có 4–5 env. Phiên LÀM thêm kiểm `len(envs) <= 10`, vượt thì chia.
