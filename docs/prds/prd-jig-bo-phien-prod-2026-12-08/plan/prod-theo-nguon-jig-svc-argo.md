# PLAN jig-svc-argo — AC-413 «tab PROD của Argo theo URL Argo PROD» (D-80, FR-243, FR-246)

Cây jig-app, nhánh feat/bo-phien-prod-2026-12-08 (đã có AC-379, AC-380, AC-381). Ngày 2026-12-11. Chỉ đọc mã.
Căn cứ: prod-theo-nguon.md (Q1 duyệt: Q1-P7 «có URL» tính cả biến môi trường, Setup và devops.env; có URL thì bỏ `khong_dung`; PREPROD trên cụm PROD mà chưa có URL thì giữ Not set), xet/prod-theo-nguon-jig-svc-argo.md.
Lead đã chốt Q-L1: cờ tới trang qua hàng C-PROD-1 `co` (GET /setup/prod, AC-410); dùng hàm chung ở du_an (AC-411) và `JIG.withProd(envs, co)`; không mở GET /argo/envs; không chạm cau/routes.py.

## 1. Luật một chỗ
- Cầu: `argo.envs()` = env thấp của Project (bỏ mọi "PROD") + `["PROD"]` khi `cum.prod_configured()`.
- `cum.prod_configured()` = `bool(to_chuc.cluster_url("argo", "prod"))`. Phép này đọc biến `ARGO_PROD_URL`, tệp Setup và devops.env (to_chuc.py:181-189, :240-242). Không chạy tiến trình con, không gọi mạng.
- Hàm env có dạng `du_an.envs_man(co)` (AC-411). Nếu vo chốt tên hay chữ ký khác thì `argo.envs()` chỉ bọc lại, phần còn lại không đổi.
- Luật chạy đúng dù `config.ENV_ORDER` có hay không có PROD, vì PROD luôn bị lọc ra trước khi cộng.
- Trang: `envsMan = JIG.withProd(ctx.envs, co)`, với `co` lấy từ hàng argo của C-PROD-1. Cầu vẫn là bên quyết: cầu trả `loi:"env"` cho PROD thì trang bỏ tab PROD.

