# PLAN jig-svc-vo — PRD Argo theo lô (FR-218, AC-329..AC-332), 2026-12-02

Chỉ đọc mã. Dòng dẫn theo nhánh `jig-2.0.1` @ 11f3c64. **Không đổi stack**: CSS/JS thuần trong `ui/**`, test `node:test` + DOM giả (`tests/dom_gia.cjs`) đã có. Không chạm lõi (`cau/**` không đổi), không chạm tệp chủ khác.

## Thứ tự và chung tệp
| AC | Tệp | Cỡ | Phụ thuộc |
|---|---|---|---|
| AC-331 | `ui/jig.js:212-222`, `ui/ui.css:157-160`, `ui/README.md:49` | S | không |
| AC-332 | `ui/ui.css:1-3` (đầu tệp, ghi M-K11), `:130` (sau), mục mới sau `.switch` `:133`; `ui/README.md:8` | S | không |
| AC-329 | `ui/chung.js:223-225` | S | AC-331 (toast có nút) |
| AC-330 | `ui/chung.js:230-232` | S | không (dùng `jigDangDo` có sẵn, `ui/jig.js:477`) |

- **Chung tệp:** AC-331 và AC-332 cùng `ui/ui.css` (và `ui/README.md`); AC-329 và AC-330 cùng `ui/chung.js` và cùng `tests/phien_prod.test.cjs`. Làm tuần tự theo bảng, mỗi AC một commit; không làm song song hai AC cùng tệp.
- Thứ tự: AC-331 → AC-332 → AC-329 → AC-330. Xong cả bốn thì jig-svc-argo mới bắt đầu AC-319..321, AC-326, AC-327.

---

## AC-331 — `JIG.toast(msg, type, {action, ms})`
**Sửa**
- `ui/jig.js:212` (doc comment) và `:213-221` (`toast`): thêm tham số thứ ba `opts = {}`:
  - `opts.action = {label, onClick}` → thêm `<button class="btn ghost sm" type="button">` (label qua `esc`) sau span chữ, cùng nút đóng `.btn ghost sm icon` (`icon('x')`, `aria-label="Dismiss"`). Có `action` thì **không** hẹn giờ tắt (trừ khi `opts.ms` là số). Bấm nút action: gọi `onClick()` đúng một lần (khoá cờ), rồi tắt bằng đúng đường `out` + 220 ms như cũ. Bấm đóng: tắt, không gọi `onClick`.
  - `opts.ms` số → thay `JIG.TOAST_MS` cho riêng toast này; `ms: 0` hoặc `Infinity` = không tự tắt.
  - Không truyền `opts` → y hệt hành vi cũ (giữ `role=status`, icon, `TOAST_MS`).
  - Tách hàm tắt `bo()` dùng chung cho hẹn giờ, nút action, nút đóng; gắn `t.dong = bo` để người gọi (AC-329) tự tắt được.
- `ui/ui.css:159` sau `.toast svg`: `.toast>.grow{flex:1}`, `.toast .btn{flex:none}` (nếu cần đẩy nút về phải). Chỉ dùng lớp `.btn ghost sm` có sẵn `:75-77`, không màu mới. Kiểm `.toast svg{16px}` (`:159`) không làm phình icon trong `.btn` — `.btn svg` 15 px (`:68`) đứng trước nên bị `.toast svg` đè: dùng `.toast>span>svg` hoặc giữ 16 px cho icon nút đóng (ghi rõ khi làm; xem bẫy AC-315 trong trí nhớ).
- `ui/README.md:49`: chữ ký mới.

**Test** — `tests/khung_midnight.test.cjs` (cạnh ca AC-262 `:98`):
- ca `AC-331 toast có action không tự tắt sau TOAST_MS; bấm nút gọi onClick một lần rồi tắt` (đặt `TOAST_MS` nhỏ, chờ quá hạn, toast còn; `suKien` click hai lần → đếm 1; sau 220 ms node đã rời DOM).
- ca `AC-331 nút đóng tắt không gọi action`; ca `AC-331 ms riêng` (`{ms:5}` tắt sau 5 ms dù `TOAST_MS` lớn).
- ca cũ AC-262 `:98-102` phải xanh nguyên (falsifier của "giữ hành vi cũ").

