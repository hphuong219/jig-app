# Plan — jig-svc-loi (Lõi cầu và app Mac)

PRD: `../prd.md` (Q1 duyệt 2026-12-08). Đọc mã trên nhánh `docs/bo-phien-prod-2026-12-08` (e5c279c). Chỉ đọc, chưa sửa mã, chưa chạy gì (Authority: phiên này chỉ implement và review; chạy thử ở TEST ở phiên khác).

AC của lõi: **AC-362**, **AC-363**, **AC-391**, và phần lõi của **AC-390** (§5: `tests/pham_vi.py`, `tests/e2e_prod_cau.sh`, `tests/e2e_prod_kho.py`, `tests/e2e_yc_wk.sh`, `tests/wk_yc_gia.js`).

## Thứ tự trong đợt (phần lõi)

```
AC-362 (đầu tiên, một commit)
   … các màn làm song song (364–389, 392) …
AC-390-lõi (sau AC-364, AC-382, AC-386; trước AC-363)
AC-363 (sau AC-365, AC-368, AC-382, AC-390-lõi; trước AC-367)
AC-367 (setup: xoá cau/prod_session.py, bước cuối)
AC-391 (sau mọi commit mã của đợt, trước phát hành)
```

Lý do:
- `cau/server.py` và `build-app.sh` nằm trong `LOI` của `.sas-jig/shield/mac.py:34`. Mỗi lần đổi hai tệp này, biên bản e2e của **mọi** đơn vị lệch. `cau/core.py` không thuộc `LOI`.
- `cau/core.py` còn import `prod_session`, nên AC-363 phải đi **trước** AC-367 (xoá tệp). Nếu đi sau, cầu không nạp được.
- AC-363 đổi `build-app.sh` (thuộc LOI), nên biên bản e2e lệch thêm một lần nữa. AC-391 quét lại sau cùng, nên chấp nhận được.

---

## AC-362 — Bỏ chốt phiên PROD ở `cau/server.py` (FR-232)

**Tệp:dòng sẽ đổi.** Một commit, và trong các tệp lõi chỉ chạm `cau/server.py`:

| Chỗ | Đổi |
|---|---|
| `cau/server.py:13` | `from cau import codes, config, confirm, pages, prod_session, routes`: bỏ `prod_session` |
| `cau/server.py:60` | docstring `_plan_env`: bỏ vế «chốt PROD kiểm lại lúc chạy, phiên có thể hết…». Câu mới: env của kế hoạch đã lập mà Đường ghi sắp chạy, để `confirm.refusal` và `needs_code` đòi gõ env và mã đúng env của kế hoạch |
| `cau/server.py:65` | docstring `_foreign_plan`: «…409 trước mọi chốt khác, kể cả gõ env và mã» (bỏ «chốt vai và phiên PROD») |
| `cau/server.py:118` | chú thích: bỏ «FR-101, FR-173 ghi PROD cần phiên PROD (không còn vai)». Thêm «D-77: không còn chốt phiên PROD; quyền nằm ở token của nguồn» |
| `cau/server.py:119` | `refuse = self._foreign_plan(d) or confirm.refusal(self.path, d, plan_env)` (bỏ vế `prod_session.refuse_write(...)`) |

Giữ nguyên:
- `:59-62` (`_plan_env`), vì `confirm.refusal` và `needs_code` vẫn dùng;
- `:125-129` (mã);
- `routes.PLAN_ENV` và `routes.PLANS`.

