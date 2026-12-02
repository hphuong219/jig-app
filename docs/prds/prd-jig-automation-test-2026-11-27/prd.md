---
title: "Jig: chạy và tạo automation test"
status: draft, Phương chốt 2 câu 27/11, còn chờ §10
created: 2026-11-27
updated: 2026-11-27
---

# PRD: Công cụ Tests, chạy và tạo automation test trên Mac

> **Đọc nhanh.**
> - **Cho ai:** P-OPS (Phương) và P-DEV (`../personas-jig-2026-11-20.md`). P-QA mở lại theo yêu cầu của Phương (§10 câu 6).
> - **Giải quyết:** một Công cụ mới, *Tests*, giúp tạo test cho Project rồi chạy test ngay trên Mac, theo env, xem kết quả từng ca. Có ba loại test:
>   - E2E giao diện web (Playwright);
>   - API, kiểm nhanh sau deploy (dùng lại Công cụ API);
>   - unit và integration của repo.
>
>   Test nằm trong thư mục `e2e` ở thư mục dữ liệu của Jig trên Mac. Có bốn cách đưa test vào:
>   - ghi thao tác trên trình duyệt;
>   - nhờ Claude Code viết từ mô tả;
>   - lấy từ request API đã có;
>   - nhập kịch bản do agent khác sinh hộ, không cần ghi lại (FR-158). Jig chụp cây phần tử của các trang thật để agent viết selector theo đúng tên trên trang.
> - **Mã:** FR-147 đến FR-158. AC-224 đến AC-243 là số dự kiến, chỉ khai vào `units.toml` khi Phương đồng ý.
> - **Trạng thái:** đề xuất, chưa có mã. Chín câu ở §10 cần chốt trước khi chia việc.

## 1. Yêu cầu gốc
Phương, 27/11: «ở mục PRD. tôi muốn bạn suggest ra 1 PRD. yêu cầu của tôi nó sẽ là nơi có thể giúp tôi chạy được auto-mation test.»

**Phương chọn (27/11):**
1. **Loại test:** E2E giao diện web, API/smoke sau deploy, unit/integration của repo.
2. **Chạy ở đâu:** trên Mac, Jig gọi. Không dùng Jenkins.
3. **Nguồn test:** Jig giúp tạo test, không chỉ chạy bộ test có sẵn.

**Phương chốt thêm (27/11):**
4. «Tạo thư mục e2e vào thư mục của Jig luôn»: Phương chọn thư mục dữ liệu Jig trên Mac, `~/Library/Application Support/Jig/devops/e2e/<project>/`. Không dùng repo GitLab riêng, không MR. Khung mẫu đóng trong app như `bo-skill/`.
5. «nếu tôi không record lại thì có cách nào import được kịch bản do agent gen hộ không»: có, xem FR-158.
6. «có, thêm vào FR-158 đi»: chụp trang cho agent (FR-158c), để agent không phải đoán tên nút, nhãn.

## 2. Hiện trạng (đọc mã 27/11, `jig-fr123` `6a9d1f7`)
| Điều | Ở đâu | Hệ quả cho PRD này |
|---|---|---|
| Chưa có bộ E2E giao diện nào cho ClassForMe | `classforme-viper/srcroot`: chỉ có unit test Go, `vitest.config.ts` ở `marketplace-web`, một `goose_e2e_test.go` | Không có gì để chạy ngay. Tạo test (FR-153) phải có ngay đợt đầu, không để sau |
| Bộ test hiệu năng có sẵn | repo `pt-script`, bản chép ở `~/projects/phuonglh/CFM`: k6 với 17 kịch bản, 2 spec Playwright C17, kiểm bất biến | Ngoài phạm vi (Phương không chọn k6). Hai spec C17 nhập được qua FR-158 để thử khung |
| Công cụ API có collection, nhập Postman, chạy theo luồng, luật kiểm | `goi_api.py` (`run_flow`, `judge`, `clean_check`, `import_postman`), `cau/api.py`, `trang_api.html` | Phần API smoke mở rộng từ đây, không viết bộ chạy mới |
| API đã giữ địa chỉ gốc theo env và cấu hình Keycloak theo env | `goi_api.default()`: `goc`, `kc{server, realm{env}, client, user, pass}` | E2E dùng lại địa chỉ và đăng nhập. Realm khác khuôn giữa env (SIT `sit.cfm-admin`, UAT `uat-cfm-admin`) đã nằm ở `kc.realm` |
| Jig đã gọi Node và Playwright trên Mac | `cau/argo.py` (`NODE = do_may.path_of("node")`, `playwright-core` cho đăng nhập Argo) | Có tiền lệ, nhưng `playwright-core` đang mượn từ `~/cfm-bmv/bug-sheet`. Tests cần bộ cài riêng của Jig (FR-148) |
| Cài thư viện lần đầu bằng lệnh cố định, người dùng bấm mới chạy | `cai_dat.install_aws`, `venv_commands` | FR-148 theo đúng khuôn này |
| Nút Claude mở Claude Code trong terminal | `cau/ssh/host_tmux.CLAUDE_COMMAND`, `mac_tmux.claude_tab_name` | Viết test bằng Claude (FR-153b) mở Claude Code của chính người dùng, Jig không gọi API Claude |
| Thư mục dữ liệu chung của mọi máy từ 1.21 | `jig_cfg.ROOT` = `~/Library/Application Support/Jig/devops` (FR-140) | Thư mục `e2e/` nằm ở đây, cạnh `resources/` |
| Bộ đóng sẵn trong app, chép từ repo lúc dựng | `bo-skill/`, `build-app.sh` (`SK=bo-skill`), `tests/bo_skill.py` | Khung mẫu `bo-e2e/` đi đúng đường này |
| Vai quyết định Công cụ nào hiện | `cau/role.py` `TOOLS`, `ROLES` | Thêm `test` vào `TOOLS` |
| Có sẵn khoá PROD, gõ tên env, mã xác nhận | `goi_api.need_confirm`, `role.refuse_prod` | Luật env của FR-150 dùng lại |

