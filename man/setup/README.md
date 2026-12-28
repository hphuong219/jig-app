# Màn Setup (`man/setup/`)

Setup Midnight (FR-209 đến FR-213): page-head `Setup` cùng `x/y ready` và `Check everything`, bảy tab dọc General · Workspaces · Connections · Security ·
Appearance · Tools · Sharing (hash `#setup/<tab>`, nhớ tab, ↑ ↓ Home End), thanh lưu theo tab (Save, Revert, `EDITED`, chấm vàng). Khung render là
`prototype/screens/setup.js` (sha `2fcb2d2415366c25`): cùng lớp `.st-*`, `data-*`, nhãn; dữ liệu từ cầu, không MOCK (L3).

- **Trang** (`trang/`): `setup.html` (khuôn Midnight của `ui/README.md` + ba lối vào của shell: `moO` (id cũ `c-*`, `prod-<nguon>` của `jigMoSetup`), `moWorkspaces`, `moDau`; `jigVePhien` bỏ ở AC-365),
  `setup.js` (ES module, chỉ thêm `JIG.setup`), `setup.css` (chép `prototype/screens/setup.css`, tiền tố `.st-`, trong `@layer man`). Icon chỉ `JIG.icon`, `JIG.brand`.
- **Cầu** (`cau/`): `__init__.py` khai `ROUTES`, `SCOPE`, `NEW`, `PREFIX` = `/setup`, `/cai-dat`, `STARTUP`; `setup.py` (đường 1.22); `midnight.py` (trang Midnight).
- **Nguồn**: `nguon/argo` (Sign in to Argo bằng trình duyệt, M-ST4); `nguon/aws/env_profile.py` (tệp mới: profile AWS theo env của workspace, Setup ghi, Secrets đọc `profile_for(workspace, env)`).
- **Test** (`make test-man MAN=setup`): `tests/cai_dat.py`, `man/setup/tests/setup_cau.py` (cầu, AC-302 đến AC-306), `setup_midnight.test.cjs` (trang trên DOM giả),
  `setup_proto.test.cjs` (so với prototype trên DOM giả: P1, P2, icon, P4 không layout; lệch còn lại phải có mã §9). `tests/trang_thai.cjs`: trạng thái cho
  `make do-1-1 MAN=setup TRANG_THAI=<general|workspaces|connections|security|appearance|tools|sharing|dirty|test-ok|test-loi|not-set|token>`.
- **E2E** (WebKit thật trên Mac, `tests/e2e_thu.sh`): `e2e_kn_wk` (chỉ báo Connections ở topbar, Fix in Setup), `e2e_cum_wk` (bảng endpoint 2×2, token PROD tách),
  `e2e_gd_wk` (Appearance), `e2e_vai_wk` (Tools on the rail, người mới, chốt PROD thay vai, D-59), `e2e_setup_prod_wk` (hộp PROD access, đích `#setup/prod-<nguon>`, AC-365), `e2e_tb_wk` (Công cụ riêng, thứ tự rail).
- **Nợ ranh giới** (`tests/ranh_gioi_no.json`): 0 selector CSS, 3 tên toàn cục (ba lối vào shell gọi trên `contentWindow` ở `setup.html`). Chỉ được giảm.

## Dữ liệu và lưu

