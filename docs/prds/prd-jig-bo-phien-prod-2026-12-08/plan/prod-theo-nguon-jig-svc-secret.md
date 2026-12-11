# PLAN jig-svc-secret — prod-theo-nguon (D-80, FR-244) — AC-416 — 2026-12-11

Mã đọc: nhánh feat/bo-phien-prod-2026-12-08 @ 00a0a44 (AC-382 đã làm; AC-383..386, AC-394 CHƯA). Số dòng theo commit này; AC-383..386 làm trước sẽ đẩy dòng, phiên LÀM tìm theo tên hàm/chuỗi trích.
Q1-gate đã duyệt cùng mặc định Q-S1..Q-S4. Lead chốt: `nguon/aws/prod.cau_hinh(ws)` đăng ký qua `register(co=)` (AC-410, setup); hàm chung env ở du_an (AC-411, vo); giữ `"prod"` trong `SM_ENV`.
Phiên LÀM không gọi AWS thật (aws CLI giả, boto3 giả).

## AC-416 (FR-244) — chủ jig-svc-secret · cỡ M (cầu S, trang + e2e đẩy lên M)

**Phát biểu.** Secrets có `PROD` trong `envs` của `GET /sm/profile` (và mọi thanh env, cột Matrix, Compare envs, Fill, Push) khi và chỉ khi:
(a) Setup gán profile cho PROD (`setup_map()["PROD"]`; workspace chưa có khoá thì bảng `''` của All projects — Q-S2), HOẶC
(b) thư mục `ROOT/resources/<sm_tag của Project đang mở>/prod/` có ít nhất một `aws_secrets_*.json` không phải `*.moi.json` (gồm `.backup-`, `.fetch-`, `.tay-` — Q-S1; tệp trong repo code không tính).
Bỏ vế «Project khai PROD». PROD không bao giờ được `locate` hay đoán theo tên profile (Q-S3). Tab Secrets theo Project đang mở; `cau_hinh(ws)` (Connections, Setup, prodGate) theo mọi Project của workspace (Q-S4).
Không token/không profile: Files on Mac, Fill «Save to file», Add missing vào PROD dùng được; Fetch PROD, Push PROD, «Save and push» PROD tắt kèm lý do `prodNote()` + Open Setup.

### Tệp:dòng sẽ sửa
1. `nguon/aws/prod.py`
   - thêm `co_tep(tag: str) -> bool`: `any(not p.name.endswith(".moi.json") for p in (config.ROOT/"resources"/tag/"prod").glob("aws_secrets_*.json"))`, bắt OSError → False. Không tiến trình con, không mạng, không đệm (cùng luật `sm.secret_files`, man/secret/cau/sm.py:77-86; không nạp man/ nên viết lại ở nguon/).
   - thêm `cau_hinh(ws: str) -> bool`: `bool(_setup_prod(ws)) or any(co_tep(du_an.find(c)["sm_tag"]) for c in workspaces.find(ws)["du_an"] if du_an.find(c))`; ws lạ → False. Đây là hàm `co=` đăng ký cho prod_access (AC-410).
   - `profile_of` :45-55: bỏ nhánh `aws.measured.get("prod")` (:51-55) — PROD chỉ từ Setup (Q-S3). Tách phần đọc env_profile thành `_setup_prod(ws)` dùng chung với `cau_hinh`. Bỏ `from nguon.aws import client as aws` nếu hết chỗ dùng.
   - `prod_ready` :77: giữ `prod_access.dung(ws, NGUON)` (AC-410 cho dung = cau_hinh, theo `co`). Sửa docstring đầu tệp.
2. `man/secret/cau/__init__.py:14`: `prod_access.register("aws", aws_prod.prod_ready, quen=aws_prod.forget_prod, co=aws_prod.cau_hinh)`.
3. `man/secret/cau/midnight.py`
   - :36-37 `project_envs()`: env thấp của Project + `PROD` khi `_has_prod()`. Nếu AC-411 có `du_an.envs_man(co)` cùng nghĩa (env thấp + PROD khi co) thì gọi `du_an.envs_man(_has_prod())`; giữ thứ tự theo `SM_ENV` (đang dùng ở Matrix, Files).
   - :40-43 `_has_prod()`: `bool(setup_map().get("PROD")) or aws_prod.co_tep(du_an.tag())` — bỏ vế `p["envs"]`.
   - :130-143 `env_map()`: danh sách đưa vào `_locate` và vòng `_by_name` bỏ `PROD` (`[e for e in envs if e != "PROD"]`); PROD chỉ vào `out` qua nhánh Setup (:133-138).
   - :229 `secrets()`: fallback `p["envs"] or project_envs()` bỏ PROD khi profile không được Setup gán PROD (không liệt kê secret PROD bằng profile chưa gán).
   - :347-349 `push_plan`: giữ trả `{"khoa":…, "prod": prod_row()}` (prod_row đã có từ AC-382) — trang dùng `prod`.