## 3. Thuật ngữ
- **Thư mục e2e:** `~/Library/Application Support/Jig/devops/e2e/<project>/`, chứa test của một Project trên máy này.
- **Khung mẫu:** `bo-e2e/` trong repo Jig, đóng vào app. Có `package.json` ghim `@playwright/test`, `playwright.config.ts`, fixture `jig`, `AGENTS.md`, hai ca mẫu.
- **Hộp nhận (`inbox/`):** thư mục con của thư mục e2e. Agent hay người dùng thả tệp vào đây; Jig kiểm rồi mới nhận thành ca (FR-158).
- **Ca:** một test. Mỗi ca có tên, loại (`web`, `api`, `unit`) và tag.
- **Bộ:** nhóm ca chạy cùng nhau. Có sẵn hai bộ, `smoke` và `regression`, và người dùng tạo thêm được.
- **Lượt chạy:** một lần bấm *Run*. Mỗi lượt có env, phiên bản thư mục e2e, kết quả từng ca, và tệp bằng chứng (ảnh, video, trace, log).
- **Ca ghi:** ca có tag `@write`, tức là tạo, sửa hay xoá dữ liệu ở env (tạo đơn, đăng ký…). Ca không có tag này là ca đọc.

## 4. Luồng chính
1. Mở Tests lần đầu: Jig chép khung mẫu vào thư mục e2e của Project (FR-147). Setup › Tools on this Mac: bấm *Install test tools* (FR-148).
2. Tests › Create: chọn env SIT, bấm *Record*. Trình duyệt mở ở địa chỉ SIT, người dùng thao tác rồi đóng. Jig hiện mã vừa ghi, cho đặt tên và tag, rồi chạy thử một lần (FR-153).
3. *Save*: ca vào `web/` của thư mục e2e, bản cũ giữ trong lịch sử (FR-154).
   Không record: bấm *Copy prompt for an agent*, dán cho agent bất kỳ. Agent ghi tệp vào `inbox/`, hoặc người dùng dán mã vào *Paste test*. Jig kiểm, hiện chỗ cần sửa, người dùng bấm *Accept* (FR-158).
4. Tests › Web: chọn bộ `smoke`, env UAT, bấm *Run*. Mỗi ca hiện tiến độ ngay khi chạy; ca hỏng có ảnh, video, trace (FR-149).
5. Sau khi Argo Sync xong ở SIT, Jig gợi ý *Run API smoke on SIT* (FR-152).

## 5. Yêu cầu

### FR-147: Thư mục e2e theo Project, trong thư mục dữ liệu của Jig
- **Cho** Project chưa có thư mục e2e, **khi** mở Tests, **thì** Jig chép khung mẫu `bo-e2e/` (đóng trong app) vào `~/Library/Application Support/Jig/devops/e2e/<project>/`, quyền 700. Khung gồm:
  - `jig-tests.json`: bản khai bộ, tag, env cho phép;
  - `web/` (Playwright TypeScript), `api/` (collection theo khuôn của Công cụ API), `inbox/` (FR-158);
  - `package.json` ghim `@playwright/test`, `playwright.config.ts` đọc địa chỉ env từ `JIG_BASE_URL`;
  - `jig/`: fixture `jig` (đăng nhập theo vai, chặn ghi, dọn dữ liệu `jig-test-`), không ai sửa ngoài Jig;
  - `AGENTS.md`: quy ước viết ca cho người và agent (FR-158);
  - `README.md`: cách chạy tay bằng `npx playwright test` ngoài Jig.
- **Cho** bản Jig mới có khung mẫu mới, **thì** Jig chỉ thay `jig/`, `AGENTS.md`, `README.md`, và chỉ khi tệp đó chưa bị người dùng sửa (so sha256 với bản khung cũ). Tệp đã sửa thì giữ nguyên, Tests báo *Template updated: jig/fixture.ts kept because you changed it*. Không bao giờ đụng `web/`, `api/`, `inbox/`.
- **Cho** `jig-tests.json` hỏng hay thiếu, **thì** Tests vẫn liệt kê ca theo thư mục và báo một dòng *jig-tests.json: line n …*. Không chặn việc chạy.
- **Cho** Project có nhiều repo app, **thì** vẫn một thư mục e2e. Ca gắn repo app bằng tag `@repo:<tên>` để lọc.
- **Cho** người dùng bấm *Show in Finder*, **thì** Finder mở thư mục e2e. Người dùng tự sửa tệp bằng trình sửa nào cũng được; Jig đọc lại khi Tests được focus.
- **Cho** đổi máy hay chia cho người khác, **thì** xem FR-154 (*Export*, *Import*). Thư mục e2e không đồng bộ giữa các máy.

### FR-148: Chuẩn bị máy chạy test
- **Cho** Mac chưa có Node 20 trở lên hay chưa có trình duyệt của Playwright, **thì** Setup › Tools on this Mac có hàng *Test tools* với các nút sau, đều theo đúng khuôn `install_aws`, lệnh cố định:
  - *Install test tools*: cài Node qua Homebrew nếu thiếu; `npm ci --ignore-scripts` trong thư mục e2e (gói theo `package.json` của khung mẫu); `npx playwright install chromium webkit`.
  - Nút cho biết dung lượng sẽ tải (khoảng 400 MB).
- **Cho** đang cài, **thì** hàng hiện từng bước. Mất mạng thì hàng nói bước nào hỏng và có *Try again*.
- **Cho** máy đã có trình duyệt Playwright đúng phiên bản (cache `~/Library/Caches/ms-playwright`), **thì** không tải lại.
- **Cho** người dùng vai Developer không bật Tests, **thì** Setup không có hàng này (SM-WC1).

### FR-149: Chạy E2E web theo env
- **Cho** thư mục e2e có ca `web`, **khi** người dùng chọn env, bộ hay tag (hoặc tick từng ca) rồi bấm *Run*, **thì**:
  - Jig chạy Playwright trong tiến trình con, với địa chỉ gốc của env lấy từ Công cụ API (`goc[env]`);
  - tài khoản test của env đó lấy từ Keychain (FR-151);
  - mặc định không hiện cửa sổ (headless), 2 worker, mỗi ca thử lại tối đa 1 lần.
