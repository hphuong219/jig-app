# XÉT PRD chỉ báo tác vụ: màn Argo (jig-svc-argo), 2026-12-10

Worktree `jig-app-chi-bao`, nhánh `feat/chi-bao-tac-vu` (7f9388d). Chỉ đọc mã. AC của màn: **AC-480** (FR-265, FR-263, D-102).
Dựa trên hợp đồng Lõi `xet/jig-svc-loi.md` §5.1 (`child_run`, `cancelled()`, rc 130/131, `classify` kiểu `huy`) và `xet/jig-svc-vo.md` (`JIG.task`, `t.get/post/fetch/tien`, `huyDuoc`, `baoHuy`).

## 0. Kết luận
- **Đồng ý có sửa.** AC-480 đúng hướng nhưng **không phải cỡ S**: Argo có ~15 thao tác dài, 3 kiểu lô, một việc nền ở cầu (xoá theo bước), và 5 chỗ ở cầu đang đổi mọi lỗi lạ thành «Argo cannot be reached». Đề nghị **tách hai AC, mỗi AC cỡ M** (§4).
- Bẫy lớn nhất ở cầu: `argo_xoa.work.look()` (`man/argo/cau/argo_xoa.py:212-216`) bỏ qua mọi `loi` trừ `quyen`. Sau Cancel, mỗi lần `look()` trả ngay (rc 130) nên vòng chờ pod quay đủ 180 s rồi báo sai «The new pod was not Ready within 180 s.». Phải dừng bằng `Stop("huy")`.
- Bẫy lớn nhất ở trang: `get`/`post` riêng của Argo (`man/argo/trang/argo.js:17-19`) dùng `W.fetch` thô để gắn `X-Jig-Project` và bắt **mọi** lỗi thành `{loi:'mang'}`. AbortError sẽ ra «Jig cannot be reached.» thay cho «Cancelled.».

## 1. Thao tác dài của màn

Chú thích:
- «Huỷ thật» nghĩa là sau AC-474 cầu `killpg` được tiến trình con.
- «Ngừng chờ» theo Q-L2: lệnh ghi đã gửi, chỉ thôi chờ và báo «sent, result unknown — check Argo».
- `nguon` của mọi dòng là `Argo CD`. `han` lấy theo trần của tiến trình con.