4. `man/secret/trang/sm.js`
   - :1101 (thẻ khoá Push khi `k.khoa`): `E === 'PROD'` → thẻ dùng `prodNote()` (lý do C-PROD-1 «No AWS profile is set for PROD…» + Open Setup), không còn «PROD needs profile ? — Sign in to ? on the Secrets tab / Go to Secrets». Env khác giữ thẻ cũ.
   - :30 `hasProd`, :91, :254 `readProd(true)`: không đổi (ENVS từ cầu đã theo luật mới). Kiểm lại :359, :955, :963, :1118-1120 (prodOk) — không đổi, chỉ đúng khi AC-410 làm prod_ready trả `thieu` thay `khong_dung`.
   - Không dùng `JIG.withProd` ở Secrets: ENVS đến từ cầu (`k.envs`, :68), cầu đã quyết PROD theo Project đang mở (Q-S4). Không tự chọn PROD (D-71): `drawPush` :1089 lấy `JIG.env` chỉ khi có trong ENVS — giữ.
5. Không đổi: `matrix.py:59` (cầu trả mọi SM_ENV, trang vẽ theo ENVS), `sm.py` (`sm_save` /sm/luu không chốt; `secret_files` giữ), `goi_y.py`.

### Test (mở rộng)
- `man/secret/tests/sm_midnight.py`: khối mới `check("AC-416", …)` sau khối AC-382 (:572-671); sửa ca :640-643 («Project không khai PROD, Setup không gán PROD → khong_dung») theo luật mới (không tệp, không profile → khong_dung; có tệp → thieu chua_dat). Ca :214, :251 dùng `project_envs()` giữ nguyên.
- `man/secret/tests/sm_do.test.cjs`: test `AC-416: …` (cầu giả S.prod `thieu chua_dat`, S.day `{khoa, prod}`): thẻ Push PROD có callout prodNote + Open Setup, không có «Go to Secrets»; Fetch PROD/«Save and push» tắt; Fill PROD «Save to file» bật và POST /sm/luu env prod. Chú ý bẫy đã ghi (màn để ở tab Matrix → `JIG.secret.go('list')`; `await cho(30)`).
- Receipt: `python3 tools/bien_lai.py AC-416 man/secret/tests/sm_midnight.py man/secret/tests/sm_do.test.cjs`

### 6 falsifier (mỗi cái có ca test)
1. Tệp `resources/<tag>/prod/aws_secrets_prod.json` có, aws-env.json không PROD, du-an.json không cờ → `envs` của `/sm/profile` thiếu PROD, hay `aws_prod.cau_hinh(ws)` False → sai. (sm_midnight)
2. prod/ chỉ còn `aws_secrets_prod.moi.json` và `.aws_secrets_prod.jig`, không profile PROD → `envs` có PROD hay `cau_hinh` True → sai; chỉ còn `aws_secrets_prod.backup-1.json` → phải có PROD (Q-S1). (sm_midnight)
3. du-an.json `"prod": true` (hoặc `envs` cũ chứa PROD), không tệp, không profile → `envs` có PROD → sai. (sm_midnight)
4. Chỉ có tệp, không profile/token: `/sm/luu` env prod trả `loi`, hay Fill PROD «Save to file» tắt → sai; nút Fetch PROD, Push PROD, «Save and push» PROD bật (prodGate on), hay thẻ Push PROD còn «Go to Secrets» → sai. (sm_midnight + sm_do; phần nút cần AC-410)
5. Setup trống, có tệp PROD, `~/.aws/config` giả có `aeh-prod-saas` đăng nhập, `aws.measured["prod"]` có sẵn → `sm.sm_measure("prod")` được gọi (bọc ghi lại), hay profile nào mang `PROD` trong `envs`, hay `profile_of(ws)` khác `""` → sai. (sm_midnight)
6. Tệp chỉ có trong repo code (thư mục clone của Project) hay trong `resources/<tag của Project ngoài ws>/prod` → `envs` có PROD hay `cau_hinh(ws)` True → sai. (sm_midnight)
Kèm (không đếm vào 6): `cau_hinh(ws)` chạy khi `subprocess.run/Popen` và `socket.socket` bị thay bằng hàm ném lỗi vẫn trả đúng (F1 của AC-410 phần aws); `cau_hinh` không đọc `config` của Project đang mở (ws hai Project, tệp ở Project không mở → True).