- **Cho** lượt đang chạy, **thì** mỗi ca hiện trạng thái ngay khi đổi: *queued*, *running*, *passed*, *failed*, *flaky* (hỏng rồi qua ở lần thử lại), *skipped*. Có *Stop*, và dừng thì tiến trình con cùng các trình duyệt nó mở đều tắt hết.
- **Cho** ca hỏng, **thì** hàng của ca hiện bước hỏng, câu lỗi, ảnh lúc hỏng và video. *Open trace* mở Playwright Trace Viewer trên Mac, không gửi đi đâu.
- **Cho** người dùng muốn xem trình duyệt chạy, **khi** bấm *Run and watch*, **thì** chạy có cửa sổ, 1 worker.
- **Cho** chạy hai lượt cùng lúc trên cùng env, **thì** lượt sau đợi, thanh trên ghi *Waiting for the run on UAT*.

### FR-150: Luật env khi chạy test
- **PROD:** không chạy ca `web` hay ca `@write`. Ca API đọc chỉ chạy sau khi gõ tên env và mã xác nhận, như Công cụ API.
- **PREPROD:** chỉ chạy ca đọc, phải gõ tên env.
- **UAT:** ca `@write` phải xác nhận một lần cho mỗi lượt (§10 câu 1).
- **SIT, PT:** chạy mọi ca.
- **Cho** ca không mang tag nào về ghi, **thì** Jig coi là ca đọc. Ca có lời gọi ghi mà không có `@write` thì vẫn bị chặn: bộ lọc mạng của Playwright chặn request không phải GET/HEAD và không phải query GraphQL, ca hỏng với câu *Write request blocked: tag this test @write to allow writes on <env>*.
- **Cho** env là PROD, **thì** màn Tests có thanh env đỏ và viền đỏ quanh cửa sổ như các Công cụ khác (FR-101, FR-137).

### FR-151: Tài khoản test và bí mật
- **Cho** người dùng nhập tài khoản test của một env ở Tests › Settings (một hay nhiều vai, ví dụ *buyer*, *ops*), **thì** mật khẩu chỉ nằm trong Keychain (mục `test-<project>-<env>-<vai>`). Trang chỉ thấy tên đăng nhập.
- **Cho** ca cần đăng nhập, **thì** ca đọc tài khoản qua biến môi trường `JIG_USER_<VAI>`, `JIG_PASS_<VAI>`, chỉ có trong tiến trình con.
- **Cho** báo cáo, ảnh, trace hay log, **thì** trước khi ghi ra đĩa, Jig xoá mật khẩu, token và chuỗi giống token theo bộ lọc `ask.py`. Trace của Playwright có dữ liệu ô nhập, nên Jig che các ô mật khẩu bằng `mask` và lọc lại tệp trace.
- **Cho** chép tóm tắt lượt chạy (FR-155), **thì** không có mật khẩu hay token.

### FR-152: API smoke, kể cả sau deploy
- **Cho** collection của Công cụ API có cờ *Smoke* (mới), hay ca trong `api/` của thư mục e2e, **khi** bấm *Run API smoke*, **thì** Jig chạy cả luồng bằng `goi_api.run_flow`, với luật kiểm đã có. Mỗi request là một ca: mã HTTP, thời gian, luật nào qua, luật nào hỏng. Giá trị đã thay không về trang (như Công cụ API).
- **Cho** Jig thấy một env vừa đổi bản (Argo Sync xong, hay build Jenkins lên env đó thành công, dữ liệu Jig đã theo dõi), **thì** Waiting on me và Tests có thẻ *<env> changed · Run API smoke*, một lần bấm.
- **Cho** người dùng bật *Run smoke after deploy* cho một env ở Tests › Settings, **thì** Jig tự chạy bộ smoke API khi thấy env đổi bản (§10 câu 4). Chỉ chạy khi Jig đang mở; Jig không có máy chủ.
- **Cho** smoke hỏng, **thì** có thông báo của macOS và dòng Activity. Lượt chạy ghi bản vừa lên (tag ảnh, commit nếu biết).

### FR-153: Tạo test
**a. Ghi thao tác (E2E):**
- **Cho** người dùng bấm *Record* ở Tests › Create, chọn env, **thì** Jig mở `playwright codegen` ở địa chỉ gốc env đó, đã đăng nhập sẵn bằng tài khoản test nếu chọn vai.
- Đóng trình duyệt thì Jig lấy mã TypeScript vừa ghi và mở trình sửa (dùng lại trình sửa tệp của SSH), có tên, tag, vai.
- Mật khẩu đã gõ khi ghi bị thay bằng `process.env.JIG_PASS_<VAI>` trước khi hiện.

**b. Viết từ mô tả bằng Claude Code:**
- **Cho** người dùng gõ mô tả ca («người mua tìm khoá học Toán lớp 5, thêm vào giỏ, thấy tổng tiền đúng»), **khi** bấm *Write with Claude*, **thì** Jig mở tab terminal chạy Claude Code (lệnh cố định, như nút Claude) trong thư mục e2e. Lời nhắc dựng sẵn gồm:
  - mô tả ca;
  - quy ước (`AGENTS.md`, `jig-tests.json`);
  - địa chỉ env;
  - hai ca có sẵn làm mẫu;
  - luật «không ghi mật khẩu, dùng `JIG_PASS_*`».

  Không có giá trị secret trong lời nhắc. Claude Code ghi ca vào `inbox/`, nên ca đi qua cùng bước kiểm của FR-158.
- **Cho** máy không có Claude Code, **thì** nút có câu *Claude Code is not installed on this Mac*, giống nút Claude ở SSH.

**c. Từ API:** request hay collection của Công cụ API có *Save as test*. Lệnh này ghi thành tệp `api/<tên>.json` trong thư mục e2e, với các luật kiểm đang có.

**Chung:** ca mới được chạy thử một lần trên env đã chọn ngay sau khi tạo. Kết quả lần thử ghi cạnh ca trong lịch sử (FR-154); ca chưa xanh mang nhãn *not passing yet*.

