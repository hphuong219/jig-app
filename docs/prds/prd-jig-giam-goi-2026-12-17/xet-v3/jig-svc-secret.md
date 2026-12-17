# XÉT PRD v3 «giảm gọi» — màn Secrets — jig-svc-secret (2026-12-17)

Nhánh `release/2.4.4`, commit caded02. Chỉ đọc, không sửa mã, không sửa `prd.md`.
Phạm vi: §4.4 (AC-698..705), §4.7 AC-516, §5.6, B-3/B-5/B-6/B-10, D-127, Q1-2, Q1-10, tệp mồ côi ở §7.
«Đỏ» = falsifier chạy trên mã hiện tại thì đỏ (AC chưa làm, đúng). «Chặn lùi» = xanh hôm nay, giữ để bắt hồi quy.

Tổng: **2 CHẶN, 10 NÊN SỬA, 9 NHỎ**.

## A. CHẶN

**C1. AC-699 (E-S7, §7): danh sách test giả dry-run sai và thiếu; một assert e2e cũ sẽ phải đổi, trái D-124.**
- Thiếu (đều MỒ CÔI theo `chu.py ai`):
  - `tests/e2e_prod_wk.js:41-44` khẳng định Push PROD gọi skill `upload` **đúng 1 lần**, có `--file …/prod/aws_secrets_prod.json`. Sau AC-699, dry-run đi `sm_boto so`, số lần là 0. D-124 nói «mọi assert cũ giữ nguyên» → mâu thuẫn trực tiếp.
  - `tests/e2e_gop_cau.sh:71-91` (cầu giả cho e2e) giả skill `upload`, **không** giả `sm_ds.BOTO_PY`.
  - `tests/e2e_prod_cau.sh:21` chỉ vá `sso.BOTO_PY` (lệnh `who`), không vá `sm_ds.BOTO_PY`.
  - `tests/e2e_prod_kho.py:68-69` (AC-618: «Push PROD dry-run thấy khác biệt») và `tests/e2e_gop_kho.py:89-92` (AC-207: `plans/upload_plan.json` dùng chung, qua `/sm/day-lap`).
- Thừa: `tests/khung_huy.py:144-151` vá `aws.run_sm` cho `sm_done` (locate/match của 1.22), không phải upload. `tests/sm_dien.py:30` đặt `CAU_AWS_PY` trỏ tệp không có, cho AC-190 (Fill), không giả dry-run. Lỗi này có từ trí nhớ của tôi (`bay.md:32`); đã sửa trong trí nhớ.
- Hệ quả nếu giữ như PRD: các e2e trên chạy `sm_boto` thật với `.venv`. Tốt thì đỏ («Could not compare»), xấu thì gọi AWS thật. Điều này trái quyết định «phiên LÀM không chạy AWS thật» (`quyet-dinh.md:7`).
- Đề nghị:
  - (1) E-S7 thay bằng danh sách đúng: `tests/sm_prod.py:39-44`, `tests/pham_vi.py:262,565-569`, `tests/e2e_gop_cau.sh`, `tests/e2e_prod_cau.sh`, `tests/e2e_prod_wk.js:43`, `tests/e2e_prod_kho.py`, `tests/e2e_gop_kho.py:89`, `boto_gia.py` của `tests/e2e_secret_midnight_gia.py`.
  - (2) Ghi rõ assert ở `e2e_prod_wk.js:43` được đổi thành «1 lần `so`, 0 lần skill `upload` không `--execute`». Đây là ngoại lệ có ghi của D-124, hoặc cầu giả ghi lệnh `so` vào `sk.jsonl` dưới tên `upload`.
  - (3) §7/Q1-7 giao các tệp này cho Secrets.

