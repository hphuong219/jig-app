# Kiểm kê màn API — prototype ‖ Jig 1.22

Nguồn: prototype `screens/api.js` (143 dòng), `screens/api.css` (75 dòng), `app.js`, `data.js`, `CONTRACT.md`.
Jig: `trang_api.html` (viết tắt **T**), `goi_api.py` (**G**), `cau/api.py` (**A**), `cau/server.py` (**S**), `cau/trang/chung.js` (**C**), `cau/role.py`.
Góp ý gốc §8: *"Tút lại UI theo Midnight (logo Postman, tô màu JSON response, env tabs, Send ⌘↵). Không đổi chức năng."*
→ Đọc bảng F trước: Jig 1.22 có rất nhiều chức năng mà prototype không vẽ. Không được hiểu "1:1 với prototype" là bỏ chúng đi.

---

## A. Bố cục

Thứ tự từ trên xuống (api.js:45-46):
1. **Page head** (`JIG.pageHead`): logo Postman 24px trong ô 40×40, tiêu đề `API`, dòng phụ, bên phải nút `Import collection` (icon download).
2. **Toolbar env** `[data-envbar]`: `JIG.envTabs({envs: ws.envs})`, kiểu `.seg` có viên `pill` trượt và chấm màu env (`--env-sit|pt|uat|preprod|prod`).
   Danh sách env lấy theo workspace: EduAI = SIT, PT, UAT, PREPROD; CFM = SIT, UAT, PREPROD, PROD (data.js). Env đang nhớ không thuộc workspace thì chuyển về env đầu (api.js:40).
   PROD: cả app có viền đỏ (`body.prod .main` inset 2px `--env-prod`, ui.css:42).
3. **Lưới `.ap-grid`** cao `max(480px, 100vh − 222px)`, 2 cột: `270px | minmax(0,1fr)`, khe `--s-5`.
   - Setup › Appearance lưu `look.sideSide = 'right'` thì thêm `.flip`: cột collection sang phải (api.js:44, api.css:3).
   - **Cột trái `.ap-coll` (card)**: đầu cột (logo Postman 18px + tên collection đậm + số request, chữ mờ, căn phải) → ô `Filter requests` (cao 30px) → cây `.ap-tree` tự cuộn dọc.
     Cây gồm thư mục `.ap-f` (mũi tên xoay, icon folder, tên, nút ▶ `Run folder` hiện khi hover) và request `.ap-r` (nhãn method 34px, tên cắt bằng ellipsis, huy hiệu `W` nếu request ghi, ô trạng thái 14px).
   - **Cột phải `.ap-main`**: 2 hàng `minmax(0,1fr) | minmax(0,1.1fr)`.
     - **Card request `.ap-req`**:
       (a) thanh URL: ô method lớn (method thật, kể cả request GQL là `POST`), ô URL chỉ đọc mono `{{baseUrl}}/path` có tô biến, cắt ellipsis, nút chính `Send ⌘↵`.
       (b) dòng resolved: `→ https://…/path` mờ, nowrap, và nếu request ghi thì badge warn đẩy về phải.
       (c) tab gạch chân trượt `Body|Query`, `Headers n`, `Variables ENV` (cao 36px).
       (d) thân tab tự cuộn.
     - **Card response `.ap-res`**: đầu card `Response` + các thông số (flex-wrap, cao tối thiểu 48px), callout lỗi nếu có, thân `<pre>` tự cuộn.
   - Khung chung (app.js): rail trái, topbar có crumb `● WS / project / API` và badge `Prototype · mock data` (index.html).

**Co giãn**
- **1440×900**: cột trái 270px. Lưới cao 678px, tức card request khoảng 323px và response khoảng 355px.
- **1180×760**: `@media (max-width:1280px)` hạ cột trái còn 230px (api.css:72-75). Lưới cao 538px, tức card request khoảng 256px và response khoảng 282px. Đủ cho urlbar, resolved, tab và vài dòng body; phần còn lại tự cuộn trong card.
- Chống cuộn ngang: `min-width:0` trên các cột, URL và tên request cắt ellipsis, dòng resolved `overflow:hidden`, đầu response `flex-wrap`.
- Cả trang không cuộn: chiều cao lưới tính theo vh, chỉ cây, thân tab và thân response cuộn.