**Test đơn vị** (`tests/xac_nhan.py`, đã có trong `tests/LOI`). Thêm khối tag `AC-362`:
- `:53`: thêm vào `Plans.get` kế hoạch `"m3": {"env": "PROD"}`.
- Chèn trước `:123` (dòng `# ngoài yêu cầu…`) một khối có chú thích «AC-362: gỡ khối ép cùng AC-390-lõi, trước AC-367»:
  - Ép chốt cũ luôn từ chối: `from cau import prod_session as _ps`, rồi gán `_ps.refuse_write = _ps.refusal = _ps.gate = lambda *a, **k: {"loi": "x", "can_phien_prod": True}`.
  - Các ca:
    1. `/sm/luu {"env":"prod","thay":{},"xac_nhan":"PROD"}` → `ok`, không có `can_phien_prod`, hàm của màn được gọi.
    2. `/sm/luu` env prod gõ «PRD» → `can_go_env == "PROD"`, hàm của màn không chạy.
    3. `/chay {"ma":"m3","xac_nhan":"PRD","ma_xn":MA}` → `can_go_env == "PROD"`, không chạy.
    4. `/chay m3` gõ «PROD», mã sai → `can_ma` và `giu`, không chạy.
    5. `/chay m3` gõ «PROD», mã đúng → chạy, không có `can_phien_prod`.
    6. `/argo/sync` có kế hoạch PROD: không chạy ca này. Trong `xac_nhan.py`, `PLAN_ENV` chỉ được giả cho `/chay`.
  - Phần tĩnh: `ast` của `cau/server.py` không có `Name` hay `alias` mang tên module phiên. So sánh bằng tên lấy từ `_ps.__name__`, không viết chuỗi.
- Không đổi ca AC-264 nào. Không đụng `/api/gui` ở PROD, vì AC-366 sẽ đổi luật mã ở đó.

**e2e cho Authority chạy ở TEST.** AC-362 không có e2e riêng. Ở bước này, chốt `gate()` trong hàm của màn vẫn còn (`man/secret/cau/sm.py:317`, `midnight.py:233`…), nên ở mức cầu thật chưa phân biệt được. Bằng chứng là:
- (a) `tests/xac_nhan.py`;
- (b) AC-391 quét lại.

Thử tay ở TEST ngay sau commit này:
- ghi PROD ở Jenkins hay Secrets vẫn hỏi gõ «PROD» và mã;
- gõ sai thì bị từ chối;
- ghi env thấp không đổi.

**receipt_cmd đề xuất:** `python3 tools/bien_lai.py AC-362 tests/xac_nhan.py`
**scope:** `["cau/server.py", "tests/xac_nhan.py"]`
**Phụ thuộc:** không. Đi đầu đợt.
**Cỡ:** S.

**Lưu ý cho lead (chạm chủ khác):**
- `tests/prod_session.py:261` (setup, mồ côi) đọc chuỗi `prod_session.refuse_write(self.path, d, plan_env)` trong `server.py`, nên sẽ đỏ ngay sau commit này.
- `tests/prod_session.py` nằm trong `receipt_cmd` của **AC-266** (`.shield/units.toml:1949`).
- Cần một trong hai cách, cùng lúc với AC-362:
  - (a) lead đổi receipt AC-266 thành `python3 tests/bo_vai.py`;
  - (b) jig-svc-setup bỏ vế `server.py` ở `tests/prod_session.py:261`.
- Nếu không, `shield.py check` trước commit có thể đỏ ở AC-266.
- `tests/bo_vai.py:61` gọi thẳng hàm `refuse_write`, không đọc `server.py`, nên vẫn xanh tới AC-367.

---

## AC-363 — Bỏ route `/phien-prod*` và biến môi trường của bản fork (FR-232)

**Tệp:dòng sẽ đổi.** Một commit:

| Chỗ | Đổi |
|---|---|
| `cau/core.py:1` | docstring: bỏ «phiên PROD» khỏi danh sách |
| `cau/core.py:11` | bỏ `prod_session` khỏi `from cau import …` |
| `cau/core.py:58` | xoá dòng `("GET", "/phien-prod")` |
| `cau/core.py:80-82` | xoá ba dòng POST `dang-nhap`, `dang-xuat`, `ve-thap` |
| `cau/core.py:87-88` | xoá ba đường đó khỏi tuple `mac_post`. Dòng `:87` kết thúc ở `"/du-an/prod")},` |
| `build-app.sh:71` | xoá cặp `CAU_PHIEN_PROD_TEP=$F/phien-prod.json`, giữ nguyên phần còn lại của dòng |
| `tests/pham_vi.py:453` | bỏ `"/phien-prod/"` khỏi tuple `startswith`. Câu tên bỏ «phiên PROD» |
| `tests/pham_vi.py:457` | bỏ `"/phien-prod"` khỏi `MAC_GET` |
| `tests/pham_vi.py:615` | câu tên: «409 trước mọi chốt khác (gõ env, mã)». Điều kiện giữ nguyên |