### FR-154: Lưu, lịch sử, Export và Import thư mục
- **Cho** người dùng bấm *Save* (ca mới hay ca sửa), **thì** Jig ghi tệp vào `web/` hay `api/`, chép bản trước đó vào `.history/<đường tệp>/<lúc>.ts`, giữ 20 bản mỗi tệp. Ca nào cũng có *History*: xem bản cũ, so với bản hiện tại, *Restore*.
- **Cho** người dùng xoá ca, **thì** ca vào `.history/` như một bản, khôi phục được trong 30 ngày.
- **Cho** người dùng bấm *Export*, **thì** Jig tạo `jig-e2e-<project>-<ngày>.zip` gồm `web/`, `api/`, `jig-tests.json`, `package.json`. Không có `.history/`, `inbox/`, `node_modules/`, lượt chạy, bằng chứng hay tài khoản. Trước khi ghi, Jig quét chuỗi giống mật khẩu hay token; thấy thì dừng và chỉ tệp, dòng.
- **Cho** người dùng *Import* một zip như trên (từ máy khác), **thì** mọi tệp đi qua hộp nhận và bước kiểm của FR-158. Ca trùng tên thì hỏi *Keep both*, *Replace* (bản cũ vào `.history/`), *Skip*.
- **Cho** sửa tệp ngoài Jig (Finder, VS Code), **thì** lần đọc sau Jig chép bản trước vào `.history/` nếu thấy nội dung đổi, để vẫn có đường lùi.

### FR-155: Lượt chạy, báo cáo, lịch sử
- **Cho** mỗi lượt chạy, **thì** Tests › Runs có một hàng gồm:
  - lúc chạy, env, bộ hay tag;
  - phiên bản thư mục e2e (sha256 gộp của `web/`, `api/`), bản app ở env nếu Jig biết;
  - số passed, failed, flaky, skipped; thời gian.
- **Cho** ca hỏng ở lượt này mà lượt trước cùng env đã qua, **thì** ca có nhãn *new failure*. Hỏng cả hai lượt thì nhãn là *still failing*.
- **Cho** người dùng bấm *Rerun failed*, **thì** chỉ chạy lại các ca hỏng, ở cùng env. Thư mục e2e đã đổi từ lượt trước thì hàng ghi *tests changed since this run*.
- **Cho** bấm *Copy summary*, **thì** chép một khối Markdown (env, bản app, số ca, danh sách ca hỏng kèm câu lỗi đầu tiên) để dán vào chat. Không có mật khẩu hay token.
- **Cho** bấm *Open report*, **thì** mở báo cáo HTML của Playwright trên Mac.
- Jig giữ 30 lượt mới nhất mỗi Project và mỗi env, tối đa 2 GB bằng chứng, xoá lượt cũ nhất trước. Activity ghi mỗi lượt: ai, env, kết quả.

### FR-156: Unit và integration của repo
- **Cho** người dùng chọn repo app của Project ở Tests › Unit, chọn nhánh hay bản đang chạy ở env (lấy commit từ tag ảnh khi Jig biết), **thì** Jig:
  - clone đúng commit đó vào thư mục tạm, không đụng thư mục làm việc của người dùng;
  - dò loại repo:
    - `go.mod` thì chạy `go test ./... -json`;
    - `package.json` có `scripts.test` thì chạy bằng trình quản lý gói của repo, đọc kết quả JUnit;
  - hiện kết quả theo gói hay tệp, ca hỏng có log.
- **Cho** máy thiếu Go hay Node đúng phiên bản (theo `go.mod`, `.nvmrc`, `engines`), **thì** hàng ghi *needs Go 1.23* kèm cách cài. Không chạy.
- **Cho** test integration cần Docker (testcontainers, `docker compose` trong Makefile), **thì** chỉ chạy khi Docker Desktop đang chạy. Nếu không, ca đó có nhãn *not run: needs Docker*, không tính là hỏng.
- **Cho** cài gói của repo, **thì** mặc định dùng `--ignore-scripts` (§10 câu 3). Đặt giới hạn 15 phút mỗi repo. Tiến trình con chạy với HOME riêng, không có token GitLab, Jenkins, AWS trong biến môi trường.
- **Cho** xong, **thì** xoá thư mục tạm, giữ cache gói (`~/Library/Caches/jig-test/`) để lần sau nhanh hơn.

### FR-157: Màn Tests và bàn phím
- Rail có Công cụ *Tests* (`test` trong `role.TOOLS`), bật sẵn cho DevOps, tắt sẵn cho Developer và Release approver (bật ở Setup › Your role).
- Có các tab *Web*, *API*, *Unit*, *Create*, *Runs*, *Settings*. Thanh trên chọn env giống các Công cụ khác; Workspace nhiều Project thì có thanh chọn Project như Trigger, API (FR-136).
- Phím tắt:
  - ⌘R: chạy lựa chọn;
  - ⌘⇧R: chạy lại ca hỏng;
  - ⌘.: dừng;
  - ↑/↓: đi giữa các ca;
  - Enter: mở chi tiết ca.

  Các phím khai vào bảng phím chung (FR-55).

### FR-158: Nhập kịch bản do agent sinh, không cần record
Agent nào cũng được: Claude Code trong Jig (FR-153b), Claude Code hay Cursor ở máy khác, ChatGPT, Claude trên web, hay shield agent của factory-agent. Jig không cần biết agent là gì; agent chỉ cần ra mã Playwright, hay collection API, theo `AGENTS.md`.

**a. Ba đường vào:**
- **Thả vào hộp nhận:** agent (hay người dùng) ghi tệp vào `e2e/<project>/inbox/`. Jig thấy tệp mới trong 2 giây khi Tests đang mở, hay lúc mở Tests. Tab *Create* có huy hiệu *2 new in inbox*. Nhận `.spec.ts`, `.test.ts`, `.spec.js`, `.json` (collection của Jig hay Postman), `.zip`, và thư mục.
- **Chọn tệp:** *Import files…* mở hộp chọn của macOS (nhiều tệp, thư mục, zip). Kéo thả tệp vào màn Tests cũng được.
- **Dán mã:** *Paste test* có ô dán mã TypeScript, cho đặt tên tệp. Dùng khi agent trả mã trong khung chat.

**b. Lời nhắc cho agent:**
- **Cho** người dùng gõ mô tả ca rồi bấm *Copy prompt for an agent*, **thì** Jig chép lời nhắc để dán cho agent bất kỳ. Lời nhắc gồm:
  - mô tả ca;
  - quy ước của `AGENTS.md`: dùng `baseURL`, fixture `jig`, vai đăng nhập, biến `JIG_USER_*`, `JIG_PASS_*`, tag `@write`, `@repo:`, locator theo vai và nhãn, mỗi ca ít nhất một `expect` trên kết quả nghiệp vụ;
  - tên env và địa chỉ gốc, để agent mở trang nếu nó có trình duyệt;
  - cây phần tử của các trang đã chụp (mục c), nếu có;
  - hai ca mẫu;
  - câu «trả về một tệp `.spec.ts`, không viết mật khẩu».

  Không có giá trị secret, token hay dữ liệu người dùng thật.
