# PLAN: jig-svc-setup (Setup, Keychain, bản xuất), PRD giảm gọi v3.2, 2026-12-17

PRD: `../prd.md` v3.2 (dbd6f7c). Q1 duyệt theo đề xuất (§9.1): Q1-2 = (c) cộng AC-715; Q1-3 chấp nhận B-9 mở rộng; Q1-4 (a), AC-709 để ngoài, nên **không** chạm `man/setup/cau/setup.py:62`, `midnight.py:469`.
Nguồn: `ky-thuat-q1.md` (Q1-2, Q1-3), `review-ky-thuat.md` (Q1-2a/b/e, Q1-3a..e), `xet-v3/jig-svc-setup.md` (mục NHỎ áp ở dưới), plan cũ `../../prd-jig-tang-toc-2026-12-10/plan/jig-svc-setup.md`.
Chỉ đọc mã. Số dòng theo release/2.4.4 ở dbd6f7c. Mã của các tệp này không đổi từ 02c6c6e.

AC của Setup: **AC-715** (làm trước, chặn Secrets AC-703), **AC-502** (phần Setup), **AC-503 bước 1** (phần `keychain.py`). Tệp mồ côi nhận: `tests/keychain.py`, `tests/fake_security.py`.
Phần Argo của 502/503 thuộc jig-svc-argo, theo API ở §0.

Thứ tự đề xuất: AC-715 → AC-502 (cùng đợt AC-714 của SSH) → AC-503 b1. Không AC nào chạm lõi, không đổi stack (stdlib `threading`, `time`, `base64`).

---

## §0. API `keychain.py` cho chủ khác (chốt, Argo và SSH dựa vào)

```python
TTL = 20                                        # giây, test gán lại được
_now = time.time                                # đồng hồ tường, chốt ngay (NHỎ-6); test gán lại
def info(name: str, fresh: bool = False) -> dict    # {"co": bool, "exp": float | None}; không ném KeychainError, không trả value
def forget(name: str | None = None) -> None     # None: bỏ cả đệm; tăng thế hệ của tên (hoặc mọi tên)
def has(name: str, fresh: bool = False) -> bool # = info(name, fresh)["co"], chữ ký cũ vẫn chạy
def get(name: str) -> str                       # như cũ: luôn đọc `security` (trừ tiến trình con sau export_env, AC-503); đọc xong cập nhật đệm cờ/exp
```
- `exp`: số giây epoch từ trường `exp` của JWT. Value không phải JWT (PAT GitLab, `user:token` Jenkins) hay giải hỏng thì `None`, `co` vẫn True (E-K7).
- `name` lạ: `info`, `forget(name)` ném `KeychainError("Unknown token name.")` như `get`.
- Kho thử (`test_store()`, `keychain.py:39-44`): không đệm, đọc tệp mỗi lần (E-K8).
- Argo (`argo_token.status`): `co` của Argo = `info()["co"] and info()["exp"] is not None` (giữ nghĩa cũ). Việc này của Argo.
- SSH (AC-714): module `keychain` có `info` và `forget` từ commit AC-502.

---

## §1. AC-715 (S): xuất DevOps một khoá cho mọi đường. **Làm trước AC-703 của Secrets.**

