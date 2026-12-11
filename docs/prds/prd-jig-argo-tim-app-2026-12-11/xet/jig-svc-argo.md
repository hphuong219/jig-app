# XÉT PRD argo-tim-app — jig-svc-argo

2026-12-11. Worktree jig-app-argo-tim, nhánh feat/argo-tim-app (4124e27, từ v2.2.0). Chỉ đọc, chưa sửa mã.

## 0. Kết luận ngắn
- PRD mô tả đúng hiện trạng. Hướng (b) làm được trong phần của Argo, không chạm lõi và không đổi stack.
- Ba chỗ cần sửa PRD trước Plan:
  1. Đệm theo (cụm, q) nên đổi thành **đệm danh sách gọn của cả cụm 20 s rồi lọc q ở cầu**. Lý do ở §2.
  2. AC-551 thiếu falsifier cho Workspace nhiều Project, cho chế độ Compare, và cho việc trang tự gọi lại `/argo/tim` khi đọc lại bảng. Gọi lại kiểu đó làm đỏ falsifier e2e của N2 AC-513.
  3. Trạng thái đo 1:1 `rong` gõ sẵn `khong-co-app-nao`, tức đã đủ 3 ký tự, nên khối mới sẽ hiện và đo 1:1 lệch. Cần quyết Q1-6 (thêm dòng M-A13 hoặc làm prototype).
- Cỡ: AC-550 M, AC-551 M, AC-552 S. Tổng vẫn M–L, một chủ.

## 1. Đối chiếu FR, AC với mã

### Hiện trạng (đúng như PRD)
- Bảng chỉ có app của repo trong Project:
  - `table()` gọi `app-bang` với `config.SERVICES` (`man/argo/cau/argo.py:348-379`, child ở `:361`).
  - `only` lạ bị từ chối ở `:354-355`.
  - Tiến trình con lọc theo `A.match_apps` (`^<env>-.*<repo>$`, `bo-skill/argo/scripts/argo.py:272-274`) cộng luật tag (`argo_token.py:218-235`).
- Ô tìm chỉ lọc dòng đã tải theo tên và tag (`man/argo/trang/argo.js:143`, `:207-210`, `:1243`). Không gọi cầu.
- Cổng FR-165 nằm ở một chỗ: `find_app()` (`argo.py:98-112`), gọi qua `read_target()` (`:259-266`).
  - Người dùng `find_app`/`read_target`: `sync_plan` `:117`, `sync_state` `:138`, `hard_refresh` `:145`, `revision` `:279`, `why` `:316`, `links` `:384`, `argo_xoa.open_plan` `argo_xoa.py:51,57`, `argo_log.target` `argo_log.py:51` (log, tail, download), `argo_hoi` `:149`.
  - `find_app` chỉ đọc đệm `argo-app` và `argo-bang:<E>` (trường `apps`). Đệm mới mang khoá khác, như `argo-tim:<cụm>`, không lọt được vào cổng.

### FR-290 / AC-550 (cầu) — làm được. Cỡ M.
Tệp:
- `argo_token.py`: lệnh con mới cạnh `app-bang` `:746`, hàm mới cạnh `app_table` `:218`.
- `man/argo/cau/argo.py`: hàm `tim()` cạnh `table()` `:348`.
- `man/argo/cau/__init__.py`: ROUTES và SCOPE `project_get` (`:31`, `:41`).

Falsifier: đo được cả bốn, bằng Argo giả có đếm request.
- Khuôn có sẵn: `man/argo/tests/argo_cau_midnight.py`, và Argo giả đếm của N2 `do_tang_toc.py` nếu N2 về trước.
- Bổ sung:
  - (a) q có ký tự lạ (`%`, `/`, `..`, hơn 64 ký tự) không làm hỏng cầu: cầu cắt hoặc từ chối, không đưa q vào argv.
  - (b) Env của cụm PROD chưa đặt địa chỉ: trả `chua-dat`, 0 request.
  - (c) Lỗi không được đệm. Đây là hành vi sẵn có của `runner.memo` (`cau/runner.py:240-243`).
- Falsifier «gọi lại trong 20 s mà gọi Argo lần nữa thì sai» nên viết rõ: *mọi q khác nhau* trong 20 s, cùng cụm, cùng Project.

«Bỏ app đã có trong bảng»: phải lấy đúng dòng cuối của bảng, tức sau luật tag `is_match` (`argo_token.py:228-229`). Không lấy `match_apps` thô.
- Ví dụ: hai app cùng đuôi repo, một app có tag Project. App không có tag bị loại khỏi bảng.
- Nếu tìm cũng loại app đó thì nó biến mất ở cả hai nơi.
- Đề nghị cầu loại theo cùng hàm với bảng (tách `rows_of(items, env, tag, repos)` dùng chung trong `argo_token.py`), và trang loại thêm theo tên trên `D.rows` đã gộp (xem AC-551).

