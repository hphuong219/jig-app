# Gỡ `/sm/fetch`, `/sm/lap`: phần Lõi (jig-svc-loi, XÉT + plan, 2026-12-13)

Gốc số dòng: `feat/bo-phien-prod-2026-12-08` @ d399e52. Chỉ đọc mã, không chạy app hay e2e.
Đối chiếu với `plan/go-sm-fetch-jig-svc-secret.md` (gọi tắt «plan Secret»).

## 1. Kiểm `tệp:dòng` và dò thêm

`rg '/sm/fetch\b|/sm/lap|sm_fetch|sm_plans?\b'` trong `tests/ cau/ tools/ bin/ bo-skill/ man/*/tests` và các tệp gốc (bỏ `fetch-mot`):

| Chỗ | Plan Secret | Kiểm |
|---|---|---|
| `tests/pham_vi.py:594-598` `lap()`, `:606` `gui()`, `:610` KHO_KH, `:621` | có | Đúng. `:594` gọi `/sm/do` cho cả `fetch` và `day`, còn `day` thì vẫn cần. |
| `tests/pham_vi.py:680-684` (AC-203, tệp kế hoạch Fetch bị đè) | có | Đúng. Ca «day» ngay trước nó (`:670-679`) vẫn giữ ý «lượt khác đè tệp kế hoạch» cho Push. |
| `tests/pham_vi.py:772-795` (AC-204) | có | Đúng. Câu bận mới lấy từ `owner.JobLock.busy` (`cau/owner.py:132-135`) với `sm_lock = JobLock("Secrets")` (`man/secret/cau/sm.py:51`). Nguyên văn: `"A fetch or save is already running in Tool. Wait for it to finish."`. `dang_chay` vẫn là `viec: "Secrets"`. |
| `tests/pham_vi.py:945-946` (SM-W3) | có | Đúng. Có thêm một điều plan Secret chưa nêu, xem §1.1. |
| `tests/pham_vi.py:552-560` (skill giả `sm.py`: nhánh `match`, `fetch`) | **thiếu** | Nhánh `fetch` (`:557-560`, `cham("fetch")`) chết sau AC-L1, gỡ được. Nhánh `match` (`:552-556`) **phải giữ**: `cau/project.py:354` (quét Project, AC-203 «Add từ đúng Project đã quét») còn gọi `run_sm("match")`. |
| `tests/e2e_prod_kho.py:42,43,54,56,59,63` | có | Đúng. Docstring `:2` và chú thích `:53` còn ghi «gõ PROD và mã», đây là chữ sai sẵn (FR-171: Secrets không hỏi mã). Sửa cùng lúc. |
| `tests/xac_nhan.py:44,88` | có | Đúng. |
| `tests/duong_ghi.test.cjs:222-223` | có (AC-L2) | Đúng. |
| `tests/ma_nho.py:179` | «không gãy» | Đúng, có `hasattr`. Tệp của tôi. Để thừa sau AC-S thì vô hại; dọn ở AC-L2 cho sạch (tuỳ chọn). |
| `tests/tach_cau.py:53` | «hỏng sẵn» | Đúng. Tệp mồ côi, không nằm trong `tests/LOI` hay make check. Không đụng. |
| `tests/gop_jenkins.test.cjs:210` | «chỉ là lời giả» | Đúng. Không cần route. |
| `tests/ma_tran.py`, `tests/sm_prod.py` | của Secret | Ngoài phần Lõi. |
| `cau/**`, `tools/**`, `bin/**`, `bo-skill/**` (README), `devops_cau.py`, `jig_*.py` | — | **Không khớp.** Chỉ có `cau/confirm.py:27` (TYPE_ALWAYS, của jig-svc-setup, AC-T) và `cau/project.py:354` (`run_sm("match")`, skill, không dính route). |

Kết luận: ngoài các chỗ plan Secret đã nêu, Lõi chỉ thêm hai việc nhỏ trong `pham_vi.py`: nhánh `fetch` của skill giả, và trọng số SM-W3 (§1.1).