### Tệp:dòng
- **`cau/export.py`**
  - `:5-12`: thêm `import threading`. Biến module: `_dk = threading.Condition()`, `_dang = False`, `_them = False`, `_luot = 0` (số lượt đã xong), `_kq: dict = {}` (lượt → `""`/`"loi"`, chỉ giữ 4 lượt cuối).
  - `:21-29` `run_export()`: **giữ chữ ký `run_export() -> str`**. Secrets (AC-703) và hai test vá theo tên (`tests/cai_dat.py:1222-1224`, `man/secret/tests/sm_repo_dung.py:106-113`) không phải đổi.
    - Tách thân cũ thành `_mot_luot() -> str` (giữ nguyên kiểm `bat`/`has_receiver` và `subprocess.run`, `:23-29`).
    - `run_export()`: dưới `_dk`, nếu `_dang` thì `_them = True` và trả `""` ngay (đường nền của Secrets). Nếu rảnh thì `_dang = True` rồi gọi `_vong()`.
    - `_vong()`: lặp `r = _mot_luot()`. Mọi `Exception` thành `r = "loi"`, kèm `activity.log_event("XUAT", "loi", type(e).__name__)`, rồi đi tiếp: ném ở lượt 1 vẫn chạy lượt 2. Sau mỗi lượt, dưới `_dk`: `_luot += 1`, `_kq[_luot] = r`, `notify_all()`. Có `_them` thì xoá cờ, chạy tiếp. Không có thì `_dang = False` và thoát. Toàn vòng bọc `try/finally`: luôn `_dang = False` và `notify_all()` dưới `_dk`, kể cả `BaseException` (Q1-2b).
  - Hàm mới `_xuat_cho() -> str` cho Setup. Rảnh thì tự chạy `_vong()` và trả kết quả lượt của mình. Bận thì `_them = True` và lấy đích `muc = _luot + 2` (lượt đang chạy là `_luot + 1`, lượt chạy thêm là `_luot + 2`), rồi `_dk.wait_for(lambda: _luot >= muc or not (_dang or _them), timeout=130)` (2 × 60 s của `subprocess`, cộng 10 s). Trả `_kq.get(muc, "loi")`. Hết giờ cũng là `"loi"` (Q1-2a).
  - `:42-43` nhánh tắt: sau `write_settings(False, …)` thì `with _dk: _dk.wait_for(lambda: not _dang, timeout=130)`, rồi mới `delete_out()` (Q1-2e).
  - `:44`: `if run_export():` thành `if _xuat_cho():`. Câu «Saved, but writing the shared file failed…» (`:45`) giữ nguyên chữ.
- **`devops_xuat.py`**
  - `:153` (trong `main`, `tmp = OUT.with_suffix(".tmp")`): thành `OUT.with_suffix(f".{os.getpid()}.tmp")`.
  - `:156` (trước `tmp.replace(OUT)`): `if not read_settings()["bat"]: tmp.unlink(missing_ok=True); print("devops: sharing was turned off. Nothing written."); return`.
  - Khe micro giây còn lại giữa lần đọc `bat` và `replace` là giới hạn đã biết. Nhánh tắt của `setup_export` đã chờ lượt đang chạy xong nên khe này không lộ ra qua Setup.
- Không đổi: `export_view`, `man/setup/cau/midnight.py:711` (`save` tab sharing), `:718-721` (`sharing_off`).

### Test đơn vị
- **Mới `man/setup/tests/xuat_khoa.py`** (chuỗi `AC-715`). Thêm dòng `man/setup/tests/xuat_khoa.py  # AC-715: một khoá xuất cho Setup và lượt nền` vào `man/setup/tests/TESTS`. Theo §4.8, tệp trong `man/<màn>/tests/` chỉ cần khai ở TESTS là chạy trong `kiem-song`. Tệp **không** nhập `man.secret` (`bay.md`, AC-313): lượt nền giả lập bằng một luồng gọi `export.run_export()`.
  - Giả `export.subprocess.run` bằng hàm có `threading.Event` để giữ lượt lại. Hàm đếm số lượt chạy đồng thời và đáp rc hay ném theo kịch bản.
  1. Nền đang chạy (bị giữ), rồi `setup_export(True, …)` ở luồng khác: Setup chờ. Thả lượt 1 thì lượt 2 chạy, Setup trả `{"ok": True}`, số lượt đồng thời tối đa = 1.
  2. Như 1, nhưng lượt 2 đáp rc 1: Setup trả đúng câu «Saved, but writing the shared file failed…».
  3. Lượt 1 ném `RuntimeError` khi đã có `_them`: lượt 2 vẫn chạy. Xong thì `_dang is False` và một `run_export()` mới vẫn chạy thật.
  4. `read_settings` giả ném: `_dang` trở về False (finally).
  5. Tắt giữa lượt: lượt bị giữ, `setup_export(False, …)` ở luồng khác chưa xoá tệp. Thả lượt thì tệp bị xoá và không hiện lại.
  6. Chạy thật hai tiến trình `devops_xuat.py` song song 10 vòng, `CAU_DEVOPS_RA`/`CAU_XUAT_TEP` ở thư mục tạm: lần nào `json.loads(OUT)` cũng được, cả hai rc 0, không còn tệp `*.tmp`.
  7. `devops_xuat.main` trong tiến trình test, với `read_settings` đổi `bat` sang False ngay trước `replace`: `OUT` không được tạo.
  8. Nhiều lượt nền gọi dồn trong lúc một lượt chạy: chỉ thêm đúng một lượt (gộp).
  - Đếm, không dùng ngưỡng giây (D-124, `make check -j`). Mỗi `wait` có hạn 5 s để test không treo.
