# PLAN jig-svc-argo — Argo theo lô (FR-216, FR-217; AC-319 đến AC-328), 2026-12-02

Mã đọc ở worktree factory-agent-jig-sua/cfm-devops-console, nhánh jig-2.0.1, commit 11f3c64. Số dòng bên dưới là của commit này. AC làm trước sẽ đẩy số dòng của AC sau: phiên LÀM tìm theo tên hàm hoặc chuỗi được trích.
Chốt thêm của lead đã áp: Hard refresh không ghi Activity (Q-5); trần 5 app chỉ ở PROD; đang chạy lô thì không đổi được env, nên `busy()` phải đúng suốt lô.

## 0. Tóm tắt
- **Stack:** không đổi. Chỉ dùng JS ES module, Python stdlib, `node --test` và các test Python đang có.
- **Lõi:** không chạm (`cau/server.py`, `cau/routes.py`, `cau/runner.py`, `cau/prod_session.py`, `cau/confirm.py`, `cau/activity.py`).
- **Tệp của Argo:** `man/argo/trang/argo.js`, `argo.css`; `man/argo/cau/__init__.py`, `argo.py`, `argo_xoa.py`; `argo_token.py`; `man/argo/tests/*`.
- **Test mồ côi, được coi là test của đơn vị:** `tests/argo_sync.py`, `tests/argo_xoa.py`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_gia.py`.
- **Cần lead hay người giữ phần chung:**
  - thêm dòng **M-A12** vào §9 của `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` (cạnh dòng 731, M-A11);
  - thêm regex M-A12 vào `tests/proto/mien_tru.json`. `so.py:69` từ chối mã không có trong §9. Cả hai tệp đều mồ côi; theo D-70, regex đi qua người giữ phần chung.

  Argo đề xuất nội dung regex trong commit của AC-319.
- **Tệp test trang mới:** `man/argo/tests/argo_lo.test.cjs`, khai vào `man/argo/tests/TESTS`.
  - Lý do: cầu giả trong `argo_midnight.test.cjs:84-113` trả cùng một mã `ke-sync` hay `ke-<viec>` cho mọi app, và không giữ treo được yêu cầu. Sửa nó thì phải sửa lại 20 test 1.22 đang xanh.
  - Tệp mới chép phần dựng DOM giả (dòng 1-127). Cầu giả mới có:
    - mã kế hoạch riêng cho từng app (`ke-<viec>-<app>`);
    - hàng chờ giữ treo theo đường (`treo['/argo/sync']`);
    - đếm số yêu cầu đang chờ cao nhất;
    - `Date.now` giả;
    - 6 app SIT và 7 app PROD, có địa chỉ và token.
  - `argo_midnight.test.cjs` chỉ sửa ở dòng 444 (AC-328).
- **Chung tệp, KHÔNG chạy song song được:** mọi AC từ 319 tới 328 đều sửa `man/argo/trang/argo.js`, nên phải làm **tuần tự**.
  - Ngoài ra AC-319..327 cùng sửa `argo_lo.test.cjs`.
  - AC-322, AC-325 và AC-328 cùng sửa `man/argo/cau/argo.py`.
  - AC-325 và AC-323 cùng sửa `tests/argo_sync.py` và `tests/argo_xoa.py`.
  - AC-328 sửa `argo_cau_midnight.py`.
  - AC-319, AC-322 và AC-328 sửa `trang_thai.cjs`.
- **Thứ tự đề xuất** (khác lead một điểm):
  1. **AC-328 chạy song song với các AC của vo.** Nó không cần thứ gì của vo, vì Hard refresh lỗi thì dùng `JIG.toast` cũ. Cụm PROD không có phiên thì cầu trả `can_phien_prod`, và toast Sign in tới khi AC-329 xong.
  2. AC-319, AC-320, AC-321 sau **AC-332** (`.check:disabled`, `.selbar`).
  3. AC-322, AC-323, AC-324, AC-325, AC-326, AC-327 sau **AC-331** (toast có action) và **AC-329** (toast Sign in to PROD); AC-324 và AC-327 cần thêm **AC-330**.

  Chuỗi đầy đủ: (vo 331, 332, 329, 330 ‖ argo 328) → 319 → 320 → 321 → 322 → 323 → 324 → 325 → 326 → 327.
- **Cỡ cả gói:** M–L. Từng AC đều S hay M, ghi ở từng mục.

## 1. Hạ tầng chung, làm trong AC đầu tiên cần nó
Ghi ở đây để phiên LÀM không phải dò lại.
- **Trạng thái lô:** biến cấp module `const LO = { dang: false, ds: [] }`, đặt cạnh `JOBS` (argo.js:55). Đặt cấp module chứ không đặt trong `render`, để rời màn và vào lại vẫn thấy.
- **`busy()` (argo.js:78):** đổi thành `LO.dang ? 'an Argo batch that is still running' : [...JOBS...]`.
  - `LO.dang` bật **trước** lần POST `.../mo` đầu tiên và tắt **sau** toast tổng.
  - Đây là hợp đồng với vo (AC-330, `jigDangDo`).
- **`JIG.argo` (argo.js:75):** thêm khoá `LO`. Test dòng 466 chỉ khoá tên toàn cục mới, không khoá thuộc tính.
- **Env của lô:** chụp `E = JIG.env` lúc bấm, rồi gửi `xac_nhan: E` cho mọi app. Không đọc `JIG.env` giữa lô.
  - Lý do: `W.nhanEnv` (ui/jig.js:190) gọi `pick(k, false)`, mà đường này bỏ qua `busy`. Shell đẩy env thì `JIG.env` đổi giữa lô.
  - Đường một app (`runJob` argo.js:469, `sync` :555) đang đọc `JIG.env`. Lô không được dùng lại nguyên chỗ đó.
  - Ghi chú cho vo: `nhanEnv` khi bận vẫn đổi env. Ngoài phạm vi PRD này, có thể nêu sau.
- **`pool(n, xs, f)`:** hàm nhỏ trong argo.js, chạy tối đa n việc cùng lúc. Dùng cho mở kế hoạch (4), Sync (3), Hard refresh (3).
- **Không phụ thuộc `el`:** hàng đợi của lô không đọc `el`. Các hàm sẵn có như `load`, `redrawRow` đã tự thoát khi `!el.isConnected`. Vì vậy rời màn thì lô vẫn chạy, như PRD đòi.

---

## AC-328 — Hard refresh một app và theo lô (cỡ M)
**Phụ thuộc:** không có. Nút lô trên thanh chọn làm ở AC-321; ở AC này chỉ có hàm `hardRefreshMany(apps)` dùng `pool(3)`, được test gọi qua `JIG.argo` hay qua menu More.

**Tệp sẽ sửa:**
- **`argo_token.py`:**
  - `:372-373` `read_app(A, env, app, refresh)`: `refresh` nhận `False`, `True`/`"normal"` hoặc `"hard"`; query là `?refresh=hard` khi bằng `"hard"`.
  - `:679` `app_view(env, app, refresh)`: truyền tiếp xuống `read_app`. Khi là `"hard"` thì không đọc metadata của revision (dòng 686 chỉ cần cho hộp Sync).
  - `:743-744` nhánh CLI `app-xem`: `sys.argv[4:5] == ["cung"]` cho `"hard"`, `["moi"]` cho `"normal"`.
  - Không dùng POST, PUT hay `argocd --hard-refresh`.
- **`man/argo/cau/argo.py`:** sau `sync_state` (:126-129), thêm `hard_refresh(app)`:
  1. `find_app`; không có thì trả câu «not in the Argo list» như `sync_plan:110`.
  2. `refuse = prod_session.gate_cluster(env)`; có thì trả `refuse`. Token PROD chỉ có trong phiên (Q-3 đính chính); làm vậy để cầu trả `can_phien_prod` thay cho `dang-nhap` khó hiểu.
  3. `child("app-xem", env.lower(), app, "cung", limit=90)`.
  4. `runner.delete_buffer("argo-bang:" + env)` và `"argo-bang:" + env + ":" + repo`.
  5. `activity.log_event("ARGO-REFRESH", env, app, kq)`. Đây là log cầu, **không** phải `log_action`: Q-5, không vào Activity.
  6. Trả `{ok, app, env, health, sync}` hoặc `{loi, cau}` theo `READ_TEXT`; 403 thì `quyen`.
- **`man/argo/cau/__init__.py`:**
  - `:31-37` ROUTES thêm `("POST", "/argo/lam-moi"): lambda h, d: h._json(argo.hard_refresh(str(d["app"])))`;
  - `:45` thêm `"/argo/lam-moi"` vào tuple `project_post`;
  - `:49-50` **không** thêm vào PLANS hay PLAN_ENV;
  - `:6` thêm vào chú thích đường ở đầu argo.js.
- **`man/argo/trang/argo.js`:**
  - `:3-5` ghi M-A12 (phần menu: More có 8 mục, «Hard refresh» sau «Sync…»);
  - `:6-7` thêm `POST /argo/lam-moi` vào danh sách đường;
  - `more()` `:610-620` thêm `<button role="menuitem" data-act="hard" ${busy ? 'disabled' : ''}>${icon('refresh')}Hard refresh<span class="faint">Git & cluster</span></button>` sau Sync… Dùng icon có sẵn; chọn icon khác thì phải có trong bộ icon(), dòng 466 khoá việc này;
  - `doAct` `:651-667` thêm `if (act === 'hard') return hardRefresh(a)`;
  - hàm mới `hardRefresh(a)`, đặt cạnh `sync()` `:540`:
    - POST `/argo/lam-moi`, **không** gọi `JIG.confirm`;
    - `JOBS.set(key, {kind:'hard', done:false})` trong lúc chờ, để `busy()` đúng;
    - xong thì `load(true)`, toast `Hard refresh of <b>app</b> finished.`;
    - `can_phien_prod` thì im lặng, để vo lo (AC-329);
  - `hardRefreshMany(apps)` = `pool(3)` quanh hàm trên, trả số ok và lỗi. AC-321 nối nó vào nút trên thanh.
  - `rowHtml :186` có `job.kind !== 'sync'` thì vẽ khung tiến độ. Phải thêm điều kiện `&& job.kind !== 'hard'` để không vẽ khung bước, và dòng hiện badge «Refreshing» như `syncing`.

**Test:**
- **`man/argo/tests/argo_midnight.test.cjs:444`:** tên test «8 mục đúng thứ tự». Mảng mong đợi chèn `['Hard refreshGit & cluster', false]` sau `['Sync…Synced', true]`. Thêm một test: bấm Hard refresh → đúng 1 POST `/argo/lam-moi {app}`, không có `.backdrop [data-gate]`, toast finished.
- **`man/argo/tests/argo_lo.test.cjs` (tạo ở AC này, harness ở mục 0):** `hardRefreshMany` 4 app, cầu giả giữ treo `/argo/lam-moi` → số đang chờ cao nhất ≤3; thả hết → 4 POST, 0 POST `/argo/sync`, `/argo/xoa`; không có hộp gõ env.
- **`man/argo/tests/argo_cau_midnight.py`:**
  - `:134` `GOI.append(...)`: thêm phần tử thứ tư là query thô, `(port_name, cmd, path, query)`. Mọi chỗ đang dùng `g[0..2]` vẫn đúng.
  - Ca mới: `argo.hard_refresh("sit-…")` → Argo giả thấy đúng 1 `GET /api/v1/applications/<app>` với query `refresh=hard`, 0 POST/PUT/PATCH/DELETE; không có dòng nào trong jsonl Activity; log cầu có `ARGO-REFRESH`.
  - Ca PROD không phiên → `can_phien_prod` và 0 lời gọi tới cổng `pr` (khuôn như :458-465).
  - Ca 403 → `loi == "quyen"`.
- **`tests/argo_sync.py`:** không đổi.

**e2e (Mac qua tailscale):**
- `tests/e2e_argo_midnight_wk.js`: thêm khối «AC-328 Hard refresh».
  - Chạy: menu ⋯ của `sit-pay-ledger` › Hard refresh; rồi đọc `$W/argo.jsonl`.
  - Kỳ vọng: có `{m:'GET', p:'/api/v1/applications/sit-pay-ledger', q:'refresh=hard'}`, không có m nào là POST, PUT hay DELETE cho app đó sau mốc bấm.
  - `tests/e2e_argo_midnight_gia.py` đã ghi q (dòng 88), nên không cần sửa.
- Chạy trên Mac, nền:
  - `rsync` worktree sang Mac (`ssh -F ~/projects/phuonglh/.tailscale/ssh_config mac`);
  - `cd ~/cfm-devops-console && CONG=8662 RA=/tmp/jig-ag-ra /bin/bash tests/e2e_argo_midnight_wk.sh > /tmp/jig-ag-328.log 2>&1 &`;
  - không dùng 8301.
- **`trang_thai.cjs`:** trạng thái `menu` (:195) có sẵn và tự đo được 8 mục. Prototype có 7 mục, nên lệch rơi vào M-A12. Regex M-A12 cho `mien_tru.json`: `^chi_app \| .*menu.* \| +\| .*Hard refresh` (đề xuất; người giữ phần chung chốt).

**Thử một lần trên SIT** (rủi ro §8: quyền `applications, get` có đủ cho `refresh=hard` không):
1. Sau commit, chạy `deploy.sh` từ .203. Thoát Jig.app trên Mac rồi mở lại.
2. Màn Argo › env SIT › ⋯ của một app Healthy và Synced (ít rủi ro) › Hard refresh.
3. Kỳ vọng:
   - toast finished;
   - log cầu trên Mac (`LOG_FILE` của `cau/activity.py`) có dòng `ARGO-REFRESH SIT <app> ok`;
   - Argo UI (SIT) của app đó có «Last refreshed» vừa đổi;
   - Activity **không** có dòng mới.
4. Bị 403 thì toast phải là câu `quyen` có sẵn.
   - Ghi kết quả vào báo cáo AC-328 và vào MEMORY.
   - Báo lead: PRD cần đổi quyền Argo, Authority quyết; Jig không tự xin quyền.
5. Không thử trên PROD.

---

## AC-319 — Ô chọn mỗi dòng, chọn tất cả theo dòng đang hiện (cỡ S)
**Phụ thuộc:** AC-332 (vo: `.check:disabled`, `.selbar`). Lớp `.check` và `.row.sel` đã có ở `ui/ui.css:113,127-130`.

**Tệp sẽ sửa, `man/argo/trang/argo.js`:**
- `:3-5`: M-A12 thêm «cột ô chọn, thanh chọn nhiều».
- `:79` `st`: thêm `pick: new Set()`, gồm các `keyOf(a)`. `keyOf` đã gồm Project, nên chọn được xuyên Project.
- `drawHead` `:120`: ô đầu tiên `<span></span>` thành `<span><input type="checkbox" class="check" data-pick-all aria-label="Select all shown apps"></span>`.
  - Có trạng thái `indeterminate` khi chọn một phần các dòng đang hiện.
  - Ô này nằm trong cùng cột với nút mở rộng `.ag-exp`, để không đổi số cột của grid prototype. Nếu đặt chung ô bị chật thì thêm cột ở `argo.css` (lưới `.ag-row`), và đó vẫn là M-A12.
- `rowHtml` `:166-198`: trước nút `.ag-exp` `:178`, thêm `<input type="checkbox" class="check ag-chk" data-pick aria-label="Select ${esc(a.ten)}" ${st.pick.has(keyOf(a)) ? 'checked' : ''}>`. Không dùng lớp `sel` cho dòng được chọn, vì `sel` đã là dòng đang trỏ bằng phím ↑↓; dùng thuộc tính `aria-selected`, không thêm lớp mới.
- `list` click `:668-679`: bắt `input[data-pick]` **trước** nhánh toggle, nhánh này đang bỏ qua `input` ở :678. `[data-pick-all]` nằm ở `$('[data-head]')` click `:123`.
- **Lọc lại lựa chọn:**
  - `draw()` `:238`: sau `visible()`, bỏ khỏi `st.pick` các khoá không còn trong `apps()`. Đó là trường hợp Refresh hay `load` làm app biến mất.
  - Bộ lọc đổi (ô tóm tắt :151, tìm :682, nhóm :683): bỏ các khoá không còn trong `visible()`. Hàm chung `prunePick()`.
- **Đổi env** `:112` `onChange`: `st.pick.clear()`. Đang có lô thì `pick` đã bị `busy()` chặn ở ui/jig.js:182.
- **Phím `x`** trong `keys` `:686-700`: `if (e.key === 'x' && v[st.sel]) togglePick(v[st.sel])`.
- `drawSel()`: vẽ thanh `.selbar` ở chỗ mới `<div class="selbar ag-selbar" data-selbar hidden></div>`, đặt sau `[data-note]` `:96`. Ở AC này thanh chỉ có «n selected · Clear»; nút đếm có ở AC-321.
- **`argo.css`:** chỉ đặt bố cục và độ rộng cột `.ag-chk`. Không đặt màu hay bóng mới, vì màu lấy từ `.selbar` và `.check` của `ui.css`.

**Test (`argo_lo.test.cjs`):**
- bấm ô Degraded (cầu giả có 2 dòng Degraded) rồi chọn tất cả → `[data-selbar]` có «2 selected»;
- đổi env sang PT → không còn thanh, `st.pick` rỗng;
- Refresh mà một app biến mất khỏi `/argo/bang` → app đó rời lựa chọn;
- phím `x` trên dòng đang trỏ → 1 selected;
- workspace nhiều Project (khuôn :483 của argo_midnight): chọn 1 dòng của mỗi Project → «2 selected»;
- cột ô chọn có trong mọi dòng; số ô bằng số dòng đang hiện.

**e2e:** khối «AC-319»: tích 2 dòng trong WKWebView, thanh hiện, đổi env thì thanh mất.

**`trang_thai.cjs` `:186-229`:**
- thêm trạng thái `chon`: bên app tích ô của 2 dòng đầu; bên proto chỉ `dat`;
- thêm trạng thái `chon-het`: tích ô chọn tất cả;
- phần không lệch (đầu trang, tóm tắt, dòng) phải 0 lệch; lệch còn lại khai vào M-A12: `input.check.ag-chk`, `div.selbar`, nhãn `n selected`, `Clear`.

---

## AC-320 — Trần 5 app một lô ở PROD, non-PROD không trần (cỡ S)
**Phụ thuộc:** AC-319, AC-332 (`.check:disabled` có kiểu).

**Tệp sẽ sửa, `argo.js`, các chỗ của AC-319:**
- hằng `const LO_MAX = 5`, đặt cạnh `BUSY` `:23`;
- `const capped = () => JIG.env === 'PROD'` (xem câu hỏi bên dưới);
- `rowHtml`: ô chưa tích khi `capped() && st.pick.size >= LO_MAX` thì `disabled` kèm `data-tip="Up to 5 apps per batch on PROD"`. Bọc trong span `data-tip` theo khuôn M-K3 (`cho.js:343`), vì ô `disabled` không nhận hover;
- `drawHead`: ô chọn tất cả `disabled` khi `capped() && visible().length > LO_MAX`, kèm tip «Filter to 5 or fewer apps on PROD»;
- chọn hay bỏ chọn một ô thì vẽ lại trạng thái `disabled` của các ô khác bằng `list.querySelectorAll('[data-pick]')`, không `draw()` cả bảng;
- nhánh click: chặn cả khi gọi bằng phím `x`, vì phím không đi qua thuộc tính `disabled`.

**Câu hỏi cho lead (nhỏ):**
- Q-1 ghi «PROD». PREPROD khi chọn «PREPROD uses PROD» cũng là cụm PROD (`gate_cluster`).
- Đề xuất: trần theo **cụm**. Trang biết cụm qua `D.parts[0].k.cum === 'prod'`, chính là `/argo/bang` head ở argo.py:324.
- Nếu lead giữ đúng chữ «env PROD» thì `capped = JIG.env === 'PROD'`.
- Plan viết sẵn hàm `capped()` để đổi một dòng.

**Test (`argo_lo.test.cjs`):**
- PROD có 7 dòng: tích lần lượt 6 → ô thứ 6 `disabled`, tip đúng câu, thanh «5 selected»; `x` trên dòng 6 → vẫn 5;
- chọn tất cả ở PROD với 7 dòng đang hiện → ô `disabled`, tip «Filter to 5 or fewer apps on PROD»; lọc còn 3 → bật lại, chọn tất cả → 3;
- SIT có 12 dòng (cầu giả của tệp mới) → chọn tất cả → «12 selected».

**e2e:** không thêm. Argo giả của e2e không có PROD dựng sẵn, và DOM giả đã đo đủ.

**`trang_thai.cjs`:** không thêm.

---

## AC-321 — Thanh đếm app đủ điều kiện, nút 0 tắt kèm lý do (cỡ S)
**Phụ thuộc:** AC-319, AC-332, AC-328 (nút Hard refresh gọi `hardRefreshMany`).

**Tệp sẽ sửa, `argo.js`:**
- hàm `eligible(kind, a)`, đặt cạnh `noReload` `:27`. Trả `''` khi đủ điều kiện, hoặc câu lý do:
  - `busyOf(a)`: `JOBS` chưa xong, hoặc app thuộc lô đang chạy → `BUSY` (:24). Áp cho mọi kind.
  - `sync`: `a.sync === 'Synced'` → «Already Synced».
  - `rs`: `!a.pods.length` → `NOPOD` (:25).
  - `nap`:
    - `a.so_secret > 1` → «multiple ExternalSecret Secrets, use Why? on this app»;
    - không thì `noReload(a)`, hoặc `NOPOD` khi không có pod.
  - `hard`: chỉ `busyOf`.
- `drawSel()` (AC-319) vẽ thanh:
  - `n selected · [Sync k] [Restart pods k] [Reload secrets k] [Hard refresh k] · Clear`;
  - nút có k = 0 thì `disabled`, bọc span `data-tip` mang lý do. Lấy lý do của app đầu bị loại, hoặc câu chung «No selected app can …»;
  - Hard refresh 0 thì dùng `BUSY`.
- Vẽ lại thanh khi `JOBS` đổi: gọi `drawSel()` trong `redrawRow` `:250-255`. Chỗ này đã được gọi ở mọi bước của việc.
- Bấm Hard refresh trên thanh → `hardRefreshMany(selected.filter(eligible hard))`. Ba nút còn lại → `batch(kind)` (AC-322). Ở AC này chúng chỉ mở `batch` rỗng, sau đó AC-322 lấp vào.

**Test (`argo_lo.test.cjs`):**
- chọn 3 app, trong đó 1 Synced → «Sync 2»;
- đặt `JIG.argo.JOBS.set(key, {done:false})` cho 1 app → không được đếm ở mọi nút;
- app có `so_secret: 2` → không đếm ở Reload; tip của nút Reload khi k = 0 đúng câu PRD;
- app 0 pod → không đếm ở Restart và Reload;
- chọn chỉ 1 app Synced → nút Sync `disabled` kèm tip;
- Hard refresh từ thanh → POST `/argo/lam-moi` đúng số app đủ điều kiện.

**e2e:** khối «AC-321»: chọn `sit-pay-ledger` (Synced) và `sit-pay-order-svc` (OutOfSync) → «Sync 1».

**`trang_thai.cjs`:** trạng thái `chon` (AC-319) đã chụp thanh có nút. Đo lại sau AC-321.

---

## AC-322 — Một hộp xác nhận cho cả lô, Cancel không ghi (cỡ M)
**Phụ thuộc:** AC-321. `JIG.confirm` (ui/jig.js:242) đủ dùng (body HTML, `danger`, `typeToConfirm`), không cần vo.

**Tệp sẽ sửa:**
- **`argo.js`:** hàm `batch(kind)`, đặt sau `restartPods` `:504`. Mở kế hoạch và dựng hộp:
  1. `LO.dang = true` **ngay đầu**, để `busy()` đúng cả lúc mở kế hoạch. `E = JIG.env`, `apps = selected.filter(eligible(kind))`.
  2. Mở kế hoạch, chỉ đọc, chạy `pool(4)`.
     - Sync: `post(ma, '/argo/sync/mo', {app})`.
     - Restart: `post(ma, '/argo/xoa/mo', {app, viec:'rs'})`.
     - Reload: `post(ma, '/argo/xoa/mo', {app, viec:'nap'})`.
     - **Không** gọi `plan()` `:453`, vì nhánh `chon-secret` của nó mở modal giữa lô. Trả `chon-secret` thì loại app đó, kèm lý do «multiple ExternalSecret Secrets, use Why? on this app».
  3. **Rủi ro đệm lạnh, sửa ở đây:** mở kế hoạch đầu tiên một mình, chờ xong, rồi mới `pool(4)` các kế hoạch còn lại. Xem mục «Rủi ro» ở cuối.
  4. Phân loại:
     - kế hoạch có `ma` thì vào lô;
     - `loi`, Sync có `dang` hoặc thiếu `ban`, cùng các lý do của `eligible` → danh sách bị loại kèm lý do;
     - `can_phien_prod` ở bất kỳ app nào → không mở hộp, `LO.dang = false`, return. Toast do vo hiện (AC-329).
  5. `JIG.confirm`:
     - tiêu đề `Sync 3 apps on ${E}?`, `Restart pods of 3 apps…` hoặc `Reload secrets of 3 apps…`;
     - `danger: true` (Restart, Reload; Sync khi cụm PROD);
     - `typeToConfirm: E`;
     - body là `<ol class="ag-plan">`, mỗi app một dòng:
       - Sync: `tag → short(ban)`, có `tin.chu`;
       - Restart/Reload: `podLabel(so_pod)`, và `onePodWarn` rút gọn «1 pod: down until Ready» khi `so_pod === 1`;
     - khối «Not included» kèm lý do;
     - khung đỏ PROD khi `D.parts[0].k.cum === 'prod'`: `.callout.err` có sẵn, ăn theo cụm như `gate_cluster`.
  6. Cancel thì `LO.dang = false`, không có POST ghi. Kế hoạch tự hết hạn ở cầu.
  7. OK thì giao cho `runBatch(kind, plans, E)`. Từ AC-324 trở đi; ở AC này chỉ là hàm rỗng, hoặc AC-322 và AC-324 làm liền nhau.
- **`argo.css`:** `.ag-lo-list` chỉ đặt bố cục (khoảng cách, chiều cao tối đa, cuộn). Màu theo token.
- **`man/argo/cau/argo.py` `:21-37` `argo_list` (rủi ro đệm lạnh, lớp thứ hai):**
  - bọc `runner.memo(...)` trong khoá theo `runner.counter_lock("argo-app")`, dạng `_list_locks.setdefault(k, threading.Lock())`;
  - lời gọi thứ hai chờ lời gọi đầu rồi trúng đệm;
  - không sửa `cau/runner.py`.

**Test:**
- **`argo_lo.test.cjs`:**
  - chọn 3, bấm Sync 3, Cancel → 3 POST `/argo/sync/mo`, 0 POST `/argo/sync`, 0 POST `/argo/xoa`;
  - gõ `sit` → nút chạy `disabled`; gõ `SIT` → bật;
  - hộp có 3 dòng `tag → rev`, và 1 dòng bị loại khi cầu giả trả `dang:true` cho app đó;
  - đang mở kế hoạch (giữ treo `/argo/sync/mo`) → `JIG.screens.argo.busy()` khác rỗng;
  - kế hoạch đầu tiên được gửi một mình: lúc nó đang treo, số yêu cầu `/mo` đang chờ = 1;
  - thả ra thì số đang chờ cao nhất ≤4.
- **`tests/argo_sync.py`:** ca `argo_list` gọi từ 4 luồng lúc đệm lạnh → `app-ds` chạy đúng 1 lần. Đếm bằng cách thay `subprocess.run` hoặc đếm GOI của Argo giả trên `/api/v1/applications?…`.

**e2e:** khối «AC-322»: chọn 2 app SIT › Restart pods › hộp liệt kê 2 app › Cancel → `argo.jsonl` không có DELETE sau mốc.

**`trang_thai.cjs`:**
- thêm trạng thái `hop-lo`: bên app chọn 2 dòng, Restart, chờ hộp; bên proto mở `hop-restart` của dòng đầu, vì hộp gần nhất của prototype;
- lệch thuộc M-A12: tiêu đề và danh sách nhiều app.

---

## AC-323 — Cầu vẫn chốt từng app (cỡ S, test hồi quy)
**Phụ thuộc:** AC-322 (trang gửi), AC-324 và AC-326 (đường gửi). Có thể làm test cầu trước, nhưng phải xong trước khi đóng AC-326.

**Tệp sẽ sửa:** **không sửa mã cầu.**
- Trang (AC-324 và AC-326) gửi `post(a.p.ma, …, {ma: k.ma, xac_nhan: E})`.
- Mỗi app dùng `a.p.ma` của chính dòng đó. Header `X-Jig-Project` theo app → không có 409 `_foreign_plan`.

**Test:**
- **`tests/argo_sync.py`:**
  - 3 `sync_plan` → 3 `sync_run` → 3 POST `/sync` tới Argo giả, mỗi POST một `ma` khác nhau;
  - 3 dòng `argo-sync` trong jsonl Activity;
  - gửi lại `ma` thứ 2 → «expired», không có POST thứ tư;
  - `sync_run(ma, "PT", …)` cho kế hoạch SIT → «Type SIT», 0 POST.
- **`tests/argo_xoa.py`:**
  - như trên với `open_plan(…, "rs")` và `run`: 3 `ma`, 3 dòng `argo-delete`, gửi lại bị từ chối, sai env thì 0 DELETE.
- **Hai Project:**
  - tiền lệ `owner.Plans.refusal` ở test L2 của `argo_cau_midnight.py:483` (phía trang) và `owner` có sẵn;
  - ca mới: kế hoạch lập ở Project A, gửi ở Project B → `refusal`; gửi đúng Project → ok.
- **`argo_lo.test.cjs`:** lô xuyên 2 Project → mỗi POST `/argo/sync` mang header `X-Jig-Project` của Project của app đó và `ma` của chính app đó.

**e2e:** khối «AC-323», chạy chung với AC-326: Sync lô 2 app SIT → `argo.jsonl` có 2 POST `/sync`, mỗi app một lần.

---

## AC-324 — Restart/Reload tuần tự, dừng khi một app hỏng; đổi env giữa lô không làm lệch (cỡ M)
**Phụ thuộc:** AC-322, AC-330 (vo: bận không tính nghỉ), AC-331 (toast tổng có action; ở AC này có thể tạm dùng toast thường, AC-326 nâng lên).

**Tệp sẽ sửa, `argo.js`:**
- **Tách `runJob` `:468-476` và `follow` `:415-447`:**
  - `runJob(a, k, viec, opt = {})` trả promise `{kq:'ok'|'loi'|'dung'|'phien', note}`;
  - `opt.E` thay cho `JIG.env` ở `:469`;
  - `opt.quiet` thì không toast từng app ở `:440,442` (toast tổng lo việc báo);
  - `follow` trả kết quả thay vì chỉ toast;
  - đường một app gọi như cũ: không có `opt` thì hành vi y hệt, nên các test argo_midnight cũ phải xanh nguyên.
- **`runBatch(kind ∈ {rs, nap}, plans, E)`:**
  - tuần tự: `for` từng app → `await runJob(a, k, kind, {E, quiet:true})`;
  - kết quả khác `ok` → các app còn lại nhận `not started` → `break`;
  - `LO.ds` giữ trạng thái từng app, để dòng hiện «Waiting in batch» hoặc «Not started». Badge dùng lớp có sẵn: `badge`, `badge warn`;
  - `LO.dang` vẫn `true` suốt giữa hai app. Không có `await` nào nằm ngoài vùng `LO.dang`;
  - xong thì gọi `batchDone(results)` (AC-326 làm đầy đủ).
- Dòng thuộc lô: `rowHtml` coi `LO.ds` có app đó chưa xong là `busy`. Cách này đồng thời trả lời AC thiếu «bấm action một dòng trong lô», vì nút tự tắt.

**Test (`argo_lo.test.cjs`):**
- 3 app Restart; `/argo/xoa/tien-do` của app 2 trả `{xong:true, ket_qua:'dung'}` → không có POST `/argo/xoa` mang `ma` của app 3 (POST `/argo/xoa/mo` của app 3 lúc mở hộp vẫn có); dòng app 3 «Not started»;
- POST `/argo/xoa` của app 2 chỉ đi sau khi tiến độ của app 1 đã `xong` → thứ tự trong `goi` đúng;
- đang chạy app 1 → bấm `#env-chung [data-env=PT]` → env vẫn SIT, toast «… still running»; lô chạy tiếp tới app 3;
- đang mở kế hoạch app 2 (giữ treo `/argo/xoa/mo`) → đổi env bị chặn;
- giữa app 1 xong và app 2 bắt đầu (giữ treo POST `/argo/xoa` của app 2) → `busy()` vẫn khác rỗng;
- `W.nhanEnv('PT')` giữa lô (shell đẩy env) → POST của app sau vẫn `xac_nhan:'SIT'`.

