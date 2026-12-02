# Hợp đồng giữa các phần: Workspace 1.18 và 1.19

Để nhiều người làm cùng lúc, mỗi phần chỉ sửa tệp của mình và nói chuyện qua các tên ở đây. Thiếu tên thì báo, không tự đặt tên mới ở tệp của phần khác. Phương duyệt prototype 25/11 («oke chia sub-agent rồi làm đồng thời đi»).

## 1. Ai giữ tệp nào
| Phần | Nhánh | Việc | Tệp được sửa | Test mới |
|---|---|---|---|---|
| A | `jig-ws-a` | W18-6, nửa Khung của W18-8 | `shell.html`, `app/phim.js` nếu cần | `tests/ws_khung.test.cjs` |
| B | `jig-ws-b` | W18-5, nửa trang của W18-8, Waiting ở trang | `cau/trang/*`, `trang_api.html`, `ui/trang.css` | `tests/ws_trang.test.cjs` |
| C | `jig-ws-c` | W18-7 | `cai_dat.html` | `tests/ws_setup.test.cjs` |
| D | `jig-ws-d` | W19-1, W19-2, phần cầu của W19-3, W19-4, W19-5, W19-7 | `du_an.py`, `cau/*.py` (không `cau/ssh/`), tiến trình con `*.py` ở gốc khi cần, `Makefile` | `tests/pham_vi.py`; bảng ở `pham-vi.md` |

Test cũ bị đổi hành vi có chủ ý thì phần gây ra sửa, nói lý do trong message. `ui/token.css`, `ui/thanh-phan.css`, `so-viec.md`, `prd.md`, `hop-dong.md`, `VERSION`, `.shield/units.toml`: không phần nào sửa. Class `.j-ws[data-mau=1..7]` (ô màu 28×28) đã có sẵn; ô *All projects* là `.j-ws` không có `data-mau`, chữ «∗».

## 2. Cầu, đã có
- `GET /workspace` và `ws` trong `GET /cai-dat/trang-thai`: `{ds:[W], dang:W, toi_da, ten_dai, so_mau, hong}`, `W = {ma, ten, mau, du_an:[mã], cong_cu:[mã]}`. *All projects*: `ma:""`, `mau:0`. `du_an` rỗng là *No projects*.
- `POST /workspace/luu` `{ma?, ten, mau, du_an, cong_cu}`, `/workspace/xoa` `{ma}`, `/workspace/doi` `{ma, du_an?}`: thành công trả `{ok, ...như GET}` (`luu` thêm `ma`, `doi` thêm `doi_du_an`), không thì `{loi}`.
- `POST /du-an/them` có `chon:false` (từ form workspace): trả `{ok, ma}`. Không có `chon:false`: trả `{ok}` và `workspace:<tên>` khi Project vào luôn workspace đang dùng.
- `POST /du-an/doi`: Project ngoài workspace bị từ chối.
- `GET` Waiting: thêm `ws:{ma,ten}`, `ngoai:{ds, dem, loi:[tên Project], dang_doc:[tên Project]}`.

