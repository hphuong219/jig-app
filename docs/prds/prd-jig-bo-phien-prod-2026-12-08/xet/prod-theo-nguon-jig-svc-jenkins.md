# XÉT prod-theo-nguon — jig-svc-jenkins (2026-12-11)

Phạm vi: AC-412 (FR-243, FR-246) và phần chạm Jenkins của AC-410/411/414. Chỉ đọc, chưa sửa mã.

## 1. URL Jenkins PROD nằm ở đâu, kiểm «đã cấu hình» không gọi mạng

- Ô `jenkins_prod` ở `to_chuc.py:39` (mac_dinh rỗng). Đọc bằng `to_chuc.cluster_url("jenkins","prod")` (`to_chuc.py:240-242`) → `url()`/`locate()` (`to_chuc.py:181-193`): theo thứ tự biến `JENKINS_PROD_URL` của tiến trình → `~/.config/fa-cau/to-chuc.json` (Setup › General) → dòng `JENKINS_PROD_URL` trong `<DEVOPS_TOOL_HOME>/devops.env` (`to_chuc.py:133-160`) → rỗng.
- Chỉ đọc tệp, không tiến trình con, không mạng. Đây chính là phép FR-172 Not set đang dùng: `jenkins_cfm.live()` `jenkins_cfm.py:136-138`, `NotSet` `jenkins_cfm.py:144-145`, `client.clusters()` `nguon/jenkins/client.py:34-41`.
- Đề xuất cho AC-410 (setup): tôi đăng ký thêm phép `cau_hinh` ở `man/jenkins/cau/__init__.py:24`:
  `prod_access.register("jenkins", jk.prod_ready, quen=jk.forget_prod, cau_hinh=jk.prod_configured)`, với `client.prod_configured(ws) = bool(to_chuc.cluster_url("jenkins","prod"))`. Không theo ws (URL là toàn máy). Setup chỉ cần thêm tham số `cau_hinh` vào `register` và trường `co` trong `view`.

**BẪY lớn (hỏi Authority, Q1):** skill tự ghi `devops.env` mẫu khi chưa có tệp (`bo-skill/jenkins/scripts/jenkins.py:178-186`), mẫu ĐIỀN SẴN `JENKINS_PROD_URL=https://jenkins.devops…` (`jenkins.py:158`; argo.py:135 cũng vậy). Sau lần gọi Jenkins/Argo đầu tiên trên một Mac, `to_chuc.locate` thấy URL PROD nguồn `devops-env` → «đã cấu hình» = true với MỌI người. Hệ quả: tab PROD gần như luôn hiện; falsifier «không URL mà có tab» không bao giờ bắn trên máy thật. Thêm nữa: `to_chuc.export_env` đặt `JENKINS_PROD_URL=""` khi Not set (`to_chuc.py:297-300`) nhưng skill `cfg_url` coi rỗng là thiếu và rơi về `DEFAULT_URLS` thật (`jenkins.py:169, 205-210`) — hôm nay vô hại vì `jenkins_of("prod")` raise NotSet trước, phải giữ.

## 2. Hôm nay PROD của màn Jenkins lấy từ Project.envs (`du_an.ENV_ORDER`) ở đâu

Trang:
- `man/jenkins/trang/jenkins.js:102-103` env = `ctx.envs` (JIG_ENVS = Project.envs, `cau/routes.py:202`); `:120` `JIG.envTabs({envs})`; Compare `:614-625` cột = `envs`; drawer Trigger `:711` tag theo `envs`.
- Gate tab PROD: `prodSide()` `:202` = `cluster().cum==='prod'`, `cluster()` `:196` tìm trong `d.cum` = `client.clusters()` (`client.py:34-41`, lặp `config.ENV_ORDER`). Không có PROD trong ENV_ORDER ⇒ không có mục cụm prod ⇒ `prodSide()` false ⇒ `pgOf()` null ⇒ nút Trigger/Replay/Helm/Rebuild BẬT trên tab PROD (bên cầu `build_plan` vẫn từ chối, nhưng trang sai AC-373).
- Callout Not set `:245-246` chỉ vẽ khi cụm prod có trong `d.cum`.