## B. Nhãn nguyên văn

| Vị trí | Chuỗi | Điều kiện hiện |
|---|---|---|
| Page head, tiêu đề | `API` | luôn |
| Page head, dòng phụ | `Send requests from the ${C.name} Postman collection with the env's own variables.` (C.name = `CFM` / `EduAI workshop`) | luôn |
| Page head, nút | `Import collection` | luôn |
| Modal Import, tiêu đề | `[logo] Import collection` | bấm Import |
| Modal Import, thân | `Pick a .postman_collection.json and its .env.json. Jig keeps secrets of the env in the Keychain, not in the file.` | — |
| Modal Import, nút | `Cancel` · `Choose files…` | — |
| Toast (info) | `Prototype: import is not simulated` | bấm Choose files… |
| Env tabs | `SIT` `PT` `UAT` `PREPROD` `PROD` (aria-label `Environment`) | theo workspace |
| Đầu cột collection | `${C.name}` + số request | luôn |
| Ô lọc, placeholder | `Filter requests` | luôn |
| Cây, rỗng | `No request matches` (icon search) | lọc không trúng |
| Nút thư mục | data-tip `Run folder`, aria `Run folder ${f.n}` | hover thư mục |
| Nhãn method trong cây | `GET` `POST` `PUT` `DELETE`; request GraphQL hiện `GQL` | mỗi request |
| Huy hiệu ghi | `W`, data-tip `Writes data` | `r.write` |
| Tên thư mục (CFM) | `Portal / Session`, `Portal / Stores`, `Portal / Orders`, `Marketplace` | ws CFM |
| Tên thư mục (EduAI) | `bff-workshop`, `lesson-authoring`, `identity-workspace` | ws EduAI |
| Nút gửi | `Send` + `⌘↵` (kbd) | rảnh |
| Nút gửi | `Sending…` + spinner, disabled | đang gửi |
| Badge dòng resolved | `Writes data · asks for your code` (icon lock) | `r.write` |
| Tab 1 | `Body` / `Query` | Query nếu `r.gql` |
| Tab 2 | `Headers` + `3` mờ | luôn |
| Tab 3 | `Variables` + tên env mờ | luôn |
| Body rỗng | `${METHOD} request has no body.` | không có body (GET, DELETE) |
| Tab Headers | `Content-Type: application/json`, `Authorization: Bearer {{token}}`, `X-Jig-Env: ${ENV}` | tab Headers |
| Tab Variables | `{{baseUrl}}` `{{adminEmail}}` `{{adminPassword}}` `{{token}}` và giá trị | tab Variables |
| Ghi chú Variables | `Secrets come from AWS for ${ENV}, never from the collection file.` | tab Variables |
| Tooltip biến | giá trị biến · `Dynamic` (biến `$…`) · `Not set in ${ENV}` (đỏ) | hover `{{…}}` |
| Response, đầu card | `Response` | luôn |
| Response rỗng | `Send the request to see the response` · `⌘ ↵ sends from anywhere in the request` | chưa gửi / vừa đổi env hay request |
| Badge mã | `200 OK` · `201 Created` · `401 Unauthorized` | sau khi gửi |
| Thông số | `${ms} ms` · `${n} B` / `${x.x} KB` | sau khi gửi |
| Segment | `Pretty` `Raw` `Headers` | sau khi gửi |
| Nút copy | data-tip `Copy response`, aria `Copy response` | sau khi gửi |
| Nút | `cURL` (icon terminal) | sau khi gửi |
| Callout lỗi | `The ${ENV} session token expired. Run Sign in first, then send again.` + nút `Run Sign in` | mã ≥ 300 |
| Toast ok | `Response copied` | bấm copy |
| Toast ok | `cURL copied: <code>curl -X M 'url' -H 'Authorization: Bearer …'</code>` | bấm cURL |
| Toast info | `Signed in. Sending again…` | Run Sign in |
| Toast info | `Running ${n} request(s) in ${folder}` + ` · ${k} write request skipped` | Run folder |
| Toast ok / err | `${folder}: all ${n} passed` · `${folder}: stopped at the first error` | hết Run folder |
| Modal ghi (PREPROD/PROD) | tiêu đề `Send a write request to ${ENV}?`; thân `${name} changes data on ${ENV}. Type the env name to send.`; `Type ${ENV} to confirm`; nút `Cancel` · `Send` (danger) | request ghi ở PREPROD/PROD |
| Modal ghi (env khác) | tiêu đề `Confirmation code`; thân `${name} writes data on ${ENV}. Type your confirmation code.`; ô password placeholder `Your code`; nút `Cancel` · `Send` | request ghi ở SIT/PT/UAT |
| Tên request CFM | `Sign in`, `Who am I`, `Store approval queue`, `Approve store`, `Store detail`, `Order counters`, `Orders`, `Published stores` | mock |
| Tên request EduAI | `Health`, `Active sessions`, `Create session`, `Drafts of a lesson`, `Publish lesson`, `Me`, `Remove member` | mock |