Vì sao bỏ biến ở `build-app.sh:71` mà không mất gì:
- `prod_session.SETTINGS_FILE` mặc định là `config.CODE_FILE.parent / "phien-prod.json"`.
- Ở bản fork, `CAU_MA_TEP=$F/ma.json`, nên đường mặc định trùng đúng `$F/phien-prod.json`.
- Vậy giữa AC-363 và AC-367, bản fork vẫn đọc cùng tệp cũ. Bước di trú «ai đã tắt thì giữ tắt» (Q-G) của setup cũng vẫn tìm thấy tệp.
- Không cần thêm biến mới, vì cờ về env thấp chuyển sang `setup.json` (`CAU_SETUP_TEP` đã có ở `:71`).

**Test đơn vị** (`tests/pham_vi.py`, có trong `tests/LOI`):
- Sửa `:453` và `:457` như bảng trên. Hai phép AC-202 có sẵn thành falsifier của route:
  - còn GET `/phien-prod` thì `GET == PROJECT_GET | MAC_GET` đỏ;
  - còn POST `/phien-prod/*` thì `all(startswith…)` đỏ.
- Thêm một `check("AC-363", "khung không còn đường nào ngoài bảng xếp loại; không còn đường phiên PROD", <cùng hai điều kiện trên>)`, để `bien_lai.py` thấy mã.
- Không viết chuỗi `phien-prod` trong test mới, vì câu rg của AC-390 quét cả `tests/`.

**e2e cho Authority chạy ở TEST:**
- `tests/e2e_bo_phien_kho.sh` (mới, xem AC-390-lõi) có nhắc AC-363.
- Thử tay trên app TEST: `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:<cổng TEST>/phien-prod` ra `404`.
- Mở shell, Setup, Secrets: Console không có lỗi 404 tới đường này.
- Bản fork (`build-app.sh --fork`): `PlistBuddy -c 'Print :LSEnvironment' build/<tên>.app/Contents/Info.plist` không còn `CAU_PHIEN_PROD_TEP`.

**receipt_cmd đề xuất:** `python3 tools/bien_lai.py AC-363 tests/pham_vi.py && ! grep -rq 'phien-prod' cau/ ui/ shell.html build-app.sh man/*/trang/`
**scope:** `["cau/core.py", "build-app.sh", "tests/pham_vi.py"]`
**Phụ thuộc:**
- Phải xong trước, để không còn ai gọi route:
  - AC-368 (vo: `shell.html:283`, `:683`, `:1042`; `ui/chung.js:189-228`);
  - AC-382 (secret: `man/secret/trang/sm.js:370`);
  - AC-365 (setup: khối Production);
  - AC-390-lõi (xoá `tests/e2e_yc_wk.sh`, viết lại `tests/e2e_prod_kho.py`);
  - phần AC-390 của secret (`tests/e2e_prod_wk.js:18`, `:59`).
- Phải đi **trước AC-367**.

**Cỡ:** S.

**Lưu ý cho lead:**
- `tests/prod_session.py:257` (setup) khẳng định có route, nên đỏ từ AC-363 tới khi AC-367 xoá tệp. Nên để AC-363 và AC-367 đi liền nhau, hoặc dùng cách (a)/(b) đã nêu ở AC-362.
- Có route mới thuộc `mac_get` (`/setup/prod` ở AC-364, `/setup/nghi` ở AC-367) thì **cùng commit** phải thêm vào `MAC_GET` ở `tests/pham_vi.py:457`, nếu không `pham_vi` đỏ.
- Route `project_get` (`/jenkins/quyen`, `/argo/quyen`) và POST `/setup/prod/kiem` (khớp tiền tố `/setup/`) thì không cần thêm.
- Lõi đồng ý để chủ thêm route tự sửa dòng `:457` trong commit của mình.