### FR-291 / AC-551 (trang) — làm được. Cỡ M.
Tệp:
- `man/argo/trang/argo.js`: khối dưới `[data-card]` `:146`, input `:1243`, `load()` `:403`.
- `argo.css`.
- Test DOM giả `argo_midnight.test.cjs`.

Falsifier của PRD đo được bằng DOM giả (`JIG.get` bị đếm). Cần thêm:
- Workspace nhiều Project (`gopDs`, `argo.js:14`, `:416-422`): trang gọi `/argo/tim` **một lần**, không mỗi Project một lần. Khối không có app đã nằm trong bảng của bất kỳ Project nào.
- Chế độ Compare (`st.mode==='cmp'`): khối ẩn, không gọi.
- Đổi env: bỏ kết quả cũ, gọi lại theo env mới. Kết quả của env cũ về muộn thì không được vẽ.
- `load()`/Refresh/đổi bước của job **không** tự gọi `/argo/tim`. Chỉ ô tìm đổi mới gọi.
  - Nếu không, e2e của N2 AC-513 («> 0 GET /api/v1/applications trong lúc job chạy là sai») sẽ đỏ khi ô tìm còn chữ.
  - Đề nghị: Refresh chỉ gọi lại khi q ≥ 3, và không gọi trong lúc `LO.dang`.
- Phím ↑↓/Enter/x/s của bảng (`:1246-1260`) không đi vào dòng «Other apps». Dòng mới không dùng lớp `.ag-item` hay `.ag-row` và không có `data-app`, nếu không `list.querySelectorAll('.ag-item')` và `keyOf` sẽ bắt nhầm.
- Link: dùng `appUrl(url, ten)` sẵn có (`argo.js:56`) với `url` của cụm do cầu trả. Revision ngắn dùng `short()` (`:53`).
- Lỗi đăng nhập: dùng `why_()`/`LOI` (`:23-24`). Đang tải, rỗng và lỗi mỗi loại một câu, đặt ở hằng đầu tệp. Nhãn mới phải vào regex miễn trừ (xem Q1-6).

### FR-292 / AC-552 — giữ được, cỡ S. Hiện mã đã đúng.
- Test cầu: nạp đệm `argo-tim:<cụm>` có app X ngoài Project, rồi gọi các hàm sau. Mỗi lời gọi phải ra `khong-app` hay «not in the Argo list».
  - `sync_plan(X)`, `hard_refresh(X)`, `why(X)`, `links(X)`, `revision(X, sha)`.
  - `argo_xoa.open_plan(X, 'rs')`, `argo_log.view(X, …)`, `argo_hoi.ask(X, …)`.
- Test thêm `/argo/lam-moi` (Hard refresh) và `/argo/ban` (revision): PRD chưa liệt kê, nhưng hai đường này cũng đi qua `find_app`.
- Chốt chống hồi quy với N2 AC-511: ánh xạ `argo-tv` chỉ được nạp từ `table()`/`argo_list()`, không từ `tim()`. Nên có assert «sau `tim()` khoá `argo-tv` không có X».

## 2. Lệnh con trong argo_token.py

### Lấy danh sách bằng gì
Đề nghị lệnh `app-tim <env> <tag> <repo…>`, in một dòng JSON.
- Dùng `client(env)` (`argo_token.py:333-350`): token đúng cụm, PREPROD đi cụm PROD theo Setup, Not set qua `NotSet`.
- Gọi `A.req("GET", env, "/api/v1/applications")`, **đọc đủ**.
  - `?fields=` không dùng được: Argo CD 3.4 lọc sai, mất health và revision (ghi chú ở `argo_token.py:166` và `:223`).
  - `fields=items.metadata.name` chỉ cho tên (`argo.py:267` của skill), không đủ để hiện Sync/Health.
- `selector` là label selector, không lọc theo chữ trong tên. Lọc theo chữ chỉ làm được phía Jig.
- Trường trả về, gọn, mỗi app khoảng 150 B. q không đi vào tiến trình con.

  | Trường JSON | Lấy từ Argo |
  |---|---|
  | `ten` | `metadata.name` |
  | `ns_app` | `metadata.namespace` (cho link khi Argo bật apps-in-any-namespace) |
  | `ns` | `spec.destination.namespace` |
  | `du_an_argo` | `spec.project` |
  | `sync` | `status.sync.status` |
  | `health` | `status.health.status` |
  | `ban` | `revision_of(sync)` (`:111`) |
  | `repo_url` | `spec.source.repoURL` hoặc `spec.sources[].repoURL` (chỉ khi Q1-2 cần) |
  | `chu` | `status.health.message`, tuỳ chọn; cầu `clean()` rồi mới đệm |
  | `cua_du_an` | true nếu app nằm trong dòng của bảng (cùng luật `is_match`) |

  Không lấy `summary.images`, history hay resources.