## 3. Trang và Khung (A và B, C gọi nhau)
- **Workspace đang dùng của cửa sổ**: Khung ghi `sessionStorage['jig-ws-dang'] = JSON(W)` ngay khi đọc được `/workspace` và sau mỗi lần đổi, trước khi nạp lại trang. Trang đọc khoá này lúc nạp; thiếu hay hỏng thì coi là *All projects*, rồi sửa theo `trang-thai.ws.dang` khi có. (Dùng `sessionStorage` để 1.20 mỗi cửa sổ một workspace.)
- **Nhớ theo workspace** (FR-132): `localStorage['jig-ws-<mã>']`, mã rỗng ghi là `all`: `{cong_cu, du_an, env, man:{<công cụ>:<mục>}}`. Người ghi đọc lại rồi chỉ sửa trường của mình: Khung ghi `cong_cu`; trang ghi `du_an` (sau khi đổi thành công), `env`, `man`.
- **All projects không đổi hành vi (SM-WC1)**: khi chưa có workspace nào, env vẫn ở `jig-env`, mục vẫn ở `sessionStorage[document.title]`, Công cụ mở lại như 1.17, DOM như 1.17. Trong workspace có mã thì env đọc, ghi ở `jig-ws-<mã>` thay `jig-env`. Trang và Khung đều lấy env qua quy tắc này.
- **Không tự vào PROD**: Khung xoá `env` nếu là `prod` trong nhớ của workspace sắp vào, ở hai lúc: mở app (cửa sổ chưa có `jig-ws-dang`) khi workspace đang dùng có mã, và mọi lần đổi workspace (vào All thì xoá `jig-env` nếu là prod). Không có env đã nhớ thì trang lấy env đầu tiên (thấp nhất).
- `top.jigDoiWs(ma, {du_an, muc})` (A làm) → Promise `true|false`: hỏi `hoiBoDo` (gom như `viecDo` ở `chung.js`), gọi `/workspace/doi` với `du_an` hay Project đã nhớ, lỗi thì báo và giữ nguyên, được thì ghi nhớ, nạp lại sáu trang (ct, jk, gt, ar, sm, ap), vẽ lại thanh bên, về Công cụ đã nhớ hay Công cụ đầu tiên còn hiện. `muc`: mục Waiting cần mở sau khi đổi; ghi `sessionStorage['jig-mo-muc']` đúng khuôn `ctMo` ở `cho.js`.
- `top.jigWsLai()` (A làm): đọc lại `/workspace`, ghi `jig-ws-dang`, vẽ lại ô, menu, thanh bên. C gọi sau khi tạo, sửa, xoá, thêm Project; nếu Project đang dùng bị đổi thì C nạp lại các trang như chỗ đổi Project hiện có.
- `window.moWorkspaces(kieu)` ở trang Setup (C làm): `kieu` là `'moi'` (mở form mới) hay rỗng (cuộn tới mục Workspaces). A gọi qua `#cd-khung iframe` sau `denCongCu('cai-dat')`; trang chưa nạp xong thì A chờ `load`.
- `top.jigWs()` (A làm): trả W đang dùng.
- Công cụ hiện trên thanh bên = của workspace **giao** với vai (`window.VAI.an`). Setup và Find luôn có. Vai không đổi nghĩa.
- Số việc chờ: A lấy số từng workspace từ dữ liệu Waiting (trong + `ngoai.ds`, theo `du_an`); Project đọc lỗi hay đang đọc thì workspace chứa nó hiện «?», không hiện số.

## 4. Phạm vi Project ở cầu (D)
- `du_an.scope(ma)` (context manager, `contextvars`). Header `X-Jig-Project: <mã>`. Đường ghi thiếu hay sai mã: 400, `{loi}`; Project ngoài workspace đang dùng của yêu cầu: 403. Đường đọc thiếu header: theo Project đang dùng (như nay).
- Danh sách đường ghi gắn Project là một bảng trong mã, có test kiểm mọi đường `POST` đều được xếp loại: gắn Project, hay của cả Mac.
- Phần trang gửi header (W19-3 phần trang) làm ở đợt sau, nên D để việc **bắt buộc** header sau một hằng `config.REQUIRE_PROJECT_HEADER = False`, test chạy cả hai giá trị. Đợt sau bật lên.
- D viết sẵn các câu báo cho người dùng bằng tiếng Anh, nêu tên Project.

## 5. Chữ trên giao diện
Tiếng Anh, theo đúng câu ở `prototype.html` và `prd.md`. Mã màu chỉ ở `ui/token.css`.

## 6. Chốt thêm khi gộp đợt 1 (25/11)
- `localStorage['jig-ws-cuoi']`: W của lần dùng trước, Khung ghi; lúc mở app Khung chép sang `jig-ws-dang` trước khi các khung nạp. `jig-ws-dang`, `jig-ws-cuoi` chỉ có khi đã có workspace.
- `jigDoiWs` nạp lại cả Setup; `top.jigDocTT`, `top.jigMoWs`, `top.dongNav`, `window.WS` là của Khung.
- *New workspace…* trong Bảng lệnh luôn có: lối tạo workspace đầu tiên.
- `ngoai.ma_loi`, `ngoai.ma_doc` của Waiting: mã Project, cạnh hai trường tên.
- Đổi Project ở Setup nạp lại cả sáu trang ở mọi trường hợp (1.17 chỉ nạp Jenkins, Secrets: lỗi).

# Đợt 2: phần trang của 1.19 và cả 1.20

## 7. Ai giữ tệp nào
| Phần | Nhánh | Việc | Tệp được sửa | Test mới |
|---|---|---|---|---|
| A2 | `jig-ws-a` | W19-5, W19-6 phần Khung; W20-6 phần Khung | `shell.html` | `tests/ws_cua_so.test.cjs` |
| B2 | `jig-ws-b` | W19-3, W19-6 phần trang; W20-1; W20-5 ở Trigger, Secrets, API | `cau/trang/chung.js`, `cong_cu.js`, `cho.*`, `jenkins.*`, `secret.*`, `trang_api.html` | `tests/gop_jenkins.test.cjs` |
| C2 | `jig-ws-c` | W20-2, W20-3, W20-4 ở Git, Argo; W20-5 ở Tags; header ở Setup | `cau/trang/git.*`, `cau/trang/argo.*`, `cai_dat.html` | `tests/gop_git_argo.test.cjs` |
| D2 | `jig-ws-d` | phần cầu của mục 8 và 9; `REQUIRE_PROJECT_HEADER = True` | `du_an.py`, `cau/*.py`, `Makefile` | `tests/gop.py` |
| E | `jig-ws-e` | W20-6 phần app | `app/main.swift`, `app/phim.js`, tệp dựng app nếu cần | như các test Swift đang có |