**e2e:** không cần e2e riêng (thành phần thuần, chưa màn nào dùng action). Bằng chứng e2e đến từ AC-329 và Argo AC-326.

---

## AC-332 — `.check:disabled` và `.selbar`
**Sửa** `ui/ui.css`
- Sau `:130`: `.check:disabled{opacity:.45;cursor:not-allowed}` (cùng khuôn `.btn:disabled` `:67`). Ô disabled đang `:checked` vẫn mờ 0.45 → khác ô bật (falsifier PRD đo computed `opacity`).
- Mục mới ngay sau khối Ô nhập (`:133`), tiêu đề `/* ── Thanh chọn nhiều (M-K11) ── */`: `.selbar` chép **nguyên** token của `.ch-bar` (`man/cho/trang/cho.css:14-16`): `position:sticky;top:calc(-1 * var(--s-7));z-index:5;display:flex;align-items:center;flex-wrap:wrap;gap:var(--s-4) var(--s-5);margin-bottom:var(--s-5);padding:var(--s-4) var(--s-6);border-radius:var(--r-4);border:1px solid var(--line-strong);background:var(--glass);backdrop-filter:blur(12px);box-shadow:var(--shadow-2);font-size:var(--fs-sm);color:var(--ink-2)`, cùng `.selbar b{color:var(--ink)}`, `.selbar .grow{flex:1}`. Không giá trị ngoài `var(--…)` trừ `blur(12px)` (đã có ở `.toast` `:158`).
- `ui/ui.css:2`: thêm `M-K11 .check:disabled, .selbar (PRD argo-lo, FR-218)` vào dòng lệch có chủ đích.
- `ui/README.md:8`: liệt `.selbar` trong danh sách component.
- **Không** đụng `man/cho/trang/cho.css` (chủ jig-svc-cho). Waiting chuyển `.ch-bar` → `.selbar` là tuỳ, không thuộc AC này.

**Test**
- `tests/khung_midnight.test.cjs` (hoặc `tests/khung_proto.test.cjs` nếu nó đang đọc luật CSS): ca `AC-332 ui.css có .check:disabled opacity .45 cursor not-allowed`; ca `AC-332 .selbar chỉ dùng token: mọi màu/bóng/viền là var(--…) và trùng từng khai báo của .ch-bar` (đọc chữ CSS, so tập khai báo).
- e2e Mac (đo computed thật): gộp vào bước e2e của AC-329 bên dưới — mở trang Argo/Waiting bằng WebKit, chèn `<input type=checkbox class=check disabled checked>` và `<div class=selbar>`, đọc `getComputedStyle` (opacity 0.45; background = `--glass`).

**Ảnh hưởng màn khác**
- Waiting: `man/cho/trang/cho.js:345`, `:431` (ô chọn tất cả `disabled` khi không còn mục duyệt được) và `:264` (ô của hàng đã rời bị `disabled`) **sẽ mờ 0.45**. Đây là đúng ý design system nhưng đổi nhìn của Waiting. `tests/proto/probe.js` không đo opacity (chỉ `vis` loại opacity 0, `:11`), nên đo 1:1 không thêm lệch; vẫn chạy lại `make do-1-1-mac MAN=cho` và `man/cho/tests/cho_midnight.test.cjs`, `tests/e2e_cho_midnight_wk.sh` để chắc.
- Secrets 1.22 (`man/secret/trang/secret.js:274` `#tep-het.disabled`) chỉ bị nếu ô đó có lớp `.check` — kiểm khi làm; Setup không dùng `.check`.
- Jenkins `.jk-sonarbar`: không đổi.

---