**C2. AC-700 falsifier 4 «kiểm quyền lỗi mà Push vẫn mở» đỏ trên mã hiện tại vì thiết kế cũ cho phép, trái «Đổi hành vi: không».**
- Hiện nay, khi `quyen` lỗi (SSO, iam từ chối, quá giờ), mọi ARN nhận `ghi: None` kèm «Permission not checked…» (`nguon/aws/sm_ds.py:124-126`). Chỉ `ghi is False` mới bỏ chọn và ghi `chan` (`midnight.py:447-451`). Trang chỉ chặn `ghi === false` (`sm.js:62`). Nghĩa là Push PROD **vẫn mở** khi kiểm quyền lỗi; AWS (C-PROD-1) quyết. Đây là quyết định AC-383 (`prod.md:8`).
- Làm cho falsifier xanh thì phải đổi cổng PROD, tức là đổi hành vi không được duyệt.
- Đề nghị viết lại:
  - «`quyen` trả `ghi=false` cho một secret mà mục đó vẫn chọn được, hoặc thiếu `chan`»;
  - «luồng quyền ném lỗi (ngoại lệ, không phải rc) mà mục không mang `ghi: null` cùng câu như bản tuần tự».

## B. NÊN SỬA

**N1. Bảng `pham-vi.md` (của lead) thiếu ở mọi AC Secrets.**
- `tests/pham_vi.py:186-201` quét AST các tệp `nguon/*/*.py`, `man/*/cau/*.py`, `doi_chieu_env.py`. Mọi chỗ mở luồng hay tiến trình con (`Thread`, `ThreadPoolExecutor`, `spawn`…), và mọi biến module kiểu dict/`Lock`/`ContextVar`, phải có dòng trong `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`.
- AC chạm:
  - AC-699: pool trong `sm_boto so`;
  - AC-700: bảng lượt `quyen`;
  - AC-701: bảng lượt sts, `ContextVar`, pool;
  - AC-702: đệm ARN cộng khoá;
  - AC-703: cờ chạy, cờ chạy thêm, `spawn`;
  - AC-704: pool 8;
  - AC-705: đệm phiên bản.
- XÉT v2 §4 đã nêu (`bay.md:21`), v3 làm mất. Đề nghị thêm vào §4.8 hoặc từng AC: «lead thêm dòng `pham-vi.md` trước commit».

**N2. E-S10 thiếu ca «gộp vào lượt cũ sau `forget()`» (AC-665, tương tự AC-712 ở lõi).**
- PRD đã có: `fresh=True` không dùng chung lượt cũ; lượt đang chạy không ghi đè đệm sau `forget()`.
- PRD thiếu: lời gọi **không fresh** đến **sau** `forget()` không được chờ lượt bắt đầu **trước** `forget()`. Ba ca cụ thể:
  - (a) Sign in xong gọi `forget()` (`sso.py:267`), rồi `prod_ready(nen=False)` gọi `sso.sts` (`nguon/aws/prod.py:117-118`). Nếu nó gộp vào lượt sts cũ (bắt đầu trước khi đăng nhập), PROD còn «het_phien» tới 60 s.
  - (b) `forget_prod()` (`prod.py:88-92`).
  - (c) `sm_ds.forget(pid)` khi Refresh (`midnight.py:268`) gặp lượt `quyen` đang chạy (AC-700).
- Đề nghị: E-S10 và E-S8 thêm «sau `forget` (sts, `sm_ds`), request mới không gộp vào lượt cũ; dùng thế hệ như AC-712».

**N3. AC-701(d): nói rõ chỗ đặt bộ nhớ `profiles()` theo request, nếu không thì AC-713 có thể làm vỡ AC-665.**
- `_token_fresh` (`sso.py:218-221`) và `view()` (`:295`) gọi `sso.profiles()` sau `sts(fresh=True)` để đọc cache SSO **mới**.
- Hiện nay luồng đăng nhập là `threading.Thread` trần (`sso.py:214`), nên không mang contextvar của request.
- AC-713 cấm `threading.Thread(` trong `nguon/*`. Khi chuyển sang `owner.spawn` (có `copy_context`), luồng đăng nhập sẽ mang bộ nhớ `profiles()` của request `/sm/dang-nhap`, chụp **trước** sts. Khi đó `_token_fresh` đọc bản cũ, và AC-665 sai một trong hai chiều.
- Đề nghị: «bộ nhớ chỉ ở `midnight.profiles`; `sso.profiles`, `_token_fresh`, `session_ok` luôn đọc cache». AC-713 thêm miễn trừ cho `sso.py:214`, hoặc luồng đăng nhập chạy trong `contextvars.Context()` rỗng.