| # | Thao tác (nút) | Route, chỗ gọi ở trang | Cầu, tiến trình con | Nhãn đề xuất | han (s) | Cancel |
|---|---|---|---|---|---|---|
| 1 | Refresh, đổi tab env, vào màn | GET `/argo/bang` · `argo.js:406-418` (`load`) | `argo.py:361` `app-bang`, limit 120 | `Reading Argo apps on <ENV>` | 120 | Huỷ thật (đọc). Mỗi Project trong workspace một GET, cùng một tác vụ |
| 2 | Compare environments | GET `/argo/app` · `argo.js:490-494` | `argo.py:23-31` `app-ds`, timeout 90 | `Comparing environments` | 90 | Huỷ thật (đọc) |
| 3 | Why? (mở, Refresh trong Why?) | GET `/argo/vi-sao` · `argo.js:480`, `:944`, `:1143` | `argo.py:321` `why`, limit 60 | `Reading Why? of <app>` | 60 | Huỷ thật (đọc) |
| 4 | Service links | GET `/argo/links` · `argo.js:886` | `argo.py:389` `links`, 60 | `Reading links of <app>` | 60 | Huỷ thật. Đệm 30 s, thường < 1 s |
| 5 | Show full, Previous run (log) | GET `/argo/log` · `argo.js:1133`, `:992` | `argo_log.py:88` Popen **không** `start_new_session`; `READ_LIMIT` 600 | `Reading full log of <pod>` | 600 | Huỷ thật, sau khi đổi sang `runner.watch` |
| 6 | Download log | POST `/argo/log/tai` · `argo.js:1164` | `argo_log.py:174-230` qua `lines()` | `Downloading log of <pod>` | 600 | Huỷ thật. Tệp `.part` bị xoá, Downloads không có tệp dở |
| 7 | Hard refresh (một app) | POST `/argo/lam-moi` · `argo.js:704-718` | `argo.py:154` `app-xem … cung`, 90 | `Hard refresh <app>` | 90 | Huỷ thật. Chỉ GET `?refresh=hard`, không ghi cụm |
| 8 | Sync: mở hộp | POST `/argo/sync/mo` · `argo.js:673` | `argo.py:124` `app-xem moi`, 60, cộng `find_app` (`app-ds` 90) | `Opening Sync of <app>` | 150 | Huỷ thật (đọc) |
| 9 | Sync: gửi | POST `/argo/sync` · `argo.js:687` | `argo.py:181` `sync`, 90 | `Syncing <app>` | 90 | **Ngừng chờ** nếu bị giết lúc đang gửi (rc 131): dùng câu có sẵn `SYNC_TEXT["khong-ro"]` (`argo.py:80`). Huỷ trước khi gửi (rc 130): «Nothing was synced.» |
| 10 | Sync: theo operation tới 5 phút | GET `/argo/sync` lặp · `argo.js:660-669` (`syncWatch`) | `argo.py:139` | (cùng tác vụ #9) | 390 | **Ngừng chờ.** Operation vẫn chạy trong Argo; Jig không gọi terminate (xem Q-A1) |
| 11 | Restart pods, Reload secrets, Delete pod, Delete Secret only, Restart one by one: mở kế hoạch | POST `/argo/xoa/mo` · `argo.js:569-583` (`plan`) | `argo_xoa.py:47` | `Opening <Restart pods\|…> of <app>` | 90 | Huỷ thật (đọc) |
| 12 | (cùng các nút trên): gửi và theo | POST `/argo/xoa` `argo.js:586-596` + GET `/argo/xoa/tien-do` lặp `argo.js:527-563` | `argo_xoa.py:120-174` (`xoa-kiem` ở :146) rồi việc nền `owner.spawn(work)` :168 | `Restarting pods of <app>`, `Reloading secrets of <app>`, `Deleting pod <pod>`, `Deleting Secret of <app>`, `Restarting pods of <app> one by one` | tổng trần các bước (`SECRET_WAIT` 60, `POD_WAIT` 180 mỗi pod, delete 90) | Ghi nhiều bước: DELETE đang gửi thì **ngừng chờ**; đang chờ pod hay Secret thì **huỷ thật** (không xoá pod kế). Báo bằng «Done so far: …», đã có ở `argo_xoa.py:322` |
| 13 | Lô Sync (thanh chọn) | `batch` `argo.js:769-798` → `runBatch` `:803-839` → `syncOne` `:843-862`, pool 3 | như #8–#10 từng app | `Syncing <N> apps on <ENV>` | 390 × ⌈N/3⌉ | App chưa gửi: Not started. App đã gửi: ngừng chờ |
| 14 | Lô Restart pods, Reload secrets | `runBatch` `argo.js:821-836`, tuần tự | như #11–#12 từng app | `Restarting pods of <N> apps`, `Reloading secrets of <N> apps` | tổng | App đang chạy: như #12. App sau: Not started |
| 15 | Lô Hard refresh | `hardRefreshSel` `argo.js:727-732`, pool 3 | như #7 | `Hard refresh of <N> apps` | 90 × ⌈N/3⌉ | Huỷ thật. App chưa chạy thì bỏ |
| 16 | Ask Claude | POST `/argo/hoi` · `argo.js:932` | `argo_hoi.py:148-196`: Why?, đọc log, tmux, osascript, rồi chờ prompt `WAIT` 60 s **trong cầu** (`argo_hoi.py:99-108`, vòng `time.sleep`) | `Opening Claude Code` | 120 | Đề nghị `huyDuoc:false` (Q-A2). Terminal đã mở thì Cancel không gỡ được |

**Không khai** (D-100: nền hay luồng):
- Live tail: GET `/argo/log/song` (`argo.js:1099`). Luồng giữ mở, đã có `AbortController` riêng.
- Đọc nền:
  - `readRow` (`argo.js:517-525`);
  - `/argo/commit` (`:452`) và `/argo/ban` (`:473`);
  - `/argo/trang-thai` (`:397`).
- `load(true)` gọi ở cuối việc ghi (`argo.js:550`, `:715`, `:721`, `:817`). Nó chạy bên trong tác vụ đang có, không mở tác vụ mới.
- Sign in: `/argo/dang-nhap`, Cancel riêng `/argo/huy` (`nguon/argo/login.py:84-123`). Giữ như Lõi đề nghị (`xet/jig-svc-loi.md` §7).

## 2. Việc ở từng tầng

### 2.1 Cầu: mọi chỗ này đều trong phần của Argo
1. `argo.py:84-95` `child()`: đổi `subprocess.run` sang `runner.child_run`, giữ `env=child_env(...)`. rc 130 hay 131 thì trả `{"loi":"huy","huy":True}`, và thêm `"khong_ro":True` khi rc 131.
   Lý do: hôm nay JSON hỏng rơi vào `{"loi":"argo"}`.
2. `argo.py:23-31` (`argo_list.fetch`): đổi y như mục 1. Kết quả huỷ có `loi` nên `runner.memo` không đệm. Lời gọi sau cùng Project đang chờ `_list_locks` sẽ tự đọc lại.
3. Thêm kiểu `huy` vào các bảng câu chữ. Hôm nay kiểu lạ bị đổi thành `argo`:
   - `READ_TEXT` và `refusal()` ở `argo.py:254-271`;
   - `SYNC_TEXT` ở `argo.py:77-81`, dùng ở `:126` và `:182-189`;
   - `TEXT` và `refusal()` ở `argo_xoa.py:27-44`;
   - `refusal` của `argo_log.py:37`.
   Câu: «Cancelled.» Riêng ghi bị giết lúc đang gửi thì dùng câu «Argo did not answer, so Jig does not know if …» đã có.
4. `argo_xoa.py` việc nền:
   - **`look()` :212** phải `raise Stop("huy", …)` khi `loi == "huy"`. Đây là bẫy nêu ở §0.
   - **`delete()` :218-228**: nếu `khong_ro` (rc 131) thì `Stop("huy", "Jig stopped while Argo was deleting <x>; check Argo.")`. Nếu rc 130 thì `Stop("huy", "Cancelled before deleting <x>.")`.
   - Các vòng chờ `time.sleep(POLL)` (3 s) ở `:234`, `:244`, `:266`, `:286` đổi sang chờ từng lát 0,2 s và kiểm `runner.cancelled()`. Không vậy thì có thể quá 2 s của FR-263.
   - `step()` kiểm `cancelled()` trước khi vào bước.
   - Ở `:322`, `far` đã sẵn «Done so far: …».
   - **Activity** ở `:325`: ghi `result="dung"` kèm `ghi_chu` «… · cancelled». `dung` là kiểu đã có. Thêm kiểu `huy` thì phải đụng `cau/activity.py` `STATUS_KIND`, `shell.html` `HD_TT` và `jenkins.js` `TT`, tức là chạm vo và jenkins.
5. `argo_log.py:88` `lines()`: Popen thêm `start_new_session=True` và `runner.watch(p)`. Huỷ thì `end = "huy"`.
   - Đi qua đường này: `view()` (:124), `download()` (:174; nhánh `end` đã `unlink` tệp tạm), `argo_xoa.cause()` (:336) và `argo_hoi.ask` (:159).
   - `follow()` (:284) không đổi.
6. `argo_hoi.py:99-108` (nếu Q-A2 cho Cancel): vòng chờ prompt kiểm `runner.cancelled()`.

`ContextVar` theo `owner.spawn` vào `work` nên Cancel tới đúng việc nền. Không phải sửa `owner.py`.
Các GET `/argo/xoa/tien-do` **không** được mang `X-Jig-Task`, xem §2.2.

### 2.2 Trang (`man/argo/trang/argo.js`)
1. `get`/`post` (:18-19) nhận thêm `t` (không bắt buộc).
   - Có `t` thì đi `t.fetch` (Project khác) hay `t.get`/`t.post` (Project đang chọn).
   - `t.fetch` phải **giữ** header `X-Jig-Project` của người gọi. Đây là hợp đồng với vo.
   - AbortError trả `{huy:true}`, không trả `{loi:'mang'}`.
2. Mọi chỗ rẽ nhánh theo `!r || !r.ok` hay `k.loi` phải xét `huy` trước:
   - `sync` (:681-695);
   - `plan` (:581);
   - `runJob` (:589-590);
   - `freshPlan` (:745-748);
   - `syncOne` (:854);
   - `hardRefresh` (:716).
   Không vậy thì Cancel hiện toast đỏ.
3. Vòng chờ:
   - `JIG.sleep` (`ui/jig.js:404`) không huỷ được. `syncWatch` ngủ tới 5 s (:664), `follow` ngủ 1,5 s (:531).
   - Dùng hàm ngủ cục bộ có `signal` (trong phần của Argo), hoặc xin vo thêm `JIG.sleep(ms, signal)`.
   - Kiểm `t.huy` sau mỗi lượt ngủ.
4. `follow`: GET `tien-do` đi **không kèm** `X-Jig-Task`.
   - Lý do: theo AC-474(d), request mới cùng `id` sau khi huỷ bị cầu từ chối. Khi đó trang không đọc được «Done so far».
   - Sau Cancel, đọc `tien-do` tới khi `xong` (tối đa ~2 s), rồi báo `x.cau`.
   - Gắn kết quả `kq:'huy'`.
5. Lô:
   - `t.tien(n, N)` sau mỗi app xong.
   - `pool` và vòng tuần tự (:821) dừng nhận app mới khi `t.huy`.
   - App chưa chạy: `tt='khong'` (Not started).
   - App Sync đã gửi mà chưa xem xong: `tt='huy'`, badge mới `Sent, not checked`. Thêm vào `LO_TT` (:866).
   - `batchDone` (:867-874) đổi đầu câu khi huỷ: «Cancelled. 2 of 5 apps were already synced/restarted/reloaded.», vẫn giữ nút Details.
   - Khai `baoHuy:false`, vì toast tổng là của màn.
6. Huỷ khi đang mở kế hoạch (#8, #11, lô bước `openPlan`): không mở hộp xác nhận, không toast lỗi. Toast «Cancelled.» chung là đủ.
7. `load` bị huỷ: danh sách hiện ô trống «Cancelled. Press Refresh to read Argo again.» thay cho «Argo cannot be reached».

## 3. AC-480 đúng, đủ, đo được không
- **«Rail không có nhãn đúng thì sai»** không đo được bằng test DOM của màn: rail nằm ở shell. Đổi thành: `jigTasks()` của trang có phần tử `nhan === '<nhãn>'`, `man === 'argo'` trong lúc cầu giả treo 5 s, và rỗng sau khi xong.
- **«Cancel dừng»** chưa có falsifier. Thiếu ba thứ đo được:
  - (trang) sau Cancel, cầu giả không nhận thêm POST `/argo/sync` hay `/argo/xoa` nào cho app chưa gửi;
  - (cầu) sau `runner.cancel(id)`, `work` gọi `argo.child` không quá 1 lần nữa và `jobs[id].xong` trong ≤ 2 s;
  - (cầu) `refusal("huy")` không trả `loi:"argo"`.
- Ghi đã gửi: chưa có điều nào cho Q-L2. Thêm: huỷ lúc `sync` đang gửi (rc 131) thì câu có «does not know if the sync started» và Activity là `khong_ro`, không phải `ok` hay `loi`.
- Download huỷ giữa chừng: thư mục Downloads giả không còn tệp `.jig-*.part`.
- Phạm vi: AC-480 của PRD chỉ nói chung chung. Đề nghị liệt kê rõ các thao tác #1–#15 (bảng §1) để Plan không phải đoán thao tác nào được khai.

### Chữ AC đề xuất (tách)
**AC-480a (argo, cầu, M).** Đọc và ghi của Argo dừng được theo `id`:
- `argo.child` và `argo_list` chạy qua `runner.child_run`;
- `argo_log.lines` có nhóm riêng và `watch`;
- huỷ trả `{loi:"huy", huy:true}` (kèm `khong_ro` khi đang ghi) qua mọi `refusal`;
- việc nền `argo_xoa.work` dừng trước bước kế trong ≤ 2 s, kết quả có «Done so far».

Falsifier (unit, Argo giả trễ 5 s):
- sau huỷ 2 s, tiến trình `argo_token` của tác vụ còn sống thì sai;
- `refusal("huy")["loi"] == "argo"` thì sai;
- `work` còn gửi `xoa` cho pod kế sau huỷ thì sai;
- `jobs[id]["cau"]` không có «Done so far» khi đã xong ít nhất một bước thì sai;
- Download huỷ mà còn `.part` thì sai;
- sync bị giết lúc gửi mà Activity ghi `ok` thì sai.

**AC-480b (argo, trang, M).** Các thao tác #1–#15 ở §1 khai `JIG.task` đúng nhãn, `han` và `nguon` `Argo CD`. Cancel không hiện toast đỏ. Lô báo phần đã xong.

Falsifier (`argo_lo.test.cjs` hay `argo_midnight.test.cjs`, cầu giả trễ 5 s):
- `jigTasks()` không có đúng nhãn trong lúc chờ thì sai;
- Cancel mà không có POST `/tac-vu/huy {id}` thì sai;
- request của Project khác mất `X-Jig-Project` thì sai;
- lô Sync 5 app huỷ sau app 2 mà còn POST `/argo/sync` cho app 4–5 thì sai;
- toast tổng không có «Cancelled. 2 of 5» thì sai;
- sau Cancel mà có toast `err` thì sai.

## 4. Cỡ, chạm chủ khác, stack
- **Cỡ:** AC-480a M, AC-480b M. Nếu giữ một AC thì cỡ L. Không cần stack mới.
- **Chạm lõi** (đã có trong AC-474 và AC-475, không phải xin thêm): `runner.child_run`, `runner.watch`, `runner.cancelled()`, rc 130/131.
  - Argo cần Lõi chốt: `child_run` trả `(rc, out, err)` cả khi huỷ, và đọc `cancelled()` được từ luồng `owner.spawn`.
  - Không cần `runner.open_url`, vì Argo không gọi urllib trong cầu.
- **Chạm vo:**
  - `t.fetch` giữ header của người gọi (`X-Jig-Project`) và trả `{huy:true}` khi abort;
  - (tuỳ chọn) `JIG.sleep(ms, signal)`.
  Không chạm Activity nếu lead đồng ý dùng kiểu `dung` (§2.1 mục 4).
- **Mồ côi (lead):**
  - phép quét `child_env` ở `tests/pham_vi.py:202`, mở rộng cho `runner.child_run` (Lõi đã nêu);
  - nếu badge `Sent, not checked` hay câu mới hiện trên trạng thái đo 1:1, thì cần thêm regex vào M-A12 ở `tests/proto/mien_tru.json`.
- **Chồng nhánh:**
  - PR #17 `origin/feat/bo-phien-prod-2026-12-08` đã gộp cả PR #16. Phần Argo của nó (AC-379..381, chưa làm) sẽ sửa `argo.py:17,62-68,121,151,174` và `argo_xoa.py:131`, tức `prod_session` sang `prod_access`. AC-480a sửa `child()` ngay dưới `child_env`, nên xung đột chữ nhỏ.
  - PR #16 chỉ sửa `argo_token.py` (AC-454: Why? đọc pod song song trong tiến trình con). `killpg` vẫn giết hết, không xung đột.
  - PRD tăng tốc N2 (worktree `jig-app-tang-toc-2`, AC-511..515) sửa `argo_list`/`find_app` (bản đồ thành viên), `argo_log.target` (AC-512) và can-i (AC-514). Các vùng đó trùng với §2.1 mục 1, 2, 5.
  - **LÀM AC-480 sau AC-474, sau các AC Argo của PR #17, và sau Argo N2.** Rebase một lần.

## 5. Câu hỏi mới
- **Q-A1 (Authority):** Cancel khi Sync đang chạy chỉ ngừng chờ, không gọi «Terminate» operation trong Argo. Đề nghị: **không terminate**. Terminate là một lệnh ghi mới, cần quyền và gõ env, ngoài PRD này. Câu báo: «Sync was sent to Argo. Jig stopped watching; open the app in Argo to see how it ends.»
- **Q-A2 (lead):** Ask Claude (#16) để `huyDuoc:false`? Terminal và tmux mở ngay, phần dài là chờ prompt Claude 60 s. Cancel giữa chừng để lại Terminal mở mà câu hỏi chưa dán. Đề nghị: khai nhãn để rail báo, nhưng không cho Cancel.
- **Q-A3 (lead):** Activity của việc xoá bị huỷ ghi `dung` kèm ghi chú «cancelled» (không chạm vo), hay thêm kiểu `huy` (chạm vo và jenkins)? Đề nghị `dung`.
- **Q-A4 (lead):** lô Sync bị huỷ thì đếm «already synced» theo app **đã gửi**, hay theo app **đã xong Succeeded**? Đề nghị: đếm app đã gửi. Câu là «Cancelled. 2 of 5 apps were already sent to Argo.», và Details tách «OK» với «Sent, not checked».