- Vòng sửa: `python3 man/setup/tests/xuat_khoa.py`, `python3 tests/cai_dat.py` (ac86 `:524-558`), `python3 man/secret/tests/sm_repo_dung.py`. Đây là test của Secrets, chỉ chạy, không sửa.
- `pham-vi.md` §3, cùng commit:
  `| \`export._dk\`, \`export._dang\`, \`export._them\`, \`export._luot\`, \`export._kq\` (AC-715) | cả Mac | một lượt devops_xuat tại một lúc; lượt nền gộp «chạy thêm», setup_export chờ đúng lượt của mình; tắt chia sẻ chờ lượt đang chạy rồi mới gỡ tệp | \`man/setup/tests/xuat_khoa.py\` |`
  Không có luồng mới: lượt chạy trong luồng của người gọi, nên D-129 không áp.

### e2e
- Không cần e2e mới, vì AC này không đổi hành vi (B-6 chỉ khác ở «không còn chạy chồng»). Phiên LÀM chạy `tests/e2e_cai_dat.sh` trên Mac nếu có lượt e2e Mac cùng đợt. Không bắt buộc.

### Đo (AC-711, `do.md`)
- Số tiến trình `devops_xuat` chạy đồng thời tối đa khi Setup bật chia sẻ cùng lúc với lượt nền: trước 2, sau 1 (ca 1 của `xuat_khoa.py` in ra).

### Phụ thuộc
- Không phụ thuộc AC nào. **Chặn** Secrets AC-703: Secrets gọi `export.run_export()` không đối số, bằng tên module lúc chạy (E-S18).
- Hứa với Secrets: `run_export()` không chặn khi đang có lượt, trả `""`. Lỗi của lượt nền chỉ ghi nhật ký cầu (Q1-2 = c).

### Cỡ: S. Tệp chung: `cau/export.py` (Secrets chỉ gọi), `pham-vi.md` (của lead, dòng ở trên). Stack: không đổi.

### `.shield/units.toml`
`id = "AC-715"`, `chu = "jig-svc-setup"`, `scope = ["cau/export.py", "devops_xuat.py", "man/setup/tests/", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]`, `receipt_cmd = "python3 man/setup/tests/xuat_khoa.py"`, falsifier = 4 dòng falsifier của AC-715 trong PRD §4.7.

---

## §2. AC-502 (M): đệm cờ có/không và exp ở cầu

