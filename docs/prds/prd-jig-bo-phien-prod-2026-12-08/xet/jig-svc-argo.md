# XÉT PRD bỏ phiên PROD — màn Argo (jig-svc-argo, 2026-12-08)

Đọc trên nhánh `docs/bo-phien-prod-2026-12-08` (d80cf54). Chỉ đọc mã, không sửa.

## 0. Câu quan trọng nhất: token Argo PROD nằm ở đâu khi bỏ phiên

**Đã có sẵn, bền trong Keychain. Trí nhớ «token Argo PROD chỉ có trong phiên» đã cũ** (đúng trước D-18/Q-M10, không còn đúng từ FR-211/AC-304).
- `keychain.py:27` có `ARGO_PROD_TOKEN` trong `NAMES`, `:29` `NO_EXPORT` (không xuất ra biến môi trường chung).
- Ghi vào Keychain: Setup › Connections, `man/setup/cau/midnight.py:301-317` (`_keep_argo_prod`: dán token hoặc Sign in to Argo PROD bằng `argo_sso.py` chế độ prod, `:323-330`; chỉ lưu sau khi Argo PROD trả `userinfo.loggedIn`).
- Đọc: `argo_token.py:40-47` `read_token("prod")` lấy biến `ARGO_PROD_TOKEN` (phiên) trước, **rồi Keychain**. Tiến trình con `argo_token.py` tự đọc Keychain, cầu không cầm token.
- Bằng chứng đã chạy: `man/argo/tests/argo_cau_midnight.py:480` (D-18) đọc được cụm PROD bằng token Keychain mà không có phiên.
- Phiên chỉ còn ba chỗ trong phần của Argo: `man/argo/cau/argo.py:63-68` (`child_env` thêm `prod_session.argo_env()`), `nguon/argo/cum.py:14`, `:33-37` (chip token ưu tiên token phiên). Các lệnh chặn ghi nằm ở `gate_cluster`, xem AC-378.
- Sau khi bỏ phiên chỉ còn một nguồn là Keychain `ARGO_PROD_TOKEN`. Không cần nơi lưu mới, không cần đổi stack.
- **Hệ quả cần nói rõ:** token là `id_token` của Azure (`argo_sso.py:74`, PKCE), thường sống khoảng 1 giờ. Sau khi bỏ phiên, «hết hạn» là ca thường gặp nhất (`het_phien`). Vì vậy dòng Argo PROD trong hộp PROD access **phải có nút sửa tại chỗ**. Nút này đã có: `man/setup/trang/setup.js:393` `data-argo-sso-prod` (Sign in to Argo) và ô dán token. Setup chỉ cần chuyển hai thứ đó vào hộp mới. `argo_login.cjs` chỉ cho nonprod, không liên quan.
- Ở `argo_sso.py` chỉ cần sửa lời chú thích (`:31`, `:86-92`: «token PROD chỉ sống trong phiên»). Chế độ prod vẫn in token ra ống như cũ, để Setup đọc rồi lưu.

## 1. Đọc quyền theo app: API nào, có tác dụng phụ không

- Dùng `GET /api/v1/account/can-i/{resource}/{action}/{subresource}` với `resource=applications`, `subresource=<argo-project>/<app>`. Đường này đã dùng sẵn cho delete ở `argo_token.py:521-531` (`can_delete`, FR-166).
  - Trả `{"value":"yes"|"no"}`.
  - Chỉ chạy RBAC enforce ở argocd-server: không ghi, không đổi trạng thái app, không tạo event k8s. **Không có tác dụng phụ** (cùng lắm vào log truy cập của argocd-server).
- Ba hành động của Jig ánh xạ vào quyền như sau:
  - `sync` → `can-i/applications/sync/<proj>/<app>`.
  - **Restart pods của Jig không phải resource action `restart` của Argo.** Restart xoá ReplicaSet (`argo_token.py:641-648`, FR-195 Q-G1), Reload xoá Secret + Pod, Delete pod/Secret là `DELETE …/resource` (`:649-653`). Cả bốn nút đều cần quyền **delete** trên resource con, không cần `action/…`. Nếu hỏi `can-i action/restart` thì sẽ đọc sai quyền. **Đề nghị sửa D-78 và AC-377: «sync, delete» (Restart, Reload, Delete pod, Delete Secret cùng dùng quyền delete)**, bỏ «action (restart)», trừ khi Authority muốn đổi Restart sang resource action (ngoài phạm vi).
  - `delete` → `can-i/applications/delete/<proj>/<app>` (đã có).