## C. Tập giá trị và hằng số

- **Method và màu** (api.css:32): GET `--ok-ink`, POST `--warn-ink`, PUT `--info-ink`, DELETE `--err-ink`, PATCH `--run-ink`.
  `GQL` dùng lớp của POST nên cũng màu warn. **HEAD không có màu**: nó rơi về `--ink-2`, mà Jig có HEAD.
  Trong cây: chữ mono 700, cỡ 9.5px, rộng 34px. Ô method lớn: nền `--surface-2`, viền `--line-strong`.
- **Env**: như mục A; màu chấm lấy từ `ENV_C` (app.js:62). Env lưu ở `jigp-env`, dùng chung cho mọi màn.
- **Mã trạng thái** (api.js:109,121):
  - mock nhận `null` → `401`; POST, không phải GQL, có ghi → `201`; còn lại `200`.
  - Màu: `<300` dùng `badge.ok`, còn lại `badge.err`. Chỉ 2 bậc.
  - Chữ đi kèm: `OK` / `Created` / `Unauthorized` (mọi mã ≥ 300 đều hiện "Unauthorized").
- **Kích thước**: tính bằng `Blob(JSON.stringify(data,null,2)).size`; dưới 1024 hiện `B`, còn lại `KB` một chữ số thập phân.
- **Độ trễ mock**: `ms = 120..499`, chờ thêm `ms + 250`.
- **Tô màu JSON** (hlJson api.js:93, css:65):
  - khoá (chuỗi đứng trước `:`) → `.j-key` = `--accent-ink`
  - chuỗi → `.j-s` = `--ok-ink`
  - số → `.j-n` = `--warn-ink`
  - `true`/`false`/`null` → `.j-k` = `--run-ink`, đậm 600
- **Tô màu GraphQL** (hlGql api.js:90): `query|mutation` → `.j-k`; tên ngay trước `(` → `.j-f` = `--info-ink`; chuỗi → `.j-s`; số → `.j-n`.
- **Tô biến** (hlVars api.js:68): `{{x}}` → `.ap-var` (`--run-ink` trên `--run-soft`); biến không có → `.ap-var.miss` (`--err-ink` trên `--err-soft`); biến `$…` coi như có.
- **Phím**: `⌘↵` hoặc `Ctrl+↵` (api.js:88), chỉ bắt khi focus nằm trong card request.
- **Tab Raw**: `JSON.stringify` không thụt lề. **Tab Headers** của response: 4 dòng giả `content-type`, `x-request-id`, `x-envoy-upstream-service-time`, `date`.
- **cURL**: `curl -X ${m} '${baseUrl+path}' -H 'Authorization: Bearer …'`. Không có body và các header khác.