| Tab | Đọc | Ghi |
|---|---|---|
| General | `to_chuc.rows()` (địa chỉ, nguồn, biến môi trường khoá ô), `to_chuc.preprod_uses()`, `setup.json` (tên hiển thị, tên tổ chức) | Save: `to_chuc.save` (luật 1.22) + tên máy có chấm (M-ST2), `set_preprod_uses` |
| Workspaces | `workspaces.view()`, `du_an.all_items()`, profile AWS trên máy | `/workspace/luu`, `/workspace/xoa`, `/du-an/*` (1.22; thêm Project giữ Find AWS profiles…, Count keys qua `/du-an/sm`, D-42); Save: profile theo env của workspace qua `nguon/aws/env_profile` (`CAU_AWS_ENV_TEP`, mặc định `~/.config/fa-cau/aws-env.json`) |
| Connections | `cai_dat.status`, `connections.state`, `argo_token.status`; hộp «PROD access» đầu tab và thẻ PROD đọc `cau/prod_access` (C-PROD-1, `/setup/m` khoá `prod_access`, `GET /setup/prod` mỗi 2 s khi còn dòng đang kiểm, AC-365) | `/setup/ket-noi/{thu,token,quen}`: token vào Keychain, Forget xoá khỏi Keychain, token PROD mới thì nguồn đó kiểm lại; Test connection của thẻ PROD qua phép kiểm chủ nguồn đã đăng ký (`prod_access.one`), chưa đăng ký thì kiểm như cũ; Check của hộp: `POST /setup/prod/kiem`; Argo PROD bền trong Keychain `ARGO_PROD_TOKEN` (Q-M10, D-18); Sign in to Argo của phần PROD: `/setup/argo-prod/{dang-nhap,huy}` chạy `argo_sso.py` chế độ prod, token vào Keychain (D-43) |
| Security | mã (`config.CODE_FILE`, mtime là Last changed), `confirm.CODE_PLACES` (M-ST12), cờ về env thấp khi rảnh của `setup.json` (`ve_thap`, `idle_min`; `GET /setup/nghi`, AC-393; tệp phiên cũ chỉ đọc một lần để chuyển cờ; khối Production bỏ ở AC-365, phiên PROD gỡ ở AC-367) | Save: `setup.json` `remember` (0, 5, 15, 60 phút như prototype, FR-212; chưa chọn = 15 phút như prototype, không còn 4 giờ cố định của 1.22), `idle_min`, `ve_thap`; áp vào `codes.REMEMBER_SECONDS` lúc cầu mở và sau Save |
| Appearance | `jig-giao-dien` (localStorage của 1.22, shell, SSH, API, app Mac đọc); tên, câu, thứ tự theme từ `midnight.THEME_TEN`; mặc định của Lunar từ `JIG_THEME.tet` (ui/theme-dau.js) | áp ngay, không qua Save; thẻ Theme: ô chọn, khung xem trước, tuỳ chọn chỉ của theme đang dùng (D-L7, mục dưới); `motion` cho `body.st-calm` (FR-170); Reset chỉ Terminal (M-ST6), toast và cỡ terminal theo prototype (D-13); theme khác Midnight chọn được khi có `ui/theme/<id>.css` và lõi có `JIG.setTheme` (`ten_theme`, D-41) |
| Tools | `do_may` (7 công cụ) + git, kubectl, claude dò ở `midnight.py`; phiên bản hỏi nền một lần mỗi đường | `/setup/cong-cu/{quet,duong}`; Save: `setup.json` `rail_an`, báo shell `top.jigRailAn(an)` và `jig-m-rail-an`; kéo thả thứ tự rail (hay Option+↑/↓ trên công tắc, D-58) ghi `jig-giao-dien.thu_tu` (M-ST14) |
| Sharing | `export.export_view()` (`sot`: tệp ở nơi chia sẻ chưa khớp lựa chọn), mtime tệp xuất | Save: `export.setup_export`; `Turn off and remove the file` (1.22), `Remove the file` khi đã tắt mà tệp còn (AC-777) |

**Thẻ Theme (D-L7, PRD theme Lunar 2026-12-23).** `setup.js`: `THEME_ORDER`, `THEME_CARD` (thứ tự, tên dự phòng), `THEME_OPTS` (hàng tuỳ chọn theo theme), `PV_LOP` (lớp trang trí của khung
xem trước), `prevOff` (tuỳ chọn đang tắt → `data-off`, CSS ẩn đúng lớp). Thêm theme: tệp `ui/theme/<id>.css`, một dòng ở `THEME_TEN` của cầu và ở hai bảng đầu; có tuỳ chọn thì thêm `THEME_OPTS`,
có nét riêng thì thêm `PV_LOP`; bố cục không đổi. Khung xem trước (`.st-th-prev`) chỉ dùng biến `--*` của chính theme (`themePaint`), đứng yên khi Calm hay reduced-motion.
Đổi theme thì `themeMark` thay khối tuỳ chọn và khung, cùng theme thì sửa từng hàng tại chỗ. Khoá của theme khác giữ nguyên trong kho. Lunar ghi lồng `tet` (`tetSet`); Preview gọi `top.jigNghiThu`.
Lớp hàng không được trùng lớp mà `ui/theme/*.css` nhắm tới (`.st-mua`, `.st-set`, `.tet-*`; test AC-661 D-S17).

Tệp cài đặt riêng: `CAU_SETUP_TEP` (mặc định `~/.config/fa-cau/setup.json`, cạnh tệp mã).

## Đường

Đường 1.22 là khoá của bảng phạm vi; tên mới (cột 3) là bí danh trỏ về cùng hàm (`cau/routes.canonical`). Đường của trang Midnight khai thẳng dưới `/setup/`.

| Phương thức | Đường | Tên mới | Phạm vi |
|---|---|---|---|
| GET | `/cai-dat` | `/setup` | mac_page |
| GET | `/cai-dat/trang-thai` | `/setup/trang-thai` | mac_get |
| POST | `/cai-dat/ma/dat-lai`, `/cai-dat/ma`, `/cai-dat/token`, `/cai-dat/kiem`, `/cai-dat/argo`, `/cai-dat/cong-cu/do`, `/cai-dat/to-chuc`, `/cai-dat/to-chuc/kiem`, `/cai-dat/cong-cu`, `/cai-dat/xuat`, `/cai-dat/cai-aws`, `/cai-dat/aws/{dang-nhap,huy,ds,them}` | `/setup/…` | mac_post |
| GET | `/setup/m` | | mac_get |
| POST | `/setup/luu`, `/setup/ep/thu`, `/setup/ket-noi/{thu,token,quen}`, `/setup/kiem-het`, `/setup/cong-cu/{quet,duong}`, `/setup/chia-se/tat`, `/setup/argo/{dang-nhap,huy}`, `/setup/argo-prod/{dang-nhap,huy}` | | mac_post |
