# XÉT chậm — màn Argo (jig-svc-argo), 2026-12-17

Nhánh release/2.4.4. Chỉ đọc mã, không sửa. Số «ĐẾM» lấy từ `python3 man/argo/tests/do_tang_toc.py` chạy hôm nay trên .203: Argo giả trễ 0,15 s mỗi request, `security` giả.
Chỗ nào ghi «SUY» là suy từ mã, chưa đo trên Mac hay Argo thật. Lý do: Q-B cấm chạy Argo thật ở phiên làm, và Keychain không đọc được ngoài phiên GUI.

## 0. Những gì đã làm ở đợt tăng tốc (không đề xuất lại)
- **Đã vào mã:**
  - AC-511: ánh xạ app → (repo, env) giữ 10 phút; thao tác một app không còn gọi `app-ds`.
  - AC-512: mở log không kéo theo Why?.
  - AC-515: Show full dùng cuộn ảo, ô tìm có debounce.
- **CHƯA vào mã:** AC-513, AC-514, phần Argo của AC-502 và AC-503. Bốn AC này đã có plan ở `docs/prds/prd-jig-tang-toc-2026-12-10/plan/jig-svc-argo.md`.
  - AC-513: grep không thấy trong mã.
  - AC-514: `argo_xoa.py:55` vẫn gọi `argo.why(app, True)`.
  - AC-502/503: `keychain.py` chưa có `info`/`_con`. Hiện mỗi tiến trình con vẫn gọi `security` 6 lần.
  - Ở dưới chỉ ghi số đo hiện tại của bốn AC này để xếp hạng, không viết lại AC.

## 1. Mỗi tính năng gọi những gì

Khuôn chung của mỗi lần đọc hay ghi:
1. Cầu mở một tiến trình con `argo_token.py` (`argo.py:134` `child()`).
2. Tiến trình con chạy `to_chuc.export_env()` (`argo_token.py:924`). Hàm này đọc Keychain 4 tên, trong đó GITLAB_PAT, JENKINS_NONPROD và JENKINS_PROD Argo không dùng.
3. Rồi `status()` đọc thêm 1 lần và `scope()` đọc thêm 1 lần (`argo_token.py:37-67`). Tổng 6 lần `security` (ĐẾM).
4. Mỗi request Argo mở kết nối TCP+TLS mới (`bo-skill/argo/scripts/argo.py:245`, `urlopen` không keep-alive). Qua VPN, mỗi request tốn thêm 2–3 RTT bắt tay (SUY).