**e2e:**
- `tests/e2e_argo_midnight_gia.py`: thêm kiểu pod không bao giờ Ready, bật theo app qua biến môi trường hoặc tệp `$W/khong_ready`.
- Khối «AC-324»: lô Restart 2 app, app 1 không Ready → `argo.jsonl` không có DELETE của RS app 2.
- POD_WAIT 180 giây làm e2e dài. Đặt tệp hỏng cho app 1 để tiến độ trả `dung` nhanh: Argo giả trả pod `Failed`, và `argo_xoa` dừng khi pod mới crash, nếu có nhánh đó. Nếu không có thì chạy khối này ở cuối và chấp nhận 3 phút.

**`trang_thai.cjs`:** không thêm, vì tiến độ một dòng đã có `tien-do`.

---

## AC-325 — Kế hoạch hết hạn được mở lại, so cả env và revision (cỡ M)
**Phụ thuộc:** AC-324 (Restart/Reload), AC-326 (Sync). Làm sau AC-324; phần Sync làm cùng AC-326 hay ngay sau.

**Tệp sẽ sửa:**
- **`man/argo/cau/argo.py:123`** `sync_plan` return: thêm `"han": SYNC_TTL`.
- **`man/argo/cau/argo_xoa.py:115`** `open_plan` return: thêm `"han": PLAN_TTL`.
- **`argo.js`:**
  - lúc nhận kế hoạch (AC-322) thì ghi `k._luc = Date.now()`;
  - trước khi gửi app i: nếu `Date.now() - k._luc > (k.han - 30) * 1000` thì mở lại kế hoạch của riêng app đó;
  - so khớp:
    - Sync: `k2.env === E && k2.ban === k.ban`, và `!k2.dang`;
    - Restart (`rs`): `k2.env === E && k2.rs === k.rs && k2.so_pod === k.so_pod`;
    - Reload (`nap`): `k2.env === E && (k2.secret||{}).ten === (k.secret||{}).ten && k2.so_pod === k.so_pod`;
  - khớp thì gửi `k2.ma`. Lệch thì `skipped: plan changed`, kèm «Git revision changed» khi Sync lệch `ban`, rồi sang app kế: lệch không phải hỏng, nên không dừng lô;
  - mở lại trả `can_phien_prod` thì xử lý như AC-327;
  - cầu trả `het-han` hay «expired» cho POST ghi (đồng hồ lệch) → mở lại một lần rồi theo luật trên. Không gửi `ma` cũ lần thứ hai.