**N4. E-0.12 và §5.8 «`sso.*`: vo» thiếu bên gọi.**
- Bên gọi thiếu:
  - Setup `man/setup/cau/midnight.py:252` (`session_ok`);
  - `nguon/aws/prod.py:91,114-119` (`forget`, `profiles`, `sts`, `sts_peek`);
  - `midnight.py:234` (`sts_peek` lấy role cho AC-383).
- Single-flight phải giữ nghĩa của `sts_peek` (chỉ đọc bản nhớ ≤ 60 s).
- Test cần chạy lại: test Setup và `tests/e2e_prod_*`.

**N5. AC-705 làm đỏ test AC-357 đang có.**
- `man/secret/tests/sm_midnight.py:123-129,424,446` đổi phiên bản CLI bằng biến `AWS_VER` **trên cùng một tệp** `aws` giả. Khoá `(realpath, mtime, size)` không đổi, nên lượt sau dùng phiên bản đã nhớ, và nhánh PKCE/device code sai.
- D-124 yêu cầu assert cũ giữ nguyên. Đề nghị thêm vào AC-705: «có hàm bỏ nhớ dùng cho test (như `sso.forget`), hoặc test ghi tệp `aws` giả riêng cho mỗi phiên bản; mọi check AC-357 giữ nguyên».

**N6. AC-699 phải giữ `--keys` của AC-698.**
- `so` thay skill `upload` cho cả Save and push. Thiếu `--keys` thì AC-698 lùi về dry-run cả tệp.
- Thiếu ca «key không có trong tệp» (skill: `aws_sm.py:665,700-701`) thì E-S2 mất.
- Đề nghị:
  - AC-699 thêm «`so` nhận `--keys`, cùng luật `not_in_file`»;
  - golden chạy cả có và không có `keys`;
  - ghi thứ tự AC-698 → AC-699.

**N7. AC-699 và bộ skill ghim sha: phần quyết định status không phải hàm của skill, `so` phải chép lại.**
- Đoạn `cmd_upload` ở `aws_sm.py:670-690` không phải hàm, nên `so` phải chép lại:
  - các status NOT_FOUND/SKIP_EMPTY/UNCHANGED/UPDATE;
  - chuỗi `detail`, gồm « [GHI RỖNG]»;
  - cờ `allow_empty`;
  - `created_at=now()`.
  `parse_diff` ở `sm.py:383` đọc chuỗi `detail` này.
- Nếu lead đổi skill (bảng sha ở `bo-skill/README.md`, `tests/bo_skill.py`), `so` sẽ lệch mà không ai hay.
- Đề nghị falsifier khai trong `make check`: «test golden chạy skill `upload` và `so` trên cùng boto3 giả. Sửa một chuỗi `detail` trong bản sao skill tạm mà test không đỏ». D-131 giữ nguyên: không sửa skill.

**N8. E-S5 (khuôn plan) thiếu vùng và đường plan.**
- Bản cũ không truyền `--region` (`sm.py:373`). Skill lấy `AWS_REGION`, rồi `AWS_DEFAULT_REGION`, rồi `ap-southeast-1` (`aws_sm.py:757`), **không** lấy vùng của profile.
- Gọi `so` theo khuôn của `sm_ds` (`--region p["region"]`) sẽ làm đổi `plan["region"]`, và cả vùng `--execute` dùng (`aws_sm.py:716,721`).
- Plan phải ghi vào `PLANS_DIR/upload_plan.json` của skill (`_tool_root`, `aws_sm.py:44-57`) bằng `write_json` (ghi tạm rồi đổi tên), trong khoá `plan_file` (`sm.py:371-372`, AC-207).
- Đề nghị nạp thêm từ skill: `session`, `now`, `write_json`, `PLANS_DIR`.