- **Rủi ro còn lại, cần kiểm trên Argo PROD thật:**
  - Argo CD 3.x (chú thích ở `argo_token.py:224` nói cụm là 3.4) mặc định `server.rbac.disableApplicationFineGrainedRBACInheritance=true`. Khi đó quyền `delete` trên app không tự kéo theo quyền xoá resource con (`delete/<group>/<kind>/<ns>/<name>`).
  - `can-i` chỉ nhận action là một đoạn đường dẫn, nên không hỏi chắc được quyền fine-grained.
  - Vì vậy «nút bật = bấm là chạy» ở Delete/Restart **chỉ đúng tới mức RBAC thô**. Lần ghi vẫn có thể bị 403. Khi đó ghi Activity kèm danh tính (AC-368) và trả lý do «quyen». Đề nghị lead ghi điều này vào §5 hoặc thành Q-3.
- Cần thêm `spec.project` vào dòng app: `one_app` (`argo_token.py:97-108`) hiện không trả project. `why_view` và `delete_job` đọc riêng từng app (`read_app`) để lấy project. Chỗ này cần sửa trong phần của Argo.

## 2. Chi phí

- Mỗi app có **2 GET can-i** (sync, delete), không phải 3, và không cần đọc thêm app vì `items` của `GET /applications` đã có `spec.project`.
- Chạy trong cùng tiến trình con của `app_table` (`argo_token.py:218-255`), chung pool `TREE_PAR=6` (`:181`) với resource-tree. Mỗi can-i là RBAC trong bộ nhớ ở argocd-server, khoảng 20–80 ms qua VPN.
- Ước lượng:
  - Màn PROD một Project 15–30 app: 30–60 GET, 6 song song, thêm khoảng 0,3–0,8 s mỗi lần làm đầy đệm.
  - Lô trần 5 app: 10 GET.
- Đề xuất **route đọc riêng `GET /argo/quyen?env=`**, để bảng hiện ngay với nút «Checking access…» và quyền tới sau.
  - Không làm bảng chậm thêm.
  - Ba trạng thái `dang_kiem` / thiếu / sẵn sàng của AC-366 hiện ra tự nhiên.
- Chỉ hỏi ở cụm PROD (PROD và PREPROD khi Setup chọn «PREPROD uses PROD»). NON-PROD giữ như cũ: can-i delete chỉ hỏi lúc mở hộp.

## 3. Cache

- C-PROD-1 (userinfo): memo **60 s** theo cụm.
- C-PROD-2 (can-i): memo **5 phút** theo (Project, cụm, danh tính Argo, app). RBAC đổi hiếm, còn token Azure đổi mỗi giờ: khi danh tính đổi thì khoá đệm đổi theo.
- Làm mới khi:
  - bấm Refresh (`moi`);
  - đổi env sang PROD hoặc PREPROD-cụm-PROD;
  - Setup lưu hoặc Forget token (`_keep_argo_prod` đã gọi `runner.memory.clear()`, `midnight.py:318`);
  - một lần ghi nhận `quyen`/403: xoá đệm can-i của đúng app đó;
  - nhận `dang-nhap`/401 ở bất kỳ lời gọi nào: xoá đệm C-PROD-1, chuyển `het_phien`.
- Kiểm hạn JWT tại máy trước (`exp`, `argo_token.status`): token hết hạn thì không gọi mạng.

## 4. Ca thất bại → C-PROD-1 / C-PROD-2

| Ca | Phát hiện | C-PROD-1 `trang_thai` | `ly_do` (đề xuất) | C-PROD-2 |
|---|---|---|---|---|
| Project không có PROD, PREPROD không chạy trên cụm PROD | `du_an` envs + `to_chuc.cluster` | `khong_dung` | "" | không hỏi |
| Chưa có địa chỉ Argo PROD | `to_chuc.cluster_url("argo","prod")` rỗng | `thieu` | "Argo PROD: Not set. Add its address in Setup › General." (`cum.py:16`) | null |
| Không có token trong Keychain | `read_token("prod")` rỗng | `thieu` | "No Argo PROD token. Sign in to Argo PROD in Setup." | null |
| JWT hết hạn (SSO Azure khoảng 1 h) | `exp` tại máy | `het_phien` | "Your Argo PROD sign-in has ended. Sign in to Argo PROD in Setup." | null |
| userinfo 401 / `loggedIn:false` | HTTP | `het_phien` | như trên | null |
| userinfo 403 | HTTP | `tu_choi` | "Argo PROD refused this token." | null |
| Quá giờ (đề xuất 8 s), DNS, kết nối bị từ chối, VPN tắt | URLError/timeout | `loi` | "Cannot reach Argo PROD. Check your VPN or network." | null |
| 5xx | HTTP | `loi` | "Argo PROD answered with an error. Try again." | null |
| 200 + loggedIn | | `san_sang`, `danh_tinh` = `username` (rỗng thì `email`/`sub`) | "" | hỏi can-i |
| can-i "no" | | — | — | `false`, "Your Argo account cannot sync this app." / "…cannot delete resources of this app." (`argo.py:286` DELETE_NO có sẵn) |
| can-i lỗi hoặc quá giờ | | — | — | `null` ("Permission not checked yet") |
| can-i 401 | | chuyển `het_phien` | | null cho cả bảng |

