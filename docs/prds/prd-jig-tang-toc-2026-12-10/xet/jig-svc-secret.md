# XÉT PRD tăng tốc Nhóm 2 — jig-svc-secret (2026-12-10)

Mã xét: worktree `jig-app-tang-toc-2` (origin/main 7f9388d), Nhóm 1 `origin/perf/tang-toc-2026-12-08` (6c45270), PRD bỏ phiên PROD `origin/feat/bo-phien-prod-2026-12-08` (3ffdc3c, đã gộp Nhóm 1). Không sửa mã.
ĐO = chạy trên .203 với boto3 giả, trễ 100 ms mỗi lời gọi (scratchpad, không nằm trong repo). SUY = suy từ mã.

## 1. AC-516 (FR-276, P3): dò profile trong một tiến trình — ĐỒNG Ý, SỬA CHỮ

### Số đo "trước" (ĐO, xác nhận số của PRD)
Chạy `aws_sm.py locate --env E` của skill cho 4 env song song (như `midnight._locate` đang làm), 3 profile SSO đã đăng nhập:
- 4 tiến trình, **12** `sts get_caller_identity`, **12** `list_secrets`. Thời gian 0,66 s (boto3 giả, chưa tính import boto3).
- Thời gian chờ thật KHÔNG cộng dồn theo env: `_locate` mở mỗi env một luồng `owner.spawn` chạy cùng lúc (midnight.py:97-112). Vì vậy bớt tiến trình chủ yếu là bớt CPU (mỗi tiến trình import boto3 ~2,2 s trên .203), bớt lời gọi sts và list. Thời gian chờ chỉ giảm khi máy nghẽn CPU. Falsifier nên đo bằng số lần gọi, không hứa giảm thời gian.

### Mã hiện hành (tệp:dòng)
- `man/secret/cau/midnight.py:56` `LOCATE_TTL`; `:69-73` các biến `_loc_*` (PerProject, khoá theo env); `:76-94` `_locate_one(env)` gọi `sm.sm_measure`; `:97-112` `_locate()` mỗi env một `owner.spawn`; `:115-133` `env_map()`.
- `man/secret/cau/sm.py:326-337` `sm_measure` chạy skill `locate` qua `aws.run_sm`. Route 1.22 `/sm/do` vẫn dùng hàm này (lead đã chốt giữ route ở AC-392), nên **không xoá**.
- Skill `bo-skill/aws-sm/scripts/aws_sm.py:282-330` `cmd_locate`, `:122-140` `probe()`. Skill **không sửa** (đang ghim sha).
- `nguon/aws/sm_boto.py:143-160` `main()`, chỗ thêm lệnh `probe`. Nhóm 1 (AC-450) đã có `ThreadPoolExecutor` và `LUONG = 8` (sm_boto.py:22-24 ở nhánh perf), dùng lại được để dò các profile song song.
- `nguon/aws/sm_ds.py:22` `_run`: thêm `probe(...)` đi qua `_run`, nên không có hàm tiến trình con mới.
- Ngoài phần mình nhưng cũng dò: `cau/project.py:319` (jig-svc-vo) có `locate` riêng của Setup, cũng ghi `aws.measured`. AC-516 không đụng chỗ này.

### Chữ AC đề xuất (thay chữ ở §4)
- **AC-516** (FR-276, M; P3). Khi Setup › Workspaces chưa gán profile (`setup_map()` rỗng), Midnight dò env của mọi profile SSO trong **một** tiến trình, bằng lệnh `sm_boto.py probe`:
  - Mỗi profile gọi `sts` đúng một lần.
  - Mỗi profile gọi `list_secrets` với một Filters gồm mọi env, rồi chia kết quả theo `^env[/-]`.
  - Các profile chạy song song (pool của AC-450).
  - Kết quả ghi `aws.measured` như cũ. Dò hỏng thì giữ `aws.measured` cũ (D-76 S3).
  - Chỉ một lượt dò mỗi Project mỗi lúc. Đệm `LOCATE_TTL`. Refresh đến khi đang dò thì dò thêm đúng một lượt (D-76 S2).
  - Mỗi profile có `sts` thành công thì ghi vào đệm `sso.sts` (AC-355, 60 s). Nhờ vậy `sso.profiles(check=…)` và phép kiểm AWS PROD (AC-382) trong 60 s đó không gọi `aws sts` lần nữa.
  - `/sm/do` (1.22) vẫn dùng `locate` của skill.
  - Falsifier (boto3 giả đếm lời gọi, 4 env, 3 profile đã đăng nhập):
    - (a) quá 1 tiến trình, quá 3 `sts`, hoặc quá 3 trang `list_secrets` (trước: 4 / 12 / 12, ĐO) là sai;
    - (b) bảng profile → env khác bản cũ trên cùng dữ liệu giả là sai;
    - (c) tiến trình dò hỏng (rc 124, 127, thiếu boto3) mà `loi_do` không báo cho từng env đang dò, hoặc `aws.measured` cũ bị xoá, là sai;
    - (d) trong 60 s sau lượt dò, `sso.sts(p)` của profile đã dò gọi `aws` CLI là sai;
    - (e) Setup đã gán mà vẫn chạy `probe` là sai.