**N9. B-5 chỉ nói chiều «được cấp thêm quyền».**
- Chiều ngược: secret đã đệm `doc=True`, sau đó quyền bị thu hồi, hoặc profile đổi role trong `~/.aws/config` (cùng account, cùng ARN). Danh sách vẫn báo đọc được tới khi secret đổi hoặc Refresh. Fetch vẫn chặn đúng (rc 5, học `doc=False`, `midnight.py:374-377`).
- Đề nghị:
  - (a) không đệm `doc`, chỉ đệm `keys`; hoặc khoá đệm gồm role ARN (`sts_peek`);
  - (b) ghi chiều này vào B-5 và E-S14.

**N10. AC-516 (E-S21) thiếu một bộ giả, và tập env dò chưa được ghi.**
- `tests/e2e_prod_cau.sh` có `boto.py` giả chỉ biết `who`. `probe` cũng phải có ở đó.
- Tập env của `probe` phải giữ y như `_locate` hiện nay, không thêm hay bớt PROD. Câu «locate PROD khi Setup chưa gán» vẫn đang chờ Authority (`MEMORY.md:29`).

## C. NHỎ
- **S1.** E-S3 dẫn «câu `sm.py:378`». Câu «Could not compare with AWS…» nằm ở `sm.py:375`; dòng 378 là «Plan file does not match…».
- **S2.** §5.9, hàng secret, ánh xạ theo vị trí là sai. Cặp đúng:
  - E-S1b→E-S2; E-S2→E-S3; E-S3 (sha)→E-S4; E-S2b→E-S5; E-S2c→E-S6; E-S2d→E-S7;
  - E-S7b..d→E-S13..15; E-S8b→E-S17; E-S8c→E-S16; E-S8d→E-S18;
  - E-S9→E-S8; E-S10→E-S9; E-S12→E-S10; E-S13→E-S19; E-S14→E-S20; E-S15→E-S21.
  - v2 E-S11 (`W.tag` của khung xương) bỏ cùng khung xương. v3 E-S11 và E-S12 là mới.
  - Không edge v2 nào bị mất ngoài E-S11.
- **S3.** AC-699: giữ hạn 240 s của `run_sm` (`client.py:23`), không lấy 120 s mặc định của `sm_ds._run` (`sm_ds.py:34`).
- **S4.** AC-699: `sm_boto` là tiến trình con, không import được `client.SM_PY`. Cầu phải truyền đường skill vào (`--skill` hoặc biến `CAU_AWS_PY`). Ghi rõ để E-S6 kiểm được.
- **S5.** AC-699, cách đo: boto3 giả phải là module giả, hoặc đặt `AWS_EC2_METADATA_DISABLED=true` kèm key giả. Nếu không, dựng client chờ IMDS 2 s và ngưỡng 1,0 s đỏ oan (`thu.md:21`).
- **S6.** AC-703: khoá chống chạy chồng đặt ở `sm.py` hoặc `goi_y.py`, không đặt ở `midnight.py`, vì `sm.py` không import được `midnight.py` (`bay.md:20`). `setup_export` (`cau/export.py:44`) vẫn có thể chạy chồng với lượt nền: ghi là ngoài phạm vi.
- **S7.** AC-704: `doi_chieu_env.py` là tiến trình con. Thêm vào danh sách D-130 (`SystemExit` từ `J` bắt trong luồng).
- **S8.** AC-699 áp cả cho `/sm/day-lap` (`sm_push_plan(known=False)`). Route này được giữ theo `quyet-dinh.md:8`. Nên ghi vào phần «Tệp».
- **S9.** Gắn nhãn «chặn lùi» cho các falsifier đang xanh, như AC-704 đã làm (bảng D).

