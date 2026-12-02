# Kiểm kê màn SSH: prototype ↔ Jig 1.22.2

Nguồn: `prototype/screens/ssh.js` (718 dòng, đọc hết), `ssh.css` (245 dòng), `app.js`, `ui.css`, `theme/midnight.css`, `GOP-Y-JIG.md` §0, §6 và bảng chốt.
Viết tắt: **P:n** là `ssh.js:n` của prototype, **C:n** là `ssh.css:n`. **S:n** là `cfm-devops-console/shell.html:n`. Mã Jig khác ghi theo đường dẫn tương đối từ `cfm-devops-console/`.

---

## A. Bố cục

**Tràn màn hình.** `render` gọi `JIG.fullView(true)` (P:82). Lệnh này thêm `body.full-view`, nên topbar bị ẩn: không còn crumb workspace/project/màn, không còn badge "Prototype · mock data" (`ui.css:39`). `.view.full` bỏ padding và overflow, tắt animation `viewIn` (`ui.css:40-41`). Màn không có `page-head`: không tiêu đề, không logo, không có env tabs. Router dựng lại `view.className='view'` khi rời màn, nên chế độ tràn màn hình tự gỡ (app.js:186).

**Lưới** `.sh-grid` (C:5-13) có hai cột: `--sh-w` (Explorer) và `minmax(0,1fr)` (vùng chính). Không có gap, không bo góc ngoài.
- Vị trí thanh bên lấy theo Setup › Appearance `look.sideSide`: `left` (mặc định) hoặc `right`. Khi là `right` thì thêm `.flip`: thanh bên sang phải, viền chuyển sang trái, tay kéo cũng sang trái (P:81, C:6-7, C:17).
- Tay kéo `.sh-drag` rộng 6 px ở mép thanh bên (C:16). Bề rộng **mặc định 300 px, min 200, max 520** (P:83, P:95). Giá trị lưu ở `store 'sh-w'` khi thả chuột. Bấm đúp thì về 300 (P:98). Tooltip: `Drag to resize · double-click to reset`. Trong lúc kéo, lưới có `.resizing`: tắt transition, con trỏ `col-resize` cho mọi phần tử (C:12-13).
- **⌘B (hoặc Ctrl+B)** bật/tắt `.hide`, lưu ở `store 'sh-hide'` (P:99, P:106). Khi ẩn, cột co về 0 bằng transition 320 ms, con của thanh bên mờ về 0 và không nhận chuột (C:8-11). Nút bật/tắt là biểu tượng thư mục **ở đầu hàng tab của vùng chính** (P:163), không nằm ở đầu Explorer.

**Thanh bên** `.sh-side` (C:14), từ trên xuống:
1. **Hàng chọn host** `.sh-hp` (P:85, C:21-28). Đây là một nút duy nhất, cao 36 px, rộng hết hàng, gồm `● chấm trạng thái` (ok/warn/err), `tên host` (mono, đậm 600, cắt bằng ellipsis), `số` và `▾`.
   - Chưa chọn host: tên ghi `Choose a host`, số ghi `16 hosts` (chữ mờ).
   - Đã chọn: số là số terminal của host, hiện dạng huy hiệu tròn màu ok-soft, có title `N terminal(s) on this host` (P:135).
   - Mở danh sách: ▾ xoay 180°. Menu thả xuống `.sh-hp-menu` cao tối đa `min(440px,60vh)`, gồm ô lọc, danh sách host và chân "x of y hosts" kèm `+ Add host` (P:86, C:29-33).
   - **Không có nút ⋯** (việc của Phiên) cạnh hàng.
2. **Explorer** `.sh-ex` (P:268-279), từ trên xuống:
   - Đầu: `EXPLORER` (chữ hoa, đậm 700), số item, `Find`, nút tệp ẩn, `⋯`.
   - Hàng đường dẫn `.sh-path`: `←` Back, `↑` Up, breadcrumb (khung nền `--bg`, cao 26 px), `✎` Go to Folder.
   - Ô Go to Folder `.sh-goto`: ẩn sẵn, khi mở thì **thay chỗ** hàng đường dẫn.
   - Cây `.sh-tree`: flex 1, cuộn dọc.
   - Hàng đợi upload `.sh-q`: cao tối đa 180 px, ẩn khi rỗng.
   - Chân `.sh-upd` cao 30 px: vòng đếm ngược, `Updated Ns ago` và nút Refresh.
   - Hàng cây cao 26 px, mỗi cấp thụt 14 px (C:81). Nút trên hàng `.sh-acts` nằm đè lên mép phải, chỉ hiện khi rê hoặc focus-visible; khi đó cỡ tệp bị ẩn (C:105-113).

**Vùng chính** `.sh-main` (C:168-184):
- **Một hàng tab chung cho terminal và tệp** `.sh-tabs`: nền `--rail`, cao tối thiểu 42 px, `overflow-x:auto`, ẩn thanh cuộn. Thứ tự: nút ẩn/hiện Explorer, các tab (terminal hoặc tệp, xếp theo thứ tự mở), `+`, khoảng trống, rồi `Ask Claude · Clear · Detach` (cụm này chỉ hiện khi tab đang chọn là terminal).
- Tab cao 32 px, rộng tối đa 240 px. Tab đang chọn có nền `--bg` và viền, nhô xuống 1 px.
- Thân `.sh-body`: là terminal `.sh-term` hoặc tệp `.sh-file`. Tệp gồm hàng đầu `.sh-fh` (cao tối thiểu 40 px), có thể có dải "changed", rồi editor (gutter số dòng, lớp tô màu, textarea), hoặc Preview md (`max-width:820px`), hoặc khung iframe html.
- **Không có panel terminal tách riêng.** Terminal và tệp là các tab ngang hàng.

**Breadcrumb** (P:263-273):
- Dưới `$HOME` thì bắt đầu bằng `~`, ngoài `$HOME` thì bắt đầu bằng `/`.
- Có **hơn 4 đoạn** thì giữ đoạn đầu, chèn `…` (title liệt kê các đoạn bị gộp, bấm vào thì đi tới đoạn sâu nhất bị gộp), rồi hai đoạn cuối.
- Mỗi đoạn rộng tối đa 120 px; đoạn cuối đậm, rộng tối đa 150 px, không co (C:61-63). Bấm một đoạn là `setRoot` tới đó.