- `sua` luôn là `setup:prod:argo`.
- `dang_kiem` do trang vẽ trước khi có phản hồi.
- Lô đang chạy mà token hết hạn (ghi trả `dang-nhap`): giữ khuôn AC-327 nhưng đổi điều kiện kích hoạt.
  - Trước: `can_phien_prod`. Sau: `kieu: dang_nhap`.
  - App chưa gửi thành Not started; app đã gửi vẫn theo tới xong.

## 5. Nơi đặt phép kiểm, chia việc với Setup

- `prod_ready()` → C-PROD-1 đặt trong **`nguon/argo/cum.py`** (phần của Argo), thay `token_state` nhánh prod.
  - Setup (AC-364) và Connections (AC-367) nạp hàm này.
  - Setup **bỏ** `_check_argo("prod")` (`man/setup/cau/midnight.py:209-231`) và nhánh phiên ở `:194-203`, `setup.js:393` (`argoSess`).
- Nút sửa tại chỗ: **có**, và Setup đã có nút. Dòng Argo PROD có hai đường sửa: «Sign in to Argo» (SSO, `/setup/argo-prod/dang-nhap`) và «Edit token» (dán).

## 6. PREPROD trên cụm PROD: gõ «PROD» và callout

**Có thể làm hết trong phần của Argo, không chạm lõi.**
- `cau/server.py:59-62` đọc `env` của kế hoạch qua `routes.PLAN_ENV`.
  - `man/argo/cau/__init__.py:51` hiện là `PLAN_ENV = PLANS`.
  - Đổi thành một lớp bọc: `.get(ma)` trả `{"env": "PROD"}` khi `to_chuc.cluster(p.env)=="prod"`, ngược lại trả env của kế hoạch.
  - Khi đó `confirm.typed` (TYPE_ALWAYS có `/argo/sync`, `/argo/xoa`) đòi «PROD». `PLANS` giữ nguyên cho kiểm 409 chéo Project.
- So chữ gõ trong màn: `argo.py:169` (`confirm_text != p["env"]`), `argo_xoa.py:126` → so với env phải gõ.
- Kế hoạch trả thêm `go` (env phải gõ) và `cum`: `argo.py:136`, `argo_xoa.py:115-117`.
- Trang, `man/argo/trang/argo.js`:
  - `typeToConfirm: JIG.env` ở `:603`, `:618`, `:628`, `:639`, `:651`, `:683` → `k.go || JIG.env`;
  - lô `:783` → env gõ của phần kế hoạch;
  - `danger` của Sync `:683` và `prodWarn` `:566` → theo cụm, không theo `JIG.env==='PROD'`;
  - thêm callout «This PREPROD writes to the PROD cluster. Same checks as PROD.» (chữ của prototype) ở hộp một app và hộp lô (`:790`).
- **Xung đột cần chốt (Q-A1):** AC-378 viết «Trần 5 app giữ». Hiện trần **chỉ** áp cho `JIG.env === 'PROD'` (`argo.js:28-30`), theo chốt Q2-a 2026-12-02 của Authority: PREPROD trên cụm PROD không bị trần, test `argo_lo.test.cjs:329`. «Áp như PROD» có kéo theo trần 5 cho PREPROD-cụm-PROD không? Cần một câu của Authority. Falsifier hiện chỉ nói «lô PROD 6 app».

## 7. Theo AC

**AC-376 (M).**
- Sửa:
  - `nguon/argo/cum.py:14`, `:28-39`: bỏ `prod_session`, thêm `prod_ready()` theo §4.
  - Route mới `GET /argo/san-sang` trong `man/argo/cau/__init__.py` (SCOPE `project_get`).
  - Trang: `argo.js:374-385` (chip token: `data-go` → `setup:prod:argo`); vẽ nút ghi (menu More, thanh chọn `[data-lo]`, ngăn chi tiết, Why `:960`) qua thành phần của vo (AC-366).
- Phụ thuộc: vo AC-366 (thành phần nút), AC-365 (gỡ `chung.js:223-228` bọc fetch `can_phien_prod`).
- Falsifier bổ sung:
  - Argo giả userinfo trả 200 nhưng JWT `exp` đã qua → nút bật thì sai.
  - Argo giả treo quá 8 s → nút bật hoặc trang treo thì sai.

**AC-377 (M).**
- Sửa:
  - `argo_token.py:97-108` (`one_app` thêm `du_an_argo`=`spec.project`);
  - lệnh mới `quyen` (can-i sync+delete song song, dùng lại `can_delete` `:521`);
  - `man/argo/cau/argo.py` hàm `quyen(env)` có memo;
  - `argo.js:38` `eligible()` trả lý do khi `a.quyen[kind]` false/null. Hộp lô đã có danh sách «Not included» (`:789`).
