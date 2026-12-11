# XÉT jig-svc-argo — phần thêm «tab PROD theo nguồn» (D-80, FR-242/243/246, AC-413)

Cây: jig-app, nhánh feat/bo-phien-prod-2026-12-08 (có AC-381, AC-379, AC-380). Ngày 2026-12-11. Chỉ đọc mã.

## 1. Hôm nay PROD của màn Argo lấy từ đâu (đều từ Project.envs)
| Chỗ | Tệp:dòng | Dựa vào |
|---|---|---|
| Thanh env trang | man/argo/trang/argo.js:163-164, :208 (`render(el,{envs})` → `JIG.envTabs({envs})`) | `ctx.envs` = `W.JIG_ENVS` (ui/jig.js:606) = `config.ENV_ORDER` (cau/routes.py:202) = `p["envs"]` (du_an.py:90; ClassForMe thêm PROD theo cờ `prod`, du_an.py:287) |
| Bảng một env | man/argo/cau/argo.py:466 `table()` | từ chối `loi:"env"` nếu env ∉ `config.ENV_ORDER` |
| Quyền theo app (AC-380) | man/argo/cau/argo.py:383 `quyen()` | như trên |
| Bảng mọi env / Compare | man/argo/cau/argo.py:25-26 `argo_list()` (app-ds với `ENV_ORDER`); trang argo.js:582-590 vẽ cột theo `envs` của render | cột Compare = env của Project |
| Tìm app cho đường ghi/đọc | man/argo/cau/argo.py:128 `find_app()` (vòng `ENV_ORDER` cho đệm argo-bang:<ENV>) | Sync/Restart/Why? PROD tìm app qua `argo_list` + vòng này |
| C-PROD-1 Argo (AC-379) | nguon/argo/cum.py:55-60 `_prod_project()`, :66-71 `prod_ready()` | «có Project nào của workspace có env đi cụm prod» → không có thì `khong_dung` |
| Chip token | nguon/argo/cum.py:23-29 `token_state` | chỉ URL + Keychain, không dựa Project (giữ) |

Hệ quả nếu AC-411 (vo) bỏ PROD khỏi `p["envs"]` ở cầu (ENV_ORDER mất PROD) mà Argo không đổi: `/argo/bang?env=PROD` và `/argo/quyen?env=PROD` trả «This project has no such environment»; Compare không có cột PROD; `find_app` không thấy app PROD → Sync/Restart PROD «not in the Argo list»; `prod_ready` trả `khong_dung` khi không có PREPROD-uses-PROD → nút ghi PROD tắt với lý do sai «No project in this workspace uses Argo PROD.»

## 2. «Đã cấu hình» không gọi mạng (cho AC-410 của Setup)
- Phép kiểm của Argo: `bool(to_chuc.cluster_url("argo", "prod"))` (to_chuc.py:240-242 → `url("argo_prod")` → `locate()` to_chuc.py:181-189: biến `ARGO_PROD_URL`, tệp Setup, dòng devops.env, mặc định `""` ở to_chuc.py:40). Chỉ đọc tệp, không tiến trình con, không mạng. Đây chính là phép `not_set` đang dùng ở cum.py:26, :73, argo.py:284, argo_token.py:198/383.
- Đề nghị cho Setup: `prod_access` tự tính `co` cho argo bằng đúng hàm này (prod_access đã nạp to_chuc), hoặc `register("argo", prod_ready, cau_hinh=fn)` — Argo chấp nhận cả hai; không làm trong `prod_ready` (đó là đường có tiến trình con).
- Lưu ý: `ARGO_PROD_URL` trong devops.env hay biến tiến trình cũng tính là «có URL» (xem Q-A1).

## 3. PREPROD-trên-cụm-PROD (AC-381) có bị ảnh hưởng không
- PREPROD vẫn là env của Project nên tab PREPROD giữ nguyên; `type_env` (argo.py:71-73), `PLAN_ENV` (cau/__init__.py:56-65), callout PP_TEXT (argo.js:27, :656-659, :901) không đổi.
- Không có URL Argo PROD mà PREPROD uses PROD: hôm nay tab PREPROD hiện, bảng `chua-dat` «Argo PROD: Not set…», không gọi Argo (argo.py:472-474). D-80 không nói về PREPROD → đề nghị giữ (Q-A3).
- `_prod_project` (cum.py:55-60) vẫn thấy Project có PREPROD-uses-PROD, nhưng xem §4 (đổi luật khong_dung).

## 4. Việc phải đổi ở phần Argo (AC-413)
1. Một hàm env của màn ở cầu, `argo.envs()` trong man/argo/cau/argo.py: `[e for e in ENV_ORDER if e.upper() != "PROD"] + (["PROD"] if cluster_url("argo","prod") else [])`. Thay `config.ENV_ORDER` ở argo.py:25-26, :128, :383, :466. Chạy được dù AC-411 có bỏ PROD khỏi ENV_ORDER ở cầu hay chỉ ở trang.
2. cum.py:55-71: «Argo PROD được dùng» = có URL. `_prod_project` thành Project đầu tiên của workspace (chỉ cần cho `owner.child_env`); `khong_dung` chỉ còn khi workspace không có Project. Thứ tự giữ: chưa URL → `thieu/chua_dat`, không gọi gì.
3. Trang argo.js:163-164/:208: envs = env của Project (không PROD) + PROD theo cờ Argo, qua hàm chung của vo (AC-411). Không tự chọn PROD (envs[0] không bao giờ là PROD vì PROD ở cuối).
4. Compare argo.js:587-590: cột lấy từ cùng danh sách env của màn (đã có nhờ 3); dữ liệu nhờ 1.
5. Test: fixture `JIG_ENVS` có PROD ở argo_midnight.test.cjs:42, argo_lo.test.cjs:40, argo_quyen.test.cjs:42 đổi sang cơ chế cờ mới; man/argo/tests/argo_prod.py:160-168 (khong_dung) viết lại; tests/argo_{xoa,sync,why,log,hoi}.py `envs: [... "PROD"]` (mồ côi, xem trí nhớ) vẫn chạy nhưng nên thêm ca Project không PROD + URL có.