- Lọc env: chỉ giữ app có tên mở đầu `<env>-`. Đây là quy ước tên mà Jig đã dùng (`match_apps`), xem Q1-3.

### Chi phí
- **Chưa đo.** Từ .203 không đọc được token Keychain qua ssh (trí nhớ AC-328).
- Đó đúng là request mà `app-bang` gửi mỗi lần đọc bảng (`argo_token.py:223`), nên chi phí bằng phần «danh sách» trong thời gian «Reading Argo…» của bảng hiện nay, cộng một tiến trình con:
  - Python khởi động;
  - 4–6 lời gọi `security` (trí nhớ AC-503);
  - một GET full, vài MB nếu cụm có vài trăm app.
- Cách đo cho Authority trên Mac, trong phiên GUI: `time python3 argo_token.py app-tim sit "" x`. So với `time python3 argo_token.py app-bang <tag> sit <repo>`.

### Đệm theo (cụm, q) hay đệm cả cụm 20 s rồi lọc ở cầu → **cả cụm**

| | (cụm, q) | Cả cụm, lọc ở cầu (đề nghị) |
|---|---|---|
| Số GET Argo khi gõ «ord» → «orde» → «order» | 3 (mỗi q mới một GET full) | 1 trong 20 s |
| Khoá trong `runner.memory` | Không giới hạn: mỗi q một khoá. `runner.memory`/`read_ok` không tự dọn khoá hết hạn (`cau/runner.py:187-245`), chỉ dọn khi Project đổi (`:248-252`) | 2 khoá mỗi Project (`argo-tim:nonprod`, `argo-tim:prod`) |
| q trong argv tiến trình con | Có | Không. Lọc ở cầu là `in` trên chữ thường, không regex |
| Đổi env trong cùng cụm (SIT → UAT) | Gọi lại | Trúng đệm, chỉ lọc tiền tố khác |
| Falsifier «gọi lại trong 20 s» | Chỉ đúng với cùng q | Đúng với mọi q |
| Bộ nhớ | Nhỏ mỗi khoá | Khoảng 150 B × số app. 1 000 app ≈ 150 KB mỗi Project |

Chi tiết:
- Dùng `runner.memo("argo-tim:" + cum, 20, fetch, new)`. Có sẵn gộp lượt đọc đồng thời (single_flight, FR-226). Không cần biến module, nên `tests/pham_vi.py` không đòi dòng mới.
- Tiến trình con trả cả `cua_du_an` theo Project, nên khoá theo Project của `counter_lock` là đúng.
- Cầu lọc q, cắt 50, đặt `con: true` khi bị cắt.
- Xếp: khớp đầu tên sau tiền tố env trước, rồi theo tên.

Phương án (c), ghi để lead biết, **không đề nghị** cho PRD này:
- `app-bang` đã tải đủ danh sách, có thể trả thêm `khac: [...]` gọn trong `/argo/bang`. Như vậy 0 request thêm, không cần route mới, trang lọc tại chỗ.
- Không đề nghị vì:
  - đổi khuôn `/argo/bang` mà N2 AC-511/513 đang sửa;
  - đệm bảng bị xoá sau mỗi việc ghi;
  - dữ liệu app của nhóm khác đi tới trang ngay cả khi không tìm;
  - đặt dữ liệu ngoài Project cạnh trường `apps` mà `find_app` đọc, nên cổng FR-165 mong manh hơn.

## 3. Ý kiến cho Q1 (§6)

**Q1-1 — nới FR-165 cho phần đọc tới đâu**
- (a) Chỉ danh sách và link (đề nghị). M. Không đổi `find_app`. Rủi ro thấp.
  - Có thể kèm câu health đã `clean()` làm tooltip: dữ liệu đã có trong danh sách, 0 request thêm.
- (b) Cho Why? và log. L.
  - Phải có cổng đọc thứ hai (vd `read_target(app, doc_ngoai=True)` tra `argo-tim`).
  - Sửa `why`, `argo_log.target/view/follow/download`, mà download còn ghi Activity với `repo` rỗng (`argo_log.py:226`).
  - Trang phải tách nút Why?/log khỏi dòng bảng.
  - Rủi ro:
    - Sau này một đường ghi lỡ dùng nhầm cổng nới, FR-165 thủng.
    - Why? kéo can-i, tức đụng đệm can-i của N2 AC-514.
    - Log của nhóm khác qua Download vào ~/Downloads.
  - Argo RBAC vẫn chặn đúng quyền người dùng, nên không leo thang quyền. Rủi ro nằm ở việc Jig lẫn lộn cổng.

**Q1-2 — tìm theo tên hay repo nguồn**
- (a) Tên (đề nghị). S. Đúng quy ước `^<env>-.*<repo>$` mà Jig đã dùng.
- (b) `repoURL`. +S.
  - Ở nhiều cài đặt GitOps, `repoURL` là repo cấu hình chung (helm/gitops) cho mọi app, nên tìm theo chữ repo hoặc khớp mọi app hoặc không khớp gì.
  - Jig hiện không dùng `repoURL` ở đâu cả.
  - Cần Authority xem một app thật trên Argo trước khi chọn.
