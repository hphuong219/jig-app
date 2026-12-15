# PLAN — jig-svc-setup (Setup) — PRD tăng tốc Nhóm 2 — 2026-12-10

PRD: `../prd.md` (Q1 chốt đủ, D-111: chỉ đệm cờ có/không và exp, TTL 20 s, không đệm lỗi). XÉT trước: `../xet/jig-svc-setup.md`.
Chỉ đọc mã, chưa sửa gì. Dòng dẫn theo mã Nhóm 1 (`origin/perf/tang-toc-2026-12-08`, 6c45270); `keychain.py`, `cai_dat.py`,
`argo_token.py` giống hệt trên nhánh bỏ phiên PROD (tới 3ffdc3c). `midnight.py` sẽ lệch dòng sau AC-365: phiên LÀM dò lại theo tên hàm.

AC của Setup: **AC-502** (phần `keychain.py`, `cai_dat.py`, `midnight.py`), **AC-503 bước 1** (`keychain._con`). AC-503 bước 2 (`security -i`) chỉ có cách đo ở §3, chưa làm.
Phần Argo của hai AC do jig-svc-argo lập; API Argo gọi chốt ở §0.

## Số đo trước (ĐO 2026-12-10 trên mã Nhóm 1, `security` giả có log, đủ 5 token)

| Đường | lần `security` | ms (.203) |
|---|---|---|
| `/setup/m` (`midnight.view`) lần 1 / lần 2 | 9 / 9 | 216 / 141 |
| `/ket-noi` (`connections.view(False)`) | 4 | 61 |
| `midnight.units()` | 6 | 96 |
| `cai_dat.status()` | 3 | 47 |
| tiến trình con chỉ `to_chuc.export_env()` | 4 | 101 |
| tiến trình con Argo nonprod (`export_env` + `status` + `scope`) | 6 | 136 |
| tiến trình con Argo prod | 6 | 136 |

Script đo hiện ở scratchpad; phiên LÀM chép vào repo thành `man/setup/tests/do_keychain.py` (D-110, xem AC-502 «Test»).

---

## §0. API của `keychain.py` cho chủ khác (CHỐT, Argo gọi đúng tên này)

```python
TTL = 20                                   # giây; hằng viết hoa, test được gán lại (keychain.TTL = 0.3)
def info(name: str) -> dict                # {"co": bool, "exp": float | None}; KHÔNG ném lỗi, KHÔNG trả value
def has(name: str) -> bool                 # = info(name)["co"] (giữ chữ ký cũ)
def forget(name: str | None = None) -> None  # None: xoá cả đệm
def get(name: str) -> str                  # giữ chữ ký cũ; luôn đọc `security` (trừ tiến trình con, AC-503), đọc xong cập nhật đệm cờ/exp
```

- `exp`: giây epoch (float) lấy từ trường `exp` của payload JWT; value không phải JWT (GitLab PAT, Jenkins `user:token`) hoặc giải hỏng thì `None`.
- `info` gặp `KeychainError` (Deny, khoá, không có binary): trả `{"co": False, "exp": None}` và **không** ghi đệm. Lần sau đọc lại thật.
- `name` lạ: `info`/`forget(name)` ném `KeychainError("Unknown token name.")` như `get` (giữ `_check_name`).
- `put(name, …)` và `delete(name)` gọi `forget(name)` trước khi ghi. `put` đọc lại để xác minh bằng `security` thật (không qua `_con`), xong thì đệm có cờ mới.
- Kho thử `test_store()` (cầu thử cổng khác 8301, e2e ghi `keychain-thu.json` từ ngoài cầu): **không đệm**, đọc tệp mỗi lần như cũ. Đọc tệp rẻ, và e2e không phải chờ TTL (bỏ rủi ro e2e ở XÉT §1).
- Hợp đồng cho Argo:
  - `argo_token.status(which)`: nonprod dùng `keychain.info("ARGO_NONPROD_TOKEN")`; `co` False và `FILE` còn thì đọc tệp cũ như hiện nay. prod: biến `ARGO_PROD_TOKEN` trước (giải exp từ biến), không có thì `info("ARGO_PROD_TOKEN")`. `co` = có value **và** có exp (giữ nghĩa cũ: token không giải được exp là `co: False`).
  - `nguon/argo/login.py:78` (`trang == "xong"`) và `:99` gọi `keychain.forget("ARGO_NONPROD_TOKEN")` là thừa nhưng vô hại: Setup đã xoá đệm trong `cai_dat.migrate_argo_file` (`login.py:96` luôn gọi khi rc=0). Argo giữ hay bỏ tuỳ ý.
  - AC-503 phần Argo: **không phải sửa mã** — sau `export_env`, `keychain.get` trong tiến trình con đã trả từ `_con` (§2). Argo chỉ thêm test đếm.