---

## AC-390 (phần lõi) — Test của phiên PROD trong §5 (FR-241)

**Tệp:dòng sẽ đổi:**

| Tệp | Việc |
|---|---|
| `tests/e2e_yc_wk.sh` | **Xoá.** Cả tệp kiểm khối Security › Production, hộp Sign in to PROD và chốt `can_phien_prod` của cầu (`:21`, `:27-57`). Cả ba đều bị bỏ (AC-362, AC-365, AC-367). Tệp không nhắc mã AC nào, nên không đơn vị nào mất bằng chứng e2e. e2e WebKit của hộp PROD access là việc của AC-365 (setup) |
| `tests/wk_yc_gia.js` | **Xoá** cùng commit, vì chỉ `e2e_yc_wk.sh:48` dùng. Nếu e2e của AC-365 cần thêm env PROD vào `/setup/m`, setup chép khuôn này sang tệp của mình |
| `tests/e2e_prod_cau.sh:1-2`, `:13` | sửa chú thích: aws giả để phép kiểm AWS PROD (`nguon/aws/sso.py` `sts`, AC-355; `nguon/aws/prod.py`, AC-382) ra `san_sang`. Bỏ chữ «Sign in to PROD…» và tên module phiên |
| `tests/e2e_prod_cau.sh:8` | output `sts get-caller-identity` thêm `"Account": "111111111111"` và `"UserId"`, theo khuôn `{rc, arn, account, luc}` của AC-355 |
| `tests/e2e_prod_cau.sh:14` | `prod_va` giữ: `nguon/aws/sso.py:85` gọi `cai_dat.aws_cli()`. Vá vào `cau/server.py` của **bản chép** thì không làm lệch mã thật |
| `tests/e2e_prod_kho.py:2` | docstring: thêm chế độ không tham số (xem dưới) |
| `tests/e2e_prod_kho.py:27-35` | thay đoạn «chưa đăng nhập PROD bị chặn» và đăng nhập phiên bằng hai ca:<br>(1) `/sm/lap` env prod không cần phiên nào: có `ma`, không có `can_phien_prod`;<br>(2) `GET /setup/prod`: dòng `nguon=="aws"` có `trang_thai=="san_sang"` và `danh_tinh` chứa `assumed-role`. Nếu AC-364 đặt tên route hay khuôn khác thì theo AC-364 |
| `tests/e2e_prod_kho.py:38` | Fetch gõ «PROD» + mã. Thêm ca gõ sai «PRD» → `can_go_env`, không ghi tệp |
| `tests/e2e_prod_kho.py:44-47` | xoá: `/vai` đã bỏ từ FR-173, đoạn này đang chết |
| `tests/e2e_prod_kho.py` (cuối) | `if len(sys.argv) < 2`: tự chạy `KHO=1 /bin/bash tests/e2e_prod_wk.sh` (CONG mặc định 8475) rồi thoát theo mã của nó. Có chế độ này thì tệp nằm được trong `tests/LOI` mà `chay_test.py` chạy thật, không «xanh mà không thử» (D-20) |
| `tests/e2e_bo_phien_kho.sh` | **Mới**, vỏ cho `mac.py e2e`. Đầu tệp nhắc `AC-363`, `AC-390`, rồi `KHO=1 exec /bin/bash "$D/tests/e2e_prod_wk.sh"`. Cần vì `sj_dau.e2e_cua` chỉ lấy `tests/e2e_*` có nhắc mã, và chỉ chạy được `.sh` |
| `tests/LOI` | thêm ba dòng: `tests/e2e_prod_cau.sh`, `tests/e2e_prod_kho.py`, `tests/e2e_bo_phien_kho.sh`. `chay_test.run` chỉ chạy `.py` và `.test.cjs`, nên hai tệp `.sh` chỉ để khai chủ |
| `tests/xac_nhan.py` | gỡ khối ép module phiên của AC-362 (chỉ khối ép; các ca hành vi giữ). Phải gỡ trước AC-367, kẻo câu rg của AC-367 thấy chữ trong tệp và `import` hỏng |
| `tests/pham_vi.py` | phần `:453`, `:457`, `:615` làm trong AC-363 |