## AC-329 — Hết phiên PROD: đúng một toast «Sign in to PROD…»
**Sửa** `ui/chung.js`
- `:223` `ppTuChoi`: nhánh `if(!n…)return` tách làm hai: khi **không** tìm thấy phần tử chứa chữ lỗi **và** `window.JIG&&window.JIG.toast` có (trang Midnight; `window.JIG` gán ở `ui/jig.js:488`), gọi `ppToast(t)` rồi return. Trang form cũ (có `#loi` chứa chữ) đi đường cũ, không toast.
- Thêm `ppToast` ngay trước `:223` (biến module `let ppT=null`):
  - nếu `ppT&&ppT.isConnected` hoặc `PP.dang` → bỏ qua (chặn lặp; 3 POST cùng lúc chỉ 1 toast);
  - `ppT=JIG.toast(escH(t),'err',{action:{label:'Sign in to PROD…',onClick:()=>window.ppDangNhap(null)}})`; `escH` là escape HTML nhỏ (chung.js chưa có `esc`; viết 1 dòng, hoặc dùng `JIG.esc` nếu jig.js phơi — `ui/jig.js:147` có `esc` trong đối tượng xuất, kiểm khi làm).
  - `ppDangNhap(null)` đã chịu `nut` null (`:217` `c=null`), lỗi rơi về `window.top.baoNho` — giữ.
- `ppVe` (`:202`): khi `ppCo()` thành đúng (đăng nhập xong) thì `ppT&&ppT.dong&&ppT.dong()` để toast cũ tắt.
- `:225` (bọc fetch): không đổi luồng, vẫn `setTimeout(()=>ppTuChoi(k.loi),0)`.
- Argo giữ việc không tự hiện toast khi `can_phien_prod` (`man/argo/trang/argo.js:465,471,542,556`); dừng lô là việc của Argo AC-327.

**Test** — `tests/phien_prod.test.cjs` (cạnh ca `:124`):
- mở rộng `mo()` (`:13`) thêm tuỳ chọn `midnight:true`: body không có `#f`/`#loi`, `ctx.JIG={toast:(m,t,o)=>{…}}` giả (tạo `.toast` trong DOM giả, ghi `o.action`, có `dong`).
- ca `AC-329 Midnight: 3 POST cùng lúc bị can_phien_prod → đúng 1 toast err có action Sign in to PROD…` (đếm `.toast`, chữ đã escape).
- ca `AC-329 bấm action → POST /phien-prod/dang-nhap; phiên mở → toast tắt; lần từ chối sau lại ra đúng 1 toast`.
- ca `AC-329 trang form cũ: vẫn đúng 1 .pp-nut sau #loi, JIG.toast không được gọi` (ca `:124` cũ phải xanh nguyên).

**e2e** — Mac qua tailscale (WebKit, cầu thử, không trỏ 8301):
- chạy lại `tests/e2e_prod_wk.sh` (Secrets PROD: form cũ, `.pp-nut`) để chắc không ra toast thừa;
- kịch bản mới nhỏ trong `tests/e2e_khung.cjs` hoặc tệp `tests/e2e_pp_toast_wk.sh` (của vỏ): mở `#argo` env PROD không phiên PROD, trong iframe gọi 3 `fetch('/argo/…',{method:'POST'})` tới route giả trả `{loi,can_phien_prod:true}` → đếm `.toast` = 1, bấm nút → thấy POST `/phien-prod/dang-nhap` trong nhật ký cầu thử. Cùng lần chạy đo computed của AC-332. Route ghi bị chặn ở cầu thử chỉ-đọc (trí nhớ 2026-12-01) nên dùng cầu giả kiểu `tests/e2e_ws_cau.sh`.
- Không ảnh hưởng đo 1:1 (toast chỉ hiện khi bị từ chối; không trạng thái nào trong `trang_thai.cjs` tạo POST bị từ chối).

---