## D. Luồng và trạng thái

- **Chọn request**: đặt `sel`, lưu `jigp-api-<wsId>`, xoá response (`last=null`), vẽ lại request (tab đang mở được giữ) và response rỗng.
- **Lọc**: so tên hoặc đường dẫn, không phân biệt hoa thường. Đang lọc thì mọi thư mục bung ra; thư mục không còn request nào thì ẩn.
- **Thư mục**: bấm để đóng/mở; trạng thái nằm trong bộ nhớ theo workspace (`openF`), không lưu vào store. Mặc định mở hết.
- **Đổi env**: `JIG.setEnv` (ghi store, bật/tắt `body.prod`), xoá response, vẽ lại cả hai card.
  Không có skeleton, dù CONTRACT yêu cầu 400–700ms. Không chặn khi đang gửi.
- **Gửi** (`send`):
  1. `guard`: request đọc đi thẳng. Request ghi ở PREPROD/PROD phải gõ tên env (`typeToConfirm`). Request ghi ở env khác phải nhập mã ≥ 4 ký tự (không kiểm thật).
  2. Nút chuyển `Sending…` và bị khoá; ô trạng thái trong cây hiện spinner.
  3. Card response: `Response` + thanh tiến độ gradient chạy + 3 skeleton.
  4. Có kết quả: chấm ok/err trong cây, badge mã (hiệu ứng pop), thân JSON (fade).
- **Lỗi (≥300)**: callout đỏ kèm `Run Sign in`. Nút này gửi ngầm `signin` (CFM) hoặc `me` (EduAI), hiện toast, rồi gửi lại request đang chọn với dữ liệu SIT (mẹo mock, api.js:127-131).
- **Run folder**: bỏ qua request ghi, chạy tuần tự các request đọc ở chế độ ngầm, dừng ở lỗi đầu tiên, báo bằng toast.
  Request nào đang được chọn thì response của nó được vẽ khi tới lượt.
- **Copy**: nút copy chép JSON thụt lề và hiện toast `Response copied`. cURL dùng `JIG.copy`.
- **Rỗng**: cây hiện `No request matches`; response hiện câu mời kèm logo Postman nhấp nhô.
- **Lịch sử**: không có. Chỉ giữ một response gần nhất (`last`), và nó mất khi đổi request hay env.
- **Lưu vào store** (localStorage tiền tố `jigp-`):

  | Khoá | Nội dung |
  |---|---|
  | `api-<wsId>` | request đang chọn |
  | `env` | env (dùng chung) |
  | `look.sideSide` | thanh bên trái hay phải (do Setup ghi) |
  | `ws`, `last`, `theme` | do khung app ghi |

  Tab request (`tab`) và segment response (`rtab`) chỉ là biến module: còn qua lần vẽ lại, mất khi reload.

## E. Animation

| Thành phần | Hiệu ứng | Nguồn |
|---|---|---|
| Vào màn | `viewIn` (fade + trượt 6px, `--d-3` = 320ms) | ui.css:36 |
| Env tabs | viên `pill` trượt; tab request có thanh `ink` gạch chân trượt (`JIG.tabs`) | — |
| Thư mục | mũi tên xoay 90° (`--d-2` = 200ms); con bung bằng `grid-template-rows 0fr→1fr` (`--d-3`) | — |
| Nút Run folder | opacity 0→1 khi hover (`--d-1` = 120ms) | — |
| Hàng request | hover/chọn chuyển nền và màu (`--d-1`); hàng đang chọn có vạch trái 2px `--accent` | — |
| Đang gửi | spinner trong nút và trong cây; thanh `apProg` 0.9s chạy vô hạn; skeleton `shimmer` | — |
| Kết quả | badge mã `pop` (`--d-3`, `--ease-spring`); `<pre>` `fade` (`--d-2`) | — |
| Response rỗng | logo Postman `shFloatAp` 3s, lên xuống 4px | — |
| Modal, toast | `pop`, `toastIn` | ui.css |