## 8. Một yêu cầu thuộc Project nào, workspace nào
- **Trang biết Project của mình lúc nạp**: khung nạp bằng `/<trang>?du_an=<mã>&ws=<mã ws>`; cầu chạy yêu cầu `GET` trang trong phạm vi đó (thiếu thì Project, workspace đang dùng) và chèn `window.JIG_DU_AN`, `window.JIG_WS` (mã, chuỗi JSON an toàn trong `<script>`) trước `__CHUNG__`. Mã lạ: trang báo lỗi, không rơi về Project khác.
- **Gửi đi**: `chung.js` bọc `fetch` một chỗ (chỉ đường tương đối, cùng origin): thêm `X-Jig-Project` và `X-Jig-Workspace`; nơi gọi tự đặt `X-Jig-Project` thì giữ nguyên (đọc gộp, ghi một dòng). Khung bọc tương tự với Project của cửa sổ. Setup theo Project của cửa sổ.
- `X-Jig-Workspace` (hay `?ws=`): `workspaces.active()` của yêu cầu theo mã này; thiếu thì theo `workspace.json`. Mã lạ ở đường ghi: từ chối; ở đường đọc: *All projects*.
- **Project, workspace của cửa sổ**: `sessionStorage['jig-du-an']`, `['jig-ws-dang']`. Cửa sổ chính đổi thì vẫn gọi `POST /du-an/doi`, `/workspace/doi` (ghi mặc định của app). Cửa sổ phụ (`?cua=phu&ws=<mã>` ở URL) không gọi hai đường đó: chỉ đổi `sessionStorage` và nạp lại khung của mình.
- **Đổi Project, workspace (W19-6)**: chỉ nạp lại các khung của cửa sổ đó mà Project hay workspace thật sự đổi với chúng; kế hoạch của Project kia không mất ở cầu. Việc gõ dở trên trang sắp nạp lại thì vẫn hỏi.
- `dang_chay: [{du_an, ten, viec}]` ở `GET /workspace`, `/cai-dat/trang-thai`: Khung vẽ dấu *running* ở ô workspace và từng mục menu; hết việc thì tắt. Job xong vẫn báo Mac kèm tên Project.

## 9. Đọc gộp và ghi tách (1.20)
- **Gộp ở trang**: workspace nhiều Project (hay *All projects* có từ hai Project, khi đã có workspace) thì trang gọi từng đường đọc cũ một lần cho mỗi Project với `X-Jig-Project` riêng, song song tối đa 4, rồi ghép. Một Project lỗi thì chỉ phần nó báo lỗi kèm tên; tổng là «?». Đáp của lượt cũ bị bỏ. Mỗi dòng mang `du_an` và tên Project; khoá dòng là `du_an` cộng khoá cũ vì tên repo có thể trùng.
- `du_an_ds` ở `trang-thai` thêm `envs`. Env của màn gộp là hợp theo `KNOWN_ENVS`; Project không có env đó thì không gọi, phần của nó ghi là không có env này.
- **Ghi**: `X-Jig-Project` lấy từ dòng, không từ Project của trang. Tick hai Project thì nút khoá, *Pick items from one project*. Hộp xác nhận ghi tên Project ở dòng đầu, kể cả khi workspace có một Project.
- **Không gộp**: Trigger, Tags, Secrets (bốn mục), API: thanh chọn Project ở đầu màn. Chưa có workspace nào: mọi màn y như 1.17, không gộp (SM-WC1).
- Hàng tab Project không còn ở màn gộp; Connections và Activity như màn một Project.