- (c) Tên ảnh (`summary.images`). +S.
  - Đây là thứ gần «repo service» nhất (`one_app` dùng ảnh để tìm tag, `argo_token.py:99`).
  - Bản gọn tăng cỡ vì mỗi app vài ảnh.
  - Nếu Authority muốn «tìm repo» theo nghĩa repo service thì (c) đúng hơn (b).

**Q1-3 — cụm nào, PROD có không**
- (a) Env đang chọn (đề nghị). Lọc tiền tố `<env>-` trên danh sách của cụm ứng với env, đệm theo cụm.
  - Tab PROD/PREPROD dùng token PROD bền (D-18/AC-378) như bảng.
  - Token chưa có thì trả `dang-nhap`, câu sẵn có.
  - Cho PROD là an toàn: chỉ đọc, và Argo chỉ trả app mà token được `get`, giống Argo web.
- (b) Mọi env của Workspace. Hai cụm thành 2 tiến trình con. +S.
  - Khối phải có cột env.
  - Lỗi một cụm thành lỗi một phần (như `app_list` `:126-145`).
  - Không đề nghị.
- (c) Không lọc tiền tố: hiện cả app không theo quy ước tên, vd app hạ tầng. +S, nhiễu nhiều.
  - Dòng thuộc env khác mà hiện trong tab SIT dễ gây hiểu nhầm.

**Q1-4 — nút «Thêm repo này vào Project»: để ngoài phạm vi**
- Từ tên app không suy ra được repo GitLab, nhóm hay khuôn Jenkins.
- Sửa Project là của jig-svc-vo/setup (POST `/du-an/...`). L, chạm chủ khác.
- Nếu muốn có gì đó thì chỉ một link «Open Workspace» (vo, S). Có thể để PRD sau.

**Q1-5 — Activity: không ghi**
- Chỉ đọc. Ghi thì phải thêm `STATUS_KIND` ở `cau/activity.py`, `HD_TT` ở `shell.html`, `TT` ở `jenkins.js`: chạm vo và jenkins (trí nhớ 2026-12-02), lại sinh một dòng mỗi lần gõ.
- Chọn không ghi: 0 tệp ngoài Argo.

**Q1-6 — prototype**
Hiện `man/argo/tests/trang_thai.cjs:193` (trạng thái `rong`) gõ `khong-co-app-nao`. Khi có AC-551, khối «Other apps» hiện ở phía Jig nhưng không có ở prototype, nên đo 1:1 `rong` lệch.
- (a) Dòng M-A13 ở §9 PRD Midnight (`prd-jig-midnight-prototype-2026-11-30/prd.md:734`, MỒ CÔI) và regex ở `tests/proto/mien_tru.json` (MỒ CÔI). Không làm prototype. Cỡ S cho lead.
  - Chủ màn đề xuất regex, theo khuôn M-A12.
  - Khối dùng thành phần có sẵn (`.card`, `.badge`, `.btn ghost sm`) nên lệch design system ít.
  - Đề nghị chọn (a).
- (b) Prototype trước Plan. Thêm M.
  - Prototype `prototype/screens/argo.js` không có trong worktree này và là tệp MỒ CÔI, nên cần lead giao chủ.
  - Đo 1:1 thêm một trạng thái `tim`.
  - Chậm hơn, nhưng không phải miễn trừ.

## 4. Lõi, chủ khác, stack, pham-vi.md
- **Lõi:** không chạm.
  - Route GET mới SCOPE `project_get`, không gõ env, không vào `confirm.TYPE_ALWAYS`, không PLANS.
  - `cau/runner.py` chỉ được dùng qua API sẵn có.
- **vo, Activity:** không chạm nếu Q1-5 chọn không, Q1-4 chọn ngoài phạm vi.
- **Stack:** không đổi. Python stdlib, JS thuần.
- **pham-vi.md (lead):**
  - Dùng `runner.memo` cộng `child()` thì không có biến module mới, không chỗ mở tiến trình mới, và `tests/pham_vi.py` không đòi dòng nào.
  - PRD ghi «Khai ở pham-vi.md». Đề nghị một dòng không bắt buộc ở §3, như N2 làm: `argo` khoá `argo-tim:<cụm>` (`runner.memo`, 20 s, theo Project), danh sách gọn của cụm, không token; chỉ `tim()` đọc; `find_app` không đọc. Test: `man/argo/tests/argo_cau_midnight.py` (AC-552).
  - Nếu lúc LÀM có thêm `Lock`/dict cấp module thì bắt buộc có dòng, nếu không AC-201 đỏ.
