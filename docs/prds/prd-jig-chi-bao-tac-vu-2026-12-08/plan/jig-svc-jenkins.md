# Plan: phần màn Jenkins (jig-svc-jenkins), PRD chỉ báo tác vụ, 2026-12-11

Mã đọc: worktree `jig-app-chi-bao` (7f9388d = origin/main). Đối chiếu chồng:
- `origin/perf/tang-toc-2026-12-08` (PR #16, 6c45270) và `origin/feat/bo-phien-prod-2026-12-08` (PR #17, 3ffdc3c). Hai nhánh này hôm nay **không** sửa `man/jenkins/cau/jenkins.py`, `man/jenkins/trang/jenkins.js`, `nguon/jenkins/waiting_src.py`, cũng không sửa `wf.py:34-45` (`run`). Chúng chỉ sửa `wf.py:76-90` (`details`), `wf_cfm.py`, `jenkins_cfm.py`, `bang.py`, `tests/post_trang.test.cjs` (bỏ `secret.js`, regex không đổi).
- Nhưng PR #17 **chưa làm** AC-373, AC-374, AC-375 của jenkins. Theo plan PR #17 (`docs/prds/prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-jenkins.md`), ba AC đó sửa đúng vùng của AC-478: `replay_begin` `:401-405` (học 403, AC-374), `rebuild` `:448-455` (bỏ `prod_session.gate`, AC-375), `jenkins.js` (quyền Build/Replay, nhãn `TT` `:24`). Vì vậy số dòng dưới đây là của 7f9388d, **tên hàm** là thứ giữ. Phiên LÀM đọc lại số dòng sau khi rebase.
- PRD tăng tốc Nhóm 2 (`jig-app-tang-toc-2`): AC-506 và AC-507 sửa `nguon/jenkins/waiting_src.py` (thêm `read_urls`) và `jenkins_cfm.py`. Không sửa `waiting_src.run` `:20-29`. Ai vào sau thì giữ `child_run` trong `run`. Không chạm `jenkins.js` (plan git `:242` ghi rõ).

Hợp đồng dùng: `xet/jig-svc-loi.md` «§5.1 bản sửa» (`runner.task`, `cancelled()`, `child_run`, `HUY_TRUOC=130`, `HUY_DO=131`, `classify` → `kieu:"huy"` trước mọi luật), Q-L1 (kết quả huỷ `{loi:"Cancelled.", huy:true}`, thêm `khong_ro:true` khi ghi đã ra), `xet/jig-svc-vo.md` «Hợp đồng `JIG.task` sau vòng 2» (`t.fetch` giữ header của người gọi, abort → Response JSON huỷ; V1: huỷ cầu trước, abort sau 1,5 s), V3/AC-486 (`activity.write_res` 130 → `huy`, 131 → `khong_ro`).

Chốt Authority dùng: Q1-e (Trigger chỉ lên rail lúc gửi), Q1-f (câu «Cancelled. k of n builds were already triggered. X may have been triggered — check Jenkins.»), Q1-g (mục không rõ tự đọc lại một lần, ở đây là `poll.now()`).

## Bảng

| AC | Tệp chính | Test receipt | Phụ thuộc | Cỡ |
|---|---|---|---|---|
| AC-478 | `man/jenkins/cau/jenkins.py`, `man/jenkins/trang/jenkins.js`, `nguon/jenkins/wf.py:34-45`, `nguon/jenkins/waiting_src.py:20-29` | `man/jenkins/tests/tac_vu_jenkins.py` (mới), `man/jenkins/tests/jenkins_midnight.test.cjs` (thêm 5 ca), hồi quy `khong_tu_duyet.py`, `jenkins_replay.py`, `jenkins_hang.py`, `tests/post_trang.test.cjs` | AC-474, AC-475 (lõi); AC-470, AC-476, AC-486 (vo); PR #17 đã vào main (AC-373, AC-374, AC-375); AC-506, AC-507 (không chặn) | M |

## AC-478: Plan, Trigger (pha gửi), Replay, Helm, Rebuild khai `JIG.task`; huỷ không hiện «Gate not passed»/«Batch stopped»

### 1. Cầu: `man/jenkins/cau/jenkins.py`

Hằng mới ở đầu tệp (gần `:28`): `HUY = {"loi": "Cancelled.", "huy": True}`. Hàm nhỏ `_huy(rc) -> bool`: `rc in (runner.HUY_TRUOC, runner.HUY_DO) or runner.cancelled()`.

**`build_plan` `:130-174` (T1, và đường Rebuild):**
- `:151-154` gate: trước nhánh `rc != 0` thêm `if _huy(rc): return dict(HUY)`. Không còn «Gate not passed» khi huỷ (falsifier 6).
- Vòng `:157-171`: đầu mỗi vòng `if runner.cancelled(): return dict(HUY)`. Sau `trigger` (in param, không `--yes`) `:165`: `if _huy(rc): return dict(HUY)` trước nhánh «the job rejected these params» `:166`. Sau `state` `:168`: `if runner.cancelled(): return dict(HUY)` (rc của `state` hôm nay bị bỏ qua).
- Kế hoạch chưa lưu nên huỷ không để lại gì (không ghi `plans`).

**`run_batch` `:194-264` (T2, T5):**
- Đầu hàm (`:197-198`): `v["tong"] = len(job_plan["muc"])`, `v["xong"] = 0`, `v["gui_xong"] = False`.
- Gate kiểm lại `:207-212`: `if _huy(rc):` → `add("Cancelled. Nothing was POSTed.")`, `v["trang_thai"] = "huy"`, `v["gui_xong"] = True`, `return`. Đặt trước nhánh «Could not recheck the gate» `:209`.
- Vòng gửi `:219-234`:
  - đầu vòng: `if runner.cancelled():` → `_cancel(v, add, None)`, `return`;
  - trước `trigger --yes` `:220`: `v["dang_gui"] = m["ten"]; save_jobs(job_code)`;
  - sau `trigger` (trước nhánh `khong_ro` `:226`): `if _huy(rc) and not search:` → `_cancel(v, add, m["ten"] if rc == runner.HUY_DO else None)`, `return`. rc 131 = con đã mở, có thể đã POST: nêu tên repo. rc 130 = chưa mở con: không nêu;
  - sau `url.append(...)` `:234`: `v["xong"] = len(url)`, `v.pop("dang_gui", None)`.
- `_cancel(v, add, maybe)` (hàm mới, cạnh `wait_done` `:177`) ghi log đúng câu Q1-f: `Cancelled. {xong} of {tong} builds were already triggered.` cộng ` {maybe} may have been triggered — check Jenkins.` khi có `maybe`. Rồi `v["trang_thai"] = "huy"`, `v["gui_xong"] = True`, `v["khong_ro"] = maybe or ""`. Không ghi «Batch stopped».
- `activity.log_action` `:225` giữ nguyên lời gọi `activity.write_res(rc or 1, out)`. Sau AC-486, 131 ghi `khong_ro`, 130 ghi `huy`. Màn không tự đổi.
- **Hết pha gửi** (`:235`, ngay sau `v["build"] = url`): `v["gui_xong"] = True; v.pop("dang_gui", None); save_jobs(job_code)`. Rồi bọc phần `:236-257` (MANUAL_APPROVE, auto-approve, watch, `wait_done`) trong `with runner.task(""):`, đúng L1 của lõi. Mở và đóng trong cùng luồng `run_batch`. Cancel tới muộn không giết `autoapprove` hay `watch` (falsifier 8).
- `finally` `:258-262` không đổi (`job_lock.release()` chạy cả khi `huy`).

**`load_jobs` `:52-65`:** không phải sửa (`huy` khác `dang_chay`). Job cũ không có `gui_xong`: trang coi `trang_thai != "dang_chay"` là hết pha gửi.

**`begin` `:267-290`:** khởi tạo `jobs[job_code]` `:287` thêm `"gui_xong": False, "xong": 0, "tong": len(job_plan["muc"])`, để `/viec` đọc ngay sau POST đã có khoá. `owner.spawn` `:289` giữ nguyên: luồng mang `id` qua `copy_context` (`cau/owner.py:47`). Đây chính là cơ chế làm pha gửi huỷ được.

**`replay_plan` `:371-380` và `_replay_items` `:299-368` (đọc của T3, T4):** một chỗ duy nhất ở `replay_plan` `:373-375`: `if isinstance(got, dict) and runner.cancelled(): return dict(HUY)`. Lý do: `wf.details` (`:314`), `wf.restart_view` (`:337`), `wf.replay_view` (`:351`) bị huỷ đều đi ra một nhánh `return {"loi": …}`. Kiểm ở cửa ra thì đủ, không phải sửa 7 nhánh.

**`replay_begin` `:382-415` (gửi của T3, T4):**
- Đầu vòng `:396`: `if runner.cancelled(): break`.
- Sau `wf.restart_run`/`wf.replay_run` `:400`: `r.get("kieu") == "huy"` (classify sau AC-474) → ghi `activity.log_action("trigger", "khong_ro" if r.get("khong_ro") else "huy", …)`, đặt `maybe = m["repo"]` khi `khong_ro`, rồi `break`. Không ghi mục vào `ket_qua` như lỗi đỏ.
- Vòng chờ số build `:407-411`: thêm `if runner.cancelled(): break` (build đã gửi xong nên vẫn là `ok`, chỉ thiếu số).
- Trả: thêm `"xong": len([x for x in out if not x.get("loi")]), "tong": len(plan["muc"])`. Bị huỷ thì thêm `"huy": True` và `"khong_ro": maybe or ""`.
- AC-374 (PR #17) thêm `learn_denied` ở cùng chỗ `:401-405`. Rebase thì giữ cả hai: nhánh `huy` đứng **trước** nhánh `quyen`.

**`rebuild_view` `:434-441` (đọc của T5):** sau `original_params` `:440`: `if r.get("loi") and runner.cancelled(): return dict(HUY)`.

**`rebuild` `:444-475` (gửi của T5):**
- Sau `original_params` `:468-469`: như trên.
- `:471-473`: `if p.get("huy"): return dict(HUY)` đứng trước nhánh `loi/chan`, kẻo ra «Gate not passed.».
- `begin` `:474` → `run_batch`: giống T2 với `tong=1`.
- Dòng `prod_session.gate` `:455` do AC-375 gỡ trước. Không đụng trong AC-478.

### 2. Nguồn: `nguon/jenkins/wf.py`, `nguon/jenkins/waiting_src.py` (L8 của lõi)
- `wf.run` `:34-45`: `subprocess.run(...)` → `rc, out, err = runner.child_run([sys.executable, WF, *args], limit, stdin=stdin, cwd=str(config.ROOT), env=owner.child_env(""))`. 124 giữ câu «Not finished after …». 130/131 trả `(rc, out + err)` nguyên, để `classify` thấy rc. Bỏ `except subprocess.TimeoutExpired`. `import runner` từ `cau` (wf.py đã import `runner` cho `classify`, `:128-133`).
- `waiting_src.run` `:20-29`: như trên, `env=owner.child_env(project, **({"JIG_KIEM_LAI": "1"} if new else {}))`. Waiting (AC-477 của cho) hưởng Cancel qua đây, nhưng không phải chờ nhau.

### 3. Trang: `man/jenkins/trang/jenkins.js`
- `TT_ST` `:22`: thêm `huy: 'cancelled'`.
- `call(path, body, da)` `:31-37` → `call(path, body, da, t)`: có `t` thì dùng `t.fetch(path, opts)` (giữ `X-Jig-Project` của `headers`, vo V2) thay `W.fetch`. `catch` khi `t && t.huy` trả `{ huy: true, loi: 'Cancelled.' }`, không trả «Jig cannot be reached.» (mục 8 của XÉT §2).
- `busyCall(why, path, payload, da)` `:391` → thêm tham số cuối `t`. **Giữ chữ `busyCall('<câu>', '/x', …)` ở mọi chỗ gọi**: `tests/post_trang.test.cjs:20,38` (không phải tệp của tôi) bắt đường POST bằng regex này. Không đổi sang `t.post('/x')`.
- Hàm nhỏ `sendPhase(t, id, da)` (mới, cạnh `buildNo` `:517`): mỗi giây `t.get('/viec/'+id, { du_an: da })`, gọi `t.tien(v.xong||0, v.tong||0)`, dừng khi `v.gui_xong || v.trang_thai !== 'dang_chay' || v.loi`. Khi `t.huy`: thôi dùng `t`, đọc lần cuối bằng `call('/viec/'+id, null, da)` **không** mang `X-Jig-Task`. Lý do: lõi giữ bia mộ `id` 30 phút, và request tới muộn mang `id` đã huỷ sẽ nhận `{huy:true}` ngay mà không chạy, nên không đọc được kết quả cuối. Chờ tối đa 1,5 s cho `trang_thai` thành `huy`.

| # | Chỗ | Bọc | `opts` |
|---|---|---|---|
| T1 | `step2` `:713` | `JIG.task(\`Checking the gate for ${n} service${n>1?'s':''}\`, (t) => busyCall('Jig is checking the gate', '/ke-hoach', …, da, t), …)`. `k.huy` → `step1()` (về chọn service), không callout đỏ. Toast «Cancelled.» là của `JIG.task`. | `han:120, nguon:'Jenkins, GitLab'` |
| T2 | `go.onclick` `:732-745` | `JIG.task(\`Triggering ${n} builds\`, async (t) => { r = busyCall('A trigger batch is being sent', '/chay', …, da, t); nếu r.viec: đóng drawer, followBatch như cũ, rồi `v = await sendPhase(t, r.viec, da)`; trả {r, v} })`. Sau task: `v.trang_thai==='huy'` → `JIG.toast(câu Q1-f, 'info')` dựng từ `v.xong`, `v.tong`, `v.khong_ro`, rồi `poll.now()` (Q1-g). `r.huy` (POST /chay bị huỷ trước khi trả) → câu huỷ của vo. Toast «Triggered N builds» `:744` chỉ hiện khi không huỷ. | `han:120, nguon:'Jenkins', lo:{one:'build',many:'builds',done:'triggered'}, baoHuy:false` |
| T3 | `replayFlow` `:397`, `sendReplay` `:421` | Kế hoạch: `JIG.task('Reading the replay plan', …)`. `p.huy` → return, không toast đỏ. Gửi: `JIG.task(\`Replaying ${n} build${s}\`, …)`. `k.huy` → toast info «Cancelled. {xong} of {tong} builds were already replayed.» cộng «{khong_ro} may have been replayed — check Jenkins.», vẫn toast phần `made` như cũ và `poll.now()`. | `han:90` / `han:120`, `nguon:'Jenkins'`, gửi có `baoHuy:false` |
| T4 | `rerun` helm `:439`, `sendReplay('/jenkins/helm')` `:443` | `'Reading the Helm plan'` / `'Retriggering Helm'`, như T3. | `han:90, nguon:'Jenkins'` |
| T5 | `rerun` rebuild `:448-450` (GET), `:459-464` (POST + `buildNo`) | Đọc: `JIG.task('Reading the build parameters', (t) => call(url, null, j.da, t))`. Gửi: `JIG.task(\`Rebuilding ${svc}\`, …)`, trong đó `buildNo(id, da, svc, t)` dừng ở `gui_xong` như `sendPhase`. Huỷ → toast info như T2 với `tong=1`. | `han:60` / `han:120`, `nguon:'Jenkins'`, gửi có `baoHuy:false` |

- Hộp guard và modal (`JIG.guard`, `JIG.modal`, `codeMode`) nằm **ngoài** `JIG.task` (D-105): mỗi task chỉ bọc lượt gọi cầu.
- Không khai: poll 10 s, Refresh, `/toi`, `/jenkins/so-sanh`, Why?, log chảy, History, `/tags?repo=`, khung theo dõi lô (`followBatch`) sau pha gửi (Q1-e).

### 4. Test receipt (tệp chứa chuỗi `AC-478`)

**`man/jenkins/tests/tac_vu_jenkins.py` (mới, khoảng 150 dòng).** Theo khuôn `khong_tu_duyet.py`: thư mục tạm, `HOME`, `DEVOPS_TOOL_HOME`, `CAU_PORT=8398`, có tệp `jenkins/scripts/jenkins.py` giả để qua kiểm `is_file`. Đặt `runner.JK` và `wf.WF`/`waiting_src.SCRIPT` về script giả: `trigger … --yes` ghi tệp đánh dấu `<repo>.sent` rồi ngủ theo biến môi trường, `gate` in dòng `✅`, có chế độ đẻ cháu `sleep 60`. Huỷ bằng `runner.cancel(id)` từ luồng khác. Mỗi ca in `ok`/`HONG`, exit 1 khi có HONG. Ca (falsifier 5–9 của XÉT §3):
1. `run_batch` 3 repo trong `runner.task(id)`, huỷ khi repo 2 đang gửi: `api3.sent` tồn tại → HONG; `trang_thai != "huy"` → HONG; log thiếu «1 of 3» hay «may have been triggered» → HONG; `job_lock` còn khoá → HONG.
2. Huỷ trong gate kiểm lại: log có «Could not recheck» hay `trang_thai == "loi"` → HONG.
3. `build_plan` với gate giả ngủ 5 s, huỷ ở 0,5 s: kết quả có `chan`, «Gate not passed» hay «rejected these params», hoặc thiếu `huy` → HONG.
4. `replay_begin` 3 build (`wf.replay_run` giả), huỷ khi build 2 đang gửi: `replay-chay` của build 3 được gọi → HONG; trả thiếu `xong:1, tong:3, huy:true` → HONG.
5. Huỷ sau khi `run_batch` sang auto-approve (env PT): tiến trình `autoapprove` giả chết → HONG (luồng nền đã rời `id`).
6. `wf.run` và `waiting_src.run` với lệnh giả có cháu `sleep 60`, huỷ: sau 2 s `os.killpg(pgid, 0)` không ném → HONG.

**`man/jenkins/tests/jenkins_midnight.test.cjs` (thêm 5 ca, dùng `tests/tac_vu_gia.cjs` của vo, AC-470).** Falsifier 1–4 của XÉT §3, cộng một ca hồi quy:
1. Bấm «Trigger 3», ở 2 s `jigTasks()` không có `{nhan:'Triggering 3 builds', nguon:'Jenkins'}` → sai. `/viec` trả `gui_xong:true` mà 1,5 s sau `jigTasks()` còn phần tử đó → sai.
2. `/viec` ở `dang_chay` 30 s sau `gui_xong:true` (đang watch) mà `jigTasks()` còn tác vụ Jenkins → sai.
3. Huỷ lúc T1 chờ mà drawer có `.callout.err` hay toast lớp `err` → sai.
4. `/viec` trả `{trang_thai:'huy', xong:2, tong:5, khong_ro:'auth-service'}` mà toast không chứa «2 of 5» và «auth-service may have been triggered» → sai. Lần đọc `/viec` cuối mang `X-Jig-Task` → sai (bẫy bia mộ).
5. Mọi POST của T1–T5 trong fetch giả mang `X-Jig-Task` và giữ `X-Jig-Project` khi màn gộp Project → không thì sai.
- Đáp giả có sẵn `/viec` (`:75`, `:305`, `:406`) phải thêm `gui_xong` (hay `trang_thai` khác `dang_chay`). Không thì tác vụ T2/T5 treo suốt test và `jigDangDo` của ca sau đổi.

**Hồi quy, không sửa:** `khong_tu_duyet.py` (MANUAL_APPROVE giờ chạy trong `task("")`), `jenkins_replay.py`, `jenkins_hang.py` (`wf.run` mới), `jenkins_1_1_dom.test.cjs` (so 1:1: `JIG.task` không đổi DOM màn; dải nằm ở shell), `tests/post_trang.test.cjs`.

**Lệnh:**
```
python3 tools/bien_lai.py AC-478 man/jenkins/tests/tac_vu_jenkins.py man/jenkins/tests/jenkins_midnight.test.cjs man/jenkins/tests/khong_tu_duyet.py man/jenkins/tests/jenkins_replay.py man/jenkins/tests/jenkins_hang.py
```
Thêm một dòng vào `man/jenkins/tests/TESTS`: `man/jenkins/tests/tac_vu_jenkins.py  # AC-478 huỷ pha gửi, rời tác vụ sau pha gửi, child_run`. Thêm vào `nguon/jenkins/TESTS`: cùng tệp, ghi chú `wf.run, waiting_src.run qua child_run`.

### 5. E2E
Không có E2E riêng (falsifier đo bằng `jigTasks()`, header `X-Jig-Task`, theo V9 của PRD §5). Phiên LÀM không viết E2E. Nếu lead muốn thử tay trên Mac: Trigger 3 repo SIT ở bản sao `~/jig-check/sync-jenkins`, bấm Cancel ở dải khi repo 2 đang gửi. Việc này cho phiên khác làm.

### 6. Phụ thuộc và thứ tự
- **Phải có trước:**
  - AC-474 (`task`, `cancelled`, `child_run`, `classify` → `huy`, `HUY_TRUOC/HUY_DO`, bia mộ);
  - AC-475 (không bắt buộc cho đúng, vì jenkins không gọi urllib trong cầu, nhưng cùng đợt lõi);
  - AC-470 (`JIG.task`, `t.fetch`, `t.get {du_an}`, `jigTasks`, `tests/tac_vu_gia.cjs`);
  - AC-476 (huỷ cầu trước, abort sau 1,5 s).
- **Nên có trước:** AC-486 (`write_res`). Thiếu nó thì Activity ghi trigger rc 131 thành «failed». Test của tôi không đo Activity, nên không chặn.
- **PR #17 vào main trước** (AC-373, AC-374, AC-375 đổi `rebuild`, `replay_begin`, `jenkins.js`). Rebase rồi đọc lại số dòng.
- **AC-506, AC-507 (tăng tốc Nhóm 2):** không chặn. Cùng tệp `waiting_src.py` nhưng khác hàm. Ai vào sau thì giữ `child_run` ở `run`.
- AC-477 (cho) không phải chờ AC-478 và ngược lại.
- **Cỡ M:** cầu khoảng 50 dòng, nguồn khoảng 8 dòng, trang khoảng 60 dòng, test khoảng 150 dòng Python cộng 5 ca DOM.

### 7. Khai đơn vị `.shield/units.toml` (lead khai)
```toml
[[unit]]
id = "AC-478"
type = "AC"
fr = ["FR-265", "FR-263", "FR-266"]
chu = "jig-svc-jenkins"
title = "Jenkins khai JIG.task: Check gate, Trigger (pha gửi), Replay, Helm, Rebuild; huỷ không báo «Gate not passed»/«Batch stopped»; wf.run, waiting_src.run qua child_run"
scope = ["man/jenkins/cau/jenkins.py", "man/jenkins/trang/jenkins.js", "nguon/jenkins/wf.py", "nguon/jenkins/waiting_src.py", "man/jenkins/tests/**", "nguon/jenkins/TESTS"]
receipt_cmd = "python3 tools/bien_lai.py AC-478 man/jenkins/tests/tac_vu_jenkins.py man/jenkins/tests/jenkins_midnight.test.cjs man/jenkins/tests/khong_tu_duyet.py man/jenkins/tests/jenkins_replay.py man/jenkins/tests/jenkins_hang.py"
falsifier = "Huỷ lô Trigger 3 repo khi repo 2 đang gửi mà repo 3 vẫn được gửi, hay trang_thai khác huy, hay câu thiếu «1 of 3»/«may have been triggered»; huỷ Check gate mà ra «Gate not passed» hay callout đỏ; Cancel sau gui_xong mà autoapprove chết; /viec gui_xong mà jigTasks() còn tác vụ sau 1,5 s"
after = ["AC-474", "AC-470", "AC-476"]
```
Không cần `needs = ["machine"]`: không có E2E.

### 8. Dòng cần khai trong `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (lead sửa)
- `:18` `jenkins.begin()`: thêm «luồng `run_batch` mang `id` tác vụ của `POST /chay` (hay `/jenkins/rebuild`) qua `copy_context` tới hết pha gửi (gate kiểm lại + `trigger --yes`). Sau đó `with runner.task("")`: auto-approve, watch không bị Cancel (AC-478)». Cột test thêm `man/jenkins/tests/tac_vu_jenkins.py`.
- `:25` `waiting_src.run()` và `:41` `wf.run()`: «tiến trình con chạy qua `runner.child_run` (nhóm riêng, đăng ký theo `id` tác vụ). Env vẫn `owner.child_env(project)`, Project không đổi». Test thêm `tac_vu_jenkins.py`.
- `:87` `jenkins.jobs`: thêm khoá `gui_xong`, `xong`, `tong`, `dang_gui`, `khong_ro`, trạng thái `huy`. Vẫn theo Project như cũ.

### 9. Stack
Không đổi. Python chuẩn (`contextvars` đã có ở lõi), JS thuần. Không thêm thư viện.

### 10. Câu hỏi còn mở
- Không có câu cho Authority. Q1-e, Q1-f đã chốt.
- Cho lead: AC-486 (`write_res`) nên xếp trước AC-478, để Activity không ghi «failed» cho trigger bị huỷ lúc đang gửi. Không bắt buộc cho receipt.