## 2. Tệp:dòng sẽ sửa
| # | Tệp:dòng | Sửa |
|---|---|---|
| 1 | man/argo/cau/argo.py (thêm hàm gần `type_env`, :70) | `envs() -> list[str]` theo §1. Đây là hàm, không phải biến module, nên pham_vi.py không đòi thêm dòng (xem §8). |
| 2 | man/argo/cau/argo.py:25-26 `argo_list` | `config.ENV_ORDER` → `envs()`, ở cả đối số app-ds lẫn `child_env(...)`. Không có URL thì app-ds không nhận `prod`, và Compare không có cột PROD. |
| 3 | man/argo/cau/argo.py:128 `find_app` | Vòng đệm `argo-bang:<ENV>` chạy theo `envs()`. Có URL mà Project không khai PROD thì Sync/Restart PROD vẫn tìm thấy app. |
| 4 | man/argo/cau/argo.py:383 `quyen` | Kiểm env bằng `envs()`. |
| 5 | man/argo/cau/argo.py:466 `table` | Kiểm env bằng `envs()`. Không có URL thì `?env=PROD` trả `loi:"env"` trước bước `cluster_state` và không gọi gì. PREPROD trên cụm PROD mà chưa có URL vẫn đi `chua-dat` ở :472-474 (Q1 mặc định). |
| 6 | nguon/argo/cum.py:46-50 `_ready_row` | Bỏ nhánh `khong_dung` cùng câu «No project in this workspace uses Argo PROD.». Từ giờ `khong_dung` do prod_access tự sinh khi `co` sai (AC-410). |
| 7 | nguon/argo/cum.py:53-58 `_prod_project` | Đổi thành «Project đầu tiên của workspace, không có thì rỗng». Hàm này chỉ còn dùng để lấy `JIG_DU_AN` cho `owner.child_env`; `owner.child_env("")` tự lùi về `du_an.code()`. |
| 8 | nguon/argo/cum.py:66-73 `prod_ready` | Thứ tự mới: chưa có URL thì `thieu/chua_dat` (để phòng hờ; prod_access không gọi tới khi `co` sai). Có URL thì chạy tiến trình con `san-sang`. Bỏ `return khong_dung` ở :70-71. Docstring sửa theo. |
| 9 | nguon/argo/cum.py (gần :20) + :89 | Thêm `prod_configured()`. Đăng ký `co`: xem §6. |
| 10 | man/argo/trang/argo.js:163-164 `render` | `let envsMan = JIG.withProd(envs, false)`. Không gọi `setEnv(envs[0])` khi JIG.env là PROD và `co` chưa về; envTabs/`setProd` của vo quyết (D-71, mặc định Q1 giữ PROD theo cửa sổ). |
| 11 | man/argo/trang/argo.js:208 | Gọi `JIG.envTabs({ envs: envsMan, prod: false, busy, onChange })` và giữ lại `seg`. Đọc `co` (§5), rồi `seg.setProd(co)` và `envsMan = JIG.withProd(envs, co)`. |
| 12 | man/argo/trang/argo.js:500-510 (chỗ `PG.src` ở :506) và nơi xử lý `loi` của `load()` | Hai trường hợp đưa về `seg.setProd(false)`: `/argo/bang?env=PROD` trả `loi:'env'`, hoặc `src.co === false`. URL bị xoá lúc đang mở màn thì tab tự rút. vo lo việc chuyển về env thấp và gọi onChange. |
| 13 | man/argo/trang/argo.js:587-590 `drawCmp` | Cột theo `envsMan`, không theo `envs` gốc của render. Không có URL thì không có cột PROD; dữ liệu đã nhờ #2. |
| 14 | man/argo/tests/trang_thai.cjs:107 | `JIG_ENVS` mẫu giữ nguyên. Thêm trả lời `/setup/prod` với `co` argo đúng để đo 1:1 vẫn có 4 tab như hôm nay. do_1_1.sh đã đặt ARGO_PROD_URL. |

Không đổi:
- `type_env` (:70-73), `PLAN_ENV` (cau/__init__.py:56-68), callout PP_TEXT;
- `token_state` (cum.py:23-29);
- argo_xoa, argo_log, argo_hoi: không kiểm env bằng ENV_ORDER, chỉ đi qua `find_app`/`read_target`;
- argo_token.py, argo_sso.py, bo-skill/argo.

## 3. Test (mở rộng tệp có sẵn, mỗi kiểm mang mã AC-413)
- **man/argo/tests/argo_prod.py (cầu).**
  - Viết lại khối :160-168: Project không khai PROD, có URL → `prod_ready` chạy 1 tiến trình con, kết quả khác `khong_dung`. Không URL → `thieu/chua_dat`, 0 tiến trình con.
  - Thêm ca `argo.envs()` cho bốn tổ hợp: URL có/không × ENV_ORDER có/không PROD.
  - Thêm ca `table("PROD")` và `quyen("PROD")`: không URL thì trả `loi:"env"` và 0 lời gọi Argo giả; có URL thì không trả `loi:"env"`.
  - Thêm ca `find_app` với app `prod-…` nằm trong đệm `argo-bang:PROD`, Project không khai PROD.
  - Thêm ca app-ds: nhận `prod` khi và chỉ khi có URL (đọc argv của argo_token giả).
  - Thêm ca `prod_configured()` bằng `prod_access.cau_hinh(ws,"argo")` ở cả hai chiều. Ca này chốt «một luật».
  - Thêm ca workspace hai Project, có URL: cả hai Project nhận PROD (F6).
  - :158 kiểm hình dạng `reg` (`reg[0] is prod_ready and reg[1]`). Nếu AC-410 đổi tuple thì sửa ở đây.