- **Cho** agent chạy trên chính Mac này (Claude Code, Cursor), **thì** lời nhắc có thêm đường tuyệt đối của `inbox/`, để agent ghi thẳng vào đó.

**c. Chụp trang cho agent:**
Agent không thấy trang thật thì phải đoán tên nút, nhãn, và ca hỏng ngay ở lần chạy đầu. Jig chụp cây phần tử của trang thật rồi đưa cho agent.
- **Cho** người dùng bấm *Capture pages for the agent* ở tab *Create*, **thì** Jig hỏi:
  - env: mặc định SIT; PROD không cho; PREPROD chỉ chụp ở chế độ đọc;
  - vai đăng nhập (*buyer*, *ops*…), hoặc không đăng nhập;
  - cách chụp:
    - *Pages by path*: dán danh sách đường (`/`, `/courses`, `/cart`), tối đa 10 đường; Jig mở lần lượt rồi chụp từng trang, không hiện cửa sổ;
    - *Browse and capture*: Jig mở trình duyệt có cửa sổ để người dùng tự đi tới trang cần chụp.
- **Cho** chế độ *Browse and capture*, **thì** trang có một thanh nổi nhỏ của Jig với nút *Capture this page* và *Done*. Màn Tests có nút cùng tên.
  - Thanh nằm trong shadow DOM nên không lọt vào cây đã chụp.
  - Mỗi lần bấm là một trang chụp, và người dùng chụp được nhiều trạng thái của cùng một trang (giỏ trống, giỏ có hàng).
- **Cho** phiên chụp, **thì** luật env của FR-150 áp như khi chạy ca: proxy chỉ cho đi tới host của env, chặn request ghi. Riêng SIT, PT có tuỳ chọn *Allow writes while capturing*, để chụp được trang sau khi gửi (ví dụ *Added to cart*).
- **Cho** mỗi trang chụp, **thì** Jig lưu `e2e/<project>/pages/<tên>.yaml`. Tệp gồm:
  - đường tương đối, tiêu đề, env, vai, lúc chụp;
  - cây phần tử theo `page.ariaSnapshot()` của Playwright: vai, nhãn, chữ hiển thị, trạng thái (checked, disabled…);
  - không có HTML, CSS, cookie, token, bộ nhớ của trang.
- **Cho** cây phần tử, **thì** Jig lọc trước khi lưu:
  - giá trị trong ô nhập đổi thành `<value>`;
  - email, số điện thoại, chuỗi giống token, mã dài kiểu id đổi thành chỗ giữ (`<email>`, `<phone>`, `<id>`);
  - danh sách lặp (thẻ khoá học, hàng bảng) chỉ giữ 3 phần tử đầu, ghi `… 47 more`;
  - mỗi trang tối đa 200 KB.

  Tên người thật không lọc được bằng luật, nên bước xem trước bên dưới là bắt buộc.
- **Cho** chụp xong, **thì** màn *Preview what the agent will see* hiện đúng nội dung sẽ gửi cho từng trang. Người dùng bỏ trang, xoá dòng hay sửa chữ được trước khi dùng. Chưa xem trước thì *Copy prompt for an agent* không đính kèm trang nào.
- **Cho** lời nhắc có trang đã chụp, **thì**:
  - agent ngoài nhận cây phần tử ngay trong lời nhắc; tổng quá 60 KB thì Jig chỉ đính các trang được tick, và lời nhắc ghi rõ trang nào bị bỏ;
  - Claude Code trong Jig (FR-153b) và agent chạy trên Mac nhận đường tuyệt đối của `pages/`, tự đọc.
- Ảnh chụp màn hình không gửi kèm mặc định (§10 câu 8).
- `pages/` không vào *Export* (FR-154). Trang chụp quá 14 ngày có nhãn *captured 15 days ago · Capture again*.

**d. Kịch bản dạng chữ:**
- **Cho** tệp là Markdown các bước, Gherkin `.feature`, hay bảng test case `.csv`, `.xlsx` (một dòng một ca), **thì** Jig không chạy. Hộp nhận hiện tệp với *Convert with Claude*: mở FR-153b với nội dung tệp làm mô tả, mỗi ca một tệp `.spec.ts` ghi vào `inbox/`.

**e. Kiểm trước khi nhận (màn *Review*):**
- Jig liệt kê ca bằng `npx playwright test --list` trên tệp đặt ở thư mục cách ly. Lệnh này nạp mã, nên chạy trong tiến trình con: HOME riêng, không token, không mạng (proxy của FR-150 từ chối mọi kết nối). Lỗi cú pháp TypeScript thì báo tệp, dòng, câu lỗi.
- Jig tự chuẩn hoá; mỗi thay đổi là một dòng diff, người dùng bỏ tick được:
  - URL tuyệt đối trỏ host của một env thành đường tương đối theo `baseURL`;
  - mật khẩu hay token viết cứng thành `process.env.JIG_PASS_<VAI>`, kèm cảnh báo đỏ;
  - `test.only` bị bỏ.
- Jig cảnh báo, không tự sửa:
  - URL tới host lạ: proxy sẽ chặn lúc chạy;
  - ca không có `expect`;
  - ca có lời gọi ghi (`fill` rồi `click` nút gửi, `request.post`…) mà không có tag `@write`: gợi ý thêm tag;
  - import gói ngoài `@playwright/test` và gói của khung: *needs package X*, ca chưa chạy được cho tới khi Phương chốt §10 câu 7;
  - `page.waitForTimeout` dài hơn 5 giây;
  - selector theo vai và nhãn (`getByRole('button', { name: 'Add to cart' })`) không có trong trang nào đã chụp của Project: *not found in captured pages*, kèm tên gần giống nhất nếu có (*did you mean «Add to basket»?*). Chưa chụp trang nào thì không có cảnh báo này.
