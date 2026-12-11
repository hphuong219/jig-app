# PLAN prod-theo-nguon — jig-svc-jenkins (2026-12-11)

AC: **AC-412** (FR-243, FR-246), gồm phần env của `nguon/jenkins/waiting_read.py` (`approval_envs`, `owner_of` ở `handled_one`) mà AC-414 (cho) cần.
Nguồn: PRD `prod-theo-nguon.md` (Q1 duyệt 2026-12-11; Q1-P7 = tính cả devops.env), XÉT `xet/prod-theo-nguon-jig-svc-jenkins.md`.
Dòng mã đo trên nhánh `feat/bo-phien-prod-2026-12-08` @ 00a0a44.

## 1. Luật một chỗ

- «Jenkins PROD đã cấu hình» = `bool(to_chuc.cluster_url("jenkins", "prod"))`: biến tiến trình → Setup › General → devops.env (kể cả mẫu skill điền sẵn, Q1-P7). Chỉ đọc tệp, không tiến trình con, không mạng.
- Danh sách env của Jenkins = `du_an.envs_man(co)` của vo (AC-411): env thấp của Project + `"PROD"` cuối khi `co`. Jenkins không tự viết luật thứ hai, chỉ bọc:
  - cầu: `nguon/jenkins/client.py` thêm `prod_configured(ws="") -> bool` và `envs() -> list` = `du_an.envs_man(prod_configured())`;
  - tiến trình con: `jenkins_cfm.py` thêm `envs()` = `P.envs_man(live("prod"))` (`live("prod")` `jenkins_cfm.py:136-138` chính là cùng phép).
- Đăng ký cho AC-410: `man/jenkins/cau/__init__.py:24` thành
  `prod_access.register("jenkins", jk.prod_ready, quen=jk.forget_prod, co=jk.prod_configured)`. `co(ws)` bỏ qua ws (URL là toàn máy).
- Mặc định đã duyệt: có URL thì mọi Project hiện tab PROD (không có job PROD → thư mục 404 → bảng rỗng «no build», không lỗi); PREPROD trên cụm PROD chưa URL giữ callout Not set (FR-172).

## 2. Sửa ở đâu (tệp:dòng)

Cầu:
| Tệp:dòng | Hôm nay | Sửa |
|---|---|---|
| `nguon/jenkins/client.py:34-41` `clusters()` | lặp `config.ENV_ORDER` | lặp `envs()` → cụm prod có mục (để `prodSide()` của trang đúng) khi có URL hay PREPROD-uses-PROD |
| `nguon/jenkins/client.py:83-89` `_prod_project(ws)` | Project có env ở cụm prod, không có → `khong_dung` | không còn lọc theo Project.envs: Project đầu của ws, không có thì Project đang dùng (`du_an.current()["ma"]`). `kiem san_sang` chỉ GET /me, không cần job của Project |
| `nguon/jenkins/client.py:109-114` `prod_ready` | `khong_dung` «No project in this workspace uses Jenkins PROD.» | `khong_dung` chỉ khi `not prod_configured()` (câu «Jenkins PROD: Not set. Add its address in Setup › General.»), không gọi gì; có URL thì kiểm như AC-373 |
| `nguon/jenkins/client.py` (thêm, gần `:34`) | — | `prod_configured`, `envs` (§1) |
| `man/jenkins/cau/__init__.py:24` | register không `co` | thêm `co=jk.prod_configured` |
| `man/jenkins/cau/__init__.py:27-35` `ready(q)` | env nonprod → `{san_sang: None, ap_dung: False}` | mọi câu trả có thêm `co: prod_access.cau_hinh(ws, "jenkins")` (AC-410). Gọi KHÔNG có `env` → chỉ `{co}` (không `one()`, không kiểm nền, không mạng) — trang đọc cờ này lúc mở |
| `man/jenkins/cau/bang.py:127` `rows()` | env ∉ `du_an.ENV_ORDER` → «not in this project» | kiểm bằng `jk.envs()` |
| `man/jenkins/cau/bang.py:173` `owner_of()` | lặp `du_an.ENV_ORDER` | lặp `jk.envs()` |
| `man/jenkins/cau/jenkins.py:132` `build_plan` | env ∉ `config.ENV_ORDER` → «not allowed here» | kiểm bằng `envs()` (Trigger, kế hoạch/lô, Replay/Helm/Rebuild đều qua đây) |