---

## §1. AC-502 — đệm cờ có/không và exp (FR-271) — cỡ M

### Tệp:dòng
- **`keychain.py`**
  - Sau `:32` thêm `TTL = 20`; module: `_co: dict = {}` (tên → `(co, exp, luc)`), `_lock = threading.Lock()`; `import threading`, `import base64`.
  - Hàm mới `_exp(v) -> float | None` (giải JWT, không giữ value), `_nho(name, v)` ghi `(bool(v), _exp(v), time.monotonic())` dưới `_lock`.
  - `get` (`:107-118`): sau khi đọc `security` thành công (kể cả rc 44 → `""`), gọi `_nho`. `KeychainError` thì không ghi. Nhánh `test_store` không ghi đệm.
  - `has` (`:121-126`): thành `return info(name)["co"]`.
  - Thêm `info`, `forget` theo §0. `info` trong TTL thì đọc `_co`, quá TTL hay chưa có thì `get` (cập nhật đệm), `KeychainError` thì trả co False không ghi.
  - `put` (`:129-146`): `forget(name)` đầu hàm; dòng `:145` đọc lại vẫn bằng `get` (đệm cập nhật cờ mới).
  - `delete` (`:149-160`): `forget(name)` cả trước lẫn sau `_run` (sau để lượt đọc chen giữa không giữ cờ cũ).
  - Docstring đầu tệp thêm một đoạn D-111: đệm ở cầu chỉ cờ và exp.
- **`cai_dat.py`**
  - `:70-72` `has_token`: không đổi chữ (đã qua `keychain.has`, có đệm).
  - `:159-167` `migrate_argo_file`: dòng đầu gọi `keychain.forget("ARGO_NONPROD_TOKEN")` **vô điều kiện** (argo_sso.py:96 ghi Keychain ở tiến trình con, đệm cầu không biết).
- **`man/setup/cau/midnight.py`** (sau AC-365; dòng theo Nhóm 1)
  - `:128-150`: `_argo_left(t)` và `_expired(t)` tách lõi theo exp: `_left_exp(exp) -> int`, `_ago_exp(exp) -> str`; hàm cũ giữ tên, giải exp rồi gọi lõi (test `setup_cau.py:103-106` gọi `_expired(jwt)` vẫn xanh).
  - `units()`:
    - `:172-179` Argo np: `i = keychain.info("ARGO_NONPROD_TOKEN")`; `i["co"]` False và `argo_token.FILE.is_file()` thì lui về `argo_token.status("nonprod")` (đường tệp cũ, hiếm). `gone` (`:175`) lấy từ `_ago_exp(i["exp"])`, **bỏ** `argo_token.read_token`. Không phụ thuộc phần Argo của AC-502.
    - `:184-194` Argo prod: thay `keychain.get("ARGO_PROD_TOKEN")` + `_argo_left(t)` + `_expired(t)` bằng `info` + `_left_exp`/`_ago_exp`. Sau AC-365 chỉ còn lấy `exp`; `ok/err/who` lấy từ `prod_access`.
  - `check_all` (`:267-283`): `if not stale_only: keychain.forget()` ở dòng đầu (Check everything đọc lại thật, FR-209).
  - `view` (`:714`): `cai_dat.status().get("chuyen")` thay bằng `jig_cfg.move_line()` (chính là nguồn của khoá `chuyen`, `cai_dat.py:412`); `import jig_cfg`. Nhờ đệm nó cũng đã rẻ, nhưng bỏ để không đọc lại `~/.aws/config`, `aws`, `brew`.
  - `_check_argo` (`:223-244`) **giữ** `read_token`/`get`: cần value để gọi userinfo; chỉ chạy khi bấm Check hoặc check_all.
- **`tests/keychain.py:113`** (test của đơn vị, `tests/**` không chủ): sau `KC.unlink()` thêm `keychain.forget()` — test xoá DB giả từ ngoài, nếu không thì `migrate_tokens` thấy cờ cũ.