- **Tệp MỒ CÔI cần lead thêm vào scope:**
  - `tests/e2e_argo_midnight_gia.py`, nếu e2e cần Argo giả có app ngoài Project. Danh sách giả đã có app `sit-pay-*`, nên cần thêm một app lạ.
  - `tests/e2e_argo_midnight_wk.js`/`.sh`.
  - `tests/proto/mien_tru.json` (Q1-6a).

## 5. Đụng Nhóm 2 tăng tốc (plan ở jig-app-tang-toc-2/.../plan/jig-svc-argo.md)
- **P1 / AC-511** (`find_app`, `table`, `argo_list` trong `argo.py`): cùng vùng `:98-112`, `:348-379`, nên xung đột chữ.
  - Về nghĩa: `_remember` chỉ được gọi từ bảng. `_member` đòi repo nằm trong `SERVICES`, nên app tìm thấy không lọt vào.
  - AC-552 nên assert điều này.
- **P3 / AC-512:** thêm lệnh `log-dich` vào khối dispatch `argo_token.py:729-757`, thêm route `/argo/log/c` vào `__init__.py`. Xung đột dòng kề nhau, rebase dễ.
- **P4+P5 / AC-513:** sửa `load()`/`follow()`/`runBatch` (`argo.js:403-440`, `:550`, `:817-836`). AC-551 móc vào `load()` (env đổi, Refresh) nên đụng cùng hàm.
  - Falsifier e2e của N2 («> 0 GET /api/v1/applications trong lúc job») đỏ nếu `load()` kéo theo `/argo/tim`.
  - Ràng buộc đã ghi ở AC-551.
- **P6 / AC-514:** chỉ đụng nếu Q1-1 chọn (b), vì Why? cho app ngoài phải dùng chung đệm can-i `argo-cani`.
- **P8 / AC-515:** debounce 120 ms cho ô tìm log (`argo.js:1191`). Nếu N2 thêm helper debounce chung trong `argo.js` thì AC-551 dùng lại. Không thì viết cục bộ (đề nghị 300 ms, cộng số lượt `turn` như `load()` `:401`).
- **Thứ tự đề nghị:** argo-tim làm sau AC-511 và AC-513 của N2. Nếu đi trước thì N2 phải rebase `load()` và `find_app`. Ngoài ra AC-381 đang LÀM ở jig-app cũng sửa `find_app`.

---

# XÉT lần 2 sau Q1 (2026-12-11)

Đầu vào: PRD §3, §4, §8 đã sửa theo Q1 (Q1-1 b, Q1-2 c, Q1-3 a, Q1-4 có nút, Q1-5 không, Q1-6 a). Chỉ đọc mã, chưa sửa. Các mục §2 «Không lấy summary.images», §3 Q1-1 (a), Q1-2 (a), Q1-4 «ngoài phạm vi» ở trên **hết hiệu lực**; phần dưới thay thế.

## A. Phát hiện chặn: không được nới `read_target`/`why` tại chỗ
- `argo_xoa.open_plan` (kế hoạch Delete Secret, Delete pod, Restart pods — đường GHI) dùng **chính** `argo.read_target(app)` (`man/argo/cau/argo_xoa.py:51`) rồi `argo.why(app, True)` (`:58`); `argo_xoa.cause` gọi `argo.why` (`:339`). `argo_log.download` (ghi tệp ~/Downloads + Activity, `argo_log.py:177`, `:226`) đi qua `argo_log.target` → `argo.why` (`argo_log.py:51-55`).
- Nếu nới `find_app` hay `read_target` để nhận app tìm thấy thì Delete/Restart mở kế hoạch được cho app ngoài Project → FR-165/FR-292 thủng. PRD §3 FR-292 ghi «why, log, hỏi vẫn từ chối» — mâu thuẫn với §8 Q1-1 (b); cần sửa FR-292 thành danh sách đường ĐỌC được nới và đường còn chặn (mục D).
- Thiết kế đề nghị: cổng đọc **thứ hai, tên riêng**, chỉ các route đọc gọi; `find_app`, `read_target`, `why()` mặc định giữ nguyên chặt.

## B. Lệnh con `app-tim` giữ thêm ảnh; lọc q (mục 1 của đề)
Lệnh: `argo_token.py app-tim <env> <tag> <repo…>` (khối dispatch `argo_token.py:729-757`, hàm mới cạnh `app_table` `:218`). Vẫn một `GET /api/v1/applications` đọc đủ như `app_table` (`:223`); q không vào argv.