## 10. Cửa sổ riêng (W20-6)
- Khung gửi `webkit.messageHandlers.cuaSoWs.postMessage({ma, ten})`; app kiểm origin như `jigCuaSo`, `ma` khớp `^[0-9a-f]{8}$` hoặc rỗng, `ten` cắt 40 ký tự và bỏ ký tự điều khiển; mở cửa sổ nạp `GOC/?cua=phu&ws=<ma>`, tên cửa sổ `Jig · <ten>`. Tối đa 4 cửa sổ phụ; quá thì app gọi `window.baoNho('Jig keeps up to 4 workspace windows. Close one first.')` ở cửa sổ gọi. Cửa sổ của workspace đã mở thì đưa ra trước.
- Đóng cửa sổ phụ: hỏi nếu `jigDangDo` của khung nào có việc dở (Khung đưa hàm `window.jigCuaSoDo()` trả chuỗi, rỗng là không). ⌘W đóng cửa sổ phụ như macOS. Thoát app rồi mở lại: chỉ cửa sổ chính. ⌘R tải lại cửa sổ đang ở trước.
- SSH chỉ ở cửa sổ chính: cửa sổ phụ không nạp `/ssh`; bấm SSH hay lệnh SSH thì gửi `cuaSoWs.postMessage({chinh: '<công cụ>'})`, app đưa cửa sổ chính ra trước và chạy `window.denTu('<công cụ>')` (A2 làm) ở đó.
- Số Dock chỉ nhận từ cửa sổ chính. Báo Mac nhận từ mọi cửa sổ; bấm vào báo thì về cửa sổ đã gửi, cửa sổ đó đóng rồi thì về cửa sổ chính. Argo đăng nhập, Touch ID, tải tệp, đặt lại mã chạy được từ cửa sổ phụ và trả kết quả đúng cửa sổ gọi.
- Viền PROD theo từng cửa sổ (đã vẽ bằng CSS trong trang); cỡ chữ và Appearance đổi ở một cửa sổ thì các cửa sổ kia theo.

## 11. Điểm nối thêm của đợt 2 (A2 đề nghị, nhận 25/11)
- *All projects* là mã **rỗng nhưng có mặt** (`?ws=`, `X-Jig-Workspace:` rỗng), khác với thiếu. Cầu đọc bằng `keep_blank_values=True`.
- Cửa sổ chính gọi `/workspace/doi`, và lần đọc `/workspace`, `/cai-dat/trang-thai` đầu tiên lúc mở app, không kèm hai header. Sau đó mọi yêu cầu đều kèm.
- `top.jigDoiDa(ma)` → Promise `true|false`: hỏi việc dở, POST (cửa sổ chính) hay chỉ `sessionStorage` (cửa sổ phụ), nhớ `du_an`, bỏ env PROD, nạp lại khung. Trang chỉ gọi và chờ; không có Khung thì như cũ.
- `top.jigNapLai([mã khung])` nạp lại khung với địa chỉ mới (thiếu tham số là sáu khung); không ai gọi `location.reload()` khung khác. `top.jigDuAn()`: Project của cửa sổ. `top.jigCuaPhu`: true ở cửa sổ phụ.
- `top.jigDoiDa(ma, {bao})`: đổi không được thì gọi `bao(câu)` thay cho báo nhỏ của Khung; trang vẽ dải `#du-an-loi`, còn tới lần thử sau, như 1.17 (SM-WC1). Không truyền `bao` thì Khung báo nhỏ.
- Máy chưa có workspace thì cầu **không chèn** `JIG_WS` (trang không gửi `X-Jig-Workspace`); địa chỉ nêu `?ws=` thì vẫn chèn.
- Lớp `fetch` chung của `chung.js` không thêm header nào ở `/cai-dat`; Setup tự gửi (`wsDau`). Đường ghi của Setup lúc Khung chưa biết Project thì mang Project Setup đang hiện.
- *Refresh* lỗi thì cầu bỏ bản đệm của Project đó: hàng cũ không được hiện như đang đúng, tổng là «?».
- Setup lấy Project, workspace lúc gọi (`top.jigDuAn()`, `top.jigWs().ma`), không lấy `JIG_DU_AN`, `JIG_WS` chèn lúc nạp. Ở cửa sổ phụ, thêm Project gửi `chon:false` rồi `top.jigDoiDa(ma)`.
- `window.jigBuildDo = () => [url]` ở Jenkins: build đang theo mà chưa xong; Khung theo tiếp khi đổi Project và báo Mac.
- **PROD theo cửa sổ**: đã có workspace thì PROD chỉ ở `sessionStorage['jig-env-prod'] = JSON({ma, env})` (`ma` là mã workspace, rỗng là All); chọn env khác thì xoá; `localStorage` không giữ PROD. Khung đọc khoá này trước, xoá khi đổi workspace hay Project. Chưa có workspace: như 1.17. `jig-env-prod` chỉ còn khi tải lại cùng cửa sổ; mở app lại là cửa sổ mới nên không có.
- Cửa sổ phụ: `document.title = 'Jig · <tên>'`, URL giữ `?cua=phu&ws=<mã>` đúng workspace đang dùng; app lấy tên theo `web.title`, so mã theo `web.url`.