### Test (receipt, mọi tệp chứa chuỗi `AC-502`)
- **Mới `man/setup/tests/keychain_dem.py`** (thêm vào `man/setup/tests/TESTS`), dựng như `setup_cho.py` (`security` giả + `FAKE_SECURITY_LOG`, `prod_access` không đăng ký nguồn):
  1. `/setup/m` lạnh (`ROUTES[("GET","/setup/m")]` hoặc `midnight.view()`) ≤ 5 lần `security`; trước 9.
  2. `/setup/m` lần 2 trong TTL = 0.
  3. `connections.view(False)` ngay sau: chỉ đo và in, không assert. Ca «/ket-noi ấm = 0» thuộc test của phần Argo (`argo_row` đi qua `argo_token.status`), để receipt Setup không đỏ khi Argo chưa làm.
  4. `keychain.delete("GITLAB_PAT")` (đường Forget) rồi `/setup/m`: `gitlab.token` False ngay. `setup.setup_token` (Test and save) rồi `/setup/m`: True ngay.
  5. argo_sso giả: tiến trình con chạy `keychain.put("ARGO_NONPROD_TOKEN", jwt_mới)` qua `security` giả (ngoài đệm cầu), rồi `cai_dat.migrate_argo_file()`; `/setup/m` thấy `argo.np.token` True và `exp` mới ngay.
  6. `FAKE_SECURITY_DENY=all`, gọi `/setup/m`, bỏ cờ, gọi lại: lần sau thấy token (lỗi không bị đệm).
  7. `check_all()` đếm > 0 lần đọc ngay sau một `/setup/m` ấm (Check xoá đệm).
  8. Xoá mục bằng `security` giả từ ngoài, `keychain.TTL = 0.3`, chờ 0.4 s: `/setup/m` báo `token: False`.
  9. D-111: duyệt `keychain._co` (repr, mọi phần tử lồng) không có chuỗi nào trùng một trong 5 token đã ghi; kiểu giá trị chỉ `bool`, `float`, `None`.
  10. Kho thử (`CAU_PORT` khác 8301, không `JIG_SECURITY_BIN`): ghi `keychain-thu.json` từ ngoài, `has` thấy ngay (không đệm ở kho thử).
- **Mới `man/setup/tests/do_keychain.py`** (D-110, script đo, không assert): in bảng ở «Số đo trước» cho cây hiện tại; chép từ script XÉT. Chạy `python3 man/setup/tests/do_keychain.py`. Phiên LÀM ghi cặp trước/sau vào `../do.md` (AC-517).
- Mở rộng: `tests/keychain.py` (dòng `forget` ở trên), không thêm ca.
- Lệnh receipt: `python3 man/setup/tests/keychain_dem.py`.
- Vòng sửa: `keychain_dem.py`, `tests/keychain.py`, `man/setup/tests/setup_cau.py`, `man/setup/tests/setup_cho.py`, `tests/cai_dat.py`, `tests/pham_vi.py`. Trước commit: `shield.py check` (chạy nền, có thể > 5 phút) — bắt test khác dùng `security` giả mà sửa DB từ ngoài (đã quét: chỉ `tests/keychain.py:113`; còn ~35 tệp dùng `security` giả nhưng chỉ ghi qua API hoặc trước lần đọc đầu).

### e2e
Không viết e2e mới. Kho thử không đệm nên `tests/e2e_chuyen_wk.sh:52`, `tests/e2e_cai_dat.sh:36` không đổi. Thử tay trên Mac (phiên khác): mở Setup hai lần, `log stream --predicate 'process == "security"'` đếm.

### Phụ thuộc, thứ tự
- Sau **AC-365** (PRD bỏ phiên PROD: `units`, `view`, `check`). Phần `keychain.py` + `cai_dat.py` độc lập, có thể vào trước làm commit riêng cùng mã AC-502 nếu AC-365 trễ.
- Trước **AC-503** (cùng `keychain.py`). Trước phần Argo của AC-502 (Argo dùng `info`).
- Không đụng AC-456 (`waiting()` không đọc Keychain).

### Scope đơn vị (`.shield/units.toml`)
```toml
[[unit]]
id = "AC-502"
type = "AC"
chu = "jig-svc-setup"
fr = ["FR-271"]
title = "Keychain đệm cờ có/không và exp ở cầu (TTL 20 s, không value, không đệm lỗi)"
scope = ["keychain.py", "cai_dat.py", "man/setup/cau/midnight.py", "man/setup/tests/", "tests/keychain.py"]
receipt_cmd = "python3 man/setup/tests/keychain_dem.py"
falsifier = "/setup/m lạnh > 5 hoặc ấm > 0 lần security; sau Forget, Test and save, đăng nhập Argo mà /setup/m chưa thấy trạng thái mới; lỗi Keychain bị đệm; Check everything không đọc lại; đệm chứa value"
```
Phần Argo: đơn vị riêng do Argo khai (đề xuất `AC-502a`, scope `argo_token.py`, `nguon/argo/login.py`, test Argo; falsifier `/ket-noi` ấm > 0).