Mỗi app trả (gọn, cắt chuỗi ở cầu bằng `clean()`):
| Trường | Nguồn | Trần |
|---|---|---|
| `ten`, `ns`, `sync`, `health`, `ban` | như §2 cũ (`one_app` `:97-108`, `revision_of` `:111`) | 253 |
| `anh` | `status.summary.images`, mỗi ảnh bỏ digest `@…`, bỏ tag `:…` ở đoạn cuối, bỏ host registry (đoạn đầu có `.` hay `:` hay là `localhost`) → đường repo, vd `cfm/boundaries/order-svc` | ≤ 5 ảnh/app, mỗi ảnh 200 ký tự |
| `nguon` | `spec.source.repoURL` + `.path`; app nhiều nguồn: `spec.sources[]` (≤ 3) | 300 |
| `du_an_argo` | `spec.project` | 253 |
| `cua_du_an` | app nằm trong dòng bảng của Project (cùng luật `match_apps` + `is_match` theo tag, `:226-229`) | bool |
| `goi_y` | repo Jig gợi ý cho nút Add (mục E): đoạn cuối của ảnh khớp đuôi tên app | 100 |
| `vao_bang` | nếu thêm repo `goi_y` vào Project thì app này có lên bảng không (chạy lại `match_apps(all, env, goi_y)` + luật tag) | bool |

- Chỉ giữ app tên mở đầu `<env>-` (Q1-3 a) — bỏ ở tiến trình con, không vào đệm.
- Cỡ: ~150 B + ảnh ~2×60 B + nguồn ~120 B ≈ **400 B/app**. 1 000 app ≈ 400 KB mỗi (Project, cụm) trong `runner.memory`; 2 cụm ≈ 0,8 MB/Project. Chấp nhận được; nếu muốn chặt: cắt số app giữ trong đệm ở 3 000 (cờ `con_cum: true`) — đề nghị ghi trần này vào AC-550.
- Lọc q ở cầu (`tim()` cạnh `table()` `argo.py:348`), chữ thường, phép `in`, không regex:
  - khớp `ten` **bỏ tiền tố `<env>-`** (tránh q «sit» khớp mọi app), hoặc khớp **đoạn cuối** của `anh` (phần repo, «repo service»). Không khớp tag, digest, host registry, nhóm/namespace của đường ảnh (q «cfm» không được khớp mọi app chung nhóm registry).
  - mỗi dòng trả `khop: "ten"|"anh"`; xếp: khớp đầu tên → khớp tên → khớp ảnh, rồi theo tên.
  - trần 50 dòng, `con: true` khi cắt; q chỉ nhận `[A-Za-z0-9._/-]`, 3–64 ký tự, khác thì trả rỗng, 0 request.
- Đệm `runner.memo("argo-tim:<cụm>", 20, …)` như §2 (giữ). Không `_remember` (N2 AC-511) từ `tim()`.

## C. Cổng đọc cho app tìm thấy (mục 2 của đề)
**Cầu biết app hợp lệ thế nào:** ánh xạ riêng `argo-ngoai` trong `runner.memory` (theo Project, `counter_lock`), app → (env, lúc thấy), chỉ `tim()` nạp, **chỉ những dòng nó vừa trả cho trang** (≤ 50 mỗi lần), sống 10 phút như `MEMBER_TTL` của AC-511, trần 200 mục (bỏ cũ nhất). Không phải token: token vẫn của cụm như bảng; Argo RBAC quyết quyền đọc thật.
- Hàm mới `argo.read_target_doc(app)` (`argo.py` cạnh `:259`): `read_target(app)` trước; refuse `khong-app` thì tra `argo-ngoai`: còn hạn, env còn trong `config.ENV_ORDER` của Project, tên mở đầu `<env>-`, cụm không Not set → `(env, None)`, kèm cờ `ngoai`. Hết hạn → `khong-app` với câu mới «Search again to read this app.» (không tự gọi Argo).
- `why(app, new, doc=False)` (`argo.py:313`): `doc=True` mới dùng `read_target_doc`; app ngoài: khoá đệm riêng `argo-why-ngoai:<app>`, **không** `last_push` (Push của Project, sai nghĩa), `quyen_xoa: None` và cờ `ngoai: true`; tiến trình con `why` nhận cờ bỏ can-i (`argo_token.py:468` `can_delete`) — bớt 1 request, không đụng đệm can-i của N2 AC-514.
- Route đọc nới (doc=True): `GET /argo/vi-sao`, `GET /argo/log`, `GET /argo/log/song`, `POST /argo/hoi` (`man/argo/cau/__init__.py:24-25,31,35`; `argo_log.target(…, doc)` `argo_log.py:51`, `view` `:127`, `follow` `:281`; `argo_hoi.ask` `:151-159`). Ask Claude chỉ ghi `log_event ARGO-CLAUDE` (`argo_hoi.py:182`), không phải Activity — giữ.
- Route **vẫn chặt** (doc=False, test AC-552): `/argo/sync/mo`, `/argo/sync`, `/argo/lam-moi`, `/argo/xoa/mo`, `/argo/xoa`, `/argo/log/tai` (Download ghi tệp + Activity), `/argo/ban`, `/argo/links`, `GET /argo/sync`. Download, ban, links: đề nghị chặt trong PRD này (nhỏ phạm vi); nếu Authority muốn Download thì nói một câu (Activity `repo` rỗng).
- PROD: đọc PROD đi token PROD bền (AC-378/381) như bảng; không gõ env, không phiên.