`prefers-reduced-motion`: ui.css:15 ép mọi animation và transition xuống 1ms.
Thứ prototype **không** dùng ở màn này: `.stagger` cho hàng, skeleton khi đổi env.

## F. Đối chiếu Jig 1.22

### F1. Jig 1.22 CÓ, prototype KHÔNG thể hiện → phải giữ (vì "không đổi chức năng")

| # | Chức năng Jig 1.22 (file:dòng) | Đặt ở đâu trong bố cục prototype |
|---|---|---|
| 1 | Hai mục con `Requests` · `Settings` (T:23) | Thêm `JIG.tabs` dưới page head, hoặc nút `Settings` ở `actions` của page head mở drawer hay trang con `#api/settings` |
| 2 | `Settings › Environments`: base URL và biến `NAME=value` cho từng env; biến tên có pass/secret/token trả về `(hidden)` (T:71-73, T:184-188, G:46-47, G:149-198, G:236-242) | Trang con Settings |
| 3 | `Settings › Keycloak`: Server, Client, Client secret, User, Password, `Realm <ENV>`; `Save settings` (T:74-84, T:184-188) | Trang con Settings |
| 4 | `New request` (T:30), `Save` / `Delete` request (T:38, T:149-150), ô `Request name`, `Collection`, `Folder, for example Login/Admin` (T:38-39); tối đa 500 request (G:29) | `New request`: nút `+` ở đầu cột collection. Tên request và Save/Delete: hàng trên urlbar của card request. Collection/Folder: tab mới `Settings` của request, hoặc ở hàng tên |
| 5 | **Sửa được** method (6 giá trị, có `HEAD`) và path `/path?query={{NAME}}` (T:41, G:34) | Ô method lớn thành `<select>`, ô URL thành input; `{{baseUrl}}` là tiền tố cố định, phần path mới sửa |
| 6 | `Sign-in`: `None` / `Keycloak token for the environment` (T:42, G:291-321) | Tab mới `Auth` cạnh `Headers`, hoặc dòng trong tab Headers |
| 7 | Headers sửa được, mỗi dòng một header; chặn host/content-length… (T:43, G:41, G:116-147) | Tab `Headers` thành vùng soạn, không chỉ đọc |
| 8 | Body sửa được, ẩn với GET/HEAD; tự thêm Content-Type (T:44, T:124, G:424) | Tab `Body/Query`; body sửa ở prototype hiện không đi vào request |
| 9 | `Save from response`: JSON path / Header / Status → biến, dùng cho request sau (T:45, T:114, G:342-381) | Tab mới `Save` (hoặc gộp `Tests`) trong card request |
| 10 | `Checks`: Status/JSON path/Header/Body × equals/not equals/exists/is missing/contains; kết quả ✓/✗ kèm `got …` (T:46, T:115, T:152, G:342-370) | Tab mới `Checks`; kết quả hiện ngay dưới đầu card Response |
| 11 | `Notes from import`: các dòng script không chuyển được (T:47) | Tab phụ, hoặc callout info trong card request |
| 12 | `Variables you can use`: biến lượt chạy (`Saved by requests on ENV (values hidden)` + `Clear saved values`), `Variables of ENV`, `Collection variables`, `From the secret file of ENV (names only)`, câu rỗng (T:48, T:126-130, A:30-36) | Tab `Variables` của prototype, nhưng **chỉ tên**: không hiện giá trị secret hay biến lượt chạy |
| 13 | Base URL cạnh env: `No base URL for ENV. Set it in Settings.` (T:40, T:124) | Dòng resolved; thiếu base URL thì hiện câu này thay URL |
| 14 | Xác nhận ghi: env ≠ env đầu phải gõ tên env; env prod gõ tên env **và** mã xác nhận; GraphQL chỉ có query tính là đọc (T:49, T:156-159, G:396-399, G:453-490) | Modal `JIG.confirm` của prototype, nhưng **theo luật Jig** (xem G) |
| 15 | `Run flow to here` (T:50, T:173) và nút `Run` cho mỗi collection/thư mục: chạy cả request ghi (hỏi xác nhận một lần); tự chèn request lưu biến còn thiếu (`added: sets …`); tối đa 100 bước, 10 phút (G:31-32, G:493-528, G:536) | Nút `Run folder` ▶ của prototype giữ hành vi Jig. `Run flow to here`: nút phụ cạnh Send |
| 16 | Card `Flow: X on ENV`, `passed/failed`, `N of M passed, K not run.`, `Run again`, `Stop at the first failed check`, từng bước ✓/✗/– kèm mã, ms, thân, `Open request` (T:53-58, T:163-172) | Thay chỗ card Response khi chạy luồng, hoặc thêm segment `Flow` ở đầu Response |
| 17 | Xoá collection (×, có confirm) (T:141) | Menu hoặc nút ở dòng thư mục cấp collection trong cây |
| 18 | Nhớ nhóm đang đóng: `localStorage ap-dong` (T:102-103) | Cây: lưu `openF` vào store, không chỉ giữ trong bộ nhớ |
| 19 | Import thật: collection có sẵn `Built into Jig` (`bo-mau/cfm`), chọn tệp (tối đa 8 MB) hoặc dán JSON, `Environment files go to`, báo cáo và `Skipped …`; báo sai định dạng (Insomnia…) (T:87-96, T:174-183, G:740-955) | Modal `Import collection` của prototype, thay phần thân mock |
| 20 | Response thật: `Copy body`, Headers thật, `Binary response, N bytes.`, `(empty body)`, ` · cut at 2 MB` (T:60-65, T:151-155, G:28) | Segment `Headers` và nút copy của prototype; câu binary/rỗng/cắt vào thân và đầu Response |
| 21 | Thông báo lỗi máy chủ: `Set the base URL for ENV in API settings.`, `No value for {{x}} on ENV…`, `The path changed the host…`, `TLS certificate problem.`, `Could not connect…`, `Timed out after 30 seconds.`, `Jig cannot be reached.`, `Saved.` (G:388-436, T:149, T:159) | Callout lỗi của card Response (thay câu "token expired") |
| 22 | Khoá đổi env khi đang gửi hay chạy luồng: `A request is still being sent. The environment stays X.` (T:193, C:95-114) | `JIG.envTabs` cần thêm tham số `ban` |
| 23 | Thanh chọn Project khi workspace gộp; dòng `Project: …` trong hộp xác nhận (T:109, C:258-288) | Toolbar cạnh env tabs; dòng đầu thân modal xác nhận |
| 24 | Hỏi trước khi đổi Project nếu còn dở (sửa request, Settings, ô Import, request đang chạy) (T:121-123) | Logic, không cần chỗ |
| 25 | Request ghi vào Activity log (A:39-44); PROD theo vai (`role.py:116` `/api/gui`, `/api/luong`) | Logic |
| 26 | Tìm theo tên, method, path, collection, folder; rỗng có nút `Import…` / `Clear search` (T:133-135, C:15) | Ô `Filter requests` và câu rỗng của cây |
| 27 | Biến động `{{$guid}}`, `{{$timestamp}}`…, `{{service.FIELD}}` đọc tệp secret đã Fetch (G:2-4, A:17-27) | Tab Variables: nhóm "Dynamic" và "Secret file" |
| 28 | Câu hướng dẫn dài dưới nút Send: `Cmd+Enter sends. Run flow to here runs…` (T:51) | Rút gọn thành data-tip của Send hoặc `Run flow to here` |
| 29 | Enter trong ô input không submit form (T:160) | Logic |