**Cách co theo cỡ cửa sổ.** Rail 72 px (`midnight.css:80`). Bảng dưới tính với Explorer rộng 300 px:

| Cửa sổ | Vùng chính | Ghi chú |
|---|---|---|
| 1440×900 | ≈ 1068 px | Mọi thứ hiện đủ. |
| 1180×760 | ≈ 808 px | `@media (max-width:1280px)` ẩn chữ "size · lang" ở đầu tệp (C:243-245). Hàng tab cuộn ngang khi tràn; tab và tên host co bằng ellipsis. Menu host cao tối đa 440 px (60vh = 456). |

- Kéo Explorer tới 520 px thì ở 1180 vùng chính còn ≈ 588 px. Max không phụ thuộc bề rộng cửa sổ.
- Không có breakpoint nào khác, không có bố cục riêng cho cửa sổ hẹp.

## B. Nhãn nguyên văn

### B1. Hàng host và menu host
| Vị trí | Chuỗi | Khi hiện |
|---|---|---|
| Nút host | `Choose a host` / `<host id>` | chưa có / có phiên đang chọn |
| Số trên nút | `<N> hosts` / `<n>` (title `<n> terminal on this host` hoặc `…terminals…`) | chưa chọn / đã chọn |
| Ô lọc | placeholder `Filter hosts` | menu mở (tự focus sau 20 ms) |
| Hàng host | `<id>` + `<ip> · <role>[ · <note>]` + badge `Open` hoặc mũi tên › | `live` khi host có phiên; note: `Disk 86%` (warn), `Unreachable` (err) |
| Rỗng | `No host matches` | lọc không ra |
| Chân | `<x> of <y> hosts` · nút `Add host` | luôn |
| Modal Add host | tiêu đề `Add host`; nhãn `Host or IP` (placeholder `10.20.21.30`); `Environment` (select theo env của workspace); ghi chú `Jig connects through the bastion of the environment with your SSH key.`; nút `Cancel` · `Add host`; toast `Host added` | bấm Add host |
| Toast lỗi nối | `<host>: connection timed out after 10 s. Check VPN.` (err) | host `st:'err'` |
| Xác nhận PROD | tiêu đề `Open a terminal on <host>?`; thân `This is a production host. Everything you type is logged.`; nút `Connect`; gõ `PROD` (khung `Type PROD to confirm`) | host env PROD, chưa có phiên |

### B2. Hàng tab và terminal
| Vị trí | Chuỗi | Khi hiện |
|---|---|---|
| Nút Explorer | data-tip `Hide Explorer ⌘B` / `Show Explorer ⌘B`; aria `Toggle Explorer` | luôn |
| Tab terminal | `● <host>` [`:<win>` khi win>1] [`✻` khi tab Claude] [spinner khi busy]; × aria `Close session` | |
| Tab tệp | icon + `<tên tệp>`; title `<host>:<path>`; chấm title `Unsaved changes`; × aria `Close file` | |
| Nút + | data-tip `New terminal on this host` (disabled khi chưa có phiên) | |
| Cụm phải | `Ask Claude` · biểu tượng thùng rác data-tip `Clear` · `Detach` | tab terminal |
| Toast Detach | `Detached. tmux keeps <host> running.` (info) | |
| Xác nhận đóng terminal | `Close <host>?` / `Closing ends the tmux window. Use Detach to keep it running.` / nút `Close window` (danger) | × tab terminal |
| Xác nhận đóng tệp | `Discard changes to <tên>?` / `Your edits are not saved on the host.` / `Discard` (danger) | × tab tệp có Unsaved |
| Màn rỗng | `No terminal open` · `Choose a host from the menu above Explorer to open a terminal.` · `Sessions run in tmux on the host, so closing Jig does not stop them.` | không có phiên |
| Terminal giả | `Connecting to <host> (<ip>) via bastion…`, `Attached to tmux session jig-<me>, window <n>`, `Last login: …`, MOTD `<ws> · <env> · <role> — be kind to this machine`, `tmux: new window <n>`, `cd <path>` | xem G |

### B3. Explorer: đầu, đường dẫn, Go to Folder
| Vị trí | Chuỗi | Khi hiện |
|---|---|---|
| Explorer rỗng | `Explorer` · `Files of the host show here once a terminal is open.` | chưa có phiên |
| Đầu | `Explorer` (CSS viết hoa) · `<n> item` / `<n> items` (luôn hiện, đếm hàng đang thấy) | |
| Nút Find | chữ `Find`; data-tip `Go to File ⌘P · Find in Folder ⌘⇧F`; menu `Go to File… ⌘P`, `Find in Folder… ⌘⇧F` | |
| Nút tệp ẩn | data-tip `Show hidden files` / `Hide hidden files`; aria `Show hidden files`; toast `Showing hidden files` / `Hiding hidden files` (info) | bấm nút; mục menu không có toast |
| Nút ⋯ | data-tip `More`; aria `More actions` → menu như B4 (bản `isRoot`) | |
| Back | data-tip `Back` (disabled khi lịch sử rỗng) | |
| Up | data-tip `Up one level` (disabled khi gốc là `/`) | |
| Breadcrumb | title của mỗi đoạn = đường đầy đủ; đoạn `…` có title `a/b/c` | |
| Go to Folder | data-tip `Go to Folder ⌘⇧R`; placeholder `Path · Tab suggests folders`; giá trị mở sẵn `<~root>/` | |
| Lỗi gợi ý | `No folder starts with that.` | Tab không ra gì |
| Lỗi Enter | `No such folder: <giá trị gõ>` | Enter vào đường không phải thư mục |
| Toast setRoot | `No such folder: <path>` (err) | |

