# Plan — PROD theo nguồn (D-80), 2026-12-11

PRD: `prod-theo-nguon.md` (Q1 duyệt 2026-12-11). Plan từng chủ: `plan/prod-theo-nguon-<chủ>.md` — lời giao LÀM chép `tệp:dòng`, test, receipt, falsifier, scope từ đó.
Nhánh: `feat/bo-phien-prod-2026-12-08` (PR vào v2.2.0). Unit khai trong `.shield/units.toml` lúc giao (tránh P-FIT-J-DO).

## Hợp đồng chung (lead chốt)
- Cầu: `prod_access.register(nguon, fn, nen=True, quen=None, co=None)`; `prod_access.cau_hinh(ws, nguon)`; không `co` thì jenkins/argo rơi về `bool(to_chuc.cluster_url(..,"prod"))` (env, Setup, devops.env — Q1-P7), aws theo profile PROD, keycloak False. Hàng C-PROD-1 (GET /setup/prod, /setup/m, `one()`) có trường `co`; `co` không vào `KHOA`, không đệm. `dung()` = `cau_hinh`.
- Cầu: `du_an.envs_low()`, `du_an.envs_man(co)` (env thấp + PROD nếu `co`, khử trùng, không mạng). Màn tự tính `co`.
- Trang: `JIG.withProd(envs, co)`, `envTabs({prod})` + `seg.setProd(co)` + `seg.envs()`, `JIG.sstore`, `JIG.envMem(key)`; mount giữ PROD đã nhớ trong cửa sổ (sessionStorage), không bao giờ nhớ lâu dài (D-71).
- Đăng ký `co`: jenkins `client.prod_configured`, argo `cum.prod_configured`, aws `nguon/aws/prod.cau_hinh`, keycloak `kc_prod.co`.

## Bảng
| Thứ tự | AC | Chủ | Cỡ | Sau | Receipt (tests) | e2e (chỉ nêu, Authority chạy ở TEST) |
|---|---|---|---|---|---|---|
| 1 | AC-410 + AC-421 (một commit) | setup + argo | M + S | — | setup: plan setup §AC-410; argo: `man/argo/tests/argo_prod.py` ca :168 theo D-80 | — |
| 2 | AC-411 | vo | M | 410 | `tests/du_an_prod.py tests/khung_prod.test.cjs tests/pham_vi.py` | — |
| 3 ∥ | AC-412 | jenkins | M | 410, 411 | `man/jenkins/tests/jenkins_prod_nguon.py jenkins_san_sang.py waiting_cum.py jenkins_midnight.test.cjs` (+ `jenkins_cfm.py:645` ENV_ORDER[0]) | e2e_jk_argo_wk, e2e_cum_wk |
| 3 ∥ | AC-413 | argo | M | 410, 411, 379–381 | `man/argo/tests/argo_prod.py argo_midnight.test.cjs` | e2e argo PROD |
| 3 ∥ | AC-416 | secret | M | 410, 411, 382–386 (cùng tệp) | `man/secret/tests/sm_midnight.py sm_do.test.cjs` | e2e_sm_prod_wk pha «chỉ tệp» |
| 3 ∥ | AC-423 | ssh | S | 411 | Add host `man/ssh/cau/__init__.py:68` → `envs_man(True)` | — |
| 3 ∥ | AC-424 | git | S | 411 | `man/git/cau/mr.py:229` ENV_ORDER[0] khi Project chỉ có PROD | — |
| 3 ∥ | AC-425 | cho | S | 412 | `man/cho/tests/cho_duyet.py:103` kỳ vọng envs theo D-80 (có URL Jenkins PROD → có PROD); hệ quả AC-412 | — |
| 3 ∥ | AC-426 | setup | S | 412 | `man/setup/tests/setup_cau.py:113-127` ca AC-304 sai_cum đi qua `kiem san_sang`; giữ câu `PROD_WHY["sai_cum"]`; hệ quả AC-412 | — |
| 4 | AC-415 | api | M | 410, 411, 362, 387, 388 | `man/api/tests/api_cau.py api_trang.test.cjs` | e2e_api_midnight (Project không cờ PROD) |
| 4 | AC-414 | cho | S (test M) | 410–413, 376–378 | `man/cho/tests/cho_midnight.test.cjs cho_duyet.py` | e2e_cho_midnight_wk +3 ca |
| 5 | AC-417 | setup | S–M | 411; gộp origin/v2.2.0 (AC-465) trước | plan setup §AC-417; xoá `tim_du_an.py:141-147`; miễn trừ M-ST18 (lead thêm §9 PRD Midnight) | — |
| 6 | AC-420 | loi | S | 417 | `tests/pham_vi.py` (POST /du-an/prod → 404) | — |
| 7 | AC-418 | vo | S | 420, 415 | `tests/du_an_prod.py` | — |
| 8 | AC-419 | setup | S | 410, 411, 417 | plan setup §AC-419 | — |
| 9 | AC-422 | vo | S–M | 412–416, 419, 423, 424 | bỏ hẳn PROD khỏi env Project (lọc khi đọc, `State`, nới `valid()`); `tests/du_an_prod.py tests/pham_vi.py` | — |

Đường găng: 410/421 → 411 → {412, 413, 416, 423, 424} → {414, 415} → 417 → 420 → 418 → 419 → 422. 414 còn chờ AC-376..378, 415 chờ AC-362/387/388, 416 chờ AC-383..386 (các AC cũ của PRD bỏ phiên PROD). Song song được: 412/413/416/423/424 (khác tệp).
Lõi: chỉ AC-420 (S, không làm mất e2e màn nào — plan loi).

## Thay đổi so với PRD duyệt Q1 (thêm sau Plan, cần Q2)
- **AC-421** (argo, S): sửa ca AC-379 `argo_prod.py:168` theo D-80, commit chung AC-410.
- **AC-422** (vo): tách bước bỏ hẳn PROD khỏi env Project khỏi AC-411, đi cuối (nếu làm trong AC-411 thì mọi lệnh ghi PROD bị từ chối cho tới khi các màn xong).
- **AC-423** (ssh, S), **AC-424** (git, S): chỗ dùng `ENV_ORDER`/`ENV_ORDER[0]` vo tìm ra.
- Thứ tự 417 → 420 → 418 (Setup còn gọi route tới AC-417).
- `AUTO_APPROVE` luôn có PROD; `ENV_JENKINS["prod"]` luôn "PROD"; `_bases()` lặp `envs_man(True)` — trong AC-411.
- Lead thêm: M-ST18 (§9 PRD Midnight) khi giao AC-417; dòng pham-vi :54 `cum.prod_ready` đổi lời khi giao AC-413.
- Gộp vào AC-417 (setup): sửa chú thích luật cũ «Project khai PROD» ở `man/setup/trang/setup.js:69` (AC-416 báo, không đổi hành vi).
- Gộp vào AC-417 (setup): nút sửa Keycloak `PA_FIX` ở `man/setup/trang/setup.js:696` đổi `'api'` → `'api/keycloak'` (mở ngăn kéo Keycloak của API, AC-387), kèm khẳng định ở `man/setup/tests/setup_midnight.test.cjs:898`.