**Test:**
- **`tests/argo_sync.py`:** `sync_plan` có `han == 600`.
- **`tests/argo_xoa.py`:** `open_plan` có `han == 600`.
- **`argo_lo.test.cjs`:**
  - cầu giả trả `han: 1`, `Date.now` giả tiến 2 giây sau app 1 → trước POST `/argo/xoa` của app 2 có POST `/argo/xoa/mo` lần nữa cho app 2, và POST ghi mang `ma` **mới**;
  - cầu giả mở lại trả `ban` khác cho Sync → không có POST `/argo/sync` cho app đó, kết quả «skipped», app sau vẫn chạy;
  - Restart mở lại trả `rs` khác → skipped.

**e2e:** không. TTL là hằng của cầu, nên đo ở tầng trang và cầu như xét đã đề xuất.

---

## AC-326 — Sync lô song song tối đa 3, toast tổng đếm đúng (cỡ M)
**Phụ thuộc:** AC-322, AC-331 (toast `{action, ms}` giữ tới khi bấm), AC-325 (mở lại kế hoạch trước khi gửi).

**Tệp sẽ sửa, `argo.js`:**
- **Tách `sync()` `:540-575`:**
  - `syncOpen(a)` là `:541-549`;
  - `syncSend(a, k, E)` là `:555-556`, `xac_nhan: E`;
  - `syncWatch(a, k)` là `:557-567`, trả `{kq, op}`;
  - toast của một app `:568-574` chỉ ở đường một app. Đường một app giữ hành vi y hệt.