## D. Đối chiếu tệp:dòng và falsifier với mã
| AC | tệp:dòng trong PRD | Đúng? | Falsifier: đỏ hay chặn lùi |
|---|---|---|---|
| 698 | `sm.js:1036-1046`, `midnight.py:423-437`, `sm.py:362-381`, `sm_dien.test.cjs:275` | Đúng | >1 GetSecretValue: đỏ. `muc` có key khác: đỏ. «other fields differ»: chặn lùi. AccessDenied secret khác: đỏ (B-3) |
| 699 | `sm.py:362-381`, `sm_boto.py` | Đúng; E-S3 dẫn :378 sai (S1) | >1,0 s: đỏ (≈3,7 s). Plan khác skill: chặn lùi. DRIFT oan: chặn lùi |
| 700 | `midnight.py:428-444`, `sm_ds.py:98-152` | Đúng | >1,5 s: đỏ (≈2 s). >1 `quyen`: chặn lùi. `quyen.ghi` khác: chặn lùi. **«quyền lỗi mà Push mở»: đỏ do thiết kế (C2)** |
| 701 | `sm.js:24,101-163,241,302`, `sso.py:90-145`, `midnight.py:151-187,265-273,351-361`, `connections.py:73,78`, `sm_midnight.py:550-566` | Đúng | `/sm/profile` >1,5 s: đỏ (≈3 s). `read_aws` >1/>2: đỏ (hiện 2/4). >1 `who`, profile gỡ, đổi workspace, AC-665: chặn lùi |
| 702 | `sm_boto.py:97-129`, `sm_ds.py:38`, `midnight.py:275` | Đúng | List lần hai có GetSecretValue: đỏ. Các ý còn lại: chặn lùi |
| 703 | `midnight.py:411`, `sm.py:589,650` | Đúng | Fetch chậm theo xuất: đỏ. «already running» vì xuất: đỏ. Không có nhật ký lỗi: đỏ. Chạy chồng: chặn lùi (hôm nay `sm_lock` xếp hàng) |
| 704 | `doi_chieu_env.py:142,196` | Đúng | Có đệm >0,75 s: đỏ (0,9 s). Lạnh >1,4 s: đỏ (1,8 s). Kết quả khác, 429: chặn lùi |
| 705 | `sso.py:203-207` | Đúng | 2 lần `aws --version`: đỏ. brew: chặn lùi. Làm đỏ AC-357 (N5) |
| E-S18 | `sm_repo_dung.py:106-113`, `tests/cai_dat.py:1222-1272` | Đúng (`cai_dat.py` mồ côi, vá qua `devops_cau`) | — |

Edge v2 sang §5.9: đủ, trừ v2 E-S11 bỏ có lý do (S2). Ý pham-vi của v2 §4 bị mất (N1). Ý AC-691 golden `rc`/`sha`/`so` đã vào AC-691 ✓.