- Falsifier cần sửa theo §1: «app A sync được, delete không → **Restart/Reload/Delete pod/Delete Secret** của A bật thì sai». Thêm: «can-i trả lỗi → nút bật thì sai (null = tắt)».

**AC-378 (S–M).**
- Bỏ `gate_cluster` ở `argo.py:121`, `:151`, `:174`, `argo_xoa.py:54`, `:130`; `child_env` `argo.py:63-68`; câu `argo_token.py:85` («needs the PROD session»); chú thích `argo_token.py:38-40`, `argo.py:71-73`, `argo_sso.py:31`, `:86-92`; nhánh `can_phien_prod` trong `argo.js` (`:581`, `:590`, `:674`, `:688`, `:703-746`, `:777`, `:799-864`).
- Phần PREPROD làm theo §6.
- Hard refresh: luôn bật khi bảng đã đọc được. Thiếu token thì chính bảng đã báo «Not signed in».

**AC-364 (của Setup).** Nạp `nguon.argo.cum.prod_ready`. Xem §5.

**AC-366 (của vo).** Argo cần thành phần nhận C-PROD-2 nhiều khoá: `sync`, `delete`. Gợi ý: nhận `quyen[k]` theo tên hành động. Nhớ phím tắt của bảng (`argo.js:1249+`): `disabled` không chặn phím, nên trang vẫn phải kiểm `eligible`.

**AC-368 (của vo).**
- `activity.log_action` (`cau/activity.py:41-47`) hiện ghi `nguoi` = user macOS, không có trường danh tính nguồn. Cần vo thêm trường (vd `danh_tinh`) vào `STATUS_FIELDS`.
- Argo truyền `username` của C-PROD-1 ở `argo.py:183-184` và `argo_xoa.py:325`, và ghi dòng `quyen`/403 kèm danh tính (hiện chỉ ghi `loi`).

**AC-387, test của Argo (M).**
- Trong phần của Argo:
  - `man/argo/tests/argo_cau_midnight.py:455-508` (khối AC-292, D-18, AC-328: dựng `prod_session._session`) viết lại theo C-PROD-1;
  - `:421` (lời «chốt phiên PROD») sửa;
  - `argo_lo.test.cjs`:
    - `:150`, `:551`, `:953`, `:977` (`can_phien_prod`) đổi thành `dang_nhap`;
    - `:1028` gõ PREPROD đổi thành gõ PROD;
    - `:329` tuỳ Q-A1.
- Mồ côi (`chu.py`), đề nghị giao Argo:
  - `tests/argo_xoa.py:224`, `tests/argo_sync.py:204` (khẳng định `prod_session.gate`);
  - `tests/jk_argo_loi.py:64` (C27 dán nguyên dòng `gate_cluster`, sẽ đỏ khi xoá `prod_session.py`).
  - Lead thêm ba tệp này vào scope của Argo.
- `tests/cum_prod.py:130` (dòng PROD session của Connections) thuộc vo.
- `e2e_argo_midnight_*` không khẳng định phiên.

## 8. Cần chủ khác

- **vo:** AC-365 gỡ bọc fetch `can_phien_prod` **cùng lượt** với Argo đổi `can_phien_prod` → `dang_nhap`, nếu không trang Argo mất toast. Cũng thuộc vo: AC-366 thành phần, AC-368 trường danh tính.
- **Setup:** AC-363 xoá `prod_session.py` **sau** khi Argo bỏ import (`argo.py:17`, `argo_xoa.py:18`, `cum.py:14`), nếu không thì lỗi import. AC-364 gọi `prod_ready`.
- **Lõi:** không cần cho Argo. PREPROD→PROD làm qua `PLAN_ENV` của màn (§6). `confirm.TYPE_ALWAYS` giữ.
- **Stack:** không cần thứ ngoài `docs/stack.md`.

## 9. Câu hỏi đề xuất thêm vào PRD

- **Q-A1:** PREPROD trên cụm PROD có chịu trần 5 app/lô không (đổi chốt Q2-a ngày 02/12)?
- **Q-A2:** Sửa D-78/AC-377 «action (restart)» → «delete», vì Restart của Jig là xoá ReplicaSet (§1).
- **Q-A3:** Chấp nhận rủi ro RBAC fine-grained của Argo 3.x: can-i thô nói «yes» mà lần xoá vẫn 403 (ghi Activity). Hay cần spike trên Argo PROD thật trước Plan?
- **Q-A4:** Địa chỉ Argo PROD chưa đặt mà Project có PROD: tính là `thieu` (có trong m của «PROD n/m») hay `khong_dung`? Đề xuất `thieu`.
