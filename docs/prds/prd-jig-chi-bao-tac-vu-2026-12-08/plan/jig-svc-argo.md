# PLAN: màn Argo (jig-svc-argo), PRD chỉ báo tác vụ, 2026-12-11

**AC:** AC-480a (cầu), AC-480b (trang). Q1 đã chốt: Q-A1 (= Q1-d, không Terminate), Q-A2 (Ask Claude `huyDuoc:false`), Q-A3 (xoá bị huỷ ghi Activity `huy`, AC-486), Q-A4 (lô Sync đếm theo app đã gửi).
**Mã đọc:** worktree `jig-app-chi-bao` @ 7f9388d. Số dòng dưới đây là của 7f9388d. PR #17 (`origin/feat/bo-phien-prod-2026-12-08`, đã gộp PR #16) chỉ đổi `argo_token.py` ở phần Argo (AC-454), nên số dòng `man/argo/**` giữ nguyên sau rebase. Các AC Argo của PR #17 (AC-379..381) và của tăng tốc N2 (AC-511..515) chưa làm, sẽ dời dòng, nhưng tên hàm giữ nguyên.
**Baseline (2026-12-11, 7f9388d, .203):** `tests/argo_xoa.py` xanh, `tests/argo_log.py` xanh, `node --test argo_lo.test.cjs argo_midnight.test.cjs` 61/61.

**Hợp đồng dùng** (không đổi ở plan này):
- Lõi §5.1 bản sửa (`xet/jig-svc-loi.md:411-431`): `child_run` → `(rc, out, err)`, 130 = huỷ trước khi mở, 131 = giết lúc chạy; `watch(p)` đòi `start_new_session=True`; `cancelled()`; `kill_group`; `open_url` ném `runner.Cancelled` (không kế thừa `OSError`).
- Khuôn kết quả huỷ (Q-L1): `loi` là câu người đọc. Argo trả `{"loi": "Cancelled.", "cau": <câu>, "kieu": "huy", "huy": true}`, thêm `"khong_ro": true` khi lệnh ghi đã ra ngoài. Giữ `loi` để `runner.memo` không đệm. **Không** dùng `{"loi":"huy"}` như XÉT vòng 1 đề.
- vo (`xet/jig-svc-vo.md:136-158`): `t.get(path,{du_an})`, `t.post(path,body,{du_an})` giữ `X-Jig-Project`, abort → `{huy:true,kieu:'huy',loi:'Cancelled.'}` (+`khong_ro` với POST); `t.tien(n,tong)`; `t.huy`; `jigTasks()`, `jigTaskHuy(id)` có trong DOM giả; `tests/tac_vu_gia.cjs` (AC-470).