### 1.1 Bẫy trọng số SM-W3 (`pham_vi.py:942-962`, `:966-969`)
Tổng trọng số VIEC hiện là **1 060**, không phải 1 000. `:967-968` dựng danh sách theo thứ tự khai báo, cắt còn `SO = 1000` **trước khi** `rd.shuffle`. Vì vậy 60 suất cuối bị bỏ: **`lich_su` (40) chưa từng chạy**, `trang_thai` chỉ chạy 50/70. Lỗi này có sẵn, không do AC này gây ra.
- Bỏ `"lap"` (40) thì tổng còn 1 020. `lich_su` bắt đầu chạy 20 suất và **có thể lộ đỏ đã giấu từ trước**.
- Đề xuất cho AC-L1: bỏ `"lap"`, giữ `"profile_kia"` (20) chuyển sang `/sm/day-lap`, rồi hạ một mục để tổng đúng 1 000 (vd `trang_thai` 70 → 50). Như vậy mọi VIEC đều chạy. Nếu `lich_su` đỏ thì đó là lỗi thật của `/lich-su`: báo lead, không nới phép kiểm.
- `profile_kia` trên `/sm/day-lap`: `sm_push_plan` (`man/secret/cau/sm.py:457-458`) kiểm `profile in aws.measured` trước, nên vẫn trả «Locate has not confirmed…», và không lưu kế hoạch nào.

## 2. `e2e_prod_kho.py` chuyển sang `/sm/fetch-mot`: còn chứng minh D-78 không?

**Còn, và chứng minh mạnh hơn.** Đó là route trang thật gọi (`man/secret/trang/sm.js:382`), và cũng là route mà nhánh WebKit của cùng kịch bản đã dùng (`tests/e2e_prod_wk.js:58-75`, `KB.khongPhien`). Bây giờ nhánh khô (`KHO=1`) đang thử một route mà trang không còn gọi. Đổi xong thì hai nhánh đo cùng một đường.
- Môi trường đủ sẵn: `e2e_prod_wk.sh:22-29` gán `prod-admin` cho PROD, ghi cache SSO, và cài boto giả liệt kê `pay/prod/order-svc` **trước** nhánh KHO (`:31`). Không phải sửa `.sh`.
- Chốt gõ env chạy ở server: `/sm/fetch-mot` nằm trong `confirm.TYPE_ALWAYS` và `ENV_FROM` (`cau/confirm.py:27,29`), và `midnight.fetch` (`man/secret/cau/midnight.py:336-338`) kiểm lại `typed(..., always=True)`. Gõ «PRD» thì ra `can_go_env == "PROD"`, không gọi AWS.
- Viết lại cụ thể (thay `:40-64`):
  1. Bỏ `MA`, `/cai-dat/ma` và `ma_xn`. Fetch không gửi mã mà vẫn chạy, đúng như trang. Muốn giữ ý «có mã mà không đòi» thì để `/cai-dat/ma` và không gửi `ma_xn`.
  2. `GET /sm/ds?profile=prod-admin`: kiểm `own` có `pay/prod/order-svc`, kiểm `khong_doi_dang_nhap(l)`, và không có `acc-pay` trong thân. Thay cho `/sm/do` + `/sm/lap`.
  3. Giữ bước Setup PROD access (`:45-52`).
  4. `POST /sm/fetch-mot {"profile":"prod-admin","env":"PROD","ten":["pay/prod/order-svc"],"xac_nhan":"PRD"}` → `can_go_env == "PROD"`, không `ok`. Thêm một ca không có `xac_nhan` → cũng ra `can_go_env`.
  5. `/sm/truong?env=prod` chưa có field (giữ `:57-58`).
  6. Gửi cùng thân với `"xac_nhan":"PROD"` → `ok`, `tep == "aws_secrets_prod.json"`, `khong_doi_dang_nhap(r)`.
  7. `/sm/truong?env=prod` có field `CUA` (giữ `:61-62`, chỉ kiểm tên).
  8. **Đổi `/sm/day-lap` thành `POST /sm/day-thu {"env":"PROD"}`.** Lý do: bỏ `/sm/do` (bước 2) thì `/sm/day-lap` ra «Locate has not confirmed». `push_plan` (`midnight.py:415`) gọi `sm_push_plan(..., known=True)` và trả cùng khuôn `muc[].ghi`, nên phép kiểm `:64` giữ nguyên. Việc này cũng gỡ `e2e_prod_kho.py` khỏi danh sách người gọi `/sm/do`, `/sm/day-lap` (Q-3).