- **`runBatch('sync', plans, E)`:**
  - `pool(3)`: mỗi app mở lại khi gần hết hạn (AC-325) → `syncSend` → `syncWatch`;
  - một app lỗi không dừng app khác, trừ `can_phien_prod` (AC-327).
- **`batchDone(results)`:**
  - `LO.dang = false` **sau** khi vẽ toast;
  - `JIG.toast('x ok, y failed, z skipped, w not started', type, {action:{label:'Details', onClick: () => batchDetail(results)}, ms: 0})`;
  - `macNote('Argo batch on E', câu)`, luôn gọi, cả khi trang đang hiện;
  - `batchDetail` mở `JIG.modal`: mỗi app một dòng (tên, kết quả, `note`);
  - `load(true)` nếu `el` còn nối.
- Hard refresh lô (AC-328) cũng kết thúc bằng `batchDone`, nhưng không có cột skipped.

**Test (`argo_lo.test.cjs`):**
- 5 app Sync, giữ treo POST `/argo/sync` → số đang chờ cao nhất ≤3, đúng 3 lúc đầy;
- thả từng cái, app 4 trả `{loi}` → toast «4 ok, 1 failed, 0 skipped, 0 not started», có nút Details;
- `baoMac` giả được gọi 1 lần với câu đó;
- bấm Details → modal 5 dòng;
- `busy()` rỗng sau toast, khác rỗng ngay trước;
- rời màn giữa lô (thay `view.innerHTML`) → lô vẫn chạy tới toast tổng.