Cầu / tiến trình con (đều lọc theo `ENV_ORDER`):
- `man/jenkins/cau/bang.py:127` `/jenkins/hang?env=PROD` trả «Environment PROD is not in this project»; `bang.py:173` owner URL.
- `man/jenkins/cau/jenkins.py:132` `build_plan` «Environment PROD is not allowed here» (Trigger, kế hoạch/lô, Replay/Helm/Rebuild đều qua đây).
- `jenkins_cfm.py:282` me(), `:304` table() (bảng Status + Compare), `:598` pending().
- `nguon/jenkins/client.py:83-89` `_prod_project(ws)`: chỉ chọn Project có env cụm prod; không có ⇒ `prod_ready` = `khong_dung`.
- `nguon/jenkins/waiting_read.py:36-38` `approval_envs` (P.ENV_ORDER ∩ AUTO_APPROVE), `:67-73`, `:174` — đây là đường Waiting (AC-414 của cho) đọc build PROD.
- Ngoài phần tôi: `cau/prod_access.py:54-64` `dung()` theo Project.envs có PROD (setup); `du_an.py:287` CFM thêm PROD theo cờ `prod`, `du_an.py:90-93` env_order/sm_env/env_jenkins (vo).

Kết luận: nếu AC-411 bỏ PROD khỏi `du_an.ENV_ORDER` (không chỉ JIG_ENVS) mà Jenkins không có danh sách env riêng thì Jenkins PROD chết toàn bộ (đọc, ghi, Waiting, C-PROD-1). Cần một hàm env của Jenkins: `[e for e in ENV_ORDER if e!="PROD"] + (["PROD"] if cluster_url("jenkins","prod") else [])`.

## 3. Token sai: tab hiện, nút khoá

Đã có (AC-373): `jenkins.js:198-240` `pgOf/pgOff/pgAttr`, `readPa` gọi `/jenkins/quyen` (`man/jenkins/cau/__init__.py:27-35`), callout `JIG.prodNote`. Điều kiện duy nhất cần giữ: tab PROD phải có mục cụm prod trong `d.cum` (xem §2), không thì gate tắt im lặng. Cầu: `ready()` dựa `to_chuc.cluster(env)` (PROD luôn prod) — không phụ thuộc Project; nhưng `prod_ready` → `_prod_project` thì có (sửa §4).

## 4. AC-412 sửa (đề xuất)

**AC-412** Màn Jenkins có env PROD (cuối thanh env, cột Compare, Trigger, kế hoạch/lô, Replay/Helm/Rebuild, bảng Status) khi và chỉ khi `to_chuc.cluster_url("jenkins","prod")` khác rỗng; danh sách env của Jenkins (trang và cầu, tiến trình con) = env Project bỏ PROD + PROD theo URL. Có URL mà C-PROD-1 khác `san_sang`: tab hiện, mọi nút ghi khoá kèm lý do + Open Setup (AC-373 giữ). Không URL: không tab, không lời gọi nào tới Jenkins PROD. `client.prod_configured` đăng ký vào `prod_access` (cho AC-410).

