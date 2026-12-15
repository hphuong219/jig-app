# XÉT PRD bỏ phiên PROD — jig-svc-loi (Lõi cầu và app Mac)

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (d80cf54). Chỉ đọc, chưa sửa mã. Chủ tệp tra bằng `../factory-agent/shield/chu.py ai`.

## 1. Mọi chỗ trong tệp của lõi chạm phiên PROD

| Tệp:dòng | Nội dung | Việc |
|---|---|---|
| `cau/server.py:13` | `from cau import ... prod_session ...` | bỏ import |
| `cau/server.py:118-119` | `prod_session.refuse_write(self.path, d, plan_env)` giữa `_foreign_plan` và `confirm.refusal` | bỏ vế giữa; giữ `_foreign_plan` và `confirm.refusal` như cũ |
| `cau/server.py:60`, `:65` | docstring `_plan_env` («chốt PROD kiểm lại lúc chạy, phiên có thể hết») và `_foreign_plan` («kể cả chốt vai và phiên PROD») | sửa chữ. `_plan_env` vẫn cần cho `confirm.refusal`/`needs_code` |
| `cau/core.py:1` | docstring «… mã xác nhận, phiên PROD, …» | sửa chữ |
| `cau/core.py:11` | import `prod_session` | bỏ |
| `cau/core.py:58` | `GET /phien-prod` → `prod_session.view()` | bỏ |
| `cau/core.py:80-82` | `POST /phien-prod/dang-nhap`, `/dang-xuat`, `/ve-thap` (ve-thap đã chết từ b0353b1d) | bỏ |
| `cau/core.py:87-88` | ba đường trên trong SCOPE `mac_post` | bỏ |
| `build-app.sh:71` | bản fork đặt `CAU_PHIEN_PROD_TEP=$F/phien-prod.json` | bỏ hoặc đổi theo Q-1 (nơi giữ cờ «về env thấp») |

`PROD_WRITE` không nằm trong tệp của lõi: nó ở `cau/prod_session.py:291` (của jig-svc-setup). `cau/routes.py`, `cau/main.py`, `cau/config.py`, `cau/pages.py`, `cau/runner.py`, `devops_cau.py`, `deploy.sh`, `phat-hanh.sh`, `cai-dat.sh`, `xoa-cu.sh`, `Makefile` không nhắc tới phiên PROD. `routes.PLAN_ENV` và `routes.PLANS` giữ nguyên, vì `confirm.refusal` và `needs_code` còn dùng.

## 2. Thứ tự an toàn và bằng chứng e2e

**Ràng buộc import.** Hiện có 14 tệp nhập `cau/prod_session.py`:
- của lõi: `cau/server.py`, `cau/core.py`;
- của màn: `cau/connections.py:79` (vo), `nguon/argo/cum.py:14`, `man/argo/cau/argo.py:17`, `argo_xoa.py:18` (argo), `man/cho/cau/approve.py:10` (cho), `man/api/cau/api.py:18` (api), `man/secret/cau/{midnight,sm,goi_y}.py` (secret), `man/jenkins/cau/jenkins.py:448` (jenkins), `man/setup/cau/midnight.py:32` (setup).

Xoá tệp này trước khi gỡ hết các import thì cầu không nạp được, mọi màn chết. Vì vậy **AC-363 (xoá tệp) phải đi cuối cùng**.

**Bằng chứng e2e.** Trong `.sas-jig/shield/mac.py:34`, `LOI = build-app.sh, app/main.swift, devops_cau.py, cau/server.py, cau/config.py`:
- Đổi `cau/server.py` hay `build-app.sh` làm biên bản e2e **của mọi đơn vị** lệch.
- `cau/core.py` không thuộc LOI: đổi nó chỉ làm lệch đơn vị có `core.py` trong scope.
- `ma_nguon` chung (mức app) lệch với mọi commit của PRD này, vì cả 8 chủ đều đổi tệp vào app. Phát hành cuối phải quét e2e lại toàn bộ dù đi thứ tự nào.