### B4. Menu chuột phải (đủ mục, theo thứ tự)
Bấm phải lên một hàng thì menu áp vào hàng đó. Nếu hàng là tệp thì các mục thư mục áp vào thư mục chứa tệp (P:415-427).
1. `Go to File…` `⌘P`
2. `Find in Folder…` `⌘⇧F` (tìm trong thư mục đó)
3. ———
4. `New File`
5. `New Folder`
6. `Upload Files`
7. ———
8. `Open Terminal in Folder`
9. `Open Claude in Folder`
10. `Set as Tree Root` (disabled khi thư mục đó đã là gốc)
11. ———
12. `Rename` `F2`
13. `Delete` `⌘⌫` (màu danger)
14. `Copy Path` `⌘⌥C`
15. `Download`

Bấm phải vào chỗ trống, hoặc bấm nút **⋯**: mục 1–10 giữ nguyên, mục 11–15 được thay bằng: ——— · `Show Hidden Files` (menuitemcheckbox, có ✓) · `Refresh now`. Trong bản này `Set as Tree Root` luôn bị disabled, vì thư mục đích là gốc.

### B5. Cây, hàng, ô nhập tên, xoá, tải, upload, chân
| Vị trí | Chuỗi | Khi hiện |
|---|---|---|
| Ghi chú cây | `Reading…` (kèm spinner), `This folder is empty.` | thư mục mở chưa đọc xong / rỗng |
| Title hàng | `<tên> · <n> item(s)` hoặc `<cỡ>` · `<dd/mm/yyyy, hh:mm:ss>` (en-GB) | rê |
| Huy hiệu | `new` | tệp mới, trong 6 s |
| Cỡ | `<n> B` / `<x.x> KB` / `<x.x> MB` | hàng tệp |
| Nút hàng thư mục | data-tip `Jump into folder` (aria `Jump into <tên>`) · `>_` `Open terminal here` (aria `Open terminal in <tên>`) · `✻` `Open Claude here` (aria `Open Claude in <tên>`) · ↓ `Download as .tar.gz` | rê / focus |
| Nút hàng tệp | ↓ `Download` (aria `Download <tên>`) | |
| Ô nhập | aria `New name` / `Folder name` / `File name` | |
| Lỗi nhập | `Type a name.` · `A name cannot contain /.` · `This name is reserved.` (`.`, `..`) · `<tên> already exists here.` | Enter |
| Toast | `Renamed to <tên>` | |
| Xoá | tiêu đề `Delete <tên>?`; thân `This deletes ~/<path>[ and the N item(s) in it] on <host>. It cannot be undone.`; `Cancel` · `Delete` (danger, không gõ xác nhận); toast `Deleted <tên>` (info) | |
| Tải | tệp: `<tên> saved to Downloads`; thư mục: `Packing <tên>.tar.gz…` (info), sau 900 ms `<tên>.tar.gz saved to Downloads` | |
| Copy Path | toast `Path copied: <path>` | |
| Hàng đợi | đầu `Uploading to <host>`; dòng `<tên>[ → <thư mục>]`; `already exists` + `Overwrite` · `Skip`; `<n>%` + `Cancel` + thanh tiến độ; `Done` (✓); toast `Upload of <tên> cancelled` (info) | |
| Chân | `Updated just now` (age < 2) · `Updated <n>s ago` · `Paused · tab hidden` / `· dropping files` / `· typing a name` / `· waiting for you`; title `Explorer reads the open folders every 10 seconds`; nút data-tip `Refresh now`; toast `Explorer refreshed` (chỉ khi bấm tay) | |

### B6. Go to File, Find in Folder (modal)
| Chuỗi | Khi |
|---|---|
| `Go to File`; placeholder `File name under <~root>`; hàng `<tên>` + `<~thư mục cha>`; `No file matches.`; tối đa 40 kết quả | ⌘P |
| `Find in <~dir>`; placeholder `Text to find, e.g. ERROR`; `Type and press Enter. Jig runs grep on <host>.`; `Searching…`; `<n> match` / `matches`; `No match.`; dòng `<~path>:<line>` + câu có `<mark>` (tối đa 60 kết quả, 140 ký tự) | ⌘⇧F |

### B7. Tab tệp (editor)
| Vị trí | Chuỗi | Khi |
|---|---|---|
| Đầu tệp | `<~dir>/<tên>` (title `<host>:<path>`) · `<cỡ> · <lang\|text>` | |
| Trạng thái | `Unsaved changes` (chấm vàng) / `Saved on host` (✓) | |
| Seg | `Code` · `Preview` | chỉ .md, .html |
| Nút | ↓ data-tip `Download`; `Save ⌘S` (primary khi Unsaved, disabled khi không); khi lưu: `Saving…` | |
| Dải đổi | `<tên> changed on <host> after you opened it.` + `Reload from Host` | mtime host > lúc mở |
| Hỏi Reload | `Reload and lose your edits?` / `The host copy replaces what you typed.` / `Reload` (danger) | Reload khi Unsaved |
| Hỏi ghi đè | `Overwrite <tên> on <host>?` / `The file changed on the host after you opened it. Overwrite replaces those changes with yours.` / `Overwrite` (danger) | ⌘S khi host đã đổi |
| Toast | `Saved <tên> on <host>` | |
| Iframe | title `Preview of <tên>`, `sandbox=""` | html Preview |
| `.env` | toast `Jig hides .env on hosts. Use Secrets to read config.` (warn); tải: `Jig does not download .env files. Use Secrets.` (warn) | tệp `lock` |

## C. Tập giá trị và hằng số

- **Chu kỳ refresh: `REFRESH = 10` giây** (P:16).
  - Đồng hồ `setInterval(tick, 1000)`, một cái cho cả màn; tự dừng khi `el` rời DOM (P:122, P:670-671).
  - Mỗi tick: `age++` nếu không bị tạm dừng; khi `age ≥ 10` thì `refresh()`.
  - Tuổi tính theo từng host (`x.age`); chỉ host của tab đang chọn được đếm.