## AC-330 — Đang bận không tính là nghỉ trên PROD
**Sửa** `ui/chung.js:230`
- Trong `window.ppKiemNghi`, sau khi biết env là PROD, trước so `ppNghi`: `let bz='';try{bz=window.jigDangDo&&window.jigDangDo()||''}catch(x){}if(bz){ppNghi=Date.now();return false}`. Đồng hồ nghỉ đếm lại từ lúc hết bận (lần nhịp 30 s đầu tiên sau khi hết bận; sai số ≤30 s, chấp nhận).
- `:228` (chú thích): thêm «busy (jigDangDo) counts as activity».
- `:232` không đổi.
- Hợp đồng: `jigDangDo` có sẵn (`ui/jig.js:477` từ `def.busy`; shell `shell.html:462`); trang 1.22 không có `jigDangDo` → giữ hành vi cũ.

**Test** — `tests/phien_prod.test.cjs` (cạnh ca `:137`):
- ca `AC-330 bận 16 phút trên PROD: không đổi env, không báo` (`ctx.jigDangDo=()=>'Sync running'`, `now.t+=16 phút`, `ppKiemNghi()`=false, `envDang()`='prod', `bao` rỗng);
- tiếp: `jigDangDo=()=>''`, gọi `ppKiemNghi()` (đặt mốc), `+14 phút` → vẫn prod; `+2 phút` → 'sit', báo «Back to SIT…».
- ca `:137` cũ phải xanh nguyên.

**e2e:** không cần e2e Mac riêng (nhịp 15 phút; DOM giả đủ falsifier). Argo AC-327 sẽ có e2e lô thật.

**Cần jig-svc-argo:** `busy()` (`man/argo/trang/argo.js:78`) trả khác rỗng suốt lô, kể cả lúc mở kế hoạch và chuyển app.

---

## Màn khác bị chạm qua thành phần chung — chạy lại test của họ
| Thành phần | Nơi dùng | Chạy lại |
|---|---|---|
| `JIG.toast` (chữ ký mới, tương thích ngược) | `man/argo/trang/argo.js`, `man/cho/trang/cho.js`, `man/git/trang/git.js`, `man/jenkins/trang/jenkins.js`, `man/secret/trang/sm.js`, `man/api/trang/api.js`, `man/setup/trang/setup.js:466,586`, `man/ssh/trang/sh.js:31` (bọc `(m,t)`, `sh-term.js`) | `tests/khung_midnight.test.cjs`, `man/git/tests/git_midnight.test.cjs` (đặt `TOAST_MS=5` `:32`), `man/cho/tests/cho_midnight.test.cjs`, test Midnight của argo/jenkins/secret/api/setup/ssh; e2e bọc `J.toast=(m,t)` (`tests/e2e_cho_midnight_wk.sh:46`, `tests/e2e_dong_tep_wk.sh:58`) vẫn đúng vì không truyền `opts` |
| `.check:disabled` | Waiting `cho.js:264,345,431` | `man/cho/tests/cho_midnight.test.cjs`, `tests/e2e_cho_midnight_wk.sh`, `make do-1-1-mac MAN=cho` |
| `.selbar` | mới, chưa ai dùng (Argo sẽ dùng) | không |
| `ppTuChoi`, `ppKiemNghi` (`ui/chung.js`, chèn vào **mọi** trang qua `cau/pages.py:19`) | Secrets 1.22/Midnight (`/sm/luu`, `/sm/day`), Jenkins, Argo, Git ghi PROD; idle-return mọi màn có `envTabs` | `tests/phien_prod.test.cjs`, `tests/e2e_prod_wk.sh`, `tests/e2e_jk_argo_wk.sh`, `tests/e2e_argo_midnight_wk.sh` |

Cổng: mỗi AC chạy test hẹp trong vòng sửa, `shield.py check` một lần trước commit; e2e Mac chạy nền một lần sau AC-329 (gồm đo AC-332), và `do-1-1-mac MAN=cho` sau AC-332.