- **Cho** người dùng bấm *Accept*, **thì** ca vào `web/` (hay `api/`), chọn bộ và tag, rồi chạy thử một lần trên env đã chọn (mặc định SIT). **Cho** bấm *Reject*, **thì** tệp vào `inbox/.rejected/`, tự xoá sau 7 ngày.
- **Cho** collection API (của Jig hay Postman), **thì** đi đường `goi_api.import_postman` đang có, rồi lưu thành `api/<tên>.json`. Script của Postman không được chạy, như Công cụ API.
- Tệp trong `inbox/` không bao giờ được chạy như ca trước khi *Accept*.

## 6. AC (dự kiến)
| AC | FR | Nội dung | Ca biên | Test dự kiến |
|---|---|---|---|---|
| AC-224 | FR-147 | Lần đầu chép khung mẫu vào thư mục e2e, quyền 700 | thư mục đã có một phần; ổ đầy; `jig-tests.json` hỏng thì vẫn liệt kê ca | `tests/test_thu_muc.py` |
| AC-225 | FR-147 | Bản Jig mới chỉ thay tệp khung chưa bị sửa | tệp khung đã sửa thì giữ và báo; không đụng `web/`, `api/`, `inbox/`; `bo-e2e/` trong gói app trùng sha với repo | `tests/test_thu_muc.py`, `tests/goi_du.py` |
| AC-226 | FR-148 | Cài test tools bằng lệnh cố định, từng bước, thử lại | mất mạng giữa chừng; đã có trình duyệt đúng phiên bản thì không tải; vai không bật Tests thì Setup không đổi (SM-WC1) | `tests/test_cai.py` (npm, npx giả) |
| AC-227 | FR-149 | Chạy E2E, trạng thái trực tiếp, Stop tắt hết tiến trình | ca treo quá thời hạn; Stop giữa lượt thì không còn trình duyệt mồ côi; hai lượt cùng env thì xếp hàng | `tests/test_chay.py`, e2e trên Mac với web giả |
| AC-228 | FR-149 | Ca hỏng có ảnh, video, trace; *Open trace* mở trên Mac | ca hỏng ở bước đăng nhập; trace lớn hơn 100 MB | e2e Mac |
| AC-229 | FR-150 | Luật env: PROD, PREPROD, UAT, SIT | ca có request ghi mà không có `@write` bị chặn với câu đúng; query GraphQL bằng POST vẫn qua | `tests/test_env.py`, e2e với web giả |
| AC-230 | FR-151 | Mật khẩu chỉ ở Keychain, không có trong báo cáo, trace, log, tóm tắt | bấm Deny ở Keychain; mật khẩu gõ khi ghi thao tác bị thay bằng biến | `tests/test_bi_mat.py` (soi từng tệp bằng chứng) |
| AC-231 | FR-152 | Bộ smoke API chạy theo luồng, mỗi request một ca | request đăng nhập chạy trước; env không có địa chỉ gốc | `tests/test_api_smoke.py` |
| AC-232 | FR-152 | Gợi ý, hay tự chạy, smoke khi env đổi bản | hai lần Sync liền nhau chỉ chạy một lượt; Jig đóng thì không chạy | `tests/test_sau_deploy.py` |
| AC-233 | FR-153 | Ghi thao tác ra ca chạy được | đóng trình duyệt khi chưa ghi gì; mật khẩu đã gõ được thay bằng biến | e2e Mac (codegen thật, web giả) |
| AC-234 | FR-153 | *Write with Claude* mở Claude Code đúng thư mục, lời nhắc không có secret | máy không có Claude Code | `tests/test_claude.py` (claude giả như `CAU_CLAUDE_LENH`) |
| AC-235 | FR-153 | *Save as test* từ Công cụ API | request có biến secret chỉ giữ tên biến | `tests/test_api_smoke.py` |
| AC-236 | FR-154 | Lưu có lịch sử 20 bản, *Restore*, xoá khôi phục được; *Export* không có secret, *Import* qua hộp nhận | Export gặp chuỗi giống token thì dừng, chỉ tệp và dòng; Import trùng tên; sửa ngoài Jig vẫn có bản trước | `tests/test_luu.py` |
| AC-237 | FR-155 | Runs, *new failure*, *still failing*, *Rerun failed*, *Copy summary*, giới hạn 30 lượt và 2 GB | xoá lượt cũ khi vượt 2 GB; tóm tắt không có secret | `tests/test_luot.py` |
| AC-238 | FR-156 | Unit Go và Node chạy ở thư mục tạm, kết quả theo gói | thiếu toolchain; cần Docker mà Docker tắt; quá 15 phút; tiến trình con không có token | `tests/test_unit.py` (repo mẫu nhỏ) |
| AC-239 | FR-150, FR-157 | Rail, vai, tab, phím tắt, viền PROD | Workspace nhiều Project; vai Developer không thấy Tests | `tests/test_man.test.cjs`, e2e WebKit |
| AC-240 | FR-147 đến FR-158 | Lỗi cố ý bị bắt hết | dự kiến 24 lỗi cài | `make loi-test` |
| AC-241 | FR-158 | Ba đường vào (hộp nhận, chọn tệp hay kéo thả, dán mã) và *Copy prompt for an agent* | tệp đang ghi dở (agent chưa ghi xong) không đọc nửa chừng; zip có đường `../`; tệp không phải mã; lời nhắc không có secret | `tests/test_nhap.py` |
| AC-242 | FR-158 | Màn Review: liệt kê ca cách ly không mạng, chuẩn hoá có diff, cảnh báo, Accept, Reject | mã nạp lúc `--list` cố mở mạng hay đọc `~/.ssh` thì bị chặn; mật khẩu viết cứng bị thay; ca trong `inbox/` không chạy khi chưa Accept; tệp Markdown, `.feature`, `.csv` chỉ có *Convert with Claude* | `tests/test_nhap.py`, e2e Mac |
| AC-243 | FR-158 | Chụp trang cho agent: hai cách chụp, luật env khi chụp, lọc, xem trước, đính vào lời nhắc, cảnh báo selector không có trên trang | PROD từ chối; UAT chặn ghi khi chụp; ô nhập, email, số điện thoại, token, id bị thay; danh sách 50 thẻ còn 3 và `… 47 more`; thanh nổi không có trong cây; chưa xem trước thì không đính; quá 60 KB chỉ đính trang đã tick; `pages/` không vào Export | `tests/test_chup.py`, e2e Mac với web giả |