- **man/argo/tests/argo_midnight.test.cjs (trang).**
  - Trả `/setup/prod` giả: `co` argo false thì không có `[data-env="PROD"]`. `co` true thì có tab PROD, đứng cuối.
  - Có `co` mà JIG.env nhớ là SIT: mở màn không thành PROD (F4).
  - Compare: số cột bằng `envsMan` (F1/F2 phía trang).
  - Đang ở PROD, `/argo/bang` trả `loi:'env'`: tab PROD rút, env về env thấp, bảng đọc lại (F7).
- **Fixture.** argo_midnight.test.cjs:42, argo_lo.test.cjs:40, argo_quyen.test.cjs:42 có PROD trong `JIG_ENVS`. Tuỳ AC-411, hoặc bỏ PROD ở fixture, hoặc giữ PROD và thêm trả lời `/setup/prod` với `co` argo đúng, để các test PROD/lô cũ còn tab PROD. Không làm vậy thì test AC-320/379/380 đỏ hàng loạt.
- **tests/argo_sync.py:133** (`envs: [... "PROD"]`): thêm một ca Project `["SIT","UAT"]`, có URL, Sync kế hoạch PROD không trả «not in the Argo list».
- **Biên lai:** `python3 tools/bien_lai.py AC-413 man/argo/tests/argo_prod.py man/argo/tests/argo_midnight.test.cjs`.
- **Vòng sửa:** `make test-man MAN=argo`, hoặc chạy lẻ từng tệp trên. Các test .cjs chạy với `--test-force-exit --test-timeout=30000`.

## 4. Falsifier (F1–F7)
- **F1.** Điều kiện: không có URL (biến, Setup, devops.env đều rỗng) và du-an.json cũ có `"prod": true`. Sai nếu xảy ra một trong các việc:
  - có `[data-env="PROD"]`, hoặc cột PROD ở Compare;
  - `/argo/bang?env=PROD` hoặc `/argo/quyen?env=PROD` trả khác `loi:"env"`;
  - app-ds nhận `prod`;
  - `prod_ready` sinh tiến trình con.
- **F2.** Điều kiện: có URL, Project không có PROD (envs SIT/PT/UAT). Sai nếu xảy ra một trong các việc:
  - không có tab PROD;
  - `/argo/bang?env=PROD` trả `loi:"env"`;
  - POST `/argo/sync/mo` cho app PROD trả «not in the Argo list».
- **F3.** Điều kiện: có URL, token thiếu hoặc hết hạn. Sai nếu xảy ra một trong các việc:
  - tab PROD không hiện;
  - nút ghi PROD bật;
  - lý do là `khong_dung`.

  Đúng là `thieu`/`het_phien` kèm Open Setup (Q1-P4, AC-379).
- **F4.** Mở màn Argo khi env nhớ không phải PROD mà env thành PROD → sai (D-71).
- **F5.** PREPROD uses PROD. Sai nếu một trong hai:
  - không có URL mà tab PREPROD mất, hoặc có lời gọi Argo PROD (đúng phải là `chua-dat` Not set);
  - có URL mà ghi PREPROD không đòi gõ «PROD» (AC-381 giữ).
- **F6.** Workspace nhiều Project, có URL: một Project trả «This project has no such environment» cho PROD → sai.
- **F7.** Thêm hay xoá URL Argo PROD ở Setup, rồi quay lại màn Argo (không khởi động lại Jig), mà tab PROD không theo → sai. Đang ở PROD mà URL bị xoá, lần đọc sau vẫn còn tab PROD → sai.

## 5. Đường cờ `co` tới trang (theo chốt Q-L1)
- **Khi vo có helper.** AC-411 cấp helper đọc hàng C-PROD-1 có `co`, ví dụ `JIG.prodCo()` → `{jenkins, argo, aws, keycloak}`. Argo gọi helper đó một lần mỗi `render`; mỗi lần vào màn là một lần `render`, nên F7 được đáp ứng.
- **Khi vo không cấp helper.** Trang Argo tự `GET /setup/prod` (không cần `X-Jig-Project`) và đọc `co` của hàng argo. Hai việc cần lưu ý:
  - lead xác nhận việc trang Argo gọi route của Setup là được;
  - AC-410 bảo đảm `co` không bị đệm (F2 của Setup).