### Tệp:dòng
- **`keychain.py`**
  - `:17-22`: thêm `import base64, threading, time`. Sau `:32`: `TTL = 20`, `_now = time.time`, `_nho: dict = {}` (tên → `(co, exp, luc)`), `_gen: dict = {}` (tên → số), `_khoa = threading.Lock()`. Docstring đầu tệp thêm D-111: cầu chỉ đệm cờ và exp, không value.
  - Hàm mới `_exp(v) -> float | None` giải JWT, không giữ value. Hàm mới `_ghi(name, v, g0)`: dưới `_khoa`, chỉ ghi khi `_gen.get(name, 0) == g0` (E-K5).
  - `get` (`:107-118`): ngoài kho thử, chụp `g0` dưới `_khoa` **trước** `_run`. Đọc xong thì `_ghi` (rc 44 ghi `co False`). `KeychainError` thì không ghi (E-K3).
  - `info(name, fresh=False)`: `_check_name`. Kho thử thì đọc tệp. Không `fresh` và còn trong TTL thì trả mục đệm; «trong TTL» nghĩa là `0 <= _now() - luc < TTL`, nên đồng hồ lùi hay máy ngủ đều trượt (chặn lùi). Còn lại thì `get`. `KeychainError` thì `_nho.pop(name)` dưới khoá và trả `{"co": False, "exp": None}` (E-K3 nửa b).
  - `has` (`:121-126`): `return info(name, fresh)["co"]`.
  - `forget(name=None)`: dưới `_khoa` tăng `_gen` (của tên, hay mọi tên trong `NAMES`) rồi pop (hay clear) `_nho`.
  - `put` (`:129-146`), `delete` (`:149-160`): bọc phần từ `_run` tới cuối hàm bằng `try/finally: forget(name)`. `forget` chạy **sau** lệnh `security`, kể cả nhánh `put` ném ở bước đọc lại `:145-146` (Q1-3a). Nhánh kho thử không cần.
- **`cai_dat.py`**
  - `:143` `migrate_tokens`: `keychain.has(lock)` thành `keychain.has(lock, fresh=True)` (E-K4: quyết định xoá dòng devops.env phải đọc thật).
  - `:159-167` `migrate_argo_file`: dòng đầu `keychain.forget("ARGO_NONPROD_TOKEN")` vô điều kiện (E-K1: `argo_sso.py:96` ghi Keychain từ tiến trình con). Không sửa `nguon/argo/login.py`.
  - `:70-72` `has_token`, `:406-412` `status`: không đổi chữ, tự hưởng đệm qua `keychain.has`.
- **`man/setup/cau/midnight.py`**
  - Thêm `_argo_np_wait() -> dict`, trả 5 khoá `dang, bao, kieu, cach, nhac`. Thân lấy từ `waiting()` `:265-267` (`app, cau` ở `:265`), không đọc Keychain. `waiting()` `:261-271` gọi nó (AC-456 giữ nguyên khuôn).
  - `units()` `:222-229`:
    - `:222`: `argo_token.status("nonprod")` thành `i = keychain.info("ARGO_NONPROD_TOKEN")`. `co = i["co"] and i["exp"] is not None` (E-K7, np: không JWT thì `token: False`). `con_phut` tính từ `i["exp"]`. Không có trong Keychain mà `argo_token.FILE.is_file()` thì lui về `argo_token.status("nonprod")` (tệp bản cũ, hiếm).
    - `:223`: `login.argo_view()` thành `_argo_np_wait()`.
    - `:225` `gone`: lấy từ exp, bỏ `argo_token.read_token`. Tách lõi theo exp ra khỏi `_argo_left` (`:176-182`) và `_expired` (`:189-198`) thành `_left_exp(exp)` và `_ago_exp(exp)`. Hai hàm cũ giữ tên vì `setup_cau.py` gọi `_expired(jwt)`, và vì `_check_argo` vẫn dùng value.
  - `units()` `:233-247` Argo prod: `keychain.get` + `_argo_left(t)` + `_expired(t)` thành `info("ARGO_PROD_TOKEN")` + `_left_exp`/`_ago_exp`. `token = i["co"]`. Value không JWT thì `left = 0`, `gone = ""`, err «Token expired. Sign in again.», như nay (E-K7, prod).
  - `check_all` `:319`: dòng đầu `if not stale_only: keychain.forget()`, để Check everything thấy ngay (B-9).
  - `view` `:781`: `cai_dat.status().get("chuyen")` thành `jig_cfg.move_line()` (nguồn của khoá `chuyen`, `cai_dat.py:412`), thêm `import jig_cfg`.
  - Giữ: `_check_argo` `:273-294` cần value để gọi userinfo, chỉ chạy khi bấm Check. `runner.memory.clear()` `:387,476,648,656` là việc của lõi AC-712. `:332`, `:547` nằm trong danh sách miễn trừ của AC-713.