## 5. AC-413 đề xuất (thay bản nháp)
**AC-413** (jig-svc-argo, FR-243, FR-246; cần AC-410 + AC-411 trước). Màn Argo có tab PROD khi và chỉ khi có URL Argo PROD (`cluster_url("argo","prod")` khác rỗng); mọi route Argo của cầu nhận PROD theo cùng luật, không theo Project.envs.
Falsifier:
- F1 Không URL (Setup, devops.env, biến đều rỗng), du-an.json cũ có `"prod": true`: có `[data-env="PROD"]` trên màn Argo, hay cột PROD ở Compare, hay `/argo/bang?env=PROD` / `/argo/quyen?env=PROD` không trả `loi:"env"`, hay app-ds nhận `prod`, hay `prod_ready` sinh tiến trình con → sai.
- F2 Có URL, Project không có PROD (không cờ, envs SIT/PT/UAT): không có tab PROD, hay `/argo/bang?env=PROD` trả `loi:"env"`, hay POST `/argo/sync/mo` cho app PROD trả «not in the Argo list» → sai.
- F3 Có URL, token thiếu/hết hạn: tab PROD không hiện, hay nút ghi PROD bật, hay lý do là «No project in this workspace uses Argo PROD.» (`khong_dung`) → sai (phải `thieu`/`het_phien` kèm Open Setup, AC-379).
- F4 Mở màn Argo (env nhớ không phải PROD) mà env là PROD → sai (D-71).
- F5 PREPROD uses PROD, không URL: tab PREPROD mất, hay có lời gọi Argo PROD → sai; có URL: ghi PREPROD không đòi gõ «PROD» → sai (AC-381 giữ).
- F6 Workspace nhiều Project, có URL: một Project trả «This project has no such environment» cho PROD → sai.
- F7 Thêm/xoá URL Argo PROD ở Setup rồi quay lại màn Argo (không khởi động lại Jig) mà tab PROD không theo → sai (cần vo xác nhận đường nạp lại, Q-L1).
Cỡ: **M** (cầu 5 chỗ + cum.py + trang + 4–5 tệp test, e2e_argo_midnight_wk.sh khối PROD).

## 6. Tác động tới PRD khác
- **N2 AC-513** (lô Restart/Reload đọc cây resource, `table(only=)`): đổi chỉ là kiểm env qua `argo.envs()` thay ENV_ORDER — nếu AC-413 vào sau N2 thì sửa một chỗ chung trong `table`, N2 thừa hưởng. Không đổi hợp đồng.
- **N2 AC-514** (đệm can-i `argo-cani` khoá (ENV, app, act, ai)): không đổi khuôn. Chỉ `quyen()` đổi kiểm env (argo.py:383).
- **argo-tim AC-550/552** (Q1-3: tìm ở env đang chọn, có PROD): `/argo/tim?env=` và `read_target_doc` phải kiểm env bằng `argo.envs()`, không ENV_ORDER. Thêm falsifier cho AC-550: «không URL Argo PROD mà `/argo/tim?env=PROD` gọi Argo thì sai». Ai làm sau thì dùng hàm của người làm trước.

## 7. Chạm chủ khác / lõi / stack
- jig-svc-vo (AC-411): hàm chung thêm PROD + đường đưa cờ Argo tới trang trước `render` (đồng bộ, không chờ fetch). Nếu cờ được tiêm ở `cau/routes.py:202` thì đó là tệp lõi (jig-svc-loi); phương án không chạm lõi: trang đọc `/prod-access`-kiểu của Setup, hoặc Argo tự mở `GET /argo/envs` (trong phần của Argo) — lead chọn.
- jig-svc-setup (AC-410): `co` cho argo theo §2; luật `khong_dung` của argo đổi (§4.2) → hộp PROD access/Connections thôi hiện «không dùng» khi có URL; test man/setup/tests/setup_cau.py (:348, :368 đã từng vỡ theo đăng ký argo) có thể phải sửa lại.
- Không đổi stack.

## 8. Câu hỏi
- Q-A1 (Authority): «có URL Argo PROD» tính cả `ARGO_PROD_URL` trong devops.env/biến môi trường (như `not_set` hôm nay), hay chỉ ô Setup › General? Đề nghị: tính cả (một luật cho mọi chỗ).
- Q-A2 (Authority): bỏ `khong_dung` của Argo khi có URL (URL có = Argo PROD được dùng, kiểm token và hiện lý do)? Đề nghị: có.
- Q-A3 (Authority): PREPROD uses PROD mà không có URL Argo PROD: giữ tab PREPROD với «Not set» như hôm nay? Đề nghị: giữ.
- Q-L1 (lead/vo): cờ «Argo PROD đã cấu hình» tới trang bằng đường nào, và đổi URL ở Setup thì màn Argo nạp lại env thế nào?