- **Lúc đang ở env cụm prod.** `/argo/bang` đã trả `src` là hàng C-PROD-1. Nếu hàng có `co` thì dùng thêm để rút tab (#12).
- **Không thêm route.** Không thêm GET /argo/envs, không chạm cau/routes.py.

## 6. Đăng ký `co` cho argo
- Theo xet/prod-theo-nguon-jig-svc-setup.md §2, prod_access (AC-410) tự tính argo bằng `to_chuc.cluster_url("argo","prod")`. Như vậy Argo **không bắt buộc** đăng ký.
- Để không có hai luật, Argo cấp `cum.prod_configured()` và dùng chính hàm này trong `argo.envs()`.
- Nếu Setup chọn đăng ký `co` cho mọi nguồn (như Jenkins: AC-412 ghi `cau_hinh=client.prod_configured`) thì cum.py:89 đổi thành `prod_access.register("argo", prod_ready, co=lambda ws: prod_configured())`.
- **Lead cần thống nhất tên khoá: PRD AC-412 viết `cau_hinh=`, XÉT Setup viết `co=`.**
- Dù chọn bên nào, test §3 cũng chốt `prod_configured() == prod_access.cau_hinh(ws,"argo")`.

## 7. Scope units.toml (đề nghị)
```toml
[[unit]]
id = "AC-413"
type = "AC"
fr = ["FR-243", "FR-246"]
round_born = 1
chu = "jig-svc-argo"
title = "Argo: tab PROD và mọi route Argo của cầu theo URL Argo PROD (argo.envs()), không theo Project.envs; prod_ready bỏ khong_dung khi có URL; PREPROD cụm PROD giữ"
scope = ["man/argo/**", "nguon/argo/cum.py", "tests/argo_sync.py", "tests/e2e_argo_midnight_gia.py", "tests/e2e_argo_midnight_wk.sh", "tests/e2e_argo_midnight_wk.js", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]
receipt_cmd = "python3 tools/bien_lai.py AC-413 man/argo/tests/argo_prod.py man/argo/tests/argo_midnight.test.cjs"
falsifier = "Không URL Argo PROD (du-an.json cũ prod:true) mà có tab PROD, cột PROD, /argo/bang?env=PROD khác loi env, hay prod_ready sinh tiến trình con thì sai; có URL, Project không PROD mà Sync PROD «not in the Argo list» hay lý do khong_dung thì sai"
needs = ["machine"]
after = ["AC-410", "AC-411", "AC-379", "AC-380", "AC-381"]
```
- Bẫy đã gặp: AC-381 và AC-511..515 chưa có id trong units.toml của v2.2.0. Nếu `after` báo id lạ thì bỏ các id đó và ghi thành comment.
- Không cần `tests/proto/mien_tru.json`, vì AC-413 không có nhãn mới.
- Không cần `man/setup/tests/setup_cau.py`. Tệp này tự cách ly argo bằng phép giả ở :344. Nếu AC-410 làm tệp đỏ vì luật argo đổi thì đó là việc của Setup.

## 8. Dòng pham-vi lead phải thêm hoặc sửa (docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md)
- **Sửa dòng :54** (`cum.prod_ready()`). Câu cũ: «Workspace không có Project đi cụm prod thì không chạy tiến trình con». Câu mới: «Chưa có URL Argo PROD (biến, Setup, devops.env) thì không chạy tiến trình con; Project đầu của workspace chỉ để đặt JIG_DU_AN».
- **Có thể phải thêm một dòng**, nếu `tests/pham_vi.py` quét đòi (theo tiền lệ, quét chỉ đòi biến module và tiến trình con, nên khả năng thấp):

  `| argo.envs(), cum.prod_configured() | Project | env thấp của Project + PROD theo URL Argo PROD; chỉ đọc to_chuc, không tiến trình con | man/argo/tests/argo_prod.py |`

## 9. e2e (chỉ nêu, chạy nền trên Mac ở bước LÀM)
- tests/e2e_argo_midnight_wk.sh, khối PROD/PREPROD cuối tệp. Khối này đang đặt JKA_ARGO_PROD (URL giả), nên tab PROD có.
- Thêm một bước bỏ ARGO_PROD_URL, rồi kiểm:
  - `/argo/bang?env=PROD` trả `loi:"env"`;
  - trang không có `[data-env="PROD"]`.
- Lệnh: `SAS_JIG_THU_MUC=jig-check/argo-413 CONG=8692 python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh`.
- Đo 1:1: `MAN=argo TRANG_THAI=<tt> CONG=8663 bash tests/proto/do_1_1_mac.sh` cho trạng thái mặc định, để chắc vẫn đủ 4 tab.

## 10. Phụ thuộc
- **AC-410 (setup).** Trường `co` ở hàng C-PROD-1 và `GET /setup/prod`. `dung()` theo `co`, nghĩa là khi không có URL thì prod_access trả `khong_dung` mà không gọi `prod_ready`.
- **AC-411 (vo).**
  - `du_an.envs_man(co)` hoặc hàm tương đương.
  - `JIG.withProd`, và `envTabs({prod})` có `seg.setProd(on)`: rút PROD khi đang chọn PROD thì chuyển về env thấp và gọi onChange.
  - mount() không ép JIG.env khỏi PROD.
  - (Nên có) helper đọc `co`.
- AC-379/380/381 đã vào nhánh.
- Không chạm lõi, không chạm stack. Chạm chủ khác chỉ ở mức dùng hợp đồng của AC-410/411.

## 11. Cỡ
**M**: cầu 5 chỗ, cum.py 3 chỗ, trang 4 chỗ, khoảng 5 tệp test, cộng một khối e2e.

## 12. Ghi chú cho PRD khác
- **argo-tim AC-550/552** (worktree jig-app-argo-tim, Q1-3: tìm ở env đang chọn, có PROD).
  - `/argo/tim?env=` và `read_target_doc`/`why(doc=True)` phải kiểm env bằng `argo.envs()`, không bằng `config.ENV_ORDER`.
  - Thêm falsifier cho AC-550: không có URL Argo PROD mà `/argo/tim?env=PROD` gọi Argo (app-ds/app-bang) → sai; đúng là trả `loi:"env"`.
  - Ai làm sau thì rebase lên hàm của người làm trước. Trong lúc chờ, AC-550 có thể dùng `[e for e in ENV_ORDER]`, miễn là gọi qua một hàm của argo.py để AC-413 chỉ phải thay một chỗ.
- **N2 AC-513** (`table(only=)`, lô đọc cây resource).
  - Kiểm env nằm chung ở đầu `table` (:466). Làm sau AC-413 thì N2 tự thừa hưởng; làm trước thì AC-413 sửa đúng dòng đó.
  - Hợp đồng không đổi. Xung đột rebase nhỏ ở argo.py:463-470.
- **N2 AC-514** (đệm `argo-cani`, khoá `(ENV, app, act, ai)`).
  - Khuôn đệm không đổi. Chỉ dòng kiểm env của `quyen` (:383) đổi sang `envs()`.
  - Mục đệm PROD còn sót sau khi xoá URL thì vô hại, vì `quyen("PROD")` trả `loi:"env"` trước khi đọc đệm.

## 13. Câu hỏi còn mở
- **Q-P1 (lead/vo):** AC-411 có cấp helper đọc `co` không, hay trang Argo tự `GET /setup/prod` (§5)?
- **Q-P2 (lead/setup):** tên khoá đăng ký `co=` hay `cau_hinh=`, và argo có phải đăng ký hay không (§6)?
