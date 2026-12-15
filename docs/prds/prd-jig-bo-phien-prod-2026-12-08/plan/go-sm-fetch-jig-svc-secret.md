# Gỡ route Fetch cũ `/sm/fetch` (jig-svc-secret, XÉT + plan, 2026-12-13)

Gốc số dòng: `feat/bo-phien-prod-2026-12-08` @ d399e52 (đã có AC-617). Chỉ đọc mã, không chạy app hay e2e.

## 1. Gỡ gì, giữ gì

Dò bằng `rg` toàn repo (trang, `bo-skill/`, `jig_check.py`, `jig_mr.py`, `tests/`, `man/*/tests/`). `jig_check.py`, `jig_mr.py`, `bo-skill/**` và mọi trang `man/*/trang/*.js` đều không gọi route nào dưới đây. Trang chỉ gọi `/sm/fetch-mot` (`man/secret/trang/sm.js:382`).

| Route | Hàm | Ai còn gọi (ngoài trang) | Quyết |
|---|---|---|---|
| POST `/sm/fetch` (`man/secret/cau/__init__.py:62`) | `sm.sm_fetch` (`sm.py:383-441`) | `tests/pham_vi.py:606,621,680-684,772-795`; `tests/e2e_prod_kho.py:54,59`; `tests/xac_nhan.py:44,88` (route giả, ghi đè ROUTES); `tests/ma_tran.py:131-135,141-170` (của mình); `tests/sm_prod.py:97-131,151,207-226` (của mình) | **GỠ** |
| POST `/sm/lap` (`__init__.py:53`) | `sm.sm_plan` (`sm.py:354-380`) | chỉ để lập kế hoạch cho `/sm/fetch`: `pham_vi.py:597,945,946`; `e2e_prod_kho.py:43,56`; `sm_prod.py:99,115,212` | **GỠ** (không có `/sm/fetch` thì kế hoạch nó lập không ai tiêu) |
| `PLANS["/sm/fetch"]` (`__init__.py:70`) | trạng thái `sm.sm_plans` (`sm.py:31`) | `pham_vi.py:610` (KHO_KH, phép kiểm AC-203 «đủ bảy kho» so với `owner.plan_stores`); `ma_tran.py:131,155`; `tests/ma_nho.py:179` (có `hasattr`, không gãy); `tests/tach_cau.py:53` (đã hỏng sẵn, chỉ `ast.parse` trong make) | **GỠ** |
| POST `/sm/do` (`__init__.py:52`) | `sm.sm_measure` | Hàm này **phải giữ**: `midnight.py:94` (`_locate_one`) gọi nó. Route còn được gọi ở `pham_vi.py:595,869`, `tests/e2e_gop_kho.py:91` (AC-207), `e2e_prod_kho.py:42` | **GIỮ** ở AC này |
| POST `/sm/day-lap` (`__init__.py:54`) | `sm.sm_push_plan` | Hàm phải giữ vì `midnight.push_plan` (`midnight.py:415`, `/sm/day-thu`) dùng nó. Route còn ở `pham_vi.py:598` (kho «day» AC-203), `e2e_gop_kho.py:92-117` (AC-207, hồi quy `upload_plan.json` dùng chung), `e2e_prod_kho.py:63` | **GIỮ** ở AC này |
| GET `/sm/sso` (`__init__.py:42`) | `sm.sm_sso` | `pham_vi.py:479` (MAC_GET, AC-202); các `ws_trang`, `gop_jenkins`, `hoi_claude.test.cjs` chỉ giả lời nên không cần route | **GIỮ** ở AC này |
| GET `/sm/tep` (`__init__.py:43`) | `sm.sm_file` | Hàm phải giữ vì `midnight.files()` (`midnight.py:440`, `/sm/tep2`) và `tests/sm_dien.py:154` dùng nó. Route còn ở `pham_vi.py:940` (VIEC «tep», 1 000 yêu cầu) | **GIỮ** ở AC này |

Gỡ `/sm/do`, `/sm/day-lap`, `/sm/sso`, `/sm/tep` cần dời các test AC-203, AC-207 và SM-W3 (của lõi, và `e2e_gop_kho.py` của chủ AC-207) sang `/sm/day-thu`. Muốn vậy, bộ thử phải có Setup gán profile và boto giả. Việc này cỡ M nữa, nên đề nghị để một AC sau (xem §6, Q-3).