- **Biên bản e2e có lệch không.** Theo `mac.ma_doi` (`.sas-jig/shield/mac.py:100-111`), đơn vị lệch khi một tệp trong scope của nó đổi và scope đó có tệp app. AC-L1 và AC-L2 chỉ sửa `tests/` nên `ma_nguon` chung không đổi. Đơn vị có e2e mà scope chứa tệp sẽ sửa:

  | Tệp | Đơn vị có e2e bị lệch | Kịch bản | Có trong `e2e-ac391.md`? |
  |---|---|---|---|
  | `tests/pham_vi.py` | AC-202, **AC-204**, AC-363, AC-420 | `e2e_ws_wk.sh`, `e2e_gop_wk.sh`, `e2e_bo_phien_kho.sh`, `e2e_api_midnight_mac.sh` | Có cả bốn kịch bản (mục 1, 5, 6, 10a). **AC-204 chưa có tên** ở mục 5 |
  | `tests/xac_nhan.py` | AC-362 | `e2e_api_midnight_mac.sh` | Có (10a) |
  | `tests/duong_ghi.test.cjs` | AC-202 | `e2e_ws_wk.sh`, `e2e_gop_wk.sh` | Có |
  | `tests/e2e_prod_kho.py` | AC-210 (không có e2e nhắc mã), AC-390 (scope chỉ có tests/, so `ma_nguon` chung) | — | Không lệch thêm |

  Việc cho lead với `plan/e2e-ac391.md`: (a) mục 5 thêm **AC-204** (`e2e_ws_wk.sh`/`e2e_ws_kho.py` nhắc AC-204, và scope AC-204 có `pham_vi.py`); (b) ghi rằng vòng e2e phải chạy **sau cả ba commit** L1 → S → L2. AC-S sửa `man/secret/cau/*` (tệp app) nên đổi `ma_nguon` chung, và mọi biên bản đo trước AC-S đều mất hiệu lực. (c) Mục 1 (`e2e_bo_phien_kho.sh`) sẽ đo `e2e_prod_kho.py` bản mới. Ghi chú «viết lại» ở mục 1 vẫn đúng, chỉ thêm «và ở AC-L1».

## 3. AC đề xuất

### AC-L1 (Lõi, trước AC-S): test lõi thôi gọi `/sm/fetch`, `/sm/lap`, `sm.sm_plans`, `sm.sm_fetch`
Scope: `tests/pham_vi.py`, `tests/e2e_prod_kho.py`, `tests/xac_nhan.py`.
- `pham_vi.py`
  - `lap`/`gui`/KHO_KH/`:621`: bỏ nhánh `fetch`. `:594` chỉ còn `day`.
  - `:611-613`: phép «đủ bảy kho» thành «đủ kho» trên `{id(d) for d in owner.plan_stores} - {id(getattr(sm, "sm_plans", None))}`. Như vậy nó xanh cả trước lẫn sau AC-S. Sửa câu «bảy» thành «sáu».
  - `:557-560`: bỏ nhánh skill `fetch`. Giữ `match`.
  - `:680-684`: bỏ.
  - `:772-795` AC-204: dời sang `POST /sm/fetch-mot` theo §3 của plan Secret. `get_values` giả ngủ 1,2 s thay cho `cham`. Câu bận lấy nguyên văn ở §1. Bỏ ca `matrix.state_read()["fetch"]` (Q-1). Thay bằng: tệp ghi ở `tag-tool/qa`, `tag-pay/qa` rỗng (ca này đã có ở `:789`). Phải chạy được ở **cả hai chế độ** của `tests/LOI:7-8` (`--khong-bat-buoc`, BAT False). Trả các hàm giả của `midnight` về như cũ trong `finally`.
  - `:945-946` và trọng số: theo §1.1.
- `e2e_prod_kho.py`: theo §2 (cả docstring `:2-4`).
- `xac_nhan.py:44,88`: `"/sm/fetch"` → `"/sm/fetch-mot"`. Ở `:88` thân thành `{"env":"uat","xac_nhan":"UAT"}`.