### F2. Prototype CÓ, Jig 1.22 KHÔNG → cần quyết làm hay bỏ

| # | Chức năng prototype | Gợi ý |
|---|---|---|
| 1 | Logo Postman ở page head và cột collection, dòng phụ page head | **Làm** (§0.1, §8) |
| 2 | Env tabs `.seg` có pill và chấm màu, nằm trong toolbar của màn | **Làm** bằng thanh env chung (C:95) đổi skin; Jig đã có thanh `Environment` |
| 3 | Method tô màu; nhãn `GQL` | **Làm**; GQL suy từ body `{"query":…}`; thêm màu cho HEAD |
| 4 | Huy hiệu `W` "Writes data" trong cây, badge `Writes data · asks for your code` | **Làm**; dùng `is_read` (G:453) phía máy chủ trả cờ, hoặc viết lại ở client. Chữ badge đổi theo luật Jig (xem G) |
| 5 | Chấm ok/err và spinner cho từng request trong cây sau khi gửi | Làm (rẻ); ok khi `<300` và mọi check đạt |
| 6 | URL bar tô `{{biến}}`, tooltip giá trị, biến thiếu màu đỏ | Làm phần tô và đỏ khi thiếu; tooltip **chỉ** hiện giá trị biến không bí mật đã có trong `CAI.bien` |
| 7 | Dòng resolved `→ https://…` | Làm từ `CAI.goc[env]` + path mẫu (không thay biến, vì Jig không trả giá trị đã thay) |
| 8 | Tab `Body/Query · Headers · Variables` | **Làm**, nhưng thêm tab cho F1 #6, #9, #10 |
| 9 | Tô màu GraphQL trong body | Tuỳ chọn; body phải sửa được (textarea có lớp tô, hoặc bỏ tô) |
| 10 | Response: skeleton và thanh tiến độ khi gửi | **Làm** |
| 11 | Chữ trạng thái kèm mã (`OK`, `Created`…) | Làm theo bảng chuẩn HTTP, không mặc định `Unauthorized` |
| 12 | Segment `Pretty / Raw / Headers` | **Làm**; Raw = `than` gốc |
| 13 | Tô màu JSON | **Làm** (§8 nêu đích danh) |
| 14 | Nút copy icon kèm toast | Làm, thay `Copy body` hiện không có phản hồi (T:155) |
| 15 | `cURL` | Cần quyết. Chỉ được dựng từ **mẫu** (`{{biến}}` giữ nguyên) vì giá trị đã thay không về trang (G:5) |
| 16 | Callout `session token expired` + `Run Sign in` | **Bỏ** dạng mock. Jig đã tự chạy request lưu token khi chạy luồng (G:536) và xoá thẻ Keycloak khi gặp 401 (G:445-447). Có thể hiện "Run flow to here" như nút gợi ý khi 401 |
| 17 | Response rỗng có logo nhấp nhô, câu `Send the request to see the response` | **Làm**; Jig hiện ẩn hẳn card Response (T:60 `hidden`) |
| 18 | Send có kbd `⌘↵`, spinner `Sending…` | **Làm** (§8); Jig hiện `Sending…` ở `ap-loi` |
| 19 | Modal xác nhận (`JIG.confirm`, `typeToConfirm`) thay ô xác nhận inline | Làm modal, nhưng điều kiện theo Jig (xem G) |
| 20 | Toast cho copy, chạy thư mục | Làm |
| 21 | Thanh bên trái/phải theo Setup › Appearance | Phụ thuộc màn Setup; làm nếu Setup làm |
| 22 | Biến/tab/response mất khi đổi env | Giữ như Jig: đổi env chỉ vẽ lại base URL và biến, không xoá response (T:124) |