**Thứ tự đề nghị:** AC-474 → AC-475 → AC-470 → AC-476 → (Argo của PR #17: AC-381 → 379 → 380) → (Argo N2: AC-511 → 512/513/515 → 514) → **AC-480a → AC-480b**. AC-486 không chặn: `log_action(..., "huy")` ghi được ngay, chỉ nhãn «Cancelled» trong Activity chờ AC-486.
Lý do để 480 sau N2: N2 thêm chỗ gọi con mới (`log-dich`, route `/argo/log/c` của AC-512) và sửa `find_app` (AC-511), `argo_xoa` (AC-513, AC-514). Làm 480 sau thì các chỗ đó tự đi qua `child()` đã huỷ được, không ai phải nhớ. Nếu N2 trễ: 480 làm trước cũng được, nhưng AC-512 phải bổ sung `huy` cho `/argo/log/c` và `containers()` mới (ghi vào plan N2).

---

## AC-480a — Cầu Argo dừng được theo `id` (M)

### Sửa `man/argo/cau/argo.py`
1. **Hằng và hàm huỷ** (cạnh `SYNC_TEXT`, `:76-81`): `CANCEL_TEXT = "Cancelled."`; `def cancel_result(k=None) -> dict` trả khuôn huỷ ở trên, chép `khong_ro` từ `k`. Không thêm biến module có trạng thái (không cần dòng `pham-vi.md` mới cho biến).
2. **`child()` `:84-95`**: `subprocess.run` → `runner.child_run([...], limit, env=child_env(...))`.
   - rc 130/131 → trả thẳng `cancel_result()` (không có kiểu nội bộ `"huy"` trong `loi`), thêm `khong_ro=True` khi rc 131.
   - rc 124 → `{"loi": "qua-gio"}` như cũ. Đọc JSON dòng cuối của `out` như cũ.
3. **`argo_list.fetch` `:23-31`**: như mục 2 (`app-ds`, 90 s). Kết quả huỷ có `loi` nên `runner.memo("argo-app")` không đệm; người chờ `_list_locks` đọc lại (Lõi §1.2 (e), `single_flight` không dùng ở đây).
4. **Mọi chỗ đổi `k["loi"]` thành kiểu đọc** phải xét `k.get("huy")` trước, trả `cancel_result(k)`:
   - `why.fetch` `:321-323`, `table.fetch` `:361-363`, `links.fetch` `:389-391`;
   - `sync_plan` `:125-126` (đang `SYNC_TEXT.get(..., SYNC_TEXT["argo"])` → sẽ ra «Argo cannot be reached»);
   - `hard_refresh` `:154-161`: huỷ thì **không** `log_event` «ok/argo»; ghi `log_event("ARGO-REFRESH", env, app, "huy")`; vẫn bỏ đệm `argo-bang` (GET `?refresh=hard` có thể đã tới Argo).
   - `refusal()` `:268-270`: thêm `"huy": CANCEL_TEXT` vào `READ_TEXT` `:254-256` để `refusal("huy")` không ra `"argo"` (phòng chỗ nào còn gọi theo kiểu).
5. **`find_app` trả None vì bị huỷ** (bẫy mới, không có trong XÉT): `argo_list()` huỷ → không có `bang` → rơi xuống đệm → None → «This app is not in the Argo list». Sửa ở người gọi: `sync_plan` `:117-119`, `sync_state` `:140`, `hard_refresh` `:146-148`, `read_target` `:258-260`: `if not at: return cancel_result() if runner.cancelled() else <như cũ>`. (`find_app` giữ kiểu trả, AC-511 đang đổi thân hàm.)
6. **`sync_run` `:181-189`** (ghi):
   - rc 131 → `kind = "khong-ro"`: dùng câu `SYNC_TEXT["khong-ro"]` có sẵn, Activity `khong_ro` (nhánh đã có), kết quả thêm `huy: True, khong_ro: True`.
   - rc 130 (huỷ giữa `sync_plans.pop` và `child`) → «Cancelled. Nothing was synced.», Activity `huy`, `log_event(..., "huy")`.
   - Không gửi lại, không terminate (Q1-d).

### Sửa `man/argo/cau/argo_xoa.py`
1. `refusal()` `:41-44`: kiểu `huy` qua `argo.READ_TEXT` (mục 4 ở trên) nên tự đúng; thêm nhánh `TEXT["huy"]` không cần.
2. `run()` `:146-152` (`xoa-kiem`): `if k.get("huy"): return argo.cancel_result(k)` **trước** `changed`. Hôm nay `k.get("loi")` khác `doi` → `refusal(str(k["loi"]))` → «Argo cannot be reached».
3. `open_plan()` `:53-55`: `w = argo.why(...)` huỷ trả khuôn huỷ (có `loi`) → `return w` đã đúng. `read_target` (mục 5) lo phần `find_app`.
4. **`work()` `:197-332`, việc nền** (ContextVar đi theo `owner.spawn`, Lõi §1.2):
   - Hàm cục bộ `nap(sec)`: ngủ từng lát 0,2 s, mỗi lát `if runner.cancelled(): raise Stop("huy", CANCEL_TEXT)`. Thay `time.sleep(POLL)` ở `:234` (`secret_back`), `:244` (`pod_ready`), `:266` (`rs_back`), `:286` (`rs_ready`).
   - `step()` `:201`: kiểm `runner.cancelled()` trước khi đặt `tt="dang"` → `Stop("huy", …)`; bước chưa chạy thành `bo` ở `finally` như cũ.
   - `look()` `:212-216`: `if k.get("huy"): raise Stop("huy", CANCEL_TEXT)` (bẫy XÉT §0: hôm nay vòng chờ quay đủ 180 s).
   - `delete()` `:218-228`: `k.get("khong_ro")` → `Stop("khong_ro", f"Jig stopped while Argo was deleting {kind} {name}; check Argo.")`; `k.get("huy")` (rc 130) → `Stop("huy", f"Cancelled before deleting {kind} {name}.")`. Xét **trước** nhánh `quyen`/`doi`/`loi`.
   - `finally` `:318-332`: `result` `huy` hay `khong_ro` ghi thẳng vào `log_action("argo-delete", result, …)` (Q-A3, D-104). Câu: `f"{text} {far}"` (bỏ «Jig stopped.» khi huy, vì «Cancelled.» đã nói). `far` «Done so far: …» / «Nothing was deleted.» giữ nguyên. Bỏ đệm như cũ (có thể đã xoá một phần).
   - `cause()` `:335-354` gọi trong `work`: huỷ thì `why`/`lines` trả huy → trả `""`; không cần sửa ngoài `lines` (mục dưới).
   - `progress()` `:182-187` không đổi; trang đọc `ket_qua` `huy`/`khong_ro`.

### Sửa `man/argo/cau/argo_log.py`
1. `lines()` `:88-117`: `Popen(..., start_new_session=True)` rồi `runner.watch(p)`. Sau vòng đọc: `if runner.cancelled(): end = "huy"` (đặt trước nhánh `late`). `finally`: `p.kill()` → `runner.kill_group(p)` (giết cả cháu; hôm nay chỉ giết con).
2. `refusal()` `:37-38`: kiểu `huy` lấy câu từ `argo.READ_TEXT` → `{"loi": "Cancelled.", "cau": "Cancelled.", "kieu": "huy", "huy": True}`: viết nhánh riêng `if kind == "huy": return argo.cancel_result()`.
3. `view()` `:124-143`, `download()` `:174-230`: không đổi ngoài nhờ `end == "huy"` → `refusal("huy")`; `download` đã `tmp.unlink()` ở nhánh `end` (`:201-203`) nên Downloads không còn `.part`. Huỷ không ghi Activity download (không có dòng `ok`).
4. `follow()` `:284` (Live tail) **không đổi**: không khai tác vụ, Popen riêng; `task_id()` rỗng.

### Sửa `argo_sso.py`
- `fetch_json()` `:51-56`: `rn = sys.modules.get("cau.runner")`; có thì `rn.open_url(ask, 30)`, không thì `urllib.request.urlopen(ask, timeout=30)` (Lõi L5: chạy như script riêng không được kéo `cau.runner`). Không import `cau` ở đầu tệp.
- Người gọi trong cầu (`man/setup/cau/midnight.py:227`, `:310`; `man/setup/cau/setup.py:54`) phải bắt `runner.Cancelled` trước `OSError`: **việc của jig-svc-setup (AC-483a)**. Trước khi Setup khai `JIG.task` thì không có `X-Jig-Task`, `open_url` y như `urlopen`, nên thứ tự 480a/483a không làm vỡ gì.

### Không sửa
- `argo_hoi.py` (Q-A2 `huyDuoc:false`): vòng chờ prompt `:99-108` giữ nguyên.
- `man/argo/cau/__init__.py`: không route mới. `/tac-vu/huy` là của Lõi.
- `nguon/argo/login.py`: Sign in giữ Cancel riêng `/argo/huy`.

### Test receipt (chứa chuỗi `AC-480a`): tệp mới `man/argo/tests/argo_huy.py`
Khung chép từ `man/argo/tests/argo_cau_midnight.py` (Argo giả HTTP 127.0.0.1, `argo_token.py` thật làm con, HOME tạm). Argo giả có cờ `CHAM[path] = giây` để treo request. Huỷ bằng `runner.cancel(id)` từ luồng khác, chạy trong `with runner.task(id)`.
Mỗi dòng xảy ra thì sai:
1. `argo.table("SIT", True)` treo 5 s, huỷ sau 0,3 s: 2 s sau lời gọi chưa trả, hoặc nhóm tiến trình con (`os.killpg(pgid, 0)`) còn sống.
2. Kết quả (1) không có `huy: True`, hoặc `loi`/`cau` là «Argo cannot be reached», hoặc gọi lại không huỷ mà trúng đệm kết quả huỷ.
3. `argo.sync_plan(app)` khi `argo_list` bị huỷ trả «not in the Argo list» thay vì `huy`.
4. `sync_run` bị giết lúc `sync` đang gửi: kết quả thiếu `khong_ro`, hoặc dòng Activity `argo-sync` khác `khong_ro`; câu không có «does not know if the sync started».
5. `argo_xoa.run(..., "restart")` 2 pod, pod mới không bao giờ Ready (`POLL` thật 3 s), huỷ khi đang chờ pod 1: sau 2 s `jobs[id]["xong"]` chưa True; có DELETE cho pod 2; `cau` không có «Done so far: Delete pod …»; Activity `argo-delete` khác `huy`.
6. Huỷ lúc DELETE đang treo: Activity khác `khong_ro`, hoặc câu không có «check Argo».
7. `argo_log.download` huỷ giữa chừng: `~/Downloads` (HOME tạm) còn `.jig-*.part` hay tệp `.log`.
8. `argo_log.lines` sau huỷ còn tiến trình cháu sống.
9. `argo_sso.fetch_json` tới server treo, trong tác vụ bị huỷ: không ném `runner.Cancelled` trong 2 s. Chạy `python3 -c "import argo_sso, sys; print('cau.runner' in sys.modules)"` in `True`.
10. Tác vụ `id` khác đang `table()` cùng lúc bị đụng.

**Lệnh:** `python3 man/argo/tests/argo_huy.py && python3 tests/argo_xoa.py && python3 tests/argo_log.py && python3 tests/argo_sync.py && python3 man/argo/tests/argo_cau_midnight.py`
Thêm `man/argo/tests/argo_huy.py` vào `man/argo/tests/TESTS`.

**e2e:** không riêng; khối của AC-480b phủ đường thật.

### units.toml
```toml
[[unit]]
id = "AC-480a"
type = "AC"
fr = ["FR-263", "FR-266"]
chu = "jig-svc-argo"
title = "Cầu Argo dừng được theo id: child/argo_list qua runner.child_run, argo_log.lines nhóm riêng + watch, argo_sso qua open_url; việc xoá nền dừng ≤ 2 s kèm Done so far; huỷ không thành «Argo cannot be reached»"
scope = ["man/argo/cau/argo.py", "man/argo/cau/argo_xoa.py", "man/argo/cau/argo_log.py", "argo_sso.py", "man/argo/tests/argo_huy.py", "man/argo/tests/TESTS", "man/argo/tests/argo_cau_midnight.py", "tests/argo_xoa.py", "tests/argo_log.py", "tests/argo_sync.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-480a man/argo/tests/argo_huy.py"
falsifier = "huỷ 0,3 s mà sau 2 s con argo_token còn sống hay lời gọi chưa trả; kết quả huỷ có câu «Argo cannot be reached» hay vào đệm; việc xoá còn DELETE pod kế sau huỷ hay thiếu «Done so far»; Download huỷ còn .part; sync bị giết lúc gửi mà Activity ghi ok/loi; argo_sso chạy riêng mà nạp cau.runner"
```
`tests/argo_xoa.py`, `tests/argo_log.py`, `tests/argo_sync.py` đang MỒ CÔI theo `chu.py` (đã đề nghị lead nhận về argo, 2026-12-10): vào scope vì đổi khuôn lỗi có thể làm một assert cũ đổi.

### pham-vi.md (lead sửa, `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`)
- Dòng 49 `argo.argo_list()`, `argo.child()`: thêm «qua `runner.child_run(env=child_env(...))`, nhóm riêng, Cancel theo `X-Jig-Task` giết cả nhóm (AC-480a)».
- Dòng 51 `argo_log.lines()`: thêm «`start_new_session` + `runner.watch`, Cancel theo tác vụ; `kill_group` khi bên đọc dừng (AC-480a)».
- Dòng 29 `argo_xoa.run()`: thêm «việc nền mang `id` của tác vụ qua `owner.spawn`; kiểm `runner.cancelled()` mỗi 0,2 s, dừng trước bước kế (AC-480a)».
- Không có biến module mới. Nếu `tests/pham_vi.py` (AC-474 mở rộng phép quét `child_env` cho `child_run`) đòi khai `argo_sso.fetch_json` vì `open_url`, thêm dòng: «`argo_sso.fetch_json()` | cả Mac | `runner.open_url` khi chạy trong cầu, `urlopen` khi chạy riêng; không đọc Project | `man/argo/tests/argo_huy.py`».

### Cần chủ khác
- Lõi (AC-474, AC-475): API §5.1 như trên. Cụ thể Argo cần: `child_run` trả rc 130/131 đúng; `cancelled()` đọc được từ luồng `owner.spawn` **sau khi request POST `/argo/xoa` đã trả** (bia mộ theo chuỗi `id`).
- vo (AC-486): nhãn Activity cho `huy`; không chặn.
- setup (AC-483a): bắt `runner.Cancelled` quanh `argo_sso.fetch_json`.
- Stack: không đổi.

---

## AC-480b — Trang Argo khai 16 thao tác bằng `JIG.task` (M)

### Sửa `man/argo/trang/argo.js`
1. **`get`/`post` `:18-19`**: thêm tham số cuối `t`. Có `t` → `t.get(path, ma ? {du_an: ma} : undefined)` / `t.post(path, body, ma ? {du_an: ma} : undefined)` (vo giữ `X-Jig-Project`, abort trả khuôn huỷ, không ném). Không `t` → như hôm nay. Nhánh `catch` cũ chỉ còn cho lời gọi không tác vụ.
2. **`why_` `:23`**: `k.huy` → `'Cancelled.'` trước mọi luật (khuôn huỷ của trang có `loi:'Cancelled.'` không có khoảng trắng, hôm nay ra «Jig could not read Argo.»).
3. **Hàm ngủ huỷ được** (cục bộ, không xin vo): `const nap = (ms, t) => new Promise((ok) => { const h = setTimeout(ok, ms); t && t.signal && t.signal.addEventListener('abort', () => { clearTimeout(h); ok(); }, { once: true }); });`. Dùng ở `follow` `:531`, `syncWatch` `:664`. Sau mỗi lượt ngủ kiểm `t.huy`. (Trong DOM giả `JIG.sleep = setImmediate`: test dùng đồng hồ giả của `tac_vu_gia.cjs`.)
4. **Khai `JIG.task`** (nhãn, `han`, `nguon: 'Argo CD'`). Hộp xác nhận nằm **ngoài** tác vụ (D-105): mở kế hoạch là một tác vụ, gửi + theo là tác vụ khác.

| # | Chỗ | Nhãn | han | Ghi chú |
|---|---|---|---|---|
| 1 | `load` `:406-418` (Refresh, tab env, vào màn) | `Reading Argo apps on ${E}` | 120 | `load(fresh, t)`; `load(true)` ở cuối việc ghi (`:550`, `:715`, `:721`, `:817`) chạy trong tác vụ đang có (truyền `t`), không mở mới. Huỷ: giữ bảng cũ nếu có (FR-266), chỉ khi chưa có dữ liệu mới hiện ô «Cancelled. Press Refresh to read Argo again.» |
| 2 | `drawCmp` `:490-494` | `Comparing environments` | 90 | Huỷ: giữ ma trận cũ |
| 3 | `why` `:938-944` (mở, Refresh trong Why?) | `Reading Why? of ${app}` | 60 | `readAws` `:478-480` là đọc nền khi mở chi tiết: không khai |
| 4 | `links` `:884-886` | `Reading links of ${app}` | 60 | |
| 5 | `readOnce` `:1131-1133` (Show full, Previous run), Previous run trong Why? `:992`; `containers()` `:1142` chạy trong tác vụ log | `Reading full log of ${pod}` / `Reading previous run of ${pod}` | 600 | Live tail `:1094-1099` không khai |
| 6 | Download `:1164` | `Downloading log of ${pod}` | 600 | |
| 7 | `refreshOne`/`hardRefresh` `:704-718` | `Hard refresh ${app}` | 90 | |
| 8 | `sync` mở `:672-673` | `Opening Sync of ${app}` | 150 | Huỷ: không mở hộp, không toast lỗi |
| 9–10 | `sync` gửi `:687` + `syncWatch` `:660-669` | `Syncing ${app}` | 390 | Huỷ khi đã gửi: ngừng chờ, toast info «Sync was sent to Argo. Jig stopped watching; open the app in Argo to see how it ends.» (Q1-d); `baoHuy:false` |
| 11 | `plan` `:569-583` (Reload, Restart, Delete pod, Delete Secret only, One by one) | `Opening ${KINDS[viec]} of ${app}` | 90 | |
| 12 | `runJob` `:586-596` + `follow` `:527-563` | `Restarting pods of ${app}`, `Reloading secrets of ${app}`, `Deleting pod ${pod}`, `Deleting Secret of ${app}`, `Restarting pods of ${app} one by one` | 600 | `follow` GET `tien-do` **không** truyền `t` (bẫy: cầu từ chối request mới cùng `id` sau huỷ, mất «Done so far»). Khi `t.huy`: đọc `tien-do` mỗi 300 ms tới `xong` (trần 3 s), báo `x.cau`; `kq:'huy'`. `baoHuy:false` |
| 13 | lô Sync: `batch` `:769-798` (mở kế hoạch) rồi `runBatch` `:803-839`/`syncOne` `:843-862` | mở: `Opening Sync of ${N} apps`; gửi: `Syncing ${N} apps on ${E}` | 150; 390·⌈N/3⌉ | `t.tien(n,N)` sau mỗi app; pool dừng nhận app mới khi `t.huy` |
| 14 | lô Restart/Reload: `runBatch` `:821-836` tuần tự | `Restarting pods of ${N} apps`, `Reloading secrets of ${N} apps` | 600·N | App đang chạy: như #12; app sau: Not started |
| 15 | lô Hard refresh `hardRefreshSel` `:727-732` | `Hard refresh of ${N} apps` | 90·⌈N/3⌉ | App chưa chạy: bỏ |
| 16 | Ask Claude `ask` `:931-932` | `Opening Claude Code` | 120 | `huyDuoc:false` (Q-A2) |

5. **Rẽ nhánh theo kết quả**: xét `r.huy` **trước** `!r || !r.ok`/`k.loi` ở `sync` `:681-695`, `plan` `:581`, `runJob` `:589-590`, `freshPlan` `:745-748` (trả `{kq:'huy'}`), `syncOne` `:854`, `hardRefresh` `:716`, `links`, `why`, `readOnce`, Download. Huỷ không bao giờ ra toast `err`.
6. **Lô (D-103, Q-A4)**:
   - `LO_TT` `:866` thêm `huy: ['warn','Sent, not checked']` (Sync đã gửi, chưa xem xong), `khong_ro: ['warn','May have been sent']` (bị giết lúc gửi).
   - App chưa gửi: `tt/kq = 'khong'` (Not started, có sẵn). `chua_gui` từ bia mộ của cầu cũng thành `khong`.
   - `batchDone` `:867-874`: khi huỷ, câu đầu «Cancelled. ${k} of ${N} apps were already sent to Argo.» (Sync) / «… were already restarted.» / «… already reloaded.»; có `khong_ro` thì thêm «${m} may have been sent — check Argo.» Giữ nút Details. `baoHuy:false` cho mọi tác vụ lô (toast tổng là của màn).
   - `LO.dang` vẫn tắt trong `finally` (hợp đồng AC-322/330 với vo giữ nguyên).
7. **Bẫy đã biết, giữ nguyên**: lô chụp `E` lúc bấm (AC-324); `freshPlan` trước mỗi POST `/argo/sync` (AC-325); hết phiên PROD giữa lô (AC-327) — sau PR #17 là `prod_access`.

### Test receipt (chứa chuỗi `AC-480b`): tệp mới `man/argo/tests/argo_tac_vu.test.cjs`
Dựng như `argo_lo.test.cjs` (nạp `ui/chung.js` thật bằng `vm.createContext(window)`, cầu giả), dùng `tests/tac_vu_gia.cjs` của vo (`cauGia({tre, tra})`, đồng hồ giả, hiểu `/tac-vu/huy`). Tệp riêng vì `argo_lo.test.cjs` bọc fetch mãi ở các test AC-327 cuối tệp.
Mỗi dòng xảy ra thì sai:
1. Với từng thao tác #1–#16: trong lúc cầu giả treo 5 s, `jigTasks()` không có phần tử `nhan` đúng chữ bảng trên, `man === 'argo'`; hoặc request tới cầu giả thiếu `X-Jig-Task`; sau khi xong `jigTasks()` không rỗng.
2. Request của app Project khác (workspace 2 Project) thiếu `X-Jig-Project` của app.
3. `jigTaskHuy(id)` mà không có `POST /tac-vu/huy {id}`; hoặc sau đó có toast `err` hay chữ «cannot be reached».
4. Lô Sync 5 app (pool 3), huỷ sau khi app 2 đã gửi: có `POST /argo/sync` cho app 4–5; toast tổng không có «Cancelled. 2 of 5 apps were already sent to Argo.»; Details không có «Not started».
5. Restart một app, huỷ khi đang chờ pod: có GET `tien-do` mang `X-Jig-Task`; toast không có «Done so far».
6. `load` huỷ khi bảng đã có dữ liệu: bảng cũ bị thay bằng ô lỗi.
7. Ask Claude: `jigTasks()[0].huyDuoc !== false`.
8. Cancel tới khi cầu đã trả kết quả thường: có toast «Cancelled».

**Lệnh:** `node --test --test-force-exit --test-timeout=30000 man/argo/tests/argo_tac_vu.test.cjs man/argo/tests/argo_lo.test.cjs man/argo/tests/argo_midnight.test.cjs`
Thêm `man/argo/tests/argo_tac_vu.test.cjs` vào `man/argo/tests/TESTS`.

### e2e (phiên LÀM chỉ viết, phiên khác chạy trên Mac)
Khối `KB.huy480` trong `tests/e2e_argo_midnight_wk.js`, chạy sau `KB.lo326`:
- Argo giả (`tests/e2e_argo_midnight_gia.py`) thêm cờ `$W/co/cham-<app>` = treo `/api/v1/applications/<app>` 20 s.
- (a) Restart pods `sit-pay-order-svc` với cờ `khong-ready-…` (pod không bao giờ Ready); chờ dải topbar (≥ 8 s), bấm Cancel. Trong 2 s: dải mất, toast có «Cancelled» và «Done so far», không toast đỏ; `argo.jsonl` không có DELETE nào sau lúc bấm; Activity có dòng `argo-delete` `huy`.
- (b) Why? của app có cờ `cham-`: rail Argo có `.chay`; Cancel; không có «Argo cannot be reached».
- `tests/e2e_argo_midnight_wk.sh`: thêm phần đếm DELETE của khối (memory AC-328: `.sh` phải sửa cùng).
Chạy: `SAS_JIG_THU_MUC=jig-check/argo-480 CONG=8690 python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh`.

### units.toml
```toml
[[unit]]
id = "AC-480b"
type = "AC"
fr = ["FR-265", "FR-263", "FR-266"]
chu = "jig-svc-argo"
title = "Trang Argo: 16 thao tác khai JIG.task (nhãn, han, nguon Argo CD; Ask Claude huyDuoc:false); get/post không biến huỷ thành «Jig cannot be reached»; lô báo phần đã gửi (Q-A4), việc xoá báo Done so far"
scope = ["man/argo/trang/argo.js", "man/argo/tests/argo_tac_vu.test.cjs", "man/argo/tests/argo_lo.test.cjs", "man/argo/tests/argo_midnight.test.cjs", "man/argo/tests/TESTS", "tests/e2e_argo_midnight_wk.js", "tests/e2e_argo_midnight_wk.sh", "tests/e2e_argo_midnight_gia.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-480b man/argo/tests/argo_tac_vu.test.cjs"
falsifier = "jigTasks() thiếu nhãn đúng hay request thiếu X-Jig-Task/X-Jig-Project trong lúc chờ; Cancel không POST /tac-vu/huy; có toast err sau Cancel; lô Sync 5 huỷ sau app 2 mà app 4-5 có POST /argo/sync hay toast thiếu «Cancelled. 2 of 5»; GET tien-do mang X-Jig-Task; Ask Claude có Cancel"
needs = ["machine"]
```
Nếu badge mới («Sent, not checked», «May have been sent») hay câu huỷ rơi vào trạng thái đo 1:1 nào, lead thêm `tests/proto/mien_tru.json` vào scope và regex M-A12 (memory AC-321). Dự kiến **không** (không trạng thái đo nào có lô bị huỷ).

### pham-vi.md
Không dòng mới (trang không có luồng hay biến cầu).

### Cần chủ khác
- vo: AC-470 (`JIG.task`, `t.get/post {du_an}`, khuôn huỷ, `jigTasks`/`jigTaskHuy` trong DOM giả, `tests/tac_vu_gia.cjs`), AC-476 (huỷ cầu trước, abort sau 1,5 s). Không cần `JIG.sleep(ms, signal)` (dùng `nap` cục bộ).
- Stack: không đổi.

---

## Chồng với nhánh khác (cho lead xếp rebase)
| Nhánh, AC | Vùng chung với 480 | Cách giữ |
|---|---|---|
| PR #17 AC-381 | `argo.py:62-68` `child_env` (prod_session → prod_access/Keychain), `PLAN_ENV` | 480a sửa `child()` ngay dưới; giữ `env=child_env(...)` khi đổi sang `child_run` |
| PR #17 AC-379 | `cum.py` `prod_ready` (con `argo_token.py san-sang prod`) | Con mới này nằm trong luồng `prod_access` (`runner.task("")`, Lõi L1): không khai tác vụ; nếu gọi `subprocess.run` thì đổi sang `child_run` ngay lúc làm 379 |
| PR #17 AC-380 | `argo.js` trạng thái quyền trên nút, `/argo/quyen` | 480b bọc thêm chỗ gọi; không chung dòng |
| N2 AC-511 | `find_app`, `argo_list` | 480a không sửa thân `find_app`, chỉ người gọi (mục 5) |
| N2 AC-512 | `argo_log.target`, route `/argo/log/c`, `containers()` `argo.js:1142` | `/argo/log/c` đi qua `child()` → tự huỷ được; `containers()` nhận `t` của tác vụ log |
| N2 AC-513 | `argo_xoa.work` (health giữa bước), `argo.js` lô không đọc lại bảng | 480a sửa vòng chờ cùng hàm: làm sau 513 |
| N2 AC-514 | đệm can-i `argo-cani` trong `argo_xoa` | kết quả huỷ có `loi` → không vào đệm; kiểm lại khi rebase |