**Thứ tự đề xuất** (tách AC-362 làm hai bước):
1. **AC-362a (lõi, đi đầu):** một commit duy nhất đổi `cau/server.py:13,60,65,118-119`. Nếu Q-1 đã chốt thì gộp luôn `build-app.sh:71` vào commit này. Sau commit này không chạm `server.py` hay `build-app.sh` nữa, để e2e các màn đo sau đó không bị lệch lại.
   Hệ quả của bước này: cầu thôi từ chối `/ke-hoach`, `/sm/lap`, `/sm/day-lap`, `/sm/luu`, `/sm/them-thieu`, `/sm/bo-qua`, `/sm/fetch-mot`, `/sm/day-thu`, `/api/gui`, `/api/luong`, `/chay`, `/sm/day`, `/argo/*` theo PROD_WRITE/PLAN_ENV. Chốt `gate()` trong hàm của màn vẫn còn, nên chưa màn nào mở hẳn. Trạng thái giữa chừng vẫn an toàn: chỉ chặn ít hơn trước, gõ env và mã giữ nguyên.
2. **Các màn làm song song:** 365, 367, 369 (vo); 372 (jenkins); 375 (cho); 378 cùng nguồn token Argo PROD (argo, xem §5); 383 (secret); 384 (api); phần UI của 363 (setup).
3. **AC-362b (lõi):** bỏ `/phien-prod*` ở `cau/core.py:1,11,58,80-82,87-88`. Chỉ làm khi không còn ai gọi:
   - `shell.html:283,683,1042,1348`, `ui/chung.js:213-228` (vo);
   - `man/secret/trang/sm.js:370` (secret);
   - `tests/e2e_yc_wk.sh:21,41`, `tests/e2e_prod_wk.js:18,59`, `tests/e2e_prod_kho.py:29-31` (test mồ côi).
   Gỡ route sớm hơn thì shell nhận 404: chip PROD vẽ sai, nút Sign in hỏng.
4. **AC-363 (setup):** xoá `cau/prod_session.py`, ngay sau 362b, trong cùng đợt.

## 3. App Mac (Swift)
Không có chỗ nào dính phiên PROD: không menu, không gọi `/phien-prod`, không lưu token phiên vào Keychain.
- Touch ID (`app/main.swift:960-987`, `TouchIdNhan` → `POST /ma/touch-id`) và «Quên mã» (`:932-958`) phục vụ mã xác nhận D-15/FR-102, phải giữ. AC-385/386 (API PROD dùng Touch ID) dùng lại đường này, Swift không phải đổi.
- Keychain ở `:789-817` dùng để đọc khoá cookie Chrome, không liên quan PROD.
- Khi thoát, app chỉ gọi `/ma/quen`, không gọi `/phien-prod/dang-xuat`.

## 4. Route lõi có cần thêm bước khi không còn phiên?
**Không thêm chốt mới ở `server.py`.** `_jenkins_part` (`prod_session.py:173-178`) kiểm `has_token("JENKINS_PROD_TOKEN")` rồi `connections.setup_check("jenkins_prod")`. Phép kiểm này nên thành C-PROD-1 của Jenkins (AC-370, chủ jig-svc-jenkins), đặt ở nguồn Jenkins (`nguon/jenkins/…`) để Waiting, Setup và Connections gọi chung. Có thể đệm bằng `runner.memo` có sẵn. Lý do không để lõi kiểm trước khi ghi:
- Một chốt ở server tức là dựng lại đúng cái chặn muộn mà Authority đã bỏ: người dùng gõ PROD và mã xong mới bị từ chối.
- Server không biết danh tính và quyền theo job. Nó chỉ thấy đường và env.
- Lần ghi thật đã có phân loại 401/403 ở `cau/runner.py:115-140` (`classify(write=True)` trả `kieu` là `het_han` hoặc `quyen`). Đó là sự thật của token.

Nếu jig-svc-jenkins muốn kiểm lại token lúc lập kế hoạch (đề xuất cũ: kiểm `me` ở `/ke-hoach`), việc đó nằm trong `man/jenkins/cau`, không ở lõi.

Sau 362a vẫn giữ: gõ env ở `/chay`, `/argo/sync`, `/argo/xoa`, `/sm/day` (PLAN_ENV + TYPE_ALWAYS), ở `/sm/luu`, `/sm/them-thieu`, `/sm/bo-qua`, `/sm/fetch-mot`, `/api/*` (ENV_FROM); mã ở `/chay`, replay, helm, rebuild, duyệt (`confirm.CODE`).