Falsifier:
1. to-chuc.json/devops.env/biến đều không có JENKINS_PROD_URL, Project cũ có `"prod": true` → có `[data-env="PROD"]` ở màn Jenkins, hoặc cột PROD ở Compare, hoặc `runner.run` mang env PROD/«kiem san_sang» được gọi ⇒ sai.
2. Có URL, Project không cờ prod (du-an.json không `prod`) → thiếu `[data-env="PROD"]`, hay `/jenkins/hang?env=PROD` trả «not in this project», hay `/ke-hoach {env:PROD}` trả «not allowed» ⇒ sai.
3. Có URL, token PROD sai dạng/401 → `[data-trigger]` không có `disabled`+`data-pg-tat` trên tab PROD, hoặc không có callout `#pg-jenkins` ⇒ sai.
4. Có URL, Project không khai PROD → `prod_access.one(ws,"jenkins")` trả `khong_dung` ⇒ sai.
5. Có URL → `waiting_read doc jenkins` không đọc cụm PROD (thiếu PROD trong `envs`) ⇒ sai (phần nguon/jenkins của AC-414).
6. Mở màn lần đầu (không nhớ env) mà chọn PROD ⇒ sai (D-71).
7. `prod_configured` gọi tiến trình con / mạng (patch `runner.run`, `urllib.request.urlopen` ném lỗi) ⇒ sai.

Test: mở rộng `man/jenkins/tests/jenkins_san_sang.py` (prod_configured, _prod_project), `moi_truong.py` (danh sách env theo URL), `jenkins_midnight.test.cjs` (tab theo cờ, nút khoá), `nguon/jenkins` waiting_cum.py (approval_envs). Đo 1:1 `so_dom.cjs`/`trang_thai.cjs`: nếu fixture không có URL PROD thì ma trận Compare bớt cột PROD — cần kiểm fixture, có thể phải đáp cờ giả.

## 5. Cỡ, chạm

- Cỡ: **M** (trang + 5 tệp cầu/nguồn + test; logic đơn giản nhưng nhiều chỗ lọc env).
- Chạm chủ khác:
  - **vo (AC-411)**: phải chốt nghĩa `du_an.ENV_ORDER`/`config.ENV_ORDER` sau khi bỏ PROD. Đề nghị vo cung cấp hàm chung trong `du_an` (vd `env_order(prod: bool)` hay `envs_with_prod(nguon)`) để Jenkins/Argo/cho dùng một luật; nếu vo không làm, tôi tự giữ hàm trong `jenkins_cfm.py` + `nguon/jenkins/client.py`. Hàm thêm PROD ở trang (`JIG.envTabs` nhận cờ màn) cũng của vo; trang tôi chỉ truyền cờ.
  - **setup (AC-410)**: `prod_access.register(..., cau_hinh=)` + `dung()` (`cau/prod_access.py:54-64`) bỏ luật «Project có PROD», chuyển sang `cau_hinh`.
  - **cho (AC-414)**: đọc build PROD đi qua `nguon/jenkins/waiting_read.py` (của tôi) — tôi làm phần env, cho làm thanh env.
  - Lõi: `cau/routes.py:202` JIG_ENVS, `cau/pages.py:33` __ENV__ nếu đổi khuôn — để vo/loi xác nhận chủ.
- Stack: không cần gì mới.

## 6. Câu hỏi cho Authority

- **Q1** `devops.env` do skill tự tạo đã điền sẵn URL Jenkins/Argo PROD. Có tính dòng đó là «đã cấu hình» không? (a) tính mọi nguồn (đơn giản, nhưng gần như máy nào cũng có tab PROD); (b) chỉ tính Setup › General (to-chuc.json) và biến môi trường, bỏ devops.env cho riêng phép «có tab» (lệch với Not set hiện tại); (c) sửa mẫu skill để URL PROD để trống (chạm bo-skill/argo của argo, và máy cũ đã có tệp vẫn còn dòng).
- **Q2** URL Jenkins PROD là toàn máy, không theo Project. Workspace nhiều Project (hay Project không có job PROD): mọi Project đều có tab PROD (thư mục 404 → bảng rỗng, «no build»)? Hay cần thêm điều kiện Project có job PROD (phải dò Jenkins = gọi mạng, trái FR-242)?
- **Q3** PREPROD khi «PREPROD uses PROD» mà chưa có URL: giữ tab PREPROD + callout Not set như FR-172 (đề xuất giữ, vì PREPROD là env của Project, không phải tab PROD)?