## G. Phần chỉ là mô phỏng, và chỗ vênh

**Chỉ là mô phỏng (Jig thật KHÔNG làm theo)**
- `COLL` viết cứng cho từng workspace, và response giả qua `r.res(env)`. Base URL giả (`https://sit-api.classforme.vn`, `https://sit.eduai.corp.example`). Jig lấy từ Settings hoặc bộ có sẵn.
- Độ trễ ngẫu nhiên. 401 cố tình ở UAT cho `Order counters` / `Active sessions`. Mẹo "Run Sign in" gửi lại với dữ liệu SIT.
- Header response giả (`x-request-id` ngẫu nhiên…). Header request cố định có `X-Jig-Env`: Jig không gửi header này; nó gửi `User-Agent: Jig-api` (G:426).
- Mã xác nhận chỉ cần ≥ 4 ký tự, không kiểm. Import không mô phỏng.
- Giá trị biến `adminPassword: '••••••••'`, `token: 'eyJh••••'`.
- Body `contenteditable` nhưng sửa xong không được gửi.

**Vênh với Jig 1.22 (phải chốt trước khi viết PRD)**
1. **Luật xác nhận ghi khác nhau.**
   - Prototype: SIT/PT/UAT nhập mã; PREPROD/PROD gõ tên env, không cần mã.
   - Jig: env đầu (SIT) gửi thẳng; env khác gõ tên env; env prod gõ tên env **và** mã (G:396-399, G:483-490).
   - Góp ý §0.4 lại muốn "mọi thao tác ghi đều có popup xác nhận", nghĩa là cả SIT. Điều này mâu thuẫn với "không đổi chức năng" ở §8 → cần chủ dự án chốt.