Hành vi đổi: `/ke-hoach`, `/sm/lap`, `/sm/day-lap`, `/sm/day-thu` ở PROD trước bị chặn vì phiên. Sau 362a chúng chạy luôn (chỉ lập kế hoạch hoặc đọc, không gõ env, vì chúng không có trong ENV_FROM). Chỉ quyền AWS/Jenkins của token chặn. Điều này hợp D-78, nhưng jig-svc-secret cần biết là `/sm/day-thu`, `/sm/lap` sẽ đọc AWS PROD mà không còn chốt nào.

## 5. Xét các AC

**AC-362: cần sửa falsifier.**
- (a) `rg 'can_phien_prod|PROD_WRITE|phien-prod' cau/ man/ ui/ shell.html` chỉ sạch khi mọi màn đã xong, kể cả `man/*/tests/`. Đó là cổng đóng đợt, không phải falsifier của riêng lõi. Đề xuất:
  - falsifier lõi: `rg 'prod_session|PROD_WRITE|phien-prod' cau/server.py cau/core.py build-app.sh` còn kết quả thì sai; `GET /phien-prod` trả khác 404 thì sai.
  - Câu rg toàn repo chuyển sang AC-387 hoặc một AC đóng đợt.
  - Thêm điều kiện: nếu Setup giữ tệp cờ tên `phien-prod.json` thì câu rg toàn repo báo nhầm, nên đổi tên tệp hoặc đổi câu rg.
- (b) «/ke-hoach … gõ sai PROD mà đi qua thì sai»: `/ke-hoach` chưa bao giờ đòi gõ env (không có trong `confirm.ENV_FROM`), nên vế này phải đặt ở `/chay` (gõ env, theo PLAN_ENV), không đặt ở `/ke-hoach`.
- (c) «/argo/sync, /sm/...push, /api/gui trả từ chối vì phiên» phụ thuộc 372/375/378/383/384, vì chốt nằm trong hàm của màn. Falsifier riêng của lõi nên là: ép `prod_session.refusal` luôn từ chối (monkeypatch), POST `/sm/luu` env PROD gõ đúng → server không trả `can_phien_prod`; gõ sai → `can_go_env`; `/chay` env PROD gõ đúng nhưng sai mã → `can_ma`.

**AC-368: chưa nên bắt 403 ở một chỗ chung trong server hay runner.**
- Env của nhiều đường chỉ hàm của màn biết (duyệt theo URL, Argo theo app), và danh tính cũng chỉ màn hay nguồn biết.
- Các màn đã tự `activity.log_action` cả khi lỗi (jenkins.py 4 chỗ, approve.py 2, argo 3, sm.py 7, midnight.py 3, api.py 2). Bắt chung sẽ ghi hai dòng.
- `server.py` thuộc LOI.

Đề xuất: jig-svc-vo thêm trường `danh_tinh` (và mã HTTP) vào `activity.STATUS_FIELDS` (`cau/activity.py:35`), bỏ `prod-sign-in/out` ở `:36`; mỗi màn truyền danh tính trong lời ghi đã có. Nếu lead vẫn muốn một chỗ chung: đặt hook trong `Handler._json` (cạnh `AFTER_POST`, `server.py:45-48`), đọc `kieu in (het_han, quyen)` cùng `env` và `danh_tinh` trong phản hồi, và gộp vào commit 362a để `server.py` chỉ đổi một lần. Cỡ S cho lõi, nhưng cần hợp đồng phản hồi cho cả 6 màn.

**AC-385: lõi không phải đổi.** `server.py:125-129` đã gọi `confirm.needs_code(path, d, plan_env)` rồi `codes.check_code`, nên mọi luật mới nằm trong `cau/confirm.py` (của setup). Đổi luật `/api/gui`, `/api/luong` từ `"low"` sang một luật mới «low + PROD» là đủ.
- Cảnh báo: dùng luật `"always"` thì PREPROD cũng bị đòi mã, AC không nói điều này. Đó là quyết định của setup và api.
- Touch ID đi qua `/ma/touch-id` sẵn có, đủ dùng.

**AC-387: test lõi khẳng định phiên PROD.** Tất cả đều là tệp mồ côi theo `chu.py`, dù có tên trong `tests/LOI` và `make check`.

