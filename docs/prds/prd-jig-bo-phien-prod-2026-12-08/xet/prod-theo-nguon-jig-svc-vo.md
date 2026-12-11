# XÉT jig-svc-vo — prod-theo-nguon (D-80, FR-242..246) — 2026-12-11

Đọc ở jig-app nhánh feat/bo-phien-prod-2026-12-08. AC-465 (f9f79f9, origin/v2.2.0) chỉ chạm Setup (setup.js, test, units.toml), không chạm tệp của Khung; gỡ nó là việc của AC-417.

## 1. AC chạm Khung
- **AC-411** (FR-243): của Khung, nhưng nó kéo theo mọi màn có vòng lặp `ENV_ORDER` ở cầu. Xem §2.
- **AC-418** (FR-245): phần dữ liệu (`du_an.py`, `cau/project.py`) là của Khung. Route nằm ở `cau/core.py:77` và trong SCOPE ở `:88`, mà `cau/core.py` thuộc **jig-svc-loi** (đã tra bằng chu.py). Muốn đổi route thì phải nhờ lõi.

## 2. Hiện trạng (tệp:dòng)
- `du_an.py:259-260` read() giữ `"prod": true`. `du_an.py:287` all_items() thêm PROD vào env của ClassForMe khi có cờ này. Project khác lưu PROD thẳng trong `envs`, do `set_prod` `du_an.py:317-336` ghi.
- `du_an.py:90-93` State lấy mọi tập env từ `p["envs"]`:
  - `env_order` = ENV_ORDER;
  - `sm_env` luôn có thêm `"prod"`;
  - `env_jenkins["prod"] = p["envs"][-1]`: Project không có PROD thì `prod` của Secrets trỏ sang env cao nhất;
  - `auto_approve`.
- `cau/project.py:407-420` prod_set ghi activity `DU-AN prod`. `cau/project.py:432-434` added() bỏ PROD và từ chối Project chỉ có job PROD. `du_an.py:350-351` set_repos bỏ PROD.
- `cau/routes.py:202` (lõi) sinh `JIG_ENVS = config.ENV_ORDER`. `ui/jig.js:606-609` mount() lấy `ctx.envs = JIG_ENVS`; env nhớ không có trong envs thì về env thấp. `ui/jig.js:211-212` envTabs(envs) chỉ vẽ một lần, không có cách thêm hay bớt tab sau đó.
- **Cầu kiểm env bằng ENV_ORDER.** Nếu chỉ bỏ PROD khỏi `Project.envs` thì cầu từ chối mọi lệnh ghi PROD:
  - `man/jenkins/cau/jenkins.py:132`, `man/jenkins/cau/bang.py:127`;
  - `man/argo/cau/argo.py:383,466`;
  - `man/api/cau/api.py:64`.

  Cầu cũng lặp qua ENV_ORDER ở:
  - `jenkins_cfm.py:282,304,598`, `nguon/jenkins/client.py:37`, `nguon/jenkins/waiting_read.py:38,174`;
  - `man/argo/cau/argo.py:25,128`;
  - `man/api/cau/api.py:57`.

  Secrets đọc `ENV_JENKINS` ở `man/secret/cau/sm.py:687,696` và `matrix.py:110`.

## 3. Đề xuất hình dạng (để Authority hay lead chốt)
**Cầu: tách «env của Project» khỏi «env cầu biết».**
- `du_an.read()` bỏ khoá `prod`. all_items() và ds lọc PROD khỏi `envs` lúc đọc (dữ liệu cũ vẫn đọc được). write() không ghi lại `prod`, nên tệp tự sạch ở lần ghi sau.
- State: `env_order` = env thấp của Project + `["PROD"]` **luôn có**; `env_jenkins["prod"] = "PROD"`. Cầu luôn biết PROD. Có gọi PROD hay không là việc của từng nguồn, dựa trên cấu hình (AC-410 `co`, `to_chuc.cluster_url`). Đó đúng là FR-246.
- Thêm `du_an.ENV_PROJECT` (hay `Project.envs`): chỉ env thấp, cho trang dùng.

**Trang: không cần đổi lõi.**
- `JIG_ENVS` vẫn là ENV_ORDER, tức có PROD.
- `ui/jig.js` mount() lọc PROD: `ctx.envs` = env của Project, không có PROD.
- Hàm chung cho các màn:
  - `JIG.withProd(envs, co)` là hàm thuần. Trả `[...envs không PROD, 'PROD']` nếu `co` đúng, ngược lại trả `envs` không PROD. `co` là boolean, hoặc một/mảng hàng C-PROD-1 (`src.co` của AC-410). Với mảng, chỉ cần một hàng có `co` (Waiting: jenkins hoặc argo). API gọi `withProd(ctx.envs, true)`.
  - `JIG.envTabs({ envs, prod })`: `prod` là boolean. Phần tử trả về có thêm `seg.setProd(on)` để thêm hay bớt tab PROD khi `/setup/prod` về muộn. Bớt PROD đúng lúc đang chọn PROD thì chuyển về env thấp nhất và gọi onChange.
  - envTabs và mount không bao giờ tự chọn PROD (D-71 giữ).
- mount() sửa `ui/jig.js:608`: env nhớ là PROD thì giữ trong JIG.env, để envTabs quyết định. Như vậy chuyển từ Jenkins PROD sang Argo PROD vẫn ở PROD. Mở app thì shell `wsBoProd` (shell.html:224) vẫn bỏ PROD.
- Phương án đồng bộ: cầu thêm `window.JIG_PROD={jenkins,argo,aws}` trong page_head (`cau/routes.py:202`, một dòng lõi), để tab không «nháy» lúc nạp. Chỉ làm nếu Authority thấy nháy là không chấp nhận được.