- **`tests/fake_security.py`** (tệp mồ côi nhận về):
  - `FAKE_SECURITY_CHAM=<giây>`: mỗi lần gọi nạp DB **trước** rồi mới ngủ, để trả bản chụp cũ. Đọc từ env lúc tiến trình mở, nên test đặt riêng được cho từng lần gọi.
  - `FAKE_SECURITY_DENY=khoa`: mọi lệnh đáp rc 36 với stderr «User interaction is not allowed.», đi đường `_reason` «locked».
  - Docstring `:10-11` thêm hai biến. Ghi log vẫn gom vào `FAKE_SECURITY_LOG` sẵn có.
- **`tests/keychain.py:113`**: sau `KC.unlink()` thêm `keychain.forget()`. E-K4 đã lo `:119`, nhưng `:123` (`has_token` sau khi xoá DB từ ngoài) vẫn cần. Đã quét: đây là chỗ duy nhất trong `tests/`, `man/*/tests` xoá DB giả từ ngoài.

### Test đơn vị
- **Mới `man/setup/tests/keychain_dem.py`** (chuỗi `AC-502`). Thêm vào `man/setup/tests/TESTS` dòng `man/setup/tests/keychain_dem.py  # AC-502: đệm Keychain ở cầu (đếm security giả, E-K1..E-K5, E-K7, E-K8)`. Dựng như `setup_cho.py`: `security` giả có `FAKE_SECURITY_LOG`, đủ 5 token. Mỗi ca «không cũ» đi cùng một assert đếm (NHỎ-1).
  1. `/setup/m` lạnh (`midnight.view()`): ≤ 5 lần `security` (trước là 9). Ấm trong TTL: 0.
  2. In số lần của `connections.view(False)` và `GET /cai-dat/trang-thai` (`setup.py:21`), không assert. Phần này thuộc Argo, tới khi xong là NHỎ-8.
  3. Forget (`midnight.forget("gitlab")`), rồi `/setup/m`: `gitlab.token` False ngay. Test and save (`save_token`), rồi `/setup/m`: True ngay. `check_all()` sau một lượt ấm: số lần > 0.
  4. E-K1: con giả `put` jwt mới qua `security` giả rồi thoát 0, sau đó `cai_dat.migrate_argo_file()`. `/setup/m` thấy `exp` mới ngay. Falsifier: bỏ dòng `forget` ở `cai_dat.py` thì ca đỏ.
  5. E-K3: (a) `DENY=all`, gọi `/setup/m`, bỏ cờ, gọi lại: thấy token (lỗi không vào đệm). (b) Gán `keychain._now` đứng yên, xoá mục từ ngoài, rồi đẩy `luc` lùi quá 20 s, hoặc `_now` trả số nhỏ hơn `luc`: trượt đệm, `token: False`. (c) Mục quá TTL mà `DENY=khoa`: trả «không có», mục bị bỏ.
  6. E-K4: kịch bản `tests/keychain.py:113-121` trong cùng tệp, cộng đếm `migrate_tokens` có đọc thật.
  7. E-K5: `CHAM=0.6`. Luồng A `info` lạnh nạp bản cũ. Giữa chừng (`CHAM=0`) luồng B `put` jwt mới. Xong cả hai thì `info` trả exp mới. Falsifier: bỏ so `_gen` thì đỏ. Biến thể thêm: dời `forget` của `put` lên trước `_run` thì ca «A bắt đầu giữa `forget` và lúc ghi xong» đỏ.
  8. E-K7: `ARGO_*` là chuỗi không JWT. `conn.argo.np` ra `token: False`; `conn.argo.prod` ra `token: True, ok: False, err: "Token expired. Sign in again."`, khớp bản cũ chụp trước khi sửa (golden D-124).
  9. E-K8: kho thử (`CAU_PORT` khác 8301, không `JIG_SECURITY_BIN`). Ghi `keychain-thu.json` từ ngoài: `has` thấy ngay.
  10. D-111: duyệt `keychain._nho` (repr, mọi phần tử lồng). Không chuỗi nào trùng 5 token, kiểu chỉ có `bool`, `float`, `None`.
  11. AC-456: `waiting()` vẫn 0 lần `security`. `units()["argo"]["np"]` có đủ 5 khoá chờ, cùng giá trị với `waiting()["argo"]["np"]`.