- **Tạm dừng** (P:661), theo thứ tự ưu tiên:
  1. `document.hidden` → `tab hidden`
  2. đang kéo tệp vào cây → `dropping files`
  3. có ô nhập tên (New File/Folder, Rename) → `typing a name`
  4. hàng đợi có mục `ask` (trùng tên chờ Overwrite/Skip) → `waiting for you`
  - **Không** tạm dừng khi: ô Go to Folder đang mở, menu chuột phải đang mở, modal xoá đang mở, đang rê trên hàng.
  - Refresh bằng tay vẫn chạy khi đang gõ tên, nhưng không vẽ lại cây (P:695).
- **Giữ khi refresh**: `open` (thư mục đang mở), `sel` (trừ khi tệp đó bị xoá), `scroll` (gán lại `tree.scrollTop = x.scroll`), focus hàng (nếu cây đang giữ focus), và tab tệp đang mở (con trỏ, vùng chọn, vị trí cuộn của textarea khi vẽ dải "changed", P:701-707).
- **Thời hạn hiệu ứng**: nhãn `new` 6000 ms; cỡ "grew" 2500 ms; chờ trước khi gỡ hàng bị xoá 600 ms (refresh) hoặc 380 ms (Delete); hàng upload `Done` bị gỡ sau 1500 ms.
- **Preview**: `.md` → render Markdown (h1–h6, list `- `, `> `, `**`, `` ` ``); `.htm`/`.html` → iframe `sandbox=""` (không chạy script). Mặc định mở ở chế độ `Code` (P:563).
- **Tô màu theo đuôi tệp** (P:577):

  | Loại | Điều kiện |
  |---|---|
  | log | `.log`, `.log.N`, `syslog`, `auth.log` |
  | yml | `.yml`, `.yaml` |
  | sh | `.sh`, `bash_history` |
  | md | `.md` |
  | html | `.htm`, `.html` |
  | json | `.json` |
  | không tô | còn lại |

- **Biểu tượng hàng**: thư mục; khoá (`lock`, hiện là `.env`); log (`.log`, `.log.N`, `syslog`); còn lại là tệp. Tệp chấm (dotfile) mờ 65 %.
- **Sắp xếp**: thư mục trước, sau đó `localeCompare(…, {numeric:true})` (P:67).
- **Giới hạn**: Go to File 40 kết quả; Find 60 kết quả, cắt câu ở 140 ký tự; Go to Folder chỉ gợi ý thư mục con (thư mục ẩn chỉ hiện khi đang bật tệp ẩn hoặc tiền tố bắt đầu bằng `.`), có đúng một gợi ý thì tự điền. **Không có giới hạn số item của cây** (Jig có 2000).
- **Font editor/terminal**: `look.termFont` (mặc định `JetBrains Mono`), `look.termSize` (mặc định 13 px) lấy từ Setup › Appearance.
- **Phím tắt của màn** (P:102-111; dùng `metaKey||ctrlKey`, bỏ qua khi có `.backdrop`):

  | Phím | Việc | Điều kiện |
  |---|---|---|
  | ⌘B / Ctrl+B | Ẩn hoặc hiện Explorer | |
  | ⌘P | Go to File | có host |
  | ⌘⇧F | Find in Folder (gốc cây) | có host |
  | ⌘⇧R | Mở ô Go to Folder (tự hiện Explorer nếu đang ẩn) | có host |
  | ⌘S | Save | tab tệp |
  | ⌘1–6, ⌘, | Chuyển màn (chung của app, app.js:209); ⌘3 = SSH | |
  | ⌘⇧P | Bảng lệnh (chung của app) | |

- **Phím trong cây** (P:359-373):

  | Phím | Việc |
  |---|---|
  | ↑ / ↓ | Lên/xuống một hàng |
  | Home / End | Hàng đầu / hàng cuối |
  | → | Mở thư mục; nếu đã mở thì xuống hàng con |
  | ← | Gập thư mục; nếu không thì lên hàng cha |
  | Enter | **Mở** (tệp thì mở tab, thư mục thì mở/gập) |
  | F2 | Rename |
  | ⌘⌫ | Delete |
  | ⌘⌥C | Copy Path |

- **Phím ở các ô và menu**:

  | Chỗ | Phím |
  |---|---|
  | Ô tên | Enter lưu, Esc huỷ, blur huỷ sau 120 ms; bỏ qua khi IME đang ghép chữ |
  | Go to Folder | Tab gợi ý; ↑/↓ trong danh sách; Enter chọn mục hoặc đi tới; Esc đóng; blur đóng sau 150 ms |
  | Menu | ↑/↓ vòng tròn, Esc đóng |
  | Modal Go to File | ↑/↓, Enter |
  | Modal Find | Enter để tìm |
  | Editor | Tab chèn 2 dấu cách |
  | Terminal giả | Enter, ↑/↓ lịch sử, Ctrl+L xoá màn |

## D. Luồng và trạng thái

1. **Chọn host** (P:141-156): bấm hàng trong menu host.
   - Host đã có terminal: chỉ chuyển sang tab đó.
   - Host `err`: toast timeout, không mở gì.
   - Host PROD: phải gõ `PROD` để xác nhận.
   - Còn lại: thêm tab terminal (busy, spinner), dòng "Connecting…" sau 500 ms, rồi "Attached…" sau 350 ms, rồi prompt. Explorer chuyển sang trạng thái của host đó (mỗi host một `HS`, P:74): gốc `~`, mở sẵn `~/app` và `~/app/logs`.
2. **Mở tệp** (P:388-395, P:559-567): bấm hàng tệp hoặc Enter → `openFile`. Tab tệp đã có thì chuyển sang. Chưa có thì thêm tab, hiện skeleton 260 ms, rồi mở editor ở chế độ Code. Hàng của tệp đang xem có `.shown`: vạch accent bên trái, tên đậm (C:85-86). Bấm thư mục là mở/gập; lần đầu mở hiện `Reading…` 380 ms.
3. **Unsaved**: `s.text !== s.saved`. Hiện ở ba chỗ: chấm trên tab, chấm trên hàng cây, chữ `Unsaved changes` ở đầu tệp. Nút Save thành primary. Đóng tab khi Unsaved thì hỏi Discard.
4. **⌘S hoặc nút Save** (P:618-628):
   - Host đã đổi tệp sau lúc mở (mtime > at+50): hỏi Overwrite.
   - Rồi: `Saving…` 450 ms, cập nhật cỡ/mtime (hiệu ứng grew), giữ con trỏ và vị trí cuộn, toast `Saved…`.
5. **Download**: từ nút trên hàng, menu chuột phải, hoặc nút ↓ ở đầu tệp.
   - Tệp: tải blob thật về.
   - Thư mục: toast "Packing…" rồi "saved". Đây là mô phỏng.
   - `.env`: từ chối.
6. **Open terminal here / Open Claude here** (P:252-257): mở terminal mới trên cùng host (`connect(h,p)`, dòng "tmux: new window N"), ghi `cd <p>`. Nếu là Claude: tab có ✻ và chạy `claude` giả. Thao tác áp vào thư mục của hàng (đứng ở tệp thì là thư mục chứa nó).
7. **Jump into folder** = `setRoot(p)` (P:293-298):
   - Đẩy gốc cũ vào `x.hist`, đặt gốc mới, mở và đánh dấu đã đọc, xoá lựa chọn, cuộn về 0, chạy animation `shRoot`.
   - **↑ Up one level**: `setRoot(parent(root))`, có ghi vào lịch sử. Disabled ở `/`.
   - **← Back**: lấy ra khỏi `hist` (không ghi thêm). Disabled khi rỗng. Lịch sử không giới hạn, tính theo host, mất khi tải lại trang.
8. **Set as Tree Root** (menu): gọi cùng `setRoot(dir)`. Breadcrumb và Go to Folder cũng đi qua `setRoot`, nên cũng ghi lịch sử Back.
9. **Go to Folder** (P:473-507): mở bằng ✎ hoặc ⌘⇧R. Ô thay chỗ hàng đường dẫn, điền sẵn `~root/`.
   - Tab: một gợi ý thì tự điền; nhiều thì hiện danh sách nổi (bấm hoặc ↑↓ Enter để chọn rồi gợi ý tiếp); không có thì hiện lỗi.
   - Gõ tiếp thì đóng danh sách. Enter: là thư mục thì `setRoot`, không thì báo lỗi tại chỗ. Esc hoặc blur thì đóng và trả lại breadcrumb.
   - Đường tương đối tính từ gốc cây; `~` là HOME; hiểu `..` và `.`.
10. **Kéo thả từ Finder** (P:375-379):
    - Đích: thả lên thư mục thì vào thư mục đó; thả lên tệp thì vào thư mục chứa nó; thả ra ngoài hàng thì vào gốc. Hàng đích sáng `.dropto`, cả cây sáng `.drop`.
    - `enqueue` (P:631-658): trùng tên thì `ask` (Overwrite/Skip, refresh tạm dừng). Không trùng thì `up`, chạy lần lượt từng mục (`pump`, tiến độ giả 120 ms/bước).
    - Xong: tệp mới có nhãn `new`, tệp ghi đè có hiệu ứng `grew`, thư mục đích được mở, `Done` biến mất sau 1,5 s. Cancel bỏ mục ngay.
    - `Upload Files` (menu) mở `<input type=file multiple>` với đích là thư mục đó.
11. **Điều hướng phím**: như mục C.
    - Cây là một điểm dừng Tab (roving tabindex): hàng đang chọn có `tabindex=0`, chưa chọn thì là hàng đầu.
    - `select()` đổi lớp `sel` mà không vẽ lại.
12. **New File / New Folder / Rename** (P:431-451):
    - Ô nhập nằm ngay trong cây. New: ô ở đầu thư mục đích, thư mục được mở sẵn. Rename: ô thay hàng, chọn sẵn phần tên trước dấu chấm.
    - Kiểm lỗi, xem B5. Thành công: New thì tệp mới có `new` và mở tab ngay (với tệp); Rename thì đổi đường của tab đang mở và giữ thư mục mở.
13. **Delete**: hỏi xác nhận, hàng chạy `.gone` 380 ms, gỡ khỏi cây, đóng các tab tệp nằm dưới đường đó (không hỏi dù đang Unsaved), toast.
14. **Refresh 10 s** (P:680-699): đọc lại "thư mục đang mở". Mô phỏng có ba lượt xoay vòng: thêm tệp log mới (`new`), log lớn lên (`grew`), xoá log xoay vòng cũ (`gone` 600 ms).
    - Rồi `drawTree()`: giữ mở/gập, lựa chọn, cuộn, focus. Nếu tệp đang mở bị đổi trên host thì vẽ dải "changed" mà không mất con trỏ.
    - Nút ↻ quay (spin) trong lúc làm. Bấm tay thì toast.
15. **Trạng thái rỗng và lỗi trong prototype**:
    - Chưa có phiên: Explorer rỗng và màn "No terminal open".
    - Thư mục rỗng; lọc host rỗng; Go to File / Find không ra kết quả.
    - Host unreachable: toast.
    - **Không có**: lỗi đọc thư mục, mất kết nối giữa chừng, Host hết hạn phiên, lỗi lưu hoặc upload, quyền bị từ chối.

## E. Animation

| Class / keyframe | Thời lượng | Khi chạy |
|---|---|---|
| `.sh-grid` transition `grid-template-columns` | `--d-3` 320 ms | ẩn/hiện ⌘B, bấm đúp reset; tắt khi `.resizing` |
| `.sh-side>*` opacity | 200 ms | ẩn Explorer |
| `.sh-drag:hover` nền accent + glow | 120 ms | rê hoặc kéo |
| `.sh-hp-car svg` rotate 180° | 200 ms | mở menu host |
| `.sh-hp-menu`, `.sh-menu`, `.sh-sug` `pop` | 200 ms | mở menu, gợi ý |
| danh sách host `.stagger` `rowIn` | 320 ms, trễ 28 ms × i | mỗi lần vẽ danh sách |
| `.sh-go` trượt vào | 200 ms | rê hàng host |
| skeleton host (`drawHosts(load)`) | 450 ms | **không có lời gọi nào truyền `load`, nên đây là mã chết** |
| `.sh-tree.sh-rooted` `shRoot` (từ 10 px bên phải trượt vào, mờ sang rõ) | 320 ms | mỗi `setRoot` |
| `.sh-car svg` rotate 90° | 200 ms | mở thư mục |
| `.sh-row` nền/màu, opacity | 120 / 320 ms | rê, chọn |
| `.sh-row.fresh` `shFresh` (nền xanh, trượt -6 px) + `.sh-newb` `pop` spring | 1,6 s / 320 ms | tệp mới (upload, New, refresh); nhãn giữ 6 s |
| `.sh-sz.grew` `shGrow` (chữ xanh, nảy) | 1,2 s | tệp lớn lên (Save, ghi đè, refresh) |
| `.sh-row.gone` (mờ, trượt 8 px, gạch ngang) | 550 ms | Delete, tệp mất khi refresh |
| `.sh-tree.drop`, `.sh-row.dropto` | 200 ms | kéo tệp vào |
| `.sh-inerr` `fade` | 200 ms | lỗi ô tên |
| `.sh-qi` `rowIn`; `.sh-qbar` width | 200 ms; 120 ms linear | upload |
| `.sh-ring` conic `--p` | mỗi giây | đếm ngược refresh; màu warn khi Paused |
| `.sh-upd .spinning` `spin` | 0,7 s, lặp | đang refresh |
| `.sh-tab` `rowIn` | 200 ms | **mỗi lần `drawTabs`, nên mọi tab nháy lại khi vẽ lại** |
| `.sh-out>div` `fade` | 120 ms | mỗi dòng terminal (vẽ lại cả khối, nên cũng nháy) |
| `.sh-cursor` `shBlink` | 1,05 s, steps | con trỏ terminal; mất focus thì thành ô rỗng |
| `.sh-empty-ico` `shFloat` | 3 s, lặp | màn rỗng |
| `.sh-file`, `.sh-md` `fade` | 200 ms | mở tệp, Preview |
| `.skel` shimmer | 260 ms | đang tải tệp |
| toast `toastIn` / modal `pop` spring | 320 ms; toast tự đóng sau 3,2 s | |

`prefers-reduced-motion` ép mọi animation và transition về 1 ms (`ui.css:15`).

## F. Đối chiếu Jig 1.22.2

**Layout hiện tại của Jig có khớp prototype không?** Khớp ở xương, lệch ở chi tiết.

Khớp:
- Thanh bên gồm hàng Host ở trên Explorer, nằm trong shell cạnh rail (S:122-133, `.ssh-nav`/`.hp`/`.st`).
- Explorer có đủ Find, menu ⋯, breadcrumb, cây, hàng đợi.
- Không có tiêu đề trang.

Chênh:
1. Hàng Host của Jig (S:122, PRD giao-dien-ssh FR-62) cao **28 px**: `● tên · số · ▾` **cộng một nút `⋯` riêng** (Session: extend, saved commands, disconnect). Prototype không có ⋯ và cao 36 px.
2. Menu ▾ của Jig (S:656-668) liệt kê `Open Sessions` (mỗi hàng có ✕ Disconnect), Host đã ngắt mà còn terminal chạy, và `Open Host… ⌘O`. Prototype liệt kê **mọi host**, có ô lọc và `Add host`. Jig đọc host từ `~/.ssh/config` (ssh/js/rong.js:56,82); danh sách mọi Host nằm ở màn rỗng và ⌘O. Jig không có form Add host.
3. Jig **chỉ hiện cột bên khi có Phiên** (S:44, `.ssh-nav.san.mo.co-phien`). Prototype luôn có cột, với khung Explorer rỗng.
4. Bề rộng: Jig mặc định `clamp(260px,23.5vw,300px)` (ui/token.css:35), kéo trong **220–520** (S:897-901, lưu `ssh-rong`), không có bấm đúp để reset. Prototype mặc định 300, kéo trong 200–520, bấm đúp về 300.
5. Đầu Explorer của Jig (S:126): `Find`, `⇪` Upload, `↻` Refresh, `Hide` (⌘B), `…`. Prototype: `Find`, nút tệp ẩn, `⋯`, và ẩn/hiện Explorer ở **hàng tab**. PRD ngày 25/11 đã **bỏ** nút Explorer ở hàng tab (giao-dien-ssh:100). Jig không có hàng ← ↑ ✎ và không có chân "Updated".
6. Vùng chính: Jig có **hàng Tab tệp ở trên và panel terminal ở dưới**, có thanh chia, ⌘J, "Move Terminals to Editor Area" (ssh/trang.html:8-10, FR-65). Prototype gộp terminal và tệp vào một hàng tab.
7. Số item: Jig chỉ hiện khi danh sách bị cắt (`N items, list cut`, S:746). Prototype luôn hiện.

| Khả năng (D) | Jig 1.22.2 |
|---|---|
| Mở tệp trong tab editor | **CÓ**: hàng tệp gửi `moDuong` (S:715) → `moDuong` ssh/js/soan.js:251, đọc `/ssh/tep` (cau/server.py:291) |
| Preview .md/.html | **CÓ**: `LA_MD`/`LA_HTML` ssh/js/nen.js:70-72, ssh/js/xem.js (iframe, nút Run JS, nhúng tài nguyên qua `/ssh/xem-phu`). Khác prototype: Jig **mở thẳng Preview** khi mở từ cây (`mdMacDinh`, soan.js:118, 262); nút là `Preview`/`Edit` (soan.js:23), không phải seg `Code|Preview` |
| Unsaved | **CÓ**: chữ `Unsaved` (soan.js:34); chấm trên cây (S:711). Chữ khác prototype: Jig ghi `Unsaved` / `Saved HH:MM`, prototype ghi `Unsaved changes` / `Saved on host` |
| ⌘S | **CÓ**: LENH `Save File` cmd+s (S:1045) → `luu` soan.js:134, `/ssh/luu` (bản `ban` chống ghi đè) |
| Download | **CÓ**: `taiVe` soan.js:375 → `/ssh/tai-ve` (`files.ssh_fetch_make` cau/ssh/files.py:169; thư mục là .tar.gz) |
| Open terminal here | **CÓ**: `moTermTai` S:706, nút `>_` S:717 → `tabLam('moi')` ssh/js/lenh-shell.js:183 |
| Open Claude here | **CÓ**: `moClaudeTai` S:707, nút `✻` S:717 → lenh-shell.js:184 |
| Jump into folder (nút trên hàng) | **CÓ MỘT PHẦN**: lõi là `Set as Tree Root` (S:993 → `vao` → `napTep` ssh/js/cay.js:14). Thiếu nút trên hàng |
| ↑ lên một cấp | **CÓ MỘT PHẦN**: mục `Parent Folder` trong menu ⋯ (S:128, S:799). Thiếu nút biểu tượng ở hàng đường dẫn |
| ← quay lại root trước | **MỚI**: Jig không có lịch sử gốc |
| Set as Tree Root | **CÓ**: S:136, S:993. Jig ẩn mục này cho tệp và cho chỗ trống (S:982). Prototype luôn hiện, disabled khi đã là gốc |
| Go to Folder (Tab gợi ý) | **CÓ**: `suaDuong`/`tabGoi` S:820-870, đọc `/ssh/thu-muc`. Mở bằng bấm vào khoảng trống của breadcrumb (S:859) hoặc `Go to Folder…` trong ⋯. Jig hơn prototype: điền phần chung, tối đa 50 gợi ý, `N more. Keep typing to narrow.`, `No folders match.`, `Open a Host first.`. **Khác**: ở Jig, ⌘⇧R là bảng tìm thư mục theo tên (S:1023 `moThuMucNhanh`), không mở ô đường dẫn |
| Kéo thả từ Finder | **CÓ**: S:905-913 (đích theo hàng, thư mục kéo vào bị bỏ kèm câu `A folder was skipped. Only files can be uploaded.`) |
| Hàng đợi upload | **CÓ**: ssh/js/tai-len.js:50-101 (XHR `/ssh/len`, %, Cancel, `already exists` Overwrite/Skip, trạng thái `waiting`, lỗi kèm ×, `done` gỡ sau 2,5 s); vẽ ở `veLen` S:732. Prototype thêm đầu `Uploading to <host>` và chữ `Done`; thiếu `waiting` và lỗi |
| Điều hướng phím trong cây | **CÓ MỘT PHẦN**: S:926-935 có ↑↓ ← → F2 ⌘⌫, ⌘↓ để mở. Thiếu Home/End. **Enter ở Jig là Rename** (như Finder, S:932); ở prototype Enter là mở. Copy Path ⌘⌥C **CÓ** (S:1030) |
| Menu chuột phải | **CÓ**: S:136, S:979-995; cùng thứ tự 12 mục. Thiếu vạch ngăn, thiếu `Show Hidden Files`/`Refresh now` khi bấm vào chỗ trống |
| Ẩn/hiện tệp ẩn | **CÓ**: checkbox `Show Hidden Files` trong ⋯ (S:128). Nút biểu tượng ở đầu Explorer là **MỚI** |
| New/Rename tại chỗ | **CÓ**: S:761-777 (`/ssh/tao`, `/ssh/doi-ten`; lỗi `/`, trùng tab, `“x” already exists here. Choose another name.`) |
| Delete | **CÓ**: S:782-797 (`/ssh/xoa-hoi` đếm item, `Checking…`, cổng 600 ms, `/ssh/xoa`) |
| Go to File / Find in Folder | **CÓ**: Bảng lệnh (S:1009-1013, `/ssh/tim` cau/ssh/finder.py:53, dừng sau 30 s). Prototype dùng **modal riêng** |
| Refresh tay | **CÓ**: ↻ (S:800), ⌘R `lamMoi` (S:949) → `napTep` đọc lại gốc và **mọi thư mục đang mở** (cay.js:14-47; `napNhieu` 3 lệnh song song, cay.js:64-70). Giữ `mo`, lựa chọn `chonCay`, cuộn (S:747). Không vẽ lại khi đang gõ tên (S:741) |
| Tự refresh 10 s, tạm dừng, `Updated Ns ago`, vòng đếm | **MỚI**: không có `setInterval` nào cho cây; chỉ có `docKetNoi` 5 phút (S:1282) |
| Hiệu ứng new/grew/gone | **MỚI** |
| Gom nhiều thư mục vào một lệnh `ls` | **MỚI**: hiện mỗi thư mục là một lời gọi `/ssh/thu-muc` → `ssh_dir` (cau/ssh/files.py:64-80), mỗi lời gọi là một ssh dùng lại socket ControlMaster (`ControlMaster=no` + `SSH_CTL`, cau/ssh/remote_run.py:13). Cần endpoint nhận nhiều đường, hoặc kiểm mtime trước |
| Tệp đang mở bị đổi trên host | **CÓ MỘT PHẦN**: Jig phát hiện **lúc lưu** (bản `ban`; chữ `Changed on the Host` cùng nút Overwrite, Show diff, Reload from Host; soan.js:134-160, 336-341; ssh/js/tep.js:199-214). Dải báo chủ động sau refresh là **MỚI** |
| Lỗi đọc, mất kết nối | **CÓ** (prototype không có): lỗi thư mục vẽ trong cây (S:745); `Could not open <d> on <h>, so Explorer shows your home folder.` (cay.js:31); dải mất kết nối FR-66 |
| Nhớ thư mục theo Host | **CÓ** (FR-87; cay.js:9, ssh/js/nen.js:28). Prototype không thể hiện |
| Cắt danh sách 2000 item | **CÓ** (`SSH_MAX_FILE`, files.py:19; `Showing the first 2000 items…` S:745). Prototype không có |

## G. Phần mô phỏng, phần giữ như Jig, chỗ vênh

**Chỉ là mô phỏng. Jig thật không làm theo, giữ nguyên cách hiện tại:**
- **Terminal giả** (P:190-249): input ẩn, các lệnh `help/ls/cd/pwd/cat/tail/touch/df/uptime/docker ps/claude/exit`, các dòng "Connecting… via bastion", "Attached to tmux session jig-<me>", MOTD, câu trả lời Claude cứng. Jig giữ xterm.js + PTY + tmux thật (ssh/js/pty.js, cau/ssh/pty.py, host_tmux.py, mac_tmux.py), cùng Ports, Session ⋯, gia hạn, khôi phục tab.
- **Host và hệ tệp giả**: `hostsOf` sinh 4 host × env, IP `10.20.x`, ghi chú `Disk 86%`/`Unreachable`; `makeFs`. Jig đọc host từ `~/.ssh/config` và cây thật qua `/ssh/thu-muc`.
- Các thứ mô phỏng bằng `sleep`: tiến độ upload (120 ms/bước), Save 450 ms, Reading 380 ms, tải thư mục bằng toast.
- Find chạy trong JS, tô bằng `<mark>`.
- Ba lượt refresh giả (thêm, lớn lên, xoá log).
- `Add host` chỉ chèn vào mảng. Skeleton host là mã chết.
- **Editor**: textarea phủ lên lớp tô màu bằng regex. Jig giữ CodeMirror, Find in File, Wrap, cỡ chữ, log mở chỉ đọc (FR-115, soan.js:52), Show end/start cho tệp lớn hơn 1 MB, hộp đóng tab `Save changes to…?` với Discard/Cancel/Save (tep.js:50-55), Show diff, Recreate.
- **Xoá**: giữ hộp `Delete “x”?` của Jig với `Checking…` và cổng 600 ms, thay cho `JIG.confirm`.

**Chỗ prototype vênh với GOP-Y-JIG.md hoặc với Jig. PRD cần chốt:**
1. GOP-Y §6 và chốt #7 nói "**giữ layout như Jig hiện tại**". Prototype lại:
   - bỏ nút ⋯ (Session) ở hàng Host;
   - đổi ▾ thành danh sách mọi host có ô lọc và Add host;
   - đưa nút Explorer về hàng tab, trong khi Jig đã bỏ nó ngày 25/11;
   - gộp terminal và tệp vào một hàng tab, không còn panel terminal (FR-65).

   Cần chọn: hoặc theo prototype 1:1, hoặc theo "layout hiện tại".
2. **Enter trong cây**: prototype mở tệp/thư mục; Jig đổi tên (chủ ý, như Finder, S:932). Hai bên trái nghĩa nhau.
3. **⌘⇧R**: prototype mở ô đường dẫn; Jig mở bảng tìm thư mục theo tên.
4. **Ctrl+B / Ctrl+P / Ctrl+⇧F / Ctrl+⇧R / Ctrl+S**: prototype bắt cả Ctrl, vì dùng `metaKey||ctrlKey` (P:105). Trong terminal thật, Ctrl+B là prefix tmux và Ctrl+P/Ctrl+S là phím của shell. **Jig không được giành các phím Ctrl này.** Chỉ dùng ⌘, như app/phim.js hiện làm.
5. **Tạm dừng refresh**: GOP-Y liệt kê đổi tên, kéo thả, cửa sổ ẩn. Prototype thêm `waiting for you` (hỏi Overwrite) nhưng **không** dừng khi ô Go to Folder, menu chuột phải hoặc modal Delete đang mở. Theo GOP-Y, "giữ ô đang gõ" phải bao cả ô Go to Folder. Cũng cần chốt có dừng khi đang rê hay mở menu không, để menu không trỏ vào hàng đã bị vẽ lại.
6. **Những thứ GOP-Y không yêu cầu, Jig cũng không có**:
   - chặn mở và tải `.env` (`Jig hides .env on hosts…`);
   - gõ `PROD` để nối host PROD, kèm câu `Everything you type is logged.` Câu này chỉ được giữ nếu Jig thật sự ghi log;
   - toast timeout `…after 10 s. Check VPN.`

   Cần quyết làm hay bỏ.
7. `Set as Tree Root` trong menu ⋯/chỗ trống **luôn bị disabled** (đích là gốc). Đây là mục chết; Jig ẩn mục này thay vì làm mờ.
8. Prototype mở .md/.html ở **Code**; Jig mở ở **Preview** (FR-91, `mdMacDinh`). Chuỗi trạng thái cũng khác (`Unsaved changes`/`Saved on host` với `Unsaved`/`Saved HH:MM`).
9. Delete trong prototype **đóng luôn các tab Unsaved** dưới đường bị xoá, không hỏi. Jig giữ chữ và đánh dấu "File no longer on the Host", cho Recreate (cay.js:130-152). Nên giữ cách của Jig.
10. Cancel upload trong prototype gỡ mục ngay. Jig hiện lỗi `Cancelled.` kèm ×. Prototype không có trạng thái lỗi upload, cũng không có "waiting" cho các mục xếp sau: mọi mục đều hiện `0% Cancel`.
11. Lịch sử Back không lưu, mất khi tải lại. Jig nhớ gốc theo Host qua localStorage (FR-87). PRD cần nói Back có sống qua lần mở lại không.
12. Số item ở đầu Explorer luôn hiện (prototype) hay chỉ hiện khi bị cắt (Jig). Prototype không có ngưỡng 2000 và các câu `List cut…`; Jig phải giữ chúng.
13. Animation `rowIn` của `.sh-tab` và `fade` của các dòng terminal chạy lại **mỗi lần vẽ lại**, nên cả hàng nháy. Khi làm thật chỉ nên chạy cho tab hoặc dòng mới.
14. Danh sách host của prototype theo `ws.envs` của workspace. Jig lấy host từ `~/.ssh/config`, không theo workspace. Nếu muốn lọc host theo workspace thì đó là việc **MỚI**.
15. `prd-jig-thu-muc-2026-11-26` nói về thư mục dữ liệu của Jig (FR-140), **không liên quan** Explorer. PRD liên quan thật là `prd-jig-giao-dien-ssh-2026-11-17` (FR-62, FR-65, FR-85, FR-87, FR-112, FR-118) và `prd-jig-terminal-pty-2026-11-17`.