Tiến trình con:
| Tệp:dòng | Sửa |
|---|---|
| `jenkins_cfm.py:282` `me()` | `{cluster(f) for f in envs()}` |
| `jenkins_cfm.py:304` `table()` | `for f in envs()` (bảng Status + Compare + `bang` của Secrets/Git) |
| `jenkins_cfm.py:598` `pending()` | `envs()` |
| `jenkins_cfm.py:645` | giữ `ENV_ORDER[0]` (env thấp nhất, không PROD) |
| `nguon/jenkins/waiting_read.py:36-38` `approval_envs()` | `[e for e in K.envs() if e not in P.NOT_APPROVABLE]` — không dựa `P.AUTO_APPROVE` (= `set(envs) - NOT_APPROVABLE`, `du_an.py:93`, sẽ mất PROD sau AC-411). Không URL → không PROD → không `chua_dat` PROD, không lời gọi Jenkins PROD (cho tự thêm Not set khi chỉ có Argo, theo XÉT của cho) |
| `nguon/jenkins/waiting_read.py:174` `handled_one` | `owner_of(..., K.envs())` thay `list(P.ENV_ORDER)` hai chỗ |

Trang `man/jenkins/trang/jenkins.js`:
| Dòng | Sửa |
|---|---|
| `:102-103` | `let envs = JIG.withProd(ctx.envs, false)`; giữ chọn env thấp khi env nhớ không có (D-71; không khôi phục PROD sau khi cờ về) |
| `:120` | `const seg = JIG.envTabs({ envs, prod: false, onChange, busy })` |
| `:184-186` `load()` lần đầu | trước `readEnv`: `call('/jenkins/quyen')` → `co = !!k.co` (lỗi → false); `envs = JIG.withProd(ctx.envs, co); seg.setProd(co)` |
| `:614-626` Compare, `:711` drawer Trigger | đọc `envs` (biến đã đổi) — không sửa thêm ngoài việc `envs` là `let` |
| `:202-204` `prodSide/pgOf` | không đổi; đúng nhờ `clusters()` có mục cụm prod |

Không sửa: `bo-skill/jenkins` (Q1-P7 giữ mẫu devops.env), `client.py:178` (`duoc`, đường 1.22 không trang nào gọi), `cau/jenkins.py:174,236-240` (PROD ∈ MANUAL_APPROVE, chặn trước AUTO_APPROVE).

## 3. Cần chủ khác làm trước

- **AC-410 (setup)**: `register(..., co=)`, `prod_access.cau_hinh(ws, nguon)`, `dung()` theo `co`. Không có thì `ready()` dùng tạm `jk.prod_configured()` — vẫn đúng luật.
- **AC-411 (vo)**: `du_an.envs_man(co)`, `JIG.withProd`, `envTabs({prod})` + `seg.setProd`. Thêm ba điều trong `du_an.py` (của vo) mà Jenkins phụ thuộc, nhờ lead chuyển vo:
  1. `du_an.py:512-514` `_bases()` (dùng bởi `of_build`: `cau/jenkins.py:114` view_build, `client.py:175`, `jenkins_cfm.py:231,475,524`) lặp `ENV_ORDER` → sau AC-411 build PROD không còn được nhận là của Project (Replay/Rebuild/Why PROD hỏng, `cluster_of_url` sai cụm). Phải lặp `envs_man(bool(to_chuc.cluster_url("jenkins","prod")))`.
  2. `du_an.py:93` `auto_approve` mất PROD → nếu chỗ khác (approve của cho) còn đọc `AUTO_APPROVE` cho PROD thì sai; Jenkins đã né (§2), vo/cho xác nhận.
  3. `du_an.py:92` `env_jenkins["prod"] = p["envs"][-1]` → sau AC-411 là PREPROD/UAT: cột prod của Secrets (`man/secret/cau/sm.py:687,696`, `matrix.py:110`) đọc build env thấp. Của secret/vo, chỉ báo.
- `tests/pham_vi.py:101`, `man/setup/tests/tim_du_an.py:145` (of_build PROD) thuộc vo/setup — chạy lại sau AC-411.

## 4. Test, receipt, falsifier

Test mới `man/jenkins/tests/jenkins_prod_nguon.py` (harness `moi_truong.dung()`, Jenkins giả loopback, devops.env rỗng trước — bẫy mẫu skill). Mở rộng:
- `man/jenkins/tests/jenkins_san_sang.py`: sửa ca AC-373 `:111-114` («Project không có env cụm prod → khong_dung») thành ca AC-412 ngược lại; thêm ca không URL → khong_dung, 0 lời gọi.
- `man/jenkins/tests/waiting_cum.py`: `approval_envs` theo URL (có/không), `handled_one` nhận build PROD khi Project không khai PROD.
- `man/jenkins/tests/jenkins_midnight.test.cjs`: thêm ca `AC-412`; sửa ca AC-373 `:634` (render `envs` có PROD → envs thấp + fake `/jenkins/quyen` không env trả `co:true`) và `:685` (assert «SIT: không gọi» thu về `/jenkins/quyen?env=`).
- Đáp giả `/jenkins/quyen` → `{co:false, san_sang:null, ap_dung:false}` ở `man/jenkins/tests/so_dom.cjs:~116` và `trang_thai.cjs:~177` (đường đọc mới; thiếu thì jenkins_1_1_dom treo). co:false giữ 1:1 (prototype SIT PT UAT PREPROD).