### Khác hành vi đang có (cần lead hoặc Authority biết)
- **D-76 S3:** hiện mỗi env có câu lỗi riêng (test `sm_midnight.py:265-281`: SIT timeout, UAT lỗi skill). Gộp một tiến trình thì lỗi cả tiến trình thành **cùng một câu cho mọi env**. Lỗi riêng chỉ còn theo profile (list bị AccessDenied). Phải viết lại test S3. Tôi cho là chấp nhận được, chỉ cần ghi vào AC.
- **TTL:** XÉT gốc ghi «đệm theo profile, TTL bằng hạn SSO». Câu này **mâu thuẫn** với bảng §3 PRD PROD (`sts` 60 s). Đề nghị bỏ câu đó: đệm dò vẫn là `LOCATE_TTL` 600 s; phần ghi vào `sso.sts` theo TTL 60 s của AC-355.
- **Ích lợi hẹp:** `probe` chỉ chạy khi Setup chưa gán profile (midnight.py:124-129). Workspace đã gán thì AC-516 không đổi gì, và «kiểm sts đọc lại» cũng không có gì để đọc. Vì vậy chỉ nên giữ cỡ M nếu Authority thấy ca «chưa gán» còn đáng (ClassForMe trên Mac đã gán cả 4 env).

### Chồng với nhánh khác
- **Nhóm 1:** AC-450 sửa cùng `sm_boto.py`. AC-516 xếp sau và dùng lại `LUONG`. AC-451 (`cu_toi_da=600` ở midnight.py:215) không chồng.
- **PRD bỏ phiên PROD:** `sso.sts`, `_sts_memo` và `forget` chỉ có ở nhánh `feat/bo-phien-prod` (sso.py:100-147), chưa có trên main. AC-516 phải làm **sau** khi AC-355 vào main, và nên sau AC-382.
  - Falsifier của AC-382 ghi «Phép kiểm gọi sts bằng đường khác hàm của AC-355 thì sai». Cách trên giữ đúng điều này: AC-382 vẫn gọi `sso.sts()`, chỉ trúng đệm do `probe` ghi.
  - Cần thêm một hàm ghi đệm trong `nguon/aws/sso.py` (phần mình), ví dụ `sso.remember(profile, arn, account)`. Chỉ ghi khi rc=0. Ghi cả kết quả hỏng là rủi ro: boto3 và aws CLI làm mới token khác nhau, và Fetch có thể bị tắt oan.
  - Midnight trên nhánh PROD đã gọi `sso.profiles(check=set(m))` (midnight.py:144 nhánh PROD). Ghi đệm giúp lời gọi này không chạy `aws sts` thừa ngay sau lượt dò.
- Kiểm quyền theo secret (keys=None → AccessDenied) thuộc AC-379..381 của PRD PROD, **không** gộp vào AC-516. XÉT gốc có nhắc, nên bỏ khỏi đây.