| Tính năng | Cầu → Argo | Song song? | Đệm | ĐẾM (giả 0,15 s) |
|---|---|---|---|---|
| Mở màn, đổi env (`argo.js:476-520`, `load()`) | GET `/argo/bang` → `table()` `argo.py:551` → con `app-bang` → GET **cả** `/api/v1/applications` của cụm, không `fields` (`argo_token.py:360`), rồi resource-tree từng app | tree song song 6 (`TREE_PAR`, `argo_token.py:227,372`); danh sách đi trước, tuần tự | `argo-bang:ENV` 20 s (`argo.py:548,581`); hết hạn là chờ đọc lại toàn bộ | 3 app: 4 request, 2 con, 7 security, 409 ms. N app: 1 + N request, ⌈N/6⌉ vòng tree |
| Cùng lúc mở màn | GET `/setup/prod` (`argo.js:238`); `token_state` gọi `security` trong cầu ở mọi lần `/argo/bang`, kể cả khi trúng đệm (`argo.py:559`, `cum.py:28`) | song song với bảng (trừ khi env nhớ là PROD) | — | 1 security mỗi lần gọi bảng |
| Sau khi vẽ bảng | `/argo/commit` (GitLab, đệm suốt đời), `/bang` của Jenkins (`argo.js:667`) | nền | — | — |
| Đổi env SIT ↔ UAT | lại GET cả danh sách app của **cùng** cụm nonprod, cộng N tree | — | đệm theo env, không theo cụm | SUY: tải lại cùng một danh sách |
| Mở rộng dòng (`argo.js:1503`) | `/argo/ban` + **`/argo/vi-sao` đầy đủ** chỉ để lấy khoá AWS (`readAws`, `argo.js:681-684`) | — | Why? 10 s | Why? = 6 request, 1 con, 1 can-i, 1005 ms |
| Why? (`why_view`, `argo_token.py:559-600`) | GET app → revision metadata → resource-tree → (manifest pod ‖ secret) → events → can-i | **tuần tự 5 vòng**; chỉ pod và secret song song | 10 s | 1005 ms (khoảng 6 × 0,15 s) |
| Sync mở (`argo.py:193`) | con `app-xem moi`: GET app `?refresh=normal` (Argo so Git), rồi metadata | tuần tự (cần `ban`) | không | 2 request, 6 security, 372 ms; trên Argo thật phần lớn là thời gian Argo so Git (SUY) |
| Sync gửi + theo dõi | POST, rồi poll `/argo/sync` 2 s (20 s đầu), sau đó 5 s, tối đa 5 phút (`argo.js:888-889`); mỗi poll là 1 con + 6 security + TLS | — | — | xong việc: **`load(true)` đọc lại cả bảng** (`argo.js:918`) |
| Hard refresh (`argo.py:220`) | 1 con, 1 request | — | — | 215 ms, rồi **`load(true)`**: cả danh sách + N tree (`argo.js:940`) |
| Restart mở (`argo_xoa.py:45-90`) | `why(app, True)` (Why? mới, có manifest từng pod) → con `xoa-ke-hoach` → con `xoa-xem` (tree + read_app + can-i lần nữa) | 3 con tuần tự | bỏ đệm | **11 request, 3 con, 18 security, 2 can-i, 1902 ms** (AC-514 chưa làm) |
| Restart chạy (`follow`, `argo.js:733-758`) | poll `/argo/xoa/tien-do` 1,5 s (trong bộ nhớ, rẻ); mỗi bước đổi: `readRow` → `/argo/bang?repo=&moi=1` → **vẫn GET cả danh sách app** (`argo_token.py:360`, `only` chỉ lọc sau) | — | bỏ đệm | xong: `load(true)`; lô Restart: mỗi app một `load(true)` (AC-513 chưa làm) |
| Lô Sync | mở kế hoạch từng app: 1 con, 2 request (đã nhờ AC-511) | pool | — | 368 ms mỗi app; cuối lô một `load(true)` |
| Log | `/argo/log/c` 2 request rồi `/argo/log` 1 request | — | 60 s | 384 + 208 ms (AC-512 đã làm) |
| Compare env (`/argo/app`) | `app-ds`; nếu có 2 cụm thì mỗi cụm một con cháu **chạy lần lượt** (`argo_token.py:174-177`) | tuần tự theo cụm | 20 s | SUY: chậm bằng tổng hai cụm |
| Quyền PROD (`/argo/quyen`) | can-i 2 × N, song song 6 | có | 5 phút | — |
| Đăng nhập | poll `/argo/trang-thai` 2,5 s tới khi có token (`argo.js:466-474`) | — | — | không làm lại mỗi lần; token đọc từ Keychain ở mỗi con |

Không có N+1 tuần tự kiểu từng app một: tree và can-i đều chạy song song 6. Nhưng **mỗi lần đọc lại một dòng hay một app vẫn tải lại cả danh sách app của cụm**.

## 2. Điểm nghẽn, xếp theo mức người dùng thấy chậm

1. **P1 — Bảng không có đệm cũ.** Mỗi lần mở màn sau 20 s, đổi env hay bấm Refresh, người dùng nhìn khung xương cho tới khi đọc xong cả danh sách cụm và N tree. Git và Secrets đã dùng `runner.memo(..., cu_toi_da=…)` (AC-349): trả ngay bản cũ rồi làm mới ở nền. Argo chưa dùng (`argo.py:581`).
2. **P2 — Sau mỗi việc ghi, đọc lại cả bảng.** Sync, Hard refresh, Restart, Reload đều đọc lại cả bảng; `readRow` giữa các bước Restart cũng GET cả danh sách cụm (`argo.js:725,758,918,940,946`; `argo_token.py:360`). Danh sách không `fields` của một cụm lớn có thể nặng nhiều MB (SUY), và mỗi lần làm Argo server bận thêm.
3. **P3 — Mỗi request một bắt tay TLS mới** (`argo.py:245` của skill). Why? có 6 request tuần tự, bảng có 1 + N, mỗi poll Sync 1 request. Qua VPN, mỗi request tốn thêm khoảng 100–250 ms (SUY, RTT 30–80 ms).
4. **P4 — Mở rộng dòng kéo theo Why? đầy đủ.** Gồm manifest từng pod, events và can-i, chỉ để hiện khoá AWS (`argo.js:681`). Bản thân Why? lại chạy tuần tự 5 vòng (`argo_token.py:566-595`).
5. **P5 — Restart mở chậm: 1,9 s ĐẾM, 3 con, 11 request** (AC-514 chưa làm). Lô Restart đọc lại bảng sau mỗi app (AC-513 chưa làm).
6. **P6 — Keychain.** Mỗi con gọi 6 lần `security`, mỗi lần khoảng 20–80 ms trên Mac (SUY). Vậy mỗi thao tác tốn thêm khoảng 0,1–0,5 s, và mỗi poll Sync 2 s cũng tốn chừng ấy. Thêm 1 lần trong cầu ở mỗi lần gọi `/argo/bang`. Phần Argo của AC-502/503 chưa làm và đang chờ `keychain.info`/`_con` của Setup.
7. **P7 — Đổi env tải lại cùng một danh sách cụm** (đệm theo env, không theo cụm).
8. **P8 — Compare đọc hai cụm lần lượt** (`argo_token.py:174`).

