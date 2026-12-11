# PLAN của jig-svc-ssh: PRD chỉ báo tác vụ (AC-484)

Ngày 2026-12-11. Chỉ đọc mã, không sửa. Dòng `sh.js` dưới đây lấy theo `origin/perf/tang-toc-2026-12-08` (PR #16; `origin/feat/bo-phien-prod-2026-12-08` có cùng `man/ssh/**`, 1521 dòng). Trên main (7f9388d) các dòng lệch +0..−35. Phiên LÀM chạy sau khi rebase, phải neo theo **tên hàm và chuỗi route**, không theo số dòng.

Điều kiện đã chốt: Q-V1 (SSH chỉ rail, không dải, không Cancel), Q1-a (rail warn quá `han`+15 s), Q1-i (Upload lớn để rail quay lâu: chấp nhận), Q1-b (cờ `{chan:false}`).

## AC-484: 11 thao tác SSH khai `JIG.task` với `huyDuoc:false`; đóng ⌘P/⌘⇧F gọi `/ssh/huy-tim`

### 1. Sửa ở đâu (chỉ `man/ssh/trang/sh.js`)

**Helper mới**, đặt ngay dưới `const post = …` (sh.js:32):
```js
// FR-265, Q-V1: SSH chỉ rail; không Cancel; chan:false vì khung SSH không nạp lại khi đổi Project (Q-V2 không tính SSH)
const job = (h, nhan, han, fn) => JIG.task(nhan, fn, { han, nguon: h, huyDuoc: false, chan: false });
```
- Dùng `post` thường bên trong `fn`, **không** dùng `t.post`: không cần header `X-Jig-Task` (không có đường huỷ). Nhờ vậy AC-484 chỉ phụ thuộc AC-470, không phụ thuộc AC-476/AC-474/AC-475.
- `chan:false`: tránh xung đột V5 (yeu-cau-cheo.md:10). Đổi Project không tải lại khung SSH (shell.html:461 `khungDs()` chỉ lấy khung trong `TRANG`), nên tác vụ SSH không được bật hộp hỏi đổi Project. Nếu vo chọn lọc theo `khungDs()` thay cờ, `chan:false` vẫn vô hại.

**Bọc từng chỗ** (nhãn tiếng Anh, `han` tính bằng giây theo hạn ở cầu trong xet §2):

| # | Hàm (dòng perf) | Route | Nhãn | `han` |
|---|---|---|---|---|
| 1 | `loadFile` :1004-1005; `showDiff` :1220 | `/ssh/tep` | `Opening <base(path)>` | 30 |
| 2 | Save, chỗ gọi `/ssh/luu` :1122 (sau `askWrite`, sau dòng spin nút :1120) | `/ssh/luu` | `Saving <base(path)>` | 30 |
| 3 | Delete :877, chỉ bọc `post('/ssh/xoa')`, để ngoài `JIG.sleep(L.DEL_GONE_MS)`: `Promise.all([job(…, () => post(…)), JIG.sleep(…)])` | `/ssh/xoa` | `Deleting <n.ten>` | 120 |
| 4 | `goToFile` :954 | `/ssh/tim` ten/thu_muc | `Listing files in <tilde(root)>` / `Listing folders in …` | 40 |
| 5 | `findIn` :974 | `/ssh/tim` chu | `Searching “<v>” in <tilde(dir)>` | 40 |
| 6 | `pump` :1280-1310: **một** tác vụ cho cả vòng `for(;;)`, mở khi `x.pumping` bật, xong khi vòng thoát; `t.tien(xong, tong)` sau mỗi tệp `done` | `/ssh/len` (XHR) | `Uploading <n> file(s) to <host>` (`n` = số mục `up` lúc mở) | 3600 |
| 7 | `reopenWs` :1251 | `/ssh/khoi-phuc` | `Reopening workspace` | 60 |
| 8 | `hoiClaude` :1490 (sau `JIG.confirm`) | `/ssh/hoi-claude` | `Asking Claude on <h>` | 40 |
| 9 | `endOnHost` :448; đóng tab cuối :370 (nhánh `/ssh/tat tren_host`) | `/ssh/tat` | `Ending session on <h>` | 20 |
| 10 | `copyTerm` :443 | `/ssh/chep-term` | `Copying terminal text` | 15 |
| 11 | `ports` :514 (Look again `/ssh/cong/nghe`), :520, :531, :555 (`/ssh/cong`), :537 (`/cong/dong`), :538 (`/cong/lai`) | ports | `Opening port <mac>` / `Closing port <mac>` / `Reopening port <mac>` / `Looking for ports on <h>` | 15 |

Không bọc (giữ nguyên, D-100/D-105): `/ssh/trang-thai` (:100, :131, :135), SSE, WS pty, `/ssh/thu-muc-nhieu` (tick 10 s và refresh tay), `saveWs` `/ssh/khong-gian` (:1266), `watchPorts`/`ports` `GET /ssh/cong?kiem=1` (:152, :480), `lam:'chay'` (:363), `/ssh/cong/luu`, `/ssh/lenh-luu*`, `/ssh/xoa-hoi`, `/ssh/mo`, `/ssh/noi-lai`, `/ssh/tai-ve` (tuỳ chọn, để sau), `/ssh/xem-phu` (sh-lib.js). Hộp `askWrite`, `JIG.confirm`, `JIG.modal` luôn ở **ngoài** `job` (D-105).

**Phần thêm: đóng hộp tìm thì huỷ tìm.**
- `goToFile` :941-962: giữ cờ `cho = true` khi gửi `/ssh/tim`; `fn` của `job` trả `Promise.race([post('/ssh/tim',…), dong])` với `dong` là promise của `JIG.modal(...)` (ui/jig.js:244-255, resolve khi đóng). Khi modal đóng mà `cho` còn true: `post('/ssh/huy-tim', { host: x.host })` (route có sẵn: man/ssh/cau/__init__.py:156, finder.py:31). Rail tắt ngay khi hộp đóng, không chờ cầu.
- `findIn` :963-982: như trên cho lần tìm đang chờ. Thêm: kết quả `{huy:true}` (finder.py:85-86, khi Enter lần hai huỷ lần một hoặc khi đóng) thì bỏ qua, không vẽ «No match.».
- Cầu (`man/ssh/cau/**`) không đổi.

### 2. Test receipt
- Tệp mới `man/ssh/tests/ssh_tac_vu.test.cjs` (chứa chuỗi `AC-484`), dùng `napSsh` (man/ssh/tests/sh_nap.cjs) với `tra` trả Promise do test giữ (giả trễ 5 s, không cần đồng hồ thật). Upload: test cài `globalThis.XMLHttpRequest` giả, trả lại trong `finally`. Đọc `S.W.jigTasks()`.
- Các vế (theo falsifier xet §3):
  1. `/ssh/luu` đang chờ → `jigTasks()` có phần tử `man:'ssh'`, nhãn chứa tên tệp, `nguon` = host, `huyDuoc===false`; trả xong → rỗng.
  2. Mỗi thao tác #1..#11 khai đúng một phần tử khi chờ, rỗng sau (vòng lặp trên bảng route).
  3. Cầu trả `{loi}` hoặc ném lỗi → `jigTasks()` vẫn rỗng sau.
  4. 3 nhịp `S.tick()` với `/ssh/thu-muc-nhieu` treo, cùng SSE, `saveWs`, `GET /ssh/cong?kiem=1` → `jigTasks()` rỗng suốt.
  5. Upload 3 tệp → một phần tử, nhãn có «3 files»; sau từng tệp thì tiến độ tăng; xong hết → rỗng.
  6. Mở ⌘P, `/ssh/tim` treo, đóng hộp (Escape) → sau `ngat()` `jigTasks()` rỗng và có POST `/ssh/huy-tim {host}`. Chọn kết quả sau khi tìm xong → **không** có `/ssh/huy-tim`.
  7. Hộp `askWrite` (Host PREPROD) đang mở → `jigTasks()` rỗng (hộp xác nhận không tính).
- Lệnh receipt: `python3 tools/bien_lai.py AC-484 man/ssh/tests/ssh_tac_vu.test.cjs`. Thêm dòng vào `man/ssh/tests/TESTS` (sau dòng AC-458 của PR #16): `# AC-484 (FR-265, Q-V1): thao tác dài khai JIG.task, huyDuoc:false; đóng hộp tìm gọi /ssh/huy-tim` + `man/ssh/tests/ssh_tac_vu.test.cjs`.
- Vòng sửa chạy hẹp: `node --test man/ssh/tests/ssh_tac_vu.test.cjs`; trước commit thêm `make test-man MAN=ssh` (bắt hồi quy ssh_midnight/ssh_d19/ssh_xac_nhan, các test này giả `fetch` nên `JIG.task` phải trong suốt với kết quả).
- Harness `sh_nap.cjs`: dự kiến **không** sửa. Nếu `JIG.task` của vo dùng `setInterval` 1 Hz thì harness đã giả `setInterval` (không chạy tự động) nên không treo. Nếu cần trả `XMLHttpRequest` giả chung thì mới thêm vào harness.

### 3. E2E
Không viết e2e riêng. Rail và warn là việc của AC-471/AC-472 (vo). Thử tay (tuỳ chọn, phiên khác): e2e Midnight SSH có sẵn `tests/e2e_ssh_midnight_wk.sh` không bị ảnh hưởng.

### 4. Phụ thuộc, thứ tự, cỡ
- **Trước:** AC-470 (vo: `JIG.task`, `W.jigTasks`, cờ `huyDuoc` và `chan:false` — Q1-b). Không cần AC-471..476, AC-474/475 (lõi), AC-486.
- **Rebase:** sau PR #16 (perf) và PR #17 (bỏ phiên PROD) vào main. Chồng chỉ ở `man/ssh/tests/TESTS` (một dòng). Vùng PR #16 sửa trong sh.js (`render` :58, SSE/poll :88-135, `drawTree`/`dirSig`, `tick`/`refresh`) không trùng chỗ AC-484 bọc.
- **PRD tăng tốc Nhóm 2:** không có plan cho SSH (plan/ của prd-jig-tang-toc-2026-12-10 không có jig-svc-ssh.md), không chồng.
- **Cỡ:** S.

### 5. Khai đơn vị (`.shield/units.toml`)
```toml
[[unit]]
id = "AC-484"
fr = ["FR-265"]
chu = "jig-svc-ssh"
title = "SSH: 11 thao tác dài khai JIG.task (huyDuoc:false, chan:false, nguon là Host); poll, SSE, pty, đọc lại cây, saveWs không khai; đóng ⌘P/⌘⇧F gọi /ssh/huy-tim"
scope = ["man/ssh/trang/sh.js", "man/ssh/tests/ssh_tac_vu.test.cjs", "man/ssh/tests/TESTS", "man/ssh/tests/sh_nap.cjs"]
receipt_cmd = "python3 tools/bien_lai.py AC-484 man/ssh/tests/ssh_tac_vu.test.cjs"
falsifier = "/ssh/luu chờ 5 s mà jigTasks() không có phần tử man ssh nhãn chứa tên tệp, huyDuoc false; xong mà còn phần tử; 3 nhịp đọc lại cây mà jigTasks() có phần tử; upload 3 tệp mà nhãn không có «3 files»; đóng hộp ⌘P khi /ssh/tim còn chờ mà jigTasks() còn tác vụ hoặc không có POST /ssh/huy-tim"
```
(Không `needs = ["machine"]`: không có e2e.)

### 6. `pham-vi.md`
Không cần dòng nào: AC-484 không đổi cầu (không luồng, không tiến trình con, không bộ nhớ toàn cục mới). `man/ssh/cau/**` giữ nguyên.

### 7. Stack
Không đổi.

### 8. Cần chủ khác
- jig-svc-vo (AC-470): `JIG.task` nhận `huyDuoc:false` và `chan:false`; `jigTasks()` trả `{id, nhan, nguon, luc, han, man, huyDuoc}` (cần `huyDuoc` trong phần tử để test đo vế «huyDuoc!==false thì sai»). `JIG.task` không được nuốt kết quả `fn` (SSH đọc `r.loi`, `r.huy`, `r.mo` như cũ).