**Thứ chết theo trong `man/secret/cau/sm.py`:**
- `sm_plans = owner.Plans()` ở `:31`: đây là global gỡ được. Lead gỡ chữ `` `sm.sm_plans`, `` ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md:106`. Phép quét AC-201 chỉ kiểm theo một chiều (`pham_vi.py:225-226`), nên để lại dòng cũ cũng không đỏ, nhưng sửa cho đúng thì tốt hơn.
- `def sm_plan` `:354-380` và `def sm_fetch` `:383-441`.
- `matrix.note_fetched` (`matrix.py:135`) **mất người gọi duy nhất** (`sm.py:423,438`). Fetch mới (`midnight.fetch`) không gọi nó, nên `chua_day` không được xoá khi Fetch, và `sm_file()["tom"][env]["fetch"]` đứng yên. Hành vi này đã đúng như vậy từ khi trang chỉ dùng Fetch mới, nên gỡ route không đổi gì người dùng thấy. Xem Q-1.
- **Giữ:** `plan_file`, `plan_locks` (Push dùng); `file_count` (`sm_compare` dùng); `tep_tay.hand_made` (`tep_tay.keep` dùng); `config.PLAN_TTL`; `import secrets`, `export` (Push và midnight dùng).
- Skill `bo-skill/aws-sm` vẫn còn lệnh `match`/`fetch` không ai gọi. **Không sửa skill** (đã ghim sha).

## 2. Phần của jig-svc-secret: AC-S «gỡ /sm/fetch, /sm/lap»

| Tệp:dòng | Việc |
|---|---|
| `man/secret/cau/__init__.py:53` | Xoá dòng `("POST", "/sm/lap")` |
| `man/secret/cau/__init__.py:62` | Xoá dòng `("POST", "/sm/fetch")` (SCOPE `:67` tự bớt vì sinh từ ROUTES) |
| `man/secret/cau/__init__.py:70` | `PLANS = {"/sm/day": lambda: sm.push_plans}` |
| `man/secret/cau/sm.py:31` | Xoá `sm_plans` |
| `man/secret/cau/sm.py:354-441` | Xoá `sm_plan`, `sm_fetch` |
| `man/secret/cau/sm.py:1` (docstring), `:456` | Docstring `:456` vẫn đúng (`/sm/day-lap` còn). Không cần đổi |
| `man/secret/README.md:7` | Đổi danh sách: chỉ còn `/sm/sso`, `/sm/tep`, `/sm/do`, `/sm/day-lap` giữ vì test. Ghi `/sm/lap`, `/sm/fetch` đã gỡ (AC-S) |
| `man/secret/README.md:32,40` | Xoá hai hàng `/sm/lap`, `/sm/fetch` khỏi bảng Đường |
| `man/secret/tests/TESTS` | Không đổi (`tests/sm_prod.py`, `tests/ma_tran.py` vẫn chạy) |
| `tests/ma_tran.py:127-135` | Bỏ hai ca PRD-3b về `sm_fetch` (có mã, gõ sai env). Ý của hai ca đã có ở Fetch mới: gõ env ở `sm_prod.py:286-288` (AC-386), còn Fetch không hỏi mã theo Q-M2. **Giữ** ca `DELETABLE_FILE` ở `:136` |
| `tests/ma_tran.py:137-170` (3 ca AC-617) | **Dời sang Fetch mới**, giữ nhãn `AC-617` để `bien_lai.py AC-617 tests/ma_tran.py` vẫn chấm được. Giả `midnight.secrets`, `midnight._profile` và `midnight.sm_ds.get_values` (như `sm_prod.py:272-283`). (a) `get_values` trả `(5, "...AccessDenied...", ["a/k1"])` ở PROD → dòng `fetch` có `ket_qua` `tu_choi`, `nguon` `aws` (`midnight.py:362-366`). (b) Trả `(1, "Timeout talking to AWS", [])` ở PROD → `loi`, `nguon` `aws` (`:367-368`). (c) Ở `SM_ENV[0]`, trả `(1, "AccessDenied", [])` → không có `nguon`. Gửi kèm `xac_nhan` bằng tên env. Hàm thật đã làm đúng các điều này, nên **không phải sửa midnight.py** |
| `tests/sm_prod.py:97-100,113-131` (`ca_fetch`) | Viết lại trên `midnight.fetch`, giả như `ca_vai`. **Giữ:** gõ sai «PRD» bị từ chối, không ghi; tệp làm việc quyền 600, đúng value; AWS đổi thì có đúng một `.backup-` với value cũ. **Bỏ** ba ca của luồng cũ: «sai mã» (Fetch mới không có mã, Q-M2); «chu_y danh sách PROD» (không còn bước danh sách); «AWS không đổi thì không xoay». Ca cuối không còn đúng vì `midnight.fetch` luôn ghi qua `write_current_file`, xem Q-2 |
| `tests/sm_prod.py:151` (`ca_so_them`) | `fetch("uat")` đổi thành ghi thẳng `aws_secrets_uat.json`, hoặc gọi `midnight.fetch` giả |
| `tests/sm_prod.py:207-226` (`ca_tay`) | Viết lại trên `midnight.fetch`. **Giữ:** lần Fetch đầu thì bản dựng tay giữ nguyên ở `.tay-` và tên nó có trong `ket_qua` («Previous version in …tay-…»); các lần sau xoay `.backup-` và `.tay-` vẫn còn; `extra_version` không đánh dấu `.tay-`. **Đổi:** ca «.fetch- cũ bị dọn ở lần đầu» thành ở lần Fetch thứ hai. Lý do: `write_current_file` (`sm.py:620-623`) bỏ qua việc dọn khi vừa giữ bản tay. **Bỏ** ca «danh sách nói not written by Jig» (`:212-213`, không còn `sm_plan`) |
| `tests/sm_prod.py:8` | Bỏ câu «chạy được trên cây 1.17, chỉ gọi hàm có từ bản đó» (không còn đúng) |

**Falsifier AC-S:** một trong các điều sau còn đúng sau commit thì AC sai: `("POST","/sm/fetch")` hoặc `("POST","/sm/lap")` còn trong `man.secret.cau.ROUTES`; `"/sm/fetch"` còn trong `PLANS`; `sm` còn `sm_fetch`, `sm_plan` hay `sm_plans`; một trong ba ca AC-617 mới vẫn xanh khi đổi `aws_result` hoặc `aws_source` ở `midnight.py:365,368` (thử đột biến); `sm_prod.py` hay `ma_tran.py` đỏ.

**Receipt AC-S:**
```
python3 -c "import man.secret.cau as m, man.secret.cau.sm as s; assert not {('POST','/sm/fetch'),('POST','/sm/lap')} & set(m.ROUTES) and '/sm/fetch' not in m.PLANS and not any(hasattr(s,x) for x in ('sm_fetch','sm_plan','sm_plans'))" \
 && python3 tests/sm_prod.py && python3 tests/ma_tran.py && python3 tools/bien_lai.py AC-617 tests/ma_tran.py \
 && python3 tests/pham_vi.py && python3 tests/xac_nhan.py && python3 tests/e2e_prod_kho.py && node --test tests/duong_ghi.test.cjs