**e2e:** khối «AC-326 (+AC-323)»: chọn `sit-pay-order-svc` và `sit-pay-web` (OutOfSync) › Sync 2 › gõ SIT → `argo.jsonl` có 2 POST `…/sync`, mỗi app một; toast tổng có «2 ok».

**`trang_thai.cjs`:** không thêm. Toast là thành phần của vo, đo ở khung.

---

## AC-327 — Cụm PROD cần phiên PROD; hết phiên giữa lô thì dừng (cỡ S)
**Phụ thuộc:** AC-324, AC-326, AC-329 (vo: đúng một toast «Sign in to PROD…» khi nhiều POST bị từ chối), AC-330.

**Tệp sẽ sửa, `argo.js`:**
- **Trong `runBatch`:**
  - kết quả `can_phien_prod` (POST ghi, hay `/mo` mở lại) → đặt cờ `LO.het = true`;
  - tuần tự: dừng như hỏng, các app còn lại «not started»;
  - `pool(3)` của Sync: không lấy thêm app nào sau cờ. App đã gửi thì `syncWatch` vẫn chạy tới xong. App chưa gửi thì «not started»;
  - trang **không** tự toast phiên PROD, vì toast là việc của vo (AC-329). Toast tổng vẫn hiện.
- Không thêm chốt ở cầu. `gate_cluster` đã có ở `sync_run argo.py:142` và `argo_xoa.run`.
- Khung đỏ của hộp theo cụm có sẵn từ AC-322.