## 7. Thước đo
| Mã | Thước đo | Nay | Đích | Cách đo |
|---|---|---|---|---|
| SM-T1 | Thời gian từ máy chưa có test tools tới lượt smoke API đầu tiên có kết quả | không làm được | ≤ 15 phút, gồm tải trình duyệt (khoảng 400 MB) | bấm giờ trên Mac thật, máy mới, mạng văn phòng |
| SM-T2 | Thời gian chạy bộ smoke API của ClassForMe ở SIT | không có bộ | ≤ 3 phút | thời gian lượt chạy trong Runs |
| SM-T3 | Thời gian từ bấm *Record* tới ca đã lưu cho một ca E2E 5–10 bước | không làm được | ≤ 10 phút | bấm giờ, Phương làm ba ca |
| SM-T3b | Thời gian từ *Copy prompt for an agent* tới ca do agent sinh đã Accept và chạy thử | không làm được | ≤ 10 phút | bấm giờ, ba ca, agent là Claude Code |
| SM-T4 | Tỉ lệ ca mới (ghi, Claude viết hay agent sinh) qua ngay ở lần thử đầu | chưa đo | ≥ 70 % trên 10 ca đầu | đếm nhãn *not passing yet* trong lịch sử ca |
| SM-T4b | Như SM-T4, riêng ca agent sinh: có chụp trang so với không chụp | chưa đo | có chụp ≥ 80 %, và cao hơn không chụp ít nhất 20 điểm | cùng 10 mô tả ca, chạy hai lượt agent, đếm lần thử đầu |
| SM-T6b | Email, số điện thoại, token lọt vào tệp `pages/` hay lời nhắc | — | 0 | quét bằng cùng bộ lọc trên trang giả có dữ liệu cài sẵn (AC-243) |
| SM-T5 | Ca hỏng có đủ ảnh, video, trace | — | 100 % | test AC-228 |
| SM-T6 | Mật khẩu hay token lọt vào tệp bằng chứng | — | 0 | quét mọi tệp bằng chứng của bộ e2e (AC-230) |
| SM-TC1 (đối trọng) | Người dùng không bật Tests: khác biệt giao diện so với 1.21 | 0 | 0 | so DOM ở e2e |

## 8. Quyết định kỹ thuật đề xuất
- **Bộ chạy:**
  - E2E dùng `@playwright/test` cài trong thư mục e2e (phiên bản ghim trong `package.json` của khung mẫu), không dùng bản nhúng trong app. Lý do: người dùng chạy tay `npx playwright test` trong thư mục đó cũng ra cùng kết quả.
  - Jig đọc kết quả bằng reporter JSON (`--reporter=json,html`), và đọc tiến độ trực tiếp bằng một reporter nhỏ của Jig in mỗi sự kiện một dòng JSON ra stdout.
- **Cầu:** module mới `cau/tests.py`, dùng `runner.run` cho tiến trình con. Tiến độ đi qua kênh đẩy trạng thái bằng EventSource đã có của cầu (`/ssh/su-kien`, FR-75), thêm một luồng `/tests/su-kien`.
  - Tiến trình con chạy với `owner.child_env` cộng các biến `JIG_BASE_URL`, `JIG_USER_*`, `JIG_PASS_*`.
  - Tiến trình con không có token GitLab, Jenkins, AWS.
- **Chặn ghi ở env cao:** một fixture `jig-guard` trong khung chuẩn (FR-147) đặt `page.route('**/*')`. Ngoài ra, Jig chạy test qua một proxy cục bộ ở cầu, chặn request ghi theo luật của FR-150.
  - Hai lớp này để ca viết tay bỏ fixture cũng không lọt.
  - Proxy chỉ chuyển tiếp tới đúng host của env (cùng luật «URL luôn là địa chỉ gốc của env» của `goi_api`).
- **Bằng chứng:** `~/Library/Application Support/Jig/devops/test-runs/<project>/<id>/`, quyền 700, nằm ngoài thư mục e2e để *Export* không mang theo. Lọc secret trước khi ghi (FR-151).
- **Khung mẫu:** `bo-e2e/` trong repo Jig, `build-app.sh` chép vào gói như `bo-skill/`; `tests/goi_du.py` đòi gói có đủ tệp khung. Mỗi tệp khung mang sha256 trong `bo-e2e/README.md` để FR-147 biết người dùng đã sửa hay chưa.
- **Chụp trang:** chạy bằng Playwright của thư mục e2e (`ariaSnapshot` có từ Playwright 1.49), qua cùng proxy và fixture đăng nhập với khi chạy ca. Thanh nổi chèn bằng `addInitScript` trong shadow DOM đóng; nút gọi về Jig qua `exposeBinding`, không qua mạng. Bộ lọc dùng chung với bộ lọc secret của FR-151, thêm mẫu email, số điện thoại Việt Nam, id dài.
- **Hộp nhận:** đọc tệp khi kích thước đứng yên 1 giây (agent ghi dở thì chưa đọc). Zip giải nén vào thư mục cách ly, bỏ đường có `..` hay đường tuyệt đối, tối đa 200 tệp, 20 MB.
- **Unit:**
  - clone nông (`--depth 1`) đúng commit vào `$TMPDIR/jig-unit-<id>`;
  - HOME riêng, không có `~/.ssh`, không có Keychain;
  - `go test -json` đọc thẳng, Node đọc JUnit qua `jest-junit` hay `vitest --reporter=junit` khi repo có.

  Không sửa tệp nào của repo.
- **Claude Code:** chỉ mở CLI có sẵn trên Mac bằng lệnh cố định (`CLAUDE_COMMAND`). Lời nhắc ghi vào tệp tạm trong thư mục e2e rồi truyền đường dẫn, không ghép chuỗi vào lệnh (AC-119).
- **SM-WC1:** mọi phần tử mới của Setup, Waiting on me chỉ tạo bằng JS khi Tests bật.