2. **Run folder.** Prototype bỏ qua request ghi. Jig chạy cả request ghi (xác nhận một lần), có check, tự chèn request lưu biến còn thiếu. Theo §8 thì giữ cách của Jig.
3. **Màu mã trạng thái.** Prototype có 2 bậc (`<300` ok, còn lại err). Jig có 3 bậc: `<300` ok, `<500` vua (warn), `≥500` nang (T:153). Giữ 3 bậc và đổi sang token Midnight.
4. **Lộ giá trị biến.** Tab Variables và tooltip của prototype hiện giá trị. Jig không bao giờ trả về trang giá trị secret, biến lượt chạy hay giá trị đã thay (G:5, G:46, A:31). Jig thật chỉ hiện tên (và giá trị biến không bí mật trong Settings).
5. **Phạm vi ⌘↵.** Phím chỉ bắt trong card request; câu rỗng nói "from anywhere in the request" thì khớp. Nhưng ⌘↵ lúc đang gửi vẫn gọi `send` lần nữa, vì không xét `btn.disabled`. Jig có `requestSubmit` cộng nút disabled, nên ⌘↵ cũng bị chặn theo.
6. **Đổi env lúc đang gửi.** Prototype không chặn. Jig chặn và báo lý do (T:193).
7. **Không có skeleton khi đổi env**, trái CONTRACT "skeleton 400–700ms lúc đổi env". Jig thật: đổi env chỉ nạp lại biến, không cần skeleton dài.
8. **`HEAD` và `PATCH`.** Prototype không có request mẫu nào dùng hai method này, và HEAD không có lớp màu.
9. **Chữ trạng thái.** Mọi mã ≥ 300 đều hiện `Unauthorized` (api.js:121).
10. **Toast Run folder** không chia số nhiều cho `write request skipped`.
11. **Segment response `.ap-rseg`** dùng lớp `.on`, không có `role=tab`/`aria-selected`, không có pill trượt, trong khi env tabs và tab request đều có pill hoặc ink. Nhãn tab request phải gán lại `innerHTML` vì `JIG.tabs` escape label (api.js:78). Cần đề xuất `JIG.tabs` nhận HTML hoặc số đếm.
12. **cURL** thiếu body và header, chỉ là mẫu minh hoạ.
13. **Card Response** ở prototype luôn hiện; ở Jig ẩn tới lần gửi đầu. Theo prototype thì hiện kèm câu mời.
14. **Env theo workspace.** Prototype lấy `ws.envs`. Jig lấy `config.ENV_ORDER` của Project (S:210) và thanh env chung. Khi map 1:1, thanh env lấy env của Project đang mở.