**Falsifier** (một điều đúng thì AC sai):
1. `rg -n '"/sm/(fetch|lap)"|sm\.sm_fetch|sm\.sm_plan\b|"fetch": sm\.' tests/pham_vi.py tests/e2e_prod_kho.py tests/xac_nhan.py` còn khớp. Chỉ `getattr(sm, "sm_plans", None)` được còn.
2. Thử đột biến: cho `midnight.fetch` ghi vào `du_an.tag()` của Project đang chọn thay vì của phạm vi yêu cầu (hoặc bỏ `with du_an.scope`). Nếu `pham_vi.py` AC-204 vẫn xanh thì AC sai.
3. Thử đột biến: bỏ `/sm/fetch-mot` khỏi `confirm.ENV_FROM` **và** bỏ dòng `typed` ở `midnight.py:336`. Nếu `e2e_prod_kho.py` (bước 4) vẫn xanh thì AC sai.
4. `pham_vi.py`, `xac_nhan.py`, `e2e_prod_kho.py` đỏ ở cây hiện tại (route còn), hoặc đỏ ở cây tạm đã gỡ hai route và ba hàm (giả lập AC-S).
5. Tổng trọng số VIEC khác `SO`, hoặc có VIEC không chạy suất nào.

**Receipt:** `python3 tests/pham_vi.py && python3 tests/pham_vi.py --khong-bat-buoc && python3 tests/xac_nhan.py && python3 tests/e2e_prod_kho.py && python3 tools/bien_lai.py AC-L1 tests/pham_vi.py` (tên ca mới nhắc `'AC-L1`). Chạy trên cây thật, rồi chạy lại trên một worktree tạm đã xoá ba dòng ROUTES/PLANS và ba hàm: phải xanh ở cả hai. `e2e_prod_kho.py` không tham số chạy được trên Linux (~2 s, cổng 8475).
**Cỡ: M.** Phần chính là AC-204 dựng lại trên `midnight.fetch` và hai chế độ BAT. Phần còn lại là S.

### AC-L2 (Lõi, sau AC-S): khoá việc gỡ
Scope: `tests/duong_ghi.test.cjs`, `tests/pham_vi.py` (`tests/ma_nho.py` tuỳ chọn).
- `duong_ghi.test.cjs:222-223`: bỏ `'/sm/lap'`, `'/sm/fetch'` khỏi `CHUA_GOI`, sửa chú thích (`/sm/do`, `/sm/day-lap` còn, chờ Q-3).
- `pham_vi.py`: thêm ca theo khuôn AC-420 (`:470-473`). POST `/sm/fetch` và `/sm/lap` có header Project hợp lệ phải ra **404**, không ghi gì dưới `goc/resources/`, `goc/plans/`. Thêm `assert not hasattr(sm, "sm_plans")`, rồi gỡ `getattr` ở phép kho (`:611`) về dạng thẳng.
- `ma_nho.py:179`: xoá dòng `sm_plans` (tuỳ chọn).

**Falsifier:** POST `/sm/fetch` hay `/sm/lap` ra khác 404 mà phép kiểm vẫn xanh (đột biến: khôi phục một dòng ROUTES); `CHUA_GOI` còn `/sm/fetch` hay `/sm/lap`; `pham_vi.py` còn `getattr(sm, "sm_plans"`.
**Receipt:** `node --test tests/duong_ghi.test.cjs && python3 tests/pham_vi.py && python3 tools/bien_lai.py AC-L2 tests/pham_vi.py`.
**Cỡ: S.**

### Thứ tự
**Đồng ý L1 → S → L2**, AC-T song song lúc nào cũng được. Thêm hai điều:
- Không gộp L2 vào commit AC-S: L2 là tệp của Lõi.
- Vòng e2e (`e2e-ac391.md`) chạy sau L2. Đo trước AC-S là phí, vì AC-S đổi `ma_nguon`.

## 4. Chạm lõi hay stack?
- **Không chạm `cau/**` của Lõi**, không chạm LOI của `mac.py` (`build-app.sh`, `app/main.swift`, `devops_cau.py`, `cau/server.py`, `cau/config.py`). L1 và L2 chỉ sửa `tests/`.
- Chủ khác: `cau/confirm.py:27` là AC-T của jig-svc-setup (trơ, không chặn L1 hay L2). `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md:106` thuộc lead.
- **Stack:** không thêm gì.

## 5. Câu hỏi
- **QL-1:** Bật lại `lich_su` (§1.1) trong AC-L1, hay để giữ nguyên tổng 1 060 và mở một AC riêng? Khuyên làm trong L1, vì đằng nào cũng phải sửa VIEC. `lich_su` đỏ thì dừng và báo.
- **QL-2:** `e2e_prod_kho.py` đổi `/sm/day-lap` thành `/sm/day-thu` ngay trong L1 (khuyên), hay giữ `/sm/do` + `/sm/day-lap` đến Q-3?