## 4. AC đề xuất (sửa nháp), kèm falsifier
**AC-411** (vo; cỡ M ở Khung, mỗi màn phải kiểm vòng lặp của mình). `du_an.py:90-93,259-260,287`; `ui/jig.js:211-230,606-609`; test `tests/pham_vi.py:72-87` (bảng env/sm/jk, đang MỒ CÔI theo chu.py) và DOM giả khung.

Falsifier:
- (a) du-an.json có `"prod": true` hoặc Project có `envs` chứa PROD, mà `ctx.envs` chứa PROD: sai.
- (b) `JIG.withProd(['SIT'], false)` có PROD, hoặc `withProd(['SIT','PROD'], true)` có hai PROD: sai.
- (c) mount hay envTabs mà JIG.env thành PROD khi không có thao tác người dùng (env nhớ đã bị shell bỏ): sai.
- (d) Project không cờ PROD, POST ghi env PROD tới Jenkins/Argo/API bị từ chối «env lạ» (ENV_ORDER thiếu PROD): sai.
- (e) Project cũ chỉ có `envs: ["PROD"]` mà biến mất khỏi danh sách sau khi nâng cấp: sai (xem Q2).
- (f) `seg.setProd(false)` khi đang ở PROD mà JIG.env vẫn là PROD: sai.

**AC-418** (vo + lõi; cỡ S). Khung:
- gỡ `du_an.set_prod` `du_an.py:317-336`, `project.prod_set` `cau/project.py:407-420`;
- sửa chú thích `cau/project.py:432` và `du_an.py:350`;
- giữ việc từ chối Project chỉ có job PROD (`:433`).

Lõi gỡ `cau/core.py:77` và `"/du-an/prod"` ở `:88`. Dòng activity `DU-AN prod` cũ vẫn đọc được.

Falsifier:
- (a) `POST /du-an/prod` còn trả `ok`: sai. Phải 404.
- (b) du-an.json có `"prod": true` mà read() lỗi, hoặc Project bị mất: sai.
- (c) Sau một lần ghi bất kỳ, du-an.json vẫn còn khoá `prod`: sai.
- (d) `du_an.set_prod` hay `project.prod_set` còn tồn tại: sai.

## 5. Xung đột và việc của chủ khác
- **jig-svc-loi:** gỡ route `cau/core.py:77,88` (AC-418). Không cần đổi `cau/routes.py:202`, trừ khi chọn phương án đồng bộ ở §3.
- **jig-svc-setup:** `man/setup/tests/tim_du_an.py:141-147` đang test prod_set, phải xoá hay viết lại cùng commit AC-418. Các ca `setup_midnight.test.cjs:601-761` gọi `/du-an/prod` thuộc AC-417. AC-410 phải trả `co` trong hàng của `GET /setup/prod` (`man/setup/cau/__init__.py:82`) thì `withProd(src)` mới dùng được.
- **Hệ quả của việc ENV_ORDER luôn có PROD** (mỗi chủ màn phải kiểm, đây là FR-246 «không cấu hình thì không gọi nguồn PROD»):
  - jig-svc-jenkins: `jenkins_cfm.py:282,304,598` lặp theo cụm; `nguon/jenkins/client.py:37`; `waiting_read.py:38`, nơi AUTO_APPROVE nay có PROD với mọi Project. `du_an._bases` `du_an.py:514` đã bỏ PROD khi chưa có URL.
  - jig-svc-argo: `argo.py:25,128`.
  - jig-svc-api: `api.py:57`, envs gửi trang.
  - jig-svc-secret: `ENV_JENKINS["prod"]` đổi từ env cao nhất sang `"PROD"` (`sm.py:687,696`, `matrix.py:110`).
  - jig-svc-git: `mr.py:229` dùng `ENV_ORDER[0]`, không đổi trừ ca Q2.
  - jig-svc-ssh: `man/ssh/cau/__init__.py:68`, hộp Add host sẽ luôn có PROD.
- Các màn đổi sang dùng `JIG.withProd`/`envTabs({prod})`: AC-412..416.
- Thứ tự gợi ý: AC-410 (Setup `co`) → AC-411 (Khung) → AC-412..416 (màn) cùng đợt, vì sau AC-411 thì `ctx.envs` không còn PROD → AC-417 + AC-418 (Setup và lõi cùng commit hay cùng đợt).

## 6. Câu hỏi cho Authority
- **Q1:** Chọn «ENV_ORDER ở cầu luôn có PROD, nguồn tự chặn theo cấu hình» (đề xuất) hay «ENV_ORDER không có PROD, mỗi màn tự thêm ở cầu»? Cách thứ hai sửa nhiều hơn ở mọi màn.
- **Q2:** Project cũ (trước PR #5 dc7f0c3) có `envs` chỉ gồm PROD. Đề xuất giữ Project đó, cho env thấp rỗng; trang thấy `ctx.envs = []`, màn chỉ có tab PROD theo nguồn. Hay bỏ Project đó, kèm báo?
- **Q3:** SSH (hộp Add host) có luôn có PROD không? Hiện nó theo ENV_ORDER. Đề xuất: có, vì máy PROD không phụ thuộc nguồn.
- **Q4:** Tab PROD hiện muộn (sau `/setup/prod`) có chấp nhận được không, hay cần phương án đồng bộ (thêm một dòng ở lõi `cau/routes.py:202`)?

Stack: không cần gì ngoài docs/stack.md.