### Cỡ, chủ khác, stack, pham-vi
- Cỡ **M**. Phần mình: `sm_boto.py`, `sm_ds.py`, `sso.py`, `midnight.py`, cùng test `man/secret/tests/sm_midnight.py` (D-76) và `sm_boto_song_song.py`. Không chạm lõi, không đổi stack (stdlib cùng boto3 đã có).
- Test ngoài phần mình cần giao: `tests/e2e_secret_midnight_gia.py` (sm_boto giả) phải biết lệnh `probe`. Các e2e đang giả skill `locate` qua `CAU_AWS_PY` (`tests/e2e_secret.sh:68`, `tests/e2e_gop_cau.sh:79`, `tests/gia_eduai.py:36`) thì mất bảng env khi Setup chưa gán (rơi về đoán theo tên). Ở PLAN phải chạy từng e2e đó để biết e2e nào cần thêm `probe`.
- `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (của lead):
  - sửa dòng `midnight._locate()`, `midnight._locate_one()` (dòng 53 main, dòng 57 nhánh PROD) thành «một luồng `owner.spawn` mỗi Project, chạy `sm_ds.probe()` (một tiến trình `sm_boto probe` cho mọi env)»;
  - thêm `sm_ds.probe()` vào dòng `sm_ds._run()`;
  - nếu thêm `sso.remember()`, ghi nó cạnh dòng `sso._sts_memo`.
- Thứ tự: AC-355 → AC-382 (PRD PROD) → Nhóm 1 merge → AC-516.

## 2. AC-509 (nạp muộn): Secrets CHỊU ĐƯỢC, có một khác biệt nhìn thấy
- Trang không phụ thuộc lúc nạp app:
  - `sm.js:60-62` đọc `jig-secret-o` (View in Secrets) ngay lúc render, nên nạp muộn vẫn mở đúng ô.
  - Hộp duyệt build đọc `/sm/ma-tran` thẳng qua cầu (`ui/cong-cu.js:27`), không qua khung Secrets.
  - `ui/chung.js:54` (`jigDangDo`) và `:66` (reload mọi khung) chịu được iframe `data-src` (about:blank, không có `jigDangDo`).
  - Đổi Project khi khung chưa nạp đã có `chuaNap` (shell.html:464-467) lo.
- **Khác biệt nhìn thấy (cần hỏi Authority):** hôm nay khung Secrets nạp lúc mở app, nên `/sm/profile` khởi động `locate` nền và `/sm/ds` từ sớm.
  - Nạp muộn thì cả hai chỉ bắt đầu khi người dùng mở Secrets lần đầu.
  - Workspace **chưa gán Setup** sẽ thấy «đang dò» lâu hơn (locate thật ~12 s, sau AC-516 còn khoảng một lượt sts+list).
  - Mọi workspace chờ danh sách lần đầu (sau AC-450 khoảng 1 s với 60 secret).
  - Cách dịu: nạp khung Secrets khi rảnh, sau khi Waiting và Jenkins xong. Nhưng làm vậy thì falsifier «> 4 tài liệu» phải ghi rõ cửa sổ đo.
- Với PRD PROD: phép kiểm AWS PROD (AC-382) phải **đăng ký lúc cầu nạp** `man/secret/cau` (phía Python), không phải lúc trang nạp. Như vậy nạp muộn không làm `prod_access.view()` thiếu nguồn AWS. Tôi sẽ giữ điều này khi làm AC-382.
- AC-510 (đổi Project): Secrets lấy Project từ URL khung và header, nên nạp lại khi mở là đủ. Không cần gì thêm từ Secrets.

## 3. AC-503 cách 2: phần Secrets cỡ S, đề nghị chọn cách 2
- `doi_chieu_env.py:27` và `quet_kha_nang.py:271` gọi `to_chuc.export_env()`, hàm này đọc Keychain cho mọi tên trong `keychain.NAMES` trừ `NO_EXPORT`: 4 lần `security` (SUY từ keychain.py:27-29, :163-177).
- Hai tiến trình này chỉ cần `GITLAB_PAT`: chỉ dùng `J.GitLab`, `J.http` tới GitLab và `J.cfg_url('GITLAB_URL')`. Phần mình chỉ đổi 2 dòng: `to_chuc.export_env(names=("GITLAB_PAT",))`. Kết quả: 4 → 1 lần `security`, và token Jenkins/Argo không còn vào biến môi trường của tiến trình quét mã.
- Phụ thuộc: jig-svc-setup thêm tham số `names` cho `to_chuc.export_env` và `keychain.export_env` (to_chuc.py:294, keychain.py:163) trước.
- Ý kiến Q1-2: **cách 2**. Ngoài tốc độ, cách 2 còn cho mỗi tiến trình con đúng token nó cần. Cách 1 vẫn đưa cả 4 token vào mọi tiến trình con và phải đo định dạng `security -i` trên Mac. Hai cách không loại trừ nhau.

## 4. Ý kiến Q1 khác
- Q1-1: đồng ý **không** giữ giá trị token trong cầu. Secrets không cần token nào trong cầu (AWS đi qua cache SSO).
- Không cần câu hỏi Authority mới nào ngoài: (i) khác biệt «đang dò lâu hơn ở lần mở đầu» của AC-509; (ii) AC-516 còn đáng cỡ M không, khi ca «Setup chưa gán» hẹp.