### `pham-vi.md` (lead sửa, `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` §3)
```
| `keychain._co`, `keychain._lock` (AC-502) | cả Mac | cờ có/không và exp theo tên token, TTL 20 s; không value (D-111); put/delete/forget xoá | `man/setup/tests/keychain_dem.py` |
```
Không có luồng hay tiến trình con mới (§1, §2 không đổi).

### Stack: không đổi (stdlib `threading`, `base64`, `time`).

---

## §2. AC-503 bước 1 — `keychain._con`: tiến trình con không đọc Keychain lần hai (FR-271) — cỡ S

### Tệp:dòng
- **`keychain.py`**
  - Module: `_con: dict = {}` (tên → value, **chỉ** trong tiến trình con) và cờ `_con_bat = False` (bật trong `export_env`, sửa qua `global` nên quét AC-201 bắt; khai cả hai ở pham-vi).
  - `export_env` (`:163-177`): đặt `_con_bat = True` (global) trước vòng; mỗi tên đọc được (kể cả `""`) ghi `_con[name]`. Tên bỏ qua vì biến đặt sẵn hay `NO_EXPORT` thì không ghi.
  - `get` (`:107`): sau `_check_name`, nếu `_con_bat` và `name in _con` thì trả `_con[name]` (không gọi `security`); nếu `_con_bat` mà chưa có thì đọc thật rồi ghi `_con[name]`. Nhờ vậy `ARGO_PROD_TOKEN` (NO_EXPORT, D-18) vẫn chỉ vào bộ nhớ của tiến trình Argo prod khi nó tự đọc, không vào `os.environ`.
  - `put`/`delete`: `_con.pop(name, None)`; đọc lại xác minh của `put` gọi thẳng `_doc(name)` (hàm đọc `security` tách từ `get`), không qua `_con`.
  - Cầu không bao giờ gọi `export_env` (`to_chuc.py:295-296`, D-111, FR-100) nên `_con_bat` False và `_con` rỗng trong cầu.
- Không sửa `to_chuc.py`, không sửa chủ khác. `argo_token.read_token`/`status`/`scope` tự hưởng.

### Kết quả mong đợi
- Tiến trình con `export_env`: 4 → 4 (mỗi tên một lần, không đổi).
- Argo nonprod: 6 → **4**. Argo prod: 6 → **5** (4 tên export + `ARGO_PROD_TOKEN` một lần).
- **Lệch chữ PRD:** falsifier «Argo > 4 lần (bước 1)» đúng cho nonprod; prod là 5 ở bước 1 (≤ 2 chỉ ở bước 2). Đề nghị lead viết lại: «mỗi tên token > 1 lần trong một tiến trình con; Argo nonprod > 4; Argo prod > 5».

### Test (receipt, chứa chuỗi `AC-503`)
- **Mới `man/setup/tests/keychain_con.py`** (thêm vào `TESTS`):
  1. Tiến trình con `import to_chuc,argo_token as A; to_chuc.export_env(); A.status("nonprod"); A.scope("nonprod")`: ≤ 4 lần, không tên nào > 1 (đếm theo `-a` trong `FAKE_SECURITY_LOG`). Prod: ≤ 5, mỗi tên ≤ 1.
  2. `ARGO_PROD_TOKEN` không có trong `os.environ` của tiến trình con sau `export_env` (giữ D-18, như `tests/keychain.py:90`).
  3. Trong cầu: sau `midnight.view()`, `check_all()`, `save_token` → `keychain._con == {}` và `keychain._con_bat is False`. Tĩnh: không tệp nào dưới `cau/`, `man/*/cau/`, `nguon/` gọi `export_env` ngoài khối `__main__`.
  4. 16 tổ hợp có/không của 4 tên export: môi trường tiến trình con sau `export_env` khớp đúng DB (không lọt value sang tên khác, tên vắng thì không có biến), và `get` sau đó trả đúng value hoặc `""`.
  5. Tiến trình con: `export_env()`, rồi `put(name, mới)` → `get(name) == mới` (không trả value cũ từ `_con`); `delete` → `""`.
  6. Biến đặt sẵn thắng (M-ST16 `connections.setup_check`): `JENKINS_PROD_TOKEN=DAT-SAN` trước `export_env` vẫn giữ.