Trong các tệp còn giữ, không viết các chuỗi `can_phien_prod`, tên module phiên, `phien-prod`, `PROD_WRITE` hay `Sign in to PROD`, kể cả trong chú thích, vì câu rg của AC-390 quét cả `tests/`.

**Test đơn vị:** `python3 tests/e2e_prod_kho.py` (không tham số: chạy khô, có cầu thật trên cổng 8475, AWS và boto giả); `python3 tests/xac_nhan.py`; `python3 tests/ranh_gioi.py` (danh sách test).

**e2e cho Authority chạy ở TEST:**
- `python3 .sas-jig/shield/mac.py e2e tests/e2e_bo_phien_kho.sh`;
- `/bin/bash tests/e2e_prod_wk.sh` WebKit thật (của secret; dùng `e2e_prod_cau.sh` của lõi).

**receipt_cmd đề xuất** (cho đơn vị con của AC-390 do lõi giữ, hoặc gộp vào receipt chung của AC-390):

```
python3 tests/e2e_prod_kho.py && python3 tests/ranh_gioi.py && ! grep -rqE 'can_phien_prod|prod_session|phien-prod|PROD_WRITE|Sign in to PROD' tests/e2e_prod_cau.sh tests/e2e_prod_kho.py tests/e2e_bo_phien_kho.sh tests/pham_vi.py tests/xac_nhan.py && test ! -e tests/e2e_yc_wk.sh && test ! -e tests/wk_yc_gia.js
```

**scope:** `["tests/e2e_prod_cau.sh", "tests/e2e_prod_kho.py", "tests/e2e_bo_phien_kho.sh", "tests/e2e_yc_wk.sh", "tests/wk_yc_gia.js", "tests/pham_vi.py", "tests/xac_nhan.py", "tests/LOI"]`

**Phụ thuộc:**
- AC-364 (`/setup/prod`);
- AC-382 (`nguon/aws/prod.py`), và qua nó AC-355 (`sts`);
- AC-386 (bỏ gate ở `midnight.py:233`, nếu không `/sm/lap` PROD vẫn bị chặn).

Phải xong trước AC-363 và AC-367.

**Cỡ:** S–M.

**Cần chủ khác:**
- jig-svc-setup:
  - sửa `man/setup/README.md:15` (nhắc `e2e_yc_wk`);
  - sửa chú thích `man/setup/tests/setup_midnight.test.cjs:482`, trong AC-365 hay phần AC-390 của setup.
- jig-svc-secret: `tests/e2e_prod_wk.sh:2-3`, `:31` và `tests/e2e_prod_wk.js` theo hành vi mới. `e2e_prod_kho.py` của lõi là nửa chạy khô của kịch bản đó.

---

## AC-391 — Quét lại bằng chứng e2e toàn app (FR-241)

**Việc.** Làm sau commit mã cuối của đợt (sau AC-367), trước khi phát hành. Không sửa mã. Mọi lệnh dưới đây để Authority chạy ở phiên TEST.

1. **Đóng băng.** Không ai commit trong lúc quét. `deploy.sh`, `phat-hanh.sh` và `mac.py e2e` cùng rsync vào `~/cfm-devops-console` trên Mac, nên chạy song song sẽ giẫm nhau.
2. **Dọn `units.toml`** (lead, trước khi quét):
   - Bỏ `cau/prod_session.py` khỏi scope của AC-265 (`:1937`), AC-292 (`:2234`) và AC-312 (`:2454`).
   - Receipt của AC-266 (`:1949`) bỏ `tests/prod_session.py`.
   - Khai unit cho AC-362..AC-392 kèm receipt và scope (của lõi: như trên).