- Vòng sửa: `keychain_dem.py`, `tests/keychain.py`, `man/setup/tests/setup_cau.py`, `man/setup/tests/setup_cho.py` (AC-456, chập chờn khi tải nặng: chạy lại trước khi kết luận, `thu.md`), `tests/cai_dat.py`, `tests/to_chuc.py`, `tests/pham_vi.py`.
- Trước commit: `shield.py check` một lần, chạy nền. Lượt này phủ bên gọi của E-0.12: Argo, Jenkins, Secrets (`doi_chieu_env`), SSH nhóm AC-648, Git `gl_cmd`, Waiting `waiting_read`.
- `pham-vi.md` §3, cùng commit:
  `| \`keychain._nho\`, \`keychain._gen\`, \`keychain._khoa\` (AC-502) | cả Mac | cờ có/không và exp theo tên token, TTL 20 s đồng hồ tường có chặn lùi; không value (D-111); thế hệ theo tên, chỉ ghi khi khớp; put/delete/forget/Check everything bỏ | \`man/setup/tests/keychain_dem.py\` |`

### e2e (Mac, phiên LÀM không chạy được ở .203)
- 4 e2e kho thử (E-K8), Authority chạy trên Mac: `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_chuyen_wk.sh`, `tests/e2e_cai_dat.sh`, `tests/e2e_capnhat_mang.sh`. Kỳ vọng: xanh như trước.
- Chạy lại `tests/e2e_setup_prod_mac.sh` (Setup TESTS), vì `units()` đổi đường Argo prod.
- Nên chạy thêm (gieo `security` giả trước khi mở cầu, không ghi giữa chừng): `tests/e2e_cho_midnight_wk.sh`, `tests/e2e_git_midnight_wk.sh`, `tests/e2e_cmp_wk.sh`.
- Việc Authority cần thử thật (nonprod): mở Setup hai lần trong 20 s, đếm `security` bằng `log stream --predicate 'process == "security"'`. Kỳ vọng ≤ 5 rồi 0. Forget một token: thẻ đổi ngay. Đăng nhập Argo nonprod: thẻ đổi ngay.

### Đo (`do.md`)
- `/setup/m` lạnh/ấm: 9/9 → ≤ 5/0. `/cai-dat/trang-thai` và `/ket-noi` ghi số nhưng không đổi cho tới phần Argo (NHỎ-8).

### Phụ thuộc
- Không phụ thuộc AC nào trong PRD này (AC-365 đã vào mã). Đi cùng đợt AC-714 (SSH): AC-714 kiểm module có `info` và `forget`.
- Trước AC-503 (cùng `keychain.py`) và trước phần Argo của AC-502 (`argo_token.status` dùng `info`).
- AC-712 (lõi) sửa `runner.memory`. Setup không phải đổi 6 chỗ `clear()`. Hai bên khác dòng trong `midnight.py`, không phải xếp tuần tự.