- Lệnh receipt: `python3 man/setup/tests/keychain_con.py`. Vòng sửa thêm `tests/keychain.py`, `tests/to_chuc.py`.
- Đo: `do_keychain.py` (cùng script AC-502) in dòng tiến trình con.

### e2e: không.

### Phụ thuộc, thứ tự: sau AC-502 (cùng `keychain.py`). Không vướng AC-379 (Argo PROD kiểm trong cầu, không qua `export_env`).

### Scope đơn vị
```toml
[[unit]]
id = "AC-503"
type = "AC"
chu = "jig-svc-setup"
fr = ["FR-271"]
title = "Tiến trình con đọc mỗi token Keychain tối đa một lần (keychain._con)"
scope = ["keychain.py", "man/setup/tests/"]
receipt_cmd = "python3 man/setup/tests/keychain_con.py"
falsifier = "một tiến trình con đọc một tên token > 1 lần (Argo nonprod > 4, prod > 5); ARGO_PROD_TOKEN vào os.environ tiến trình con; _con khác rỗng trong cầu; một trong 16 tổ hợp có/không cho biến khác bản cũ"
```

### `pham-vi.md` §3
```
| `keychain._con`, `keychain._con_bat` (AC-503) | một tiến trình con | value token đã đọc, chỉ sau `export_env` trong tiến trình con; cầu không gọi `export_env` nên rỗng (FR-100) | `man/setup/tests/keychain_con.py` |
```

### Stack: không đổi.

---

## §3. AC-503 bước 2 — `security -i` gom một lần: CHỈ cách đo trên Mac (chưa làm)

Đo bằng keychain tạm, không chạm Keychain thật (trong thư mục thử riêng `~/jig-check/do-security-i/`):
1. `security create-keychain -p x k.keychain-db`; `security unlock-keychain -p x k.keychain-db`; thêm 2 trong 4 tên bằng `add-generic-password -s vn.classforme.jig -a <tên> -w <giả> k.keychain-db`.
2. Chạy `printf 'find-generic-password -s vn.classforme.jig -a GITLAB_PAT -w k.keychain-db\nfind-generic-password … JENKINS_NONPROD_TOKEN …\n…' | security -i > out 2> err; echo rc=$?` với stdin là ống (không tty). Ghi lại:
   - stdout có dấu nhắc `security> ` không, ở đâu;
   - dòng của mục thiếu: chỉ stderr hay có gì ở stdout (ô trống?), để biết ghép dòng ↔ tên được không;
   - mã thoát khi có mục thiếu (`keychain.py:5` ghi là không chắc).
3. Lặp với `-g` thay `-w` (tên ở `"acct"<blob>=` stdout, `password:` stderr) để xem có ghép theo tên được không khi hai luồng tách nhau.
4. Chạy đủ 16 tổ hợp có/không bằng một script nhỏ; tiêu chí làm: cả 16 ghép đúng tên ↔ value. Không đạt thì dừng bước 2 (Q1-2: không làm `export_env(names=…)`).
5. `security delete-keychain k.keychain-db` dọn.

Nếu đạt: `keychain.export_env` một lần `_run(["-i"], stdin=…)`, `tests/fake_security.py` (không chủ, lead giao) học `find-generic-password` trong `-i` theo đúng định dạng đo được. Kết quả: con nonprod 1 lần, prod 2 lần. Cỡ M, plan riêng sau khi có số đo.

---

## Tóm tắt cho lead
| AC | Tệp chính | Test | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-502 (Setup) | `keychain.py`, `cai_dat.py:159`, `midnight.py` units/check_all/view | `man/setup/tests/keychain_dem.py` (+ `do_keychain.py` đo) | sau AC-365; trước AC-503, AC-502 phần Argo | M |
| AC-503 b1 | `keychain.py` (`_con`) | `man/setup/tests/keychain_con.py` | sau AC-502 | S |
| AC-503 b2 | — | đo trên Mac §3 | sau b1, chờ số đo | (M) |

- `pham-vi.md` §3: hai dòng ở §1 và §2.
- Lead sửa chữ PRD: falsifier AC-503 bước 1 cho Argo prod là ≤ 5 (không phải ≤ 4); AC-503 phần Argo không cần sửa mã Argo (chỉ test).
- Không đổi stack, không chạm lõi.