3. **Xem đơn vị lệch:** `python3 .sas-jig/sword/sj_dau.py phat-hanh --khong-chay --tu <mốc>`.
   - Lệnh `git log --grep 'phát hành Jig'` trên nhánh này **không ra commit mốc**, nên phải chỉ `--tu` (Authority chọn: commit phát hành gần nhất của jig-app, hoặc `main` trước đợt).
   - Có `--khong-chay` thì không chạy lại mọi receipt.
4. **Chạy lại e2e, lần lượt từng cái:**
   - Gom các kịch bản `tests/e2e_*.sh` có nhắc mã của đơn vị báo lệch (đúng cách `sj_dau.e2e_cua` dò).
   - Chạy từng kịch bản: `python3 .sas-jig/shield/mac.py e2e tests/<tên>.sh`.
   - Kịch bản `.cjs` thì `mac.py` không chạy được. Đơn vị nào chỉ có `.cjs` thì ghi rõ và để lead quyết.
5. **Kiểm lại:** chạy lại lệnh ở bước 3. Không còn dòng e2e nào báo «mã đã đổi», «chưa chạy» hay «exit ≠ 0».
6. **Commit** biên bản `.shield/sas-jig/bien-ban/*-e2e-*.json` mới, message mang `AC-391`, dùng `-m` (hook không đọc được `-F -`).

**Test đơn vị:** không có (AC chỉ là quét).

**receipt_cmd đề xuất:** `python3 .sas-jig/sword/sj_dau.py phat-hanh --khong-chay --tu <mốc>`. Lead điền mốc khi khai unit.
**scope:** `[".shield/sas-jig/bien-ban/**"]`
**Phụ thuộc:** mọi AC mã của PRD (362–390, 392), cùng AC-355..360 nếu phát hành chung.
**Cỡ:** M. Không có mã, nhưng chạy dài: mỗi e2e WebKit vài phút, và chỉ chạy tuần tự được.

---

## Authority thử ở TEST (lõi)

- Sau AC-362: ghi PROD (Jenkins Trigger, Secrets Save) vẫn đòi gõ «PROD» và mã; gõ sai bị từ chối; env thấp không đổi.
- Sau AC-363: `GET /phien-prod` → 404. Shell, Setup, Secrets không gọi đường này (Web Inspector › Network). Bản fork không còn `CAU_PHIEN_PROD_TEP`.
- AC-390-lõi: `python3 tests/e2e_prod_kho.py` xanh trên Mac. `mac.py e2e tests/e2e_bo_phien_kho.sh` exit 0.
- AC-391: `sj_dau.py phat-hanh --khong-chay --tu <mốc>` không báo đơn vị nào lệch e2e.

## Câu hỏi cho lead

1. Chọn cách (a) hay (b) cho `tests/prod_session.py` (receipt AC-266) trong khoảng từ AC-362 tới AC-367.
2. Cách «không tham số thì tự chạy khô» của `tests/e2e_prod_kho.py`, để giữ được tệp trong `tests/LOI`, có ổn không? Cách khác là chuyển `e2e_prod_kho.py` và `e2e_prod_cau.sh` cho jig-svc-secret, vì cả hai chỉ phục vụ `e2e_prod_wk.sh` của Secrets.
3. Setup di trú cờ cũ từ tệp `phien-prod.json` (Q-G «ai đã tắt thì giữ tắt") thì `man/setup/cau/*` sẽ có chuỗi `phien-prod`, và câu rg của AC-390 (quét `man/`) báo nhầm. Cần một trong hai: đổi câu rg thành `phien-prod[/'"]`, hoặc setup dựng tên tệp không chứa nguyên chuỗi.

## Stack

Không đổi stack. Chỉ dùng Python thư viện chuẩn, bash, curl và các công cụ có sẵn (`mac.py`, `sj_dau.py`, `bien_lai.py`).