**Test (`argo_lo.test.cjs`)**, trang có `ui/chung.js` thật hoặc bọc fetch giả của vo:
- Restart lô 3 app, POST `/argo/xoa` app 2 trả `{loi, can_phien_prod:true}` → không có POST ghi nào cho app 3; app 3 «not started»; toast tổng «1 ok, 1 failed, 0 skipped, 1 not started»;
- Sync lô 4 app ở cụm PROD: app 1..3 đã gửi (giữ treo watch), POST của app 2 và 3 trả `can_phien_prod` → app 4 không có POST; app 1 vẫn watch tới xong;
- đếm toast «Sign in to PROD…» = 1. Phải chạy cùng `ui/chung.js` của vo: nạp `chung.js` thật vào DOM giả như `tests/phien_prod.test.cjs`. Nếu không nạp được thì đo ở test của vo, và test Argo chỉ khẳng định trang không tự toast (0 toast có chữ lỗi từ argo.js).

**e2e:** không. Cần phiên PROD thật hoặc giả trên Mac; DOM giả đủ.

---

## Rủi ro: mở 4 kế hoạch song song khi đệm lạnh
- **Nguyên nhân:**
  - `sync_plan` và `open_plan` đều gọi `find_app` → `argo_list` (argo.py:92 → :21-37).
  - `runner.memo` (cau/runner.py:90-106) không gộp các lời gọi đồng thời, nên 4 lời gọi cùng lúc lúc đệm lạnh chạy 4 tiến trình `app-ds`, mỗi tiến trình đọc mọi env, hạn 90 giây.
  - `sync_run` xoá đệm `argo-app` (argo.py:153), nên mở lại kế hoạch giữa lô Sync (AC-325) cũng đọc lại.