## D. Sửa AC-550..552
**AC-550 (cầu tìm) — M.** Thêm vào nội dung: giữ `anh`, `nguon`, `goi_y`, `vao_bang`; lọc q theo tên (bỏ tiền tố env) và đoạn cuối ảnh; q 3–64 ký tự an toàn.
Falsifier thêm: q = đoạn cuối ảnh mà tên app không chứa q và không ra dòng thì sai; q = tag ảnh, host registry, hay nhóm đường ảnh («cfm») mà ra dòng thì sai; q = «sit» trên tab SIT ra mọi app thì sai; app khác tiền tố env đang chọn ra dòng thì sai; app nhiều hơn 5 ảnh mà trả hơn 5 ảnh thì sai; sau `tim()` khoá `argo-tv` (AC-511) có app tìm thấy thì sai; q có `%`/`;`/hơn 64 ký tự mà gọi Argo thì sai.
Tệp: `argo_token.py:218` (hàm), `:746` (dispatch); `man/argo/cau/argo.py:348` (`tim`); `__init__.py:31,41` (route GET `/argo/tim`, SCOPE `project_get`); test `man/argo/tests/argo_cau_midnight.py`.

**AC-551 (trang) — M.** Thay câu «chỉ có link Argo» bằng: dòng có tên, Sync, Health, revision ngắn, ảnh khớp (khi `khop=anh`), link Argo, Why?, Logs (mở log pod đầu từ Why?), nút Add (AC-554). Không lớp `.ag-item`/`.ag-row`, không `data-app` (phím bảng `argo.js:1246-1260`).
Falsifier thêm (giữ các falsifier cũ trừ «có Why? thì sai»): dòng có Sync, Restart, Hard refresh, Delete, ô chọn lô thì sai; Why? của app tìm thấy có nút Sync…, Delete pod…, Restart, Delete Secret, hay mục «Actions» thì sai (`argo.js:962-990` phải vẽ nhánh `k.ngoai`); Why?/log của app tìm thấy gửi header Project khác Project đã gọi `/argo/tim` thì sai; ↑↓/Enter/x chọn trúng dòng Other apps thì sai.
Tệp: `argo.js:146` (khối dưới `[data-card]`), `:207-210`, `:403-440` (`load` không gọi tim), `:938-1000` (why chế độ đọc), `:1012-1035` (log: ẩn Download khi `a.ngoai`), `:1243` (input); `argo.css`; test `argo_midnight.test.cjs`.

**AC-552 (giữ FR-165 cho ghi) — S→M** (giờ có hai cổng). Nội dung: app chỉ thấy qua `/argo/tim` **đọc được** ở `/argo/vi-sao`, `/argo/log`, `/argo/log/song`, `/argo/hoi`; **bị từ chối** ở `/argo/sync/mo`, `/argo/lam-moi`, `/argo/xoa/mo` (cả ba `viec`), `/argo/log/tai`, `/argo/ban`, `/argo/links`; `argo-tv` không có app đó.
Falsifier: POST `/argo/sync/mo`, `/argo/lam-moi`, `/argo/xoa/mo` hay `/argo/log/tai` với app đó trả ok/kế hoạch thì sai; `/argo/vi-sao` của app đó (trong 10 phút sau tìm) trả `khong-app` thì sai; trả `quyen_xoa` khác null hay `day_luc` thì sai; quá 10 phút (đồng hồ giả) mà vẫn đọc được thì sai; Project khác (header X-Jig-Project khác) đọc được app tìm ở Project này thì sai.
Tệp: `argo.py:259` (`read_target_doc`), `:313` (`why` doc), `argo_log.py:51,127,281`, `argo_hoi.py:151`, `__init__.py:24-35`, `argo_token.py:432-468` (cờ bỏ can-i).

## E. Nút «Add this repo to Project» — phần Argo (mục 3 của đề)
**AC-553 (cầu: gợi ý repo) — S**, nằm trong lệnh con của AC-550 nhưng tách AC vì falsifier riêng.
- `goi_y` = đoạn cuối đường ảnh (bỏ tag, digest) của ảnh đầu tiên mà tên app (bỏ `<env>-`) **kết thúc bằng** nó; không ảnh nào thì rỗng (không đoán từ tên app: Jenkins/GitLab theo tên repo, không theo tên app). Không lấy ảnh sidecar đầu bừa (như `one_app` `:99`, FR-35).
- `vao_bang` tính bằng chính `match_apps` + luật tag của bảng (`argo_token.py:226-229`) trên danh sách đầy đủ, với repo = `goi_y`.
- Falsifier: app `sit-pay-order-svc` ảnh `reg.x/cfm/order-svc:v1` mà `goi_y` khác `order-svc` thì sai; ảnh sidecar `istio/proxyv2` thành `goi_y` thì sai; có app khác cùng đuôi mang tag Project (app này sẽ bị luật tag loại) mà `vao_bang` true thì sai; app không ảnh nào khớp đuôi tên mà `goi_y` khác rỗng thì sai.