| Tệp | Chỗ | Đỏ khi |
|---|---|---|
| `tests/pham_vi.py:453,457` | MAC_GET có `/phien-prod` | 362b |
| `tests/bo_vai.py:39-71` | `prod_session.gate`, `refuse_write`, `view` | 362a (`:61`) và 363 |
| `tests/cum_prod.py:128-130` | dòng Connections «Signs in with the PROD session»; không dính `can_phien_prod` | AC-367 (vo) |
| `tests/prod_session.py:257-263` | đọc chữ `prod_session.refuse_write(self.path…` trong server.py và route ở core.py; không có trong Makefile | 362a |
| `tests/sm_prod.py:197-199` | `refuse_write` | 363 |
| `tests/argo_sync.py:204`, `tests/argo_xoa.py:224`, `tests/jk_argo_loi.py:64` | chốt phiên | 363 |
| `tests/e2e_prod_cau.sh:13-14` | `prod_va` nối bản vá AWS giả vào `cau/server.py` của bản chép | vẫn chạy được, nhưng chú thích nói prod_session; nên đổi sang vá chỗ `sts` của AC-355 |
| `tests/e2e_prod_wk.*` | | |
| `tests/e2e_prod_kho.py` | | |
| `tests/e2e_yc_wk.sh:21,41,56` | | |
| `tests/e2e_vai_wk.sh:61` | | |
| `tests/gop_jenkins.test.cjs:95`, `tests/ws_trang.test.cjs:91,289`, `tests/ws_nap.cjs` | giả `/phien-prod` | chỉ là dữ liệu giả, sẽ thừa |

- `tests/e2e_dong_phien*` là phiên SSH (AC-180), không chứa chữ PROD. Bỏ khỏi danh sách AC-387.
- Đề xuất cho Q-2: lõi nhận viết lại `tests/pham_vi.py` (dòng 453/457), `tests/bo_vai.py` (khối 57-71 thành khẳng định «không còn chốt phiên, gõ env còn») và xoá `tests/prod_session.py`. Các tệp còn lại giao chủ màn mà test kiểm (sm_prod → secret, argo_* → argo, cum_prod → vo/jenkins, e2e_prod_* → secret, e2e_yc/e2e_vai → setup). Cần lead gán chủ trong `.shield/chu.toml` để hết mồ côi.

## 6. Việc của chủ khác cần biết (ngoài phần lõi)
- **jig-svc-argo, jig-svc-setup.** Hiện token Argo PROD chỉ sống trong phiên: `argo_sso.py` chạy ở chế độ prod in token ra ống, `prod_session._secret`, rồi tới `argo_env()` dùng ở `man/argo/cau/argo.py:67` và `nguon/argo/cum.py:34`. Bỏ phiên thì phải chốt nguồn token Argo PROD là Keychain `ARGO_PROD_TOKEN` (cum.py đã có đường dự phòng `argo_status`) và Setup có chỗ nhập hoặc đăng nhập (AC-364). Không chốt thì Argo PROD không ghi được, nút luôn tắt.
- **jig-svc-setup.** Cờ «về env thấp» (`prod_session.py:91-103`, `IDLE_MIN`) dùng ở `man/setup/cau/midnight.py:96,104,159,620,688`. Cần chọn nơi mới trước khi xoá tệp (Q-1). Tệp `phien-prod.json` cũ trên máy người dùng vô hại, không cần `xoa-cu.sh`.
- **jig-svc-vo.** `cau/connections.py:79-82` (dòng `phien_prod`) và `_jenkins_part` đang gọi `connections.setup_check`. Nên giữ `setup_check("jenkins_prod")` làm lõi của C-PROD-1 Jenkins.

## 7. Cỡ và stack
- AC-362a: cỡ S (một commit `server.py`, có thể kèm `build-app.sh:71`). AC-362b: cỡ S (`core.py`). Phần test lõi (pham_vi, bo_vai, xoá prod_session.py): cỡ S–M.
- Không cần thêm gì ngoài `docs/stack.md`.
- Test hẹp: `tests/xac_nhan.py` (luật gõ env và mã giữ nguyên), `tests/bo_vai.py`, `tests/pham_vi.py`.
- e2e nền trên Mac sau 362a: một ca cầu thật với `CONG` riêng, POST `/sm/luu` env PROD gõ đúng và gõ sai.

## Câu hỏi
- Q-3: Chấp nhận tách AC-362 thành 362a (server, đi đầu) và 362b (core routes, đi ngay trước AC-363) không?
- Q-4: AC-368 bắt 403 ở từng màn (đề xuất) hay hook chung trong `server._json`?
- Q-5: API PROD đòi mã: PREPROD có đòi mã luôn không (nếu setup chọn luật `"always"`)?