- **Sửa, thuộc AC-322, hai lớp, không chạm lõi:**
  1. **Trang:** kế hoạch đầu tiên gửi một mình, các kế hoạch sau chạy `pool(4)`. Kế hoạch đầu làm ấm đệm 20 giây.
  2. **Cầu:** `argo.py:21-37` có khoá theo `runner.counter_lock("argo-app")`, bọc `runner.memo`. Lời gọi đồng thời chờ rồi trúng đệm. Lớp này cũng che trường hợp mở lại giữa lô Sync.

  Test của cả hai lớp ghi ở AC-322.
- **AC-325 và AC-326:** mở lại kế hoạch đi qua `pool(3)` của Sync. Tối đa 3 lời gọi đồng thời đều qua khoá ở trên, nên chỉ có một `app-ds`.

## Rủi ro khác
- **Restart 5 app ở PROD**, mỗi app có thể tới POD_WAIT 180 giây mỗi pod: lô vượt 10 phút là chuyện thường. AC-325 phủ trường hợp này. vo AC-330 phải xong trước AC-324, nếu không toast «still running» lặp mỗi 30 giây.
- **`nhanEnv` (ui/jig.js:190)** đổi env không qua `busy`: lô chụp env E nên không gửi lệch (AC-324 test). Ghi cho vo, không chặn.
- **M-A12** chưa có ở §9 và `mien_tru.json`: đo 1:1 sau AC-319 sẽ báo lệch tới khi lead thêm dòng. Không chặn commit, nhưng chặn cổng «xanh 1:1».