## 3. AC đề xuất

**AC-A1 (P1, S–M): bảng Argo trả bản cũ ≤ 5 phút và làm mới ở nền.**
- `table()` dùng `runner.memo(..., cu_toi_da=300)` như Git và Secrets.
- Trang thấy `cu`/`doc_luc` thì ghi «Read hh:mm · refreshing…» và đọc lại một lần khi nền xong (kiểu Git).
- `moi=1` (Refresh, sau khi ghi) vẫn bỏ đệm.
- Mọi đường ghi vẫn đọc lại app trước khi gửi (không đổi).
- Falsifier:
  - đệm hết hạn 30 s mà `/argo/bang` chờ con `app-bang` (thời gian ≥ thời gian đọc thật);
  - nền chạy > 1 con cho 3 request đồng thời;
  - bản cũ > 300 s vẫn được trả;
  - sau Sync hay Refresh mà trang vẽ bản cũ;
  - đổi Project mà trả bảng của Project cũ.
- Phạm vi: không sửa lõi (`cu_toi_da` là tham số sẵn có). Có thể lead phải thêm khoá vào `pham-vi.md`.
- **Hỏi Authority:** có chấp nhận bảng pod và health cũ tối đa 5 phút, có ghi rõ giờ đọc, như Git và Secrets không?

**AC-A2 (P2, M): đọc lại một dòng thì không tải cả danh sách cụm. Xong Hard refresh hay Sync một app thì chỉ đọc lại dòng đó.**
- `app_table` có `only` thì GET `/api/v1/applications/{tên}` cho app đã biết tên (lấy từ ánh xạ `argo-tv`) cộng tree của nó. Không biết tên thì mới GET cả danh sách.
- Trang:
  - `hardRefresh`/`sync` một app dùng `readRow` (kèm `moi`) thay cho `load(true)`;
  - `follow` (Restart) giữ một lần đọc cuối cho dòng, không đọc cả bảng.
  - Đệm `argo-bang:ENV` vẫn bị bỏ (`argo.py:228,259`), để lần đọc bảng kế tiếp là bản mới.
- Falsifier (Argo giả đếm):
  - Hard refresh 1 app có > 0 GET `/api/v1/applications` (cả danh sách);
  - Sync 1 app, từ POST tới toast có > 0 GET cả danh sách;
  - Restart 1 app có > 0 GET cả danh sách trong lúc chạy;
  - dòng sau việc ghi không hiện health, sync hay tag mới.
- Chạm AC-513 (lô Restart). Nên làm chung hoặc ngay sau AC-513. Không sửa lõi.

**AC-A3 (P3, M): skill argo giữ kết nối HTTPS sống trong một tiến trình con.**
- Mỗi luồng một `http.client.HTTPSConnection` theo host, dùng `_CTX` sẵn có.
- Lỗi kết nối thì mở lại một lần cho request đọc. Riêng POST (sync) không thử lại.
- Phải đi qua proxy hệ thống như `urlopen` (HTTPS_PROXY), không thì giữ đường cũ.
- Falsifier:
  - Argo giả HTTPS đếm số lần bắt tay TLS: bảng 1 + 6 tree mà > 6 lần bắt tay (mỗi luồng 1); Why? > 2 lần bắt tay;
  - POST sync bị gửi 2 lần khi kết nối rớt;
  - có HTTPS_PROXY mà request không qua proxy;
  - 401/403 không còn ra mã thoát 3/4 như cũ.