### Cỡ: M. Tệp chung: `keychain.py` (Argo sửa `argo_token.py` sau), `tests/fake_security.py` (SSH và khoảng 38 tệp dùng: chỉ thêm biến, mặc định như cũ), `pham-vi.md`. Stack: không đổi.

### `.shield/units.toml`
`id = "AC-502"`, `chu = "jig-svc-setup"`, `scope = ["keychain.py", "cai_dat.py", "man/setup/cau/midnight.py", "man/setup/tests/", "tests/keychain.py", "tests/fake_security.py", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]`, `receipt_cmd = "python3 man/setup/tests/keychain_dem.py"`, falsifier = «/setup/m lạnh > 5 hay ấm > 0 lần security; sau Forget, Test and save, đăng nhập Argo, Check everything mà /setup/m chưa thấy trạng thái mới; lỗi Keychain vào đệm; đệm chứa value; một trong E-K1, E-K3, E-K5, E-K7, E-K8 đỏ».
Phần Argo là đơn vị riêng của Argo (đề xuất `AC-502a`).

---

## §3. AC-503 bước 1 (S): `keychain._con`, mỗi tiến trình con đọc mỗi token một lần

### Tệp:dòng
- **`keychain.py`**
  - Biến module: `_con: dict = {}` (tên → value, chỉ trong tiến trình con), `_con_bat = False` (sửa qua `global`), `_con_bo: set = set()` (tên có biến đặt sẵn lúc `export_env`), `_con_khoa = {n: threading.Lock() for n in NAMES}` (E-K6).
  - `export_env` `:163-177`: `global _con_bat; _con_bat = True` trước vòng.
    - Tên bị bỏ qua ở `:170` vì có biến đặt sẵn: thêm vào `_con_bo`.
    - Tên trong `NO_EXPORT`: không vào `_con`, không vào `os.environ` (E-K9, D-18).
    - Tên đọc được, kể cả `""`, ghi `_con[name]`. `KeychainError` thì không ghi.
  - `get` `:107`: sau `_check_name`, nếu `_con_bat` và tên không ở `_con_bo` thì giữ `_con_khoa[name]`: có trong `_con` thì trả luôn, chưa có thì đọc thật (`_doc(name)`, tách từ thân cũ `:110-118`) rồi ghi. Nhờ vậy `ARGO_PROD_TOKEN` chỉ vào bộ nhớ tiến trình con khi nó tự đọc, và chỉ một lần. Tên trong `_con_bo` thì `get` vẫn đọc Keychain (E-K9, M-ST16).
  - `put`, `delete`: `_con.pop(name, None)`. Bước đọc lại của `put` (`:145`) gọi `_doc` thẳng, không qua `_con`.
  - Cầu không gọi `export_env` (E-K10, FR-100), nên trong cầu `_con_bat` luôn False.
- Không sửa `to_chuc.py`, `argo_token.py`. Đọc `ARGO_PROD_TOKEN` trước khi mở pool là việc của chủ tiến trình con (Argo, Jenkins).

### Test đơn vị
- **Mới `man/setup/tests/keychain_con.py`** (chuỗi `AC-503`). Thêm vào `TESTS` dòng `man/setup/tests/keychain_con.py  # AC-503: tiến trình con đọc mỗi token một lần (E-K6, E-K9, E-K10)`.
  1. Tiến trình con chạy `to_chuc.export_env(); A.status("nonprod"); A.scope("nonprod")`: ≤ 4 lần `security`, không tên nào > 1 (đếm theo `-a` trong log, NHỎ-2). Prod: ≤ 5, mỗi tên ≤ 1.
  2. E-K6: con mở 6 luồng cùng `argo_token.read_token("prod")`: log có đúng 1 dòng `-a ARGO_PROD_TOKEN` (`CHAM=0.2` để các luồng chồng nhau).
  3. E-K9: `JENKINS_PROD_TOKEN=DAT-SAN` trước `export_env`: biến giữ nguyên, tên không vào `_con`, `get` vẫn đọc Keychain. `ARGO_PROD_TOKEN` không có trong `os.environ` và không có trong `_con` ngay sau `export_env`.
  4. E-K10: trong tiến trình test, `import devops_cau` (nạp mọi module cầu), chạy `midnight.view()`, `check_all()`, `save_token`: `_con_bat is False`, `_con == {}`, `"jenkins_cfm" not in sys.modules`. Falsifier: cầu nhập `jenkins_cfm` (`jenkins_cfm.py:21` gọi `export_env` lúc nạp) thì ca đỏ.
  5. Golden: 16 tổ hợp có/không của 4 tên export. Môi trường con sau `export_env`, và `get` sau đó, khớp bản cũ chụp trước khi sửa.
  6. Trong con: `export_env()`, rồi `put(name, mới)` thì `get` trả giá trị mới; `delete` thì `""`.