### e2e (chỉ nêu, chạy nền trên Mac sau AC-410)
- `man/secret/tests/e2e_sm_prod_wk.sh` thêm pha `chi-tep`: aws-env.json KHÔNG có PROD, tệp `resources/classforme/prod/aws_secrets_prod.json` giả → thanh env có PROD; Fetch PROD và Push PROD tắt, callout #pg-aws «No AWS profile is set for PROD» + Open Setup; Fill PROD «Save to file» lưu được; `aws.log` không có `sts`/`locate` nào cho PROD. Pha `khong`: xoá tệp → reload → không còn nút PROD.
- Chạy: scratchpad mac-check.sh `<nhãn> CONG=8498 CHUP=/tmp/x /bin/bash man/secret/tests/e2e_sm_prod_wk.sh` (mac.py không nhận man/secret/tests). Chạy khô `KHO=1` ở .203.
- Hồi quy: `e2e_sm_loc_wk.sh` (env chung, Matrix cột PROD) — chạy lại một lượt.

### Scope units.toml (đề xuất)
```
id = "AC-416"
chu = "jig-svc-secret"
fr = ["FR-244"]
scope = ["nguon/aws/prod.py", "man/secret/cau/midnight.py", "man/secret/cau/__init__.py", "man/secret/trang/sm.js", "man/secret/tests/**"]
receipt_cmd = "python3 tools/bien_lai.py AC-416 man/secret/tests/sm_midnight.py man/secret/tests/sm_do.test.cjs"
falsifier = "Có tệp prod/aws_secrets_*.json, không profile mà envs thiếu PROD thì sai; không tệp, không profile mà du-an.json prod:true cho PROD thì sai; chỉ có tệp mà Fetch/Push PROD bật hay Save to file bị chặn thì sai; PROD đi qua locate/đoán tên thì sai"
after = ["AC-410", "AC-411", "AC-382"]
```
(Nếu AC-383..386 làm trước cùng đợt: thêm vào `after` để tránh đụng midnight.py/sm.js — mọi AC Secrets tuần tự.)

### Phụ thuộc
- **AC-410 (setup) TRƯỚC:** `register(..., co=)` và `dung(ws,"aws")` = `co(ws)`; không có thì falsifier 4 (nút tắt) đỏ vì `_mot` trả `khong_dung` và `JIG.prodGate` coi `khong_dung` là on (ui/jig.js:288). Thống nhất rơi về bảng `''` với `profile_of` (dung cũ cau/prod_access.py:63 không rơi).
- **AC-411 (vo):** không bắt buộc cho AC-416 (Secrets không còn đọc `p["envs"]` cho PROD); nếu có `du_an.envs_man` thì dùng. `SM_ENV` phải giữ `"prod"` (du_an.py:90).
- Cùng tệp với AC-383..386: làm tuần tự, không song song.

### Phần còn đợi AC-386 (xem value PROD không token)
Những chỗ còn chốt `prod_session.gate` luôn từ chối (Secrets không còn Sign in từ AC-382), nên với «chỉ có tệp, không token» vẫn CHƯA làm được tới AC-386 (gỡ sau che value AC-384/394):
- xem value một field PROD trong ngăn kéo Keys — reveal `midnight.py:254`;
- value PROD trong Compare envs/Add missing — `goi_y.py:39`;
- xoá tệp PROD ở Files on Mac — `sm.py:317`;
- chép field bí mật từ nguồn PROD — `sm.py:594`;
- (Fetch `midnight.py:283`, push_plan `:350` — vẫn khoá đúng theo prodGate nên không ảnh hưởng AC-416).
AC-416 KHÔNG tuyên bố xem value PROD; falsifier 4 chỉ kiểm sửa/lưu tệp. Đã được ngay ở AC-416: thấy tab/cột PROD, danh sách tệp, Compare files, Compare with code PROD, Finder, Fill Save to file, Add missing kiểu nhập mới.

### pham-vi.md (lead)
Không cần dòng mới: `co_tep`, `cau_hinh` chỉ glob/đọc JSON, không subprocess/Thread, không biến module mới (tests/pham_vi.py AC-201 chỉ bắt các loại đó). Nếu lead muốn khai tường minh hàm `co` của mọi nguồn: `prod.cau_hinh()` (aws). Bỏ nhánh `aws.measured` khỏi `profile_of` không xoá hàm nào trong pham-vi.

### Stack / lõi
Không cần gì ngoài docs/stack.md. Không chạm lõi. Chạm chủ khác chỉ qua AC-410 (đã giao setup).