## 9. Cố ý không làm
- **Chạy trên Jenkins, CI:** Phương chọn chạy trên Mac. Thư mục e2e chạy được bằng `npx playwright test` nên về sau đưa vào CI được, nhưng Jig không dựng job.
- **k6, test hiệu năng:** đã có `pt-script` và quy trình PERF-CFM riêng. Không đưa vào Tests.
- **Repo GitLab cho test, MR, đồng bộ giữa các máy:** Phương chốt 27/11 để test trong thư mục dữ liệu Jig trên Mac. Chia cho người khác bằng *Export*, *Import* (FR-154). Đẩy lên repo để sau, khi có người thứ hai cần dùng chung.
- **Chạy test khi Jig đóng, chạy theo lịch:** Jig không có máy chủ.
- **Ghi thao tác cho app mobile:** để sau. Có `shield-mobile` cho thử tay.
- **Tự cào cả site để chụp trang:** chỉ chụp đường người dùng nêu, hay trang người dùng bấm chụp (tối đa 10 mỗi lượt).
- **Trình sửa test kéo thả, không code:** ca là mã Playwright TypeScript, sửa bằng trình sửa tệp hay Claude Code.
- **Chạy ca E2E ở PROD.**
- **Chia sẻ kết quả lượt chạy cho người khác qua Jig:** chỉ *Copy summary* và báo cáo HTML mở cục bộ.
- **Jig tự gọi agent ngoài** (ChatGPT, API Claude) để sinh ca: Jig chỉ chép lời nhắc và nhận tệp (FR-158), hay mở Claude Code có sẵn trên Mac (FR-153b).

## 10. Câu cần Phương chốt
Đã chốt 27/11: chỗ để test (thư mục dữ liệu Jig trên Mac, §1 mục 4) và nhập kịch bản agent sinh (FR-158). Hai câu cũ «repo riêng hay thư mục trong repo app» và «MR khi ca chưa xanh» không còn.

1. **Ca ghi dữ liệu:** chạy ở SIT, PT, và UAT có xác nhận (đề xuất)? Hay chỉ SIT? PREPROD, PROD chỉ ca đọc.
2. **Tài khoản test:** mỗi env một bộ tài khoản riêng cho test (*buyer*, *ops*…), seed bằng `scripts/seed-admin-ops.py`, mật khẩu trong Keychain (đề xuất)? Hay dùng chung tài khoản đang có trong Công cụ API (`kc.user`)?
3. **Unit test cài gói:** mặc định `--ignore-scripts` (an toàn, nhưng vài repo cần `postinstall` thì hỏng), có nút *Allow install scripts for this repo* (đề xuất)? Hay luôn chạy script?
4. **Smoke sau deploy:** mặc định chỉ gợi ý một bấm, tự chạy khi bật cho từng env (đề xuất)? Hay tự chạy luôn?
5. **Viết test bằng Claude:** mở Claude Code CLI có sẵn trên Mac người dùng (đề xuất, không cần khoá API trong Jig)? Hay Jig tự gọi API Claude, khi đó cần khoá API và chỗ cất?
6. **Persona:** coi Phương là người dùng đầu của Tests và mở lại P-QA (đề xuất, ghi `[ASSUMPTION]` tới khi có một QA thật dùng)? Hay chỉ P-OPS, P-DEV?
7. **Gói ngoài trong ca agent sinh** (ví dụ `@faker-js/faker`, `dayjs`): chặn, chỉ dùng gói của khung (đề xuất, khung có sẵn hàm sinh dữ liệu `jig-test-…`)? Hay cho *Add package* vào `package.json` của thư mục e2e?
8. **Ảnh chụp màn hình cho agent:** mặc định không gửi, chỉ gửi cây phần tử (đề xuất: ảnh có thể lộ tên, ảnh đại diện, dữ liệu thật mà bộ lọc không che được)? Hay cho tick *Include screenshots* từng trang, sau bước xem trước?
9. **Thứ tự đợt** (đề xuất):
   - **1.22:**
     - FR-147, FR-148;
     - FR-149, FR-150, FR-151;
     - FR-152, phần chạy tay;
     - FR-153a và FR-153c, FR-154;
     - FR-155, FR-157, FR-158 (gồm chụp trang, FR-158c).

     Có test để chạy ngay: ghi thao tác, nhập ca agent sinh, smoke API.
   - **1.23:** FR-153b (Claude trong Jig), FR-152 phần sau deploy, *new failure*, *still failing*.
   - **1.24:** FR-156 (unit, integration).

## 11. Rủi ro
| Rủi ro | Hệ quả | Giảm bằng |
|---|---|---|
| Ca E2E chập chờn vì SIT chậm, dữ liệu đổi | mất tin vào kết quả | thử lại 1 lần, nhãn *flaky*, *still failing*; khung chuẩn dùng locator theo vai và nhãn, không theo CSS |
| Ca ghi làm bẩn dữ liệu UAT | ảnh hưởng người khác đang thử | luật env (FR-150), tag `@write`, xác nhận ở UAT; khung chuẩn có fixture dọn dữ liệu theo tiền tố `jig-test-` |
| Trace, video lộ mật khẩu hay dữ liệu cá nhân | rò rỉ | `mask` ô mật khẩu, lọc secret, quyền 700, không gửi đi đâu; AC-230 soi từng tệp |
| Tải trình duyệt 400 MB ở máy mạng yếu | ngày đầu chậm | cài khi bấm, dùng lại cache `ms-playwright`; Setup nói trước dung lượng |
| `npm` chạy script của repo lạ | chạy mã không mong muốn trên Mac | `--ignore-scripts` mặc định, HOME riêng, không token trong tiến trình con |
| Agent hay Claude Code viết test gọi đúng chỗ nhưng kiểm sai | test xanh mà không kiểm gì | màn Review cảnh báo ca không có `expect`; lần thử bắt buộc; người dùng đọc diff trước khi Accept; lời nhắc yêu cầu mỗi ca có ít nhất một `expect` trên kết quả nghiệp vụ |
| Kịch bản agent sinh là mã lạ chạy trên Mac | đọc tệp, gửi dữ liệu ra ngoài | không chạy trước *Accept*; `--list` cách ly không mạng; lúc chạy, tiến trình con có HOME riêng, không token, proxy chỉ cho host của env |
| Trang chụp lộ dữ liệu người dùng thật ở SIT, UAT | tên, email đi vào lời nhắc gửi cho agent ngoài | lọc theo mẫu, rút gọn danh sách, xem trước bắt buộc, không gửi ảnh mặc định; ưu tiên chụp bằng tài khoản test có dữ liệu `jig-test-` |
| Test chỉ nằm trên một máy | mất máy hay cài lại là mất test | *Export* định kỳ (Tests nhắc khi 14 ngày chưa Export và có ca mới); thư mục nằm trong Time Machine |