- Tệp `bo-skill/argo/scripts/argo.py` thuộc phần của tôi. Đó cũng là skill CLI dùng ngoài Jig nên cần test giữ hành vi. Không sửa lõi. Cần đo trên Mac với SIT thật (Authority thử) mới có số thật.

**AC-A4 (P4, S–M): mở rộng dòng không gọi Why? đầy đủ.**
- Khoá AWS lấy bằng một request manifest ExternalSecret. Tên ES và ns đã có trong dòng bảng (`es`, `ns`, từ `tree_summary`).
- Ví dụ: `/argo/vi-sao?phan=aws`, hoặc route con riêng.
- Falsifier:
  - mở rộng 1 dòng có ES mà Argo giả đếm > 1 request, hay > 0 GET manifest Pod hay events;
  - khoá AWS hiện khác bản cũ;
  - app ngoài Project (`doc`) đọc được ES.

**AC-A5 (P4, S): Why? chạy song song các phần độc lập.**
- Sau GET app thì revision metadata, resource-tree, events và can-i chạy song song. Manifest pod chạy sau khi có tree.
- Falsifier:
  - Argo giả 0,15 s: Why? > 3 × 0,15 s + chi phí con (khoảng 650 ms), so với 1005 ms hiện nay;
  - kết quả JSON khác bản cũ ở 16 ca thử của `argo_cau_midnight.py`;
  - events hay tree lỗi làm hỏng cả khung.

**AC-A6 (P6, S, chỉ trong `argo_token.py`):** đọc Keychain đúng một lần mỗi tiến trình con.
- `read_token` nonprod đọc biến của tiến trình trước, vì `export_env` đã đặt.
- **Hỏi lead:** có cho `argo_token.py` tự đặt biến URL (`to_chuc.cluster_url`/`url`, đều là hàm công khai) thay cho `to_chuc.export_env()` không, để bỏ 3 lần đọc GITLAB/JENKINS? Nếu không cho thì chờ AC-503 bước 1 của Setup như plan cũ.
- Falsifier:
  - con nonprod > 1 lần `security` (nếu được tự đặt URL) hay > 4 lần (nếu chỉ đọc biến trước);
  - con prod > 1 lần;
  - ma trận có/không token cho kết quả khác bản cũ.
- Đây là bản thay cho phần Argo của AC-503 khi Setup chưa làm. Không sửa lõi nếu giữ `to_chuc` nguyên.

**AC-A7 (P7, M): danh sách app của cụm dùng chung giữa các env của cụm.**
- Con `app-bang` đọc danh sách một lần cho mọi env của cụm, và cầu đệm bảng của các env chưa mở.
- Hoặc gộp với A1. Đề xuất để sau A1–A2 và đo lại rồi mới làm.
- Falsifier: đổi SIT → UAT trong 20 s mà có > 0 GET `/api/v1/applications`.

**AC-A8 (P8, S):** `app_list` nhiều cụm thì chạy các con cháu song song (`argo_token.py:174-177`).
- Falsifier: Compare có hai cụm, mỗi cụm Argo giả trễ 1 s, mà mất > 1,5 s.
- Mỗi con vẫn chỉ mang token cụm của mình.

**Đang treo:** AC-513, AC-514, phần Argo của AC-502/503 (đã có plan). Nên làm AC-514 trước: Restart mở 1,9 s và 3 con là thao tác chậm nhất ĐẾM được.

## 4. Chạm ngoài phần của tôi
- Lõi: không AC nào bắt sửa `cau/runner.py`.
- Lead: A1 có thể cần dòng `pham-vi.md` cho khoá đệm mới; route mới (A4, nếu có) có thể cần khai vào `MAC_GET`.
- Setup (`keychain.py`): A6 bản đầy đủ, hay AC-502/503 như plan, cần `keychain.info`/`_con`.
- Stack: không cần gì mới (`http.client` có sẵn trong Python).
- Jenkins: `/bang` được gọi sau mỗi `load()` (`argo.js:667`). Nếu `/bang` không có đệm thì A2 giảm luôn số lần gọi này.

Thứ tự đề xuất: A1 → A2 (cùng AC-513) → AC-514 → A5 + A4 → A3 (cần Authority đo trên Mac) → A6 → A7/A8.