Receipt:
```
python3 tools/bien_lai.py AC-412 man/jenkins/tests/jenkins_prod_nguon.py man/jenkins/tests/jenkins_san_sang.py man/jenkins/tests/waiting_cum.py man/jenkins/tests/jenkins_midnight.test.cjs
```
Hồi quy hẹp (không vào receipt): `jenkins_1_1_dom.test.cjs`, `jenkins_hang.py`, `jenkins_replay.py`, `khong_tu_duyet.py`, `jenkins_prod_tu_choi.py`, `jenkins_bang_song_song.py`, `tests/jenkins_bang.py`, `man/cho/tests/cho_duyet.py` (skill giả không J.token).

Falsifier (mỗi ca một check mang `AC-412`):
1. Không JENKINS_PROD_URL ở biến/to-chuc.json/devops.env: trang có `[data-env="PROD"]`, hay Compare có cột PROD, hay `runner.run` nhận `kiem san_sang`, hay tiến trình con `bang`/`toi`/waiting_read gọi địa chỉ PROD ⇒ sai.
2. Có URL, Project.envs không PROD: thiếu `[data-env="PROD"]` sau khi `/jenkins/quyen` về, hay `/jenkins/hang?env=PROD` trả «not in this project», hay `/ke-hoach {env:PROD}` trả «not allowed», hay `table()` không đọc thư mục PROD ⇒ sai.
3. Có URL, token PROD sai dạng/401: tab PROD có mà `[data-trigger]` không `disabled`+`data-pg-tat`, hay thiếu callout `#pg-jenkins` ⇒ sai.
4. Có URL, workspace có Project không khai PROD: `prod_ready` trả `khong_dung` ⇒ sai. Không URL: trả khác `khong_dung` hay có lời gọi ⇒ sai.
5. Có URL: `waiting_read doc jenkins` không đọc cụm PROD; `handled_one` không nhận URL build PROD ⇒ sai. Không URL: `chua_dat` có PROD hay có lời gọi Jenkins PROD ⇒ sai.
6. Mở màn lần đầu (env nhớ là PROD ở localStorage) mà tab chọn là PROD ⇒ sai (D-71).
7. `GET /jenkins/quyen` không env hay `prod_configured` chạy tiến trình con / mở socket (patch `runner.run`, `subprocess.Popen`, `socket.socket` ném lỗi) ⇒ sai.
8. Gỡ URL trong Setup › General rồi gọi lại: `co` còn true (có đệm) ⇒ sai.

E2E (chỉ nêu, chạy nền trên Mac): `tests/e2e_jk_argo_wk.sh` (màn Jenkins WebKit thật: thanh env, Compare không hồi quy), `tests/e2e_cum_wk.sh` (đặt/gỡ ô Jenkins PROD ở Setup › General → tab PROD hiện/ẩn ở màn Jenkins — cần thêm bước), `tests/e2e_cho_midnight_wk.sh` (Waiting hai cụm, sau AC-414).

## 5. Scope units.toml, cỡ, stack

```
[[unit]]
id = "AC-412"
type = "AC"
fr = ["FR-243", "FR-246"]
chu = "jig-svc-jenkins"
scope = ["jenkins_cfm.py", "nguon/jenkins/client.py", "nguon/jenkins/waiting_read.py", "man/jenkins/cau/__init__.py", "man/jenkins/cau/bang.py", "man/jenkins/cau/jenkins.py", "man/jenkins/trang/jenkins.js", "man/jenkins/tests/**", "nguon/jenkins/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-412 man/jenkins/tests/jenkins_prod_nguon.py man/jenkins/tests/jenkins_san_sang.py man/jenkins/tests/waiting_cum.py man/jenkins/tests/jenkins_midnight.test.cjs"
needs = ["machine"]
after = ["AC-410", "AC-411"]
```
- Cỡ **M**: 6 tệp cầu/tiến trình con + trang + 4 tệp test; mỗi chỗ đổi nhỏ.
- pham-vi.md: **không cần dòng mới** — `prod_configured`/`envs` không giữ trạng thái module, không mở luồng hay tiến trình con; `prod_ready` vẫn là tiến trình con đã có (dòng `client._prod` :79 giữ). Nếu AC-410 thêm sổ `co` vào `prod_access._dang_ky` thì dòng :127 do setup sửa.
- Stack: không cần gì ngoài `docs/stack.md`.