**AC-554 (trang: nút và quay về bảng) — M.**
- Hiện nút `Add this repo to Project…` trên dòng Other apps khi `goi_y` khác rỗng. `vao_bang` false: nút tắt, `data-tip` «Jig would still not list this app: its name does not end with <goi_y> or another app has the project tag.» Rỗng: không nút.
- Bấm: Argo gọi hàm của Khung (vo) — đề nghị `window.jigThemRepo(x) → Promise<{ok:true, ma, repo} | {huy:true} | {loi, cau}>` — với `x = {repo: goi_y, app: ten, env: E, anh: [đường ảnh], nguon: [{repo_url, path}], du_an_argo, ma: <Project đã gọi /argo/tim>}`. Argo không tự POST `/du-an/…`, không suy nhóm (boundaries/experiences) hay khuôn Jenkins — việc của vo/setup.
- Sau `ok`: cầu đã bỏ đệm của Project (sửa Project → `du_an.touch` → `owner.forget` → `runner.drop_memory` xoá `argo-bang:*`, `argo-tim:*`, `argo-tv`, `argo-ngoai`; `cau/runner.py:248-252`). Trang gọi `load(true)` **một lần** rồi gọi lại `/argo/tim` với q hiện tại; app lên bảng (D.rows), khối Other apps bỏ nó (đã loại theo tên trên D.rows + `cua_du_an`). Lý do trang phải tự đọc lại: `khiWs` chỉ đọc lại khi **bộ mã Project** đổi (`argo.js:1265-1271`, `projSig` chỉ có `ma`), thêm repo vào cùng Project không kích nó.
- Falsifier: sau `ok` app vẫn ở Other apps mà không lên bảng (với `vao_bang` true) thì sai; sau `ok` trang gọi `/argo/bang` hơn một lần mỗi Project hay không gọi lại `/argo/tim` thì sai; `huy` mà trang đọc lại bảng thì sai; Argo gửi POST tới `/du-an/*` trực tiếp thì sai; Workspace nhiều Project mà `ma` gửi sang khác Project đã tìm thì sai; nút hiện khi `goi_y` rỗng thì sai; Sync/Restart lên dòng app đó trước khi bảng đọc lại xong thì sai.
- Cần vo trước: hàm `jigThemRepo` (hay sự kiện tương đương) trả promise, hộp xác nhận, ghi Project; cần setup nếu hộp dùng form workspace. Argo làm AC-554 sau khi hợp đồng đó chốt; trước đó có thể làm AC-550..553 và để nút sau.

## F. Thứ tự
1. AC-381 (`d4da124`, nhánh feat/bo-phien-prod-2026-12-08) **chưa có trong v2.2.0**; nhánh argo-tim từ v2.2.0 còn `prod_session.gate_cluster`/`argo_env` trong `child_env` (`argo.py` trước d4da124). Đọc PROD bằng token bền (Q1-3) dựa vào AC-381 → argo-tim rebase sau khi AC-381 vào v2.2.0.
2. N2 AC-511 (chưa commit ở jig-app-tang-toc-2: `_remember`/`_member`/`argo-tv`, `find_app` đổi thứ tự) cùng vùng `argo.py:98-112`, `:348-379`. Làm AC-552 sau AC-511 để assert «`argo-tv` không có app tìm thấy» chạy trên mã thật. `read_target_doc` đặt cạnh `read_target`, không sửa `find_app` → xung đột chữ nhỏ.
3. N2 AC-513 (`load()`), AC-514 (can-i) trước AC-551/552.
4. Trong PRD: AC-550 → AC-553 → AC-552 → AC-551 → AC-554 (sau hợp đồng vo).

## G. Chạm chủ khác, lõi, stack
- Lõi: không. Không route ghi mới; `/argo/tim` GET `project_get`.
- vo: `jigThemRepo` (hay tương đương) + ghi Project. setup: tuỳ vo.
- Lead: dòng pham-vi.md cho khoá `argo-tim:<cụm>` và `argo-ngoai` (không bắt buộc; không biến module mới); M-A13 + regex `tests/proto/mien_tru.json` gồm nhãn «Other apps», câu tải/rỗng/lỗi, «Add this repo to Project…», «Search again to read this app.»; scope `tests/e2e_argo_midnight_gia.py` (thêm app lạ có ảnh), `tests/e2e_argo_midnight_wk.*`.
- Stack: không đổi.
- Câu hỏi Authority (một): Download log (`/argo/log/tai`) cho app tìm thấy — chặn (đề nghị) hay cho?