- Vòng sửa thêm `tests/keychain.py` (`:85-92`), `tests/to_chuc.py` (`:169-173`). Trước commit `shield.py check`, phủ `gl_cmd.py:26`, `waiting_read.py:24`, `wf_cfm.py:29`, `quet_kha_nang.py:271`.
- `pham-vi.md` §3, cùng commit:
  `| \`keychain._con\`, \`keychain._con_bat\`, \`keychain._con_bo\`, \`keychain._con_khoa\` (AC-503) | một tiến trình con | value token đã đọc, chỉ bật sau export_env trong tiến trình con; khoá theo tên; tên có biến đặt sẵn và NO_EXPORT không vào từ export_env; cầu không gọi export_env nên rỗng (FR-100) | \`man/setup/tests/keychain_con.py\` |`

### e2e: không. Mac: không bắt buộc. Bước 2 (`security -i`) chờ đo §8.1, theo cách đo ở plan 12-10 §3.

### Đo (`do.md`): con Argo nonprod 6 → 4, prod 6 → 5, con chỉ `export_env` 4 → 4.

### Phụ thuộc: sau AC-502 (cùng `keychain.py`). Phần Argo (test đếm, đọc prod trước pool) và Jenkins AC-506 (đọc token PROD trước pool) dựa vào AC này.

### Cỡ: S. Tệp chung: `keychain.py`, `pham-vi.md`. Stack: không đổi.

### `.shield/units.toml`
`id = "AC-503"`, `chu = "jig-svc-setup"`, `scope = ["keychain.py", "man/setup/tests/", "docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md"]`, `receipt_cmd = "python3 man/setup/tests/keychain_con.py"`, falsifier = «một con đọc cùng một tên > 1 lần; Argo nonprod > 4, prod > 5 lần security; 6 luồng read_token("prod") > 1 dòng -a ARGO_PROD_TOKEN; ARGO_PROD_TOKEN vào os.environ hay _con từ export_env; _con bật trong cầu; một trong 16 tổ hợp khác bản cũ».

---

## §4. Mục NHỎ của `xet-v3/jig-svc-setup.md` đã áp
NHỎ-1 (§2 test, ghép đếm) · NHỎ-2 (§3 ca 1) · NHỎ-3 (§3 E-K9) · NHỎ-4 (§2 e2e) · NHỎ-5 (§2 vòng sửa AC-456) · NHỎ-6 (§0 `_now`) · NHỎ-7 (đã vào PRD) · NHỎ-8 (§2 test ca 2, Đo) · NHỎ-9 (việc của lõi AC-713).

## §5. Cần chủ khác hay lead
- Lead: thêm ba khối `[[unit]]` ở trên vào `.shield/units.toml`. Lời giao việc cho phép sửa đúng các dòng `pham-vi.md` ở §1-§3.
- Secrets: AC-703 gọi `export.run_export()` không đối số, sau khi AC-715 đã vào mã.
- Argo: phần Argo của 502/503 dùng `info` theo §0, sau AC-502.
- Không đề nghị đổi stack.