```
(Bốn lệnh cuối chứng minh test lõi đã thôi gọi route. Chúng chỉ xanh khi AC-L1 vào trước.)

Cỡ: **M** (mã gỡ là S; dời `sm_prod.py` và AC-617 là phần chính). Không cần e2e Mac: không đổi trang, không đổi `midnight.fetch`.
Lead cập nhật `.shield/units.toml`: AC-617 đổi `title` và `scope` sang «Fetch (`midnight.fetch`) ghi Activity…», scope `tests/ma_tran.py` (hoặc theo Q-4); AC-S scope gồm `man/secret/cau/__init__.py`, `man/secret/cau/sm.py`, `man/secret/README.md`, `tests/sm_prod.py`, `tests/ma_tran.py`.

## 3. Phần của chủ khác

### Lõi (jig-svc-loi): AC-L1, làm TRƯỚC AC-S (route vẫn còn khi sửa test, nên test xanh cả trước lẫn sau)

- **`tests/pham_vi.py`**
  - `:594-598` `lap()`, `:606` `gui()`: bỏ nhánh `"fetch"`. `:594`: chỉ `"day"` mới gọi `/sm/do`.
  - `:610` KHO_KH: bỏ `"fetch": sm.sm_plans`. Phép kiểm AC-203 `:611-613` phải xanh cả trước lẫn sau AC-S: so `{id(d) for d in owner.plan_stores} - {id(getattr(sm, "sm_plans", None))}`, hoặc đếm sáu kho rồi sửa câu «bảy kho».
  - `:621`: bỏ `"fetch": lambda: sm.sm_fetch(...)`.
  - `:680-684` (tệp kế hoạch Fetch bị lượt khác đè): **bỏ**. Fetch mới không có tệp kế hoạch dùng chung.
  - `:772-795` AC-204 (Fetch của tool chạy dài, chuyển sang pay): dời sang `POST /sm/fetch-mot`, thân `{"profile":"p-tool","env":"QA","ten":["tag-tool/svc"],"xac_nhan":"QA"}`, header `tool`. Cầu chạy cùng tiến trình (`:427-433`), nên giả `midnight.secrets`, `midnight._profile` và `midnight.sm_ds.get_values` như `tests/sm_prod.py:272-283`; `get_values` ngủ 1,2 s để thay cho `cham("fetch")`. Ca bận sửa chữ: Fetch mới báo `sm_lock.busy("A fetch or save is already running")` kèm `giu`, không còn «A fetch is already running in Tool…». **Bỏ hoặc đổi** ca `matrix.state_read()["fetch"]` (`:790-794`): Fetch mới không gọi `note_fetched` (Q-1). Ca «Activity của Fetch ghi tool» (`:795`) vẫn giữ được.
  - `:945` VIEC `"lap"`: bỏ. `:946` `"profile_kia"`: đổi sang `/sm/day-lap` cùng thân; `sm_push_plan` kiểm profile trước tệp nên vẫn ra «Locate has not confirmed». Bỏ «lap» làm tổng trọng số hụt 40, nên chia lại cho đủ `SO = 1000` (`:857`) nếu tổng đang dùng làm chuẩn.
  - Thêm (khuyên, theo kiểu AC-420 `:470-473`): POST `/sm/fetch` và `/sm/lap` có header Project hợp lệ ra **404**, không ghi tệp. Ca này chỉ xanh sau AC-S, nên đặt ở AC-L2.
- **`tests/e2e_prod_kho.py`** (header `X-Jig-Project: pay`; boto giả đã cài ở `e2e_prod_wk.sh:29` trước nhánh KHO `:31`)
  - `:41-44`: thay bằng `GET /sm/ds?profile=prod-admin`. Kiểm `own` có `pay/prod/order-svc` và không có khoá `can_*` ngoài `can_go_env`/`can_ma`. Xoá `:42` `/sm/do` nếu Push đổi sang `/sm/day-thu`.
  - `:54`: `POST /sm/fetch-mot {"profile":"prod-admin","env":"PROD","ten":["pay/prod/order-svc"],"xac_nhan":"PRD"}` → `can_go_env == "PROD"`, không `ok`. Server chặn qua `ENV_FROM` + `TYPE_ALWAYS`.
  - `:56`: bỏ (không còn lập lại kế hoạch).
  - `:59`: cùng thân với `"xac_nhan":"PROD"` → `ok`, `tep == "aws_secrets_prod.json"`. **Có gõ «PROD», không mã**: Fetch không nằm trong `confirm.CODE`, trang cũng không gửi `ma_xn` (`sm.js:382`).
  - `:62`: `/sm/truong?env=prod` vẫn ra field `CUA` (gt null theo AC-394, chỉ kiểm tên).
  - `:63`: giữ `/sm/day-lap` (route còn), hoặc đổi sang `POST /sm/day-thu {"env":"PROD"}` như `tests/e2e_prod_wk.js:65`. Đổi thì dọn đường cho Q-3.
- **`tests/xac_nhan.py:44,88`**: thay `"/sm/fetch"` bằng `"/sm/fetch-mot"`. Ở `:88` thân thành `{"env":"uat","xac_nhan":"UAT"}`, vì fetch-mot nằm trong TYPE_ALWAYS + ENV_FROM nên thiếu `xac_nhan` là bị `can_go_env`. Ý của ca giữ nguyên: Secrets không hỏi mã. Để `/sm/fetch` thì sau AC-S route giả không có SCOPE và sẽ gãy.

### Lõi: AC-L2, SAU AC-S (hoặc cùng commit)
- **`tests/duong_ghi.test.cjs:222-223`**: bỏ `'/sm/lap'`, `'/sm/fetch'` khỏi `CHUA_GOI` và sửa chú thích. Không làm trước được: khi route còn mà đã bỏ khỏi CHUA_GOI thì `:231` đỏ. Sau AC-S, để thừa thì vẫn xanh (`:232` chỉ kiểm chiều ngược).
- `tests/pham_vi.py`: ca 404 nói ở trên.
- `tests/tach_cau.py:53` (`"sm_plans"`, `"run_sm..sm_fetch"`): tệp đã hỏng sẵn (memory AC-394), không nằm trong make check. Chỉ báo, không bắt buộc.

### Setup (jig-svc-setup): AC-T, bất cứ lúc nào
- **`cau/confirm.py:27`**: bỏ `"/sm/fetch"` khỏi `TYPE_ALWAYS`. Mục này **đã trơ** từ trước: `/sm/fetch` không có trong `ENV_FROM` hay `PLAN_ENV`, nên `refusal()` (`:74-78`) gặp `env_of` None là trả None, còn `sm_fetch` tự kiểm gõ env. Gỡ trước hay sau AC-S đều không đổi hành vi. Không test nào khẳng định `/sm/fetch ∈ TYPE_ALWAYS` (rg `man/*/tests`, `tests`).
- Falsifier: `python3 -c "from cau import confirm; assert '/sm/fetch' not in confirm.TYPE_ALWAYS and '/sm/fetch-mot' in confirm.TYPE_ALWAYS"`; `tests/xac_nhan.py` và `man/setup/tests/confirm_muc.py` xanh. Cỡ **S**.

### Không cần chủ khác đổi
- `tests/gop_jenkins.test.cjs:210`: `'/sm/fetch'` chỉ là lời giả trong `dap`, không cần route.
- `tests/ma_nho.py:179`: đã có `hasattr`.

## 4. AC đề xuất, thứ tự

| AC | Chủ | Việc | Falsifier | Receipt | Cỡ |
|---|---|---|---|---|---|
| AC-L1 | jig-svc-loi | `pham_vi.py`, `e2e_prod_kho.py`, `xac_nhan.py` thôi gọi `/sm/fetch`, `/sm/lap`, `sm.sm_plans`, `sm.sm_fetch` | Sau AC-L1, `rg -n '/sm/(fetch\|lap)"\|sm_plans\|sm_fetch\|sm_plan\b' tests/pham_vi.py tests/e2e_prod_kho.py tests/xac_nhan.py` còn khớp (ngoài ca 404, `getattr`); AC-204 dời sang fetch-mot mà vẫn xanh khi `midnight.fetch` ghi nhầm tệp của pay | `python3 tests/pham_vi.py && python3 tests/xac_nhan.py && python3 tests/e2e_prod_kho.py` (trước và sau AC-S) | M |
| AC-S | jig-svc-secret | §2 | §2 | §2 | M |
| AC-L2 | jig-svc-loi | `CHUA_GOI` bớt hai route; `pham_vi` thêm ca 404 | POST `/sm/fetch` ra khác 404 mà vẫn xanh; `CHUA_GOI` còn `/sm/fetch` | `node --test tests/duong_ghi.test.cjs && python3 tools/bien_lai.py AC-L2 tests/pham_vi.py` | S |
| AC-T | jig-svc-setup | `cau/confirm.py:27` | xem §3 | xem §3 | S |

Thứ tự: **AC-L1 → AC-S → AC-L2**. AC-T chạy song song bất cứ lúc nào. AC-L1 và AC-T có thể chạy song song với nhau. AC-S **phải sau** AC-L1, nếu không thì `pham_vi.py:610` ném AttributeError lúc nạp, và `xac_nhan`, `e2e_prod_kho` gãy.
Muốn gộp ít commit hơn thì một phiên lõi làm AC-L1 + AC-L2 sau AC-S, nhưng như vậy giữa hai commit `make check` đỏ. Không khuyên.

## 5. Stack
Không chạm. Không thêm thư viện hay công cụ, không sửa skill `bo-skill/aws-sm`.

## 6. Câu hỏi cho Authority
- **Q-1:** `matrix.note_fetched` mất người gọi. (a) Gỡ hàm luôn trong AC-S (khuyên; hành vi người dùng không đổi vì Fetch mới chưa từng gọi nó). (b) Giữ, và để một AC sau cho `midnight.fetch` ghi giờ Fetch theo env mà không xoá `chua_day` của secret không fetch.
- **Q-2:** Fetch mới luôn xoay `.backup-`, kể cả khi AWS trùng tệp. Fetch cũ không xoay để khỏi mất back-up thật. Chấp nhận mất ca «không xoay» của AC-210, hay mở AC cho `midnight.fetch` bỏ qua ghi khi nội dung gộp trùng tệp hiện tại?
- **Q-3:** Gỡ tiếp `/sm/do`, `/sm/day-lap`, `/sm/sso`, `/sm/tep` ở một đợt sau? Cần dời AC-203 kho «day», AC-207 (`tests/e2e_gop_kho.py`) và SM-W3 (`pham_vi.py:940`) sang `/sm/day-thu`, `/sm/tep2`. Lõi cỡ M, Secret cỡ S.
- **Q-4:** AC-617 giữ mã và chấm lại trên Fetch mới (khuyên), hay đóng AC-617 (mất ý cùng route) và để AC-389 bao Fetch mới?