## E. Trí nhớ của tôi so với PRD v3
| Nguồn | Điều đã ghi | PRD v3 nói gì | Đã xử lý? | Đề nghị |
|---|---|---|---|---|
| quyet-dinh.md:7 | Phiên LÀM chỉ dùng aws/boto3 giả | E-S7 thiếu e2e cầu giả | Chưa | C1 |
| quyet-dinh.md:8 | Giữ `/sm/do`, `/sm/day-lap` | Không nhắc `day-lap` dùng `sm_push_plan` | Chưa | S8; `e2e_gop_kho.py:89` vào C1 |
| quyet-dinh.md:3-6 | Bỏ Hold to reveal; Add missing data-r; bộ chọn env chung; so-env ghi Activity | Không chạm | — | — |
| prod.md:8 | `quyen` trả null khi iam từ chối (không chặn) | AC-700 F4 đòi chặn | Chưa | C2 |
| prod.md:6-7 | PROD che value; chép tệp sang tệp | AC-698 không đổi đường value | Có | — |
| prod.md:3-5 | PROD hiện theo `_has_prod`/aws-env | Không chạm | — | — |
| hop-dong.md:5-8 | Hợp đồng `session_ok/sts/forget` với vo; `left` có thể None; sts nhớ 60 s | AC-701 giữ hợp đồng vo | Một phần | N4 (Setup, prod.py, `sts_peek`) |
| hop-dong.md:3-4 | Nguồn gán env→profile là `env_profile` theo workspace | AC-701 không đổi `setup_map` | Có | — |
| hop-dong.md:9 | Activity chỉ hiện kiểu trong `STATUS_KIND` của vo | Q1-2 (a)/(b) cần vo; §7 có ghi | Có | Đồng ý đề xuất (c) |
| hop-dong.md:10 | `/sm/do`, `/sm/day-lap` trong `CHUA_GOI` | Không gỡ route | Có | — |
| bay.md:20 | `sm.py` không import được `midnight.py` | AC-703 khoá «phía Secrets», không nói tệp | Chưa | S6 |
| bay.md:21 / MEMORY:10 | Thêm luồng/dict ở `nguon` phải khai `pham-vi.md` | Không nhắc | Chưa (mất từ v2) | N1 |
| bay.md:22-24 | Gỡ hằng/tệp: rg tests toàn repo | AC-699 đổi đường dry-run: chính là bẫy này | Chưa | C1 |
| bay.md:30 | Bỏ lỗi `run_export`, chạy khi giữ `sm_lock`, Push không xuất | AC-703, B-6 đúng | Có | — |
| bay.md:31 | Skill dry-run: một ClientError hỏng cả plan | E-S3 đúng | Có | S1 (số dòng) |
| bay.md:32 | Dry-run giả qua `CAU_AWS_PY` ở sm_prod, pham_vi, khung_huy, sm_dien | PRD chép nguyên; ghi này **sai một nửa** | Sửa trí nhớ ở phiên này | C1 |
| bay.md:33 | sts, permissions không single-flight; `fresh=True` (AC-665) không dùng lượt cũ | E-S10 có `fresh` và `forget` không ghi đè | Một phần | N2 (gộp sau `forget`), N3 (contextvar và AC-713) |
| bay.md:3-14 | dom_gia, đồng hồ, NODE_TEST_CONTEXT | E-0.11 đổi chuỗi request của trang (AC-701b) | Có (chung) | Nhớ khi LÀM |
| thu.md:21 | boto3 thật chờ IMDS 2 s nếu thiếu credential | AC-699 «boto3 giả» không nói rõ | Chưa | S5 |
| thu.md:17 | aws giả `AWS_STS` het/ok/ok-giu | AC-701 F6 dựa vào đây | Có | — |
| thu.md:5 | `make check` hỏng trên Mac | AC-711 khai test vào check (.203) | Có | — |
| MEMORY:29 | Locate PROD khi Setup chưa gán: chưa quyết | AC-516 dò «mọi env» | Chưa | N10 |
| (sm_boto.py:3, D-131) | Không sửa skill aws-sm, sha ghim | D-131 giữ; AC-699 nạp hàm skill | Một phần | N7 (golden phải đỏ khi đổi skill), N8 |
| (AC-665, sso.py:8,218-233) | Sign in chỉ bỏ `sso login` khi sts rc=0 **và** cache còn hạn | AC-701 F6, E-S10, E-S20, §8.1 nhắc AC-665 | Một phần | N2, N3; E-S20 đủ cho AC-516 |

## F. Q1-2, Q1-10, D-127
- **Q1-2:** đồng ý đề xuất (c). Khớp XÉT v2 và `hop-dong.md:9`: (a) và (b) cần vo thêm kiểu vào `STATUS_KIND`.
- **Q1-10:** đồng ý bỏ `Filters` (lý do ở XÉT v2 §0c) và bỏ phần Keychain của Compare.
- **D-127:** đúng. `doi_chieu_env.py:27` → `to_chuc.export_env()` → `keychain.export_env()` đọc các token khác nhau. `_con` chỉ bỏ lần đọc trùng của cùng một tên, nên Compare không được lợi.
