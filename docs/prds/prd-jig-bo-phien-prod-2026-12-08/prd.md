---
title: "Jig: bỏ phiên PROD, dựa vào quyền của token; nút bật nghĩa là bấm là chạy được"
status: Q1 DUYỆT 2026-12-08 (Q-A..Q-G đã chốt) — Plan + Stack xong, chờ Q2
created: 2026-12-08
---
# PRD: bỏ phiên PROD của Jig, dựa vào quyền của token

Lời Authority nguyên văn: `yeu-cau.md`. Đầu vào đã chốt (không bàn lại): `../de-xuat-2026-12-08-bo-phien-prod.md` mục «Chốt theo màn» và «Kết Q&A»; prototype `../prototype-bo-phien-prod-2026-12-08/prototype.html`. Báo cáo XÉT PRD của 8 chủ: `xet/<chủ>.md`.

**Mã:** FR-232..FR-241, AC-362..AC-392, D-77..D-79.
**Màn bị chạm:** lõi (jig-svc-loi), Khung app (jig-svc-vo), Setup (jig-svc-setup), Jenkins (jig-svc-jenkins), Waiting on me (jig-svc-cho), Argo (jig-svc-argo), Secrets (jig-svc-secret), API (jig-svc-api). SSH chỉ nhận lại test `e2e_dong_phien*` (không đổi mã). Git không chạm.
**Cỡ:** L. Chạm lõi, 8 chủ, khoảng 35 tệp test phải viết lại hoặc xoá. Không đổi stack (cả 8 chủ xác nhận).
**Phụ thuộc PRD khác:** FR-228/AC-355 (hàm `sts` ở `nguon/aws/sso.py`) phải xong trước AC-382 (và AC-356 của vo). FR-231/AC-359, AC-360 (Jenkins) xong trước AC-373. AC-361 gộp vào AC-376.

## 1. Mục tiêu và người dùng
- **Persona 1 (DevOps)** và **Persona 3 (Release approver)** (`../personas-jig-2026-11-20.md`) ghi ở PROD hằng ngày. Hôm nay họ mở hộp, gõ PROD, nhập mã, bấm, rồi mới bị từ chối «Production needs its own sign-in». Phiên PROD mất mỗi lần mở lại app. **Mục tiêu:** biết trước khi bấm nút có chạy được không; nếu không thì biết vì sao và sửa ở đâu.
- **Persona 2 (Dev)** thường không có token PROD. **Mục tiêu:** thấy rõ «không có quyền PROD» ngay khi mở PROD.
- **Nguyên tắc:** quyền thật nằm ở token của nguồn (Jenkins, Argo, AWS, Keycloak). Jig không thêm một lớp phiên riêng. Jig đọc quyền của token trước và phản ánh lên nút.

## 2. Quyết định
- **D-77.** Bỏ phiên PROD của Jig: Sign in to PROD, `cau/prod_session.py`, `PROD_WRITE`, và chặn ở `cau/server.py:118-119`.
  - Thay D-18 và D-22.
  - FR-101 và FR-173 hết hiệu lực ở phần phiên.
  - FR-230 (AC-358) huỷ.
- **D-78.** Mẫu chung cho mọi màn ghi PROD:
  - Mở PROD (hoặc PREPROD chạy trên cụm PROD) thì kiểm token hay phiên của nguồn trước.
  - Đang kiểm, lỗi, 401/403 hay thiếu token thì nút ghi tắt. Nút tắt kèm lý do bằng chữ (không dùng tooltip) và đường sửa: Open Setup tới đúng dòng PROD access, hoặc Sign in AWS.
  - **Nút bật nghĩa là bấm là chạy được.** Cầu không còn từ chối vì phiên.
  - Kiểm quyền theo từng mục:

    | Màn | Mục | Quyền kiểm |
    |---|---|---|
    | Jenkins | job | `build` (Trigger, kế hoạch, Rebuild, Helm), `replay` |
    | Argo | app | `sync`, `delete`. Restart và Reload của Jig là xoá ReplicaSet/pod, nên dùng quyền `delete`. |
    | Secrets | secret | `doc` (GetSecretValue), `ghi` (PutSecretValue) |
    | Waiting | build | `submit` (cả Approve lẫn Reject) |
  - Ghi bị 403 thì chỉ tắt đúng mục và hành động đó, và ghi vào Activity.
- **D-79.** Chốt bù ở chỗ token không che được:
  - **Secrets:** mọi chỗ hiện value PROD đều che mặc định, bấm Show từng field mới hiện. (Q2-4, 2026-12-08, Authority chọn b2: **bỏ** chốt «field bí mật PROD không chép, không gợi ý sang env khác»; value PROD được Copy, gợi ý, chép sang env khác như field thường.)
  - **API:** gửi ở PROD phải gõ «PROD» kèm mã xác nhận hoặc Touch ID. Run flow xác nhận một lần nhưng liệt kê đủ các bước.
- **Giữ nguyên:**
  - gõ tên env khi ghi PREPROD/PROD (FR-171, `cau/confirm.py`);
  - mã xác nhận, Touch ID, mã nhớ 15 phút (D-15);
  - viền và callout đỏ;
  - không tự vào PROD khi mở app (D-71);
  - cách ly token nonprod/prod (FR-122);
  - ở Jenkins: gate PREPROD→PROD, không tự approve;
  - ở Argo: trần 5 app mỗi lô PROD (AC-320).
- **Lead chốt theo báo cáo XÉT** (Authority xem ở Q1, không phải câu hỏi):
  - Phép kiểm áp theo **cụm** (Jenkins, Argo), không theo tên env.
  - Project có env PROD mà chưa đặt địa chỉ PROD thì trạng thái là `thieu`, mã `chua_dat`. Project không có env PROD thì là `khong_dung`.
  - Replay suy từ Configure, theo đúng luật của Jenkins.
  - Kiểm ở nền khi mở app:
    - Jenkins và Argo: gọi mạng như Connections đang làm (đã có từ trước, không trái D-71).
    - AWS: chỉ đọc hạn trong cache SSO.
    - Keycloak: không kiểm ở nền, vì mỗi lần kiểm tạo một phiên trên IdP PROD. Trạng thái để `chua_kiem` tới khi mở PROD ở API hoặc bấm Check.
  - Hộp PROD access đặt đầu tab Setup › Connections. Ô «PROD idle» ở Setup › Security.
  - Dòng `prod-sign-in`/`prod-sign-out` cũ trong Activity vẫn đọc được. Chỉ ngừng ghi dòng mới.
  - Sửa Keycloak tại chỗ bằng nút «Edit login», mở API settings của màn API. Không dựng form thứ hai ở Setup, vì `/api/cai` lưu `goc`, `bien` và `kc` một lượt.

## 3. Hợp đồng dùng chung
**C-PROD-1: trạng thái sẵn sàng PROD của một nguồn.**
- Chủ nguồn viết phép kiểm và đăng ký vào `cau/prod_access.py` (chủ: jig-svc-setup, tệp mới thay chỗ `cau/prod_session.py`).
- Setup, Connections và màn của nguồn đều đọc qua `prod_access.view()`, không gọi kiểm riêng.
- Dùng sổ đăng ký (`register(nguon, fn)`), vì `cau/` và `nguon/` không được nạp `man/` (`tests/ranh_gioi.py`).

```
{ nguon: "jenkins" | "argo" | "aws" | "keycloak",
  trang_thai: "dang_kiem" | "chua_kiem" | "san_sang" | "thieu" | "tu_choi" | "het_phien" | "loi" | "khong_dung",
  ma: "chua_dat" | "thieu_token" | "sai_dang" | "401" | "403" | "qua_gio" | "khong_toi" | "sai_cum" | "<http>" | null,
  ly_do: "<câu tiếng Anh cho người dùng>",   # rỗng khi san_sang
  danh_tinh: "<user Jenkins | user Argo | ARN+profile AWS | preferred_username Keycloak>" | null,
  sua: "setup:prod:<nguon>",                  # hash shell #setup/prod-<nguon>
  luc: <epoch giây> }
```
- Ánh xạ trạng thái:
  - chưa đặt địa chỉ, thiếu token, token sai dạng → `thieu`;
  - 401 hoặc JWT hết hạn → `het_phien`;
  - 403 → `tu_choi`;
  - quá giờ, 5xx, mất mạng/VPN → `loi`.
- Timeout mỗi nguồn 10 s. Chủ nguồn đặt timeout của mình ≤ 8 s.
- Phép kiểm của Keycloak không tự thử lại khi sai mật khẩu, để tránh khoá tài khoản.
- `view()` không chặn, chạy nền qua `owner.spawn` và truyền `ws` tường minh (contextvars không theo ThreadPoolExecutor).

**C-PROD-2: quyền theo mục.** Mỗi mục trả các trường sau:
- `quyen: { <hành động>: true | false | null }`, với khoá hành động cố định như bảng ở D-78;
- `ly_do: { <hành động>: "<câu>" }`;
- `luc`.

Khi C-PROD-1 khác `san_sang` thì mọi `quyen` là null và lý do lấy từ C-PROD-1. `null` khi token sẵn sàng nhưng không đọc được quyền (Authority 2026-12-08, Q-A: «chọn 2, bật kèm Permission not checked»): nút **bật** kèm dòng «Permission not checked»; lần ghi đầu bị 403 thì mục và hành động đó thành `false` (tắt, kèm lý do) và ghi Activity. Màn không có C-PROD-2 (API) thì thành phần nút coi là «không áp dụng».

**Cache (theo báo cáo XÉT):**
| Thứ | Giữ khi tốt | Giữ khi lỗi |
|---|---|---|
| Token Jenkins | 5 phút | 30 s |
| Quyền theo job Jenkins | 10 phút | — |
| Token Argo | 60 s | — |
| Quyền theo app Argo | 5 phút | — |
| `sts` AWS | 60 s | — |
| Quyền đọc secret | 60 s, theo danh sách | — |
| Quyền ghi secret | 10 phút | — |
| Keycloak | 10 phút; token tới `expires_in − 30 s` | sai thông tin: tới khi lưu lại; lỗi mạng: 60 s |
| `prod_access.view()` | 60 s | 15 s |

Cache bị xoá khi: bấm Refresh hay Check (riêng mục đã học từ 403 thì Refresh không xoá, giữ 10 phút; chốt khi lập Plan), lưu hoặc quên token, Sign in xong, đổi workspace, gặp 401 (cả nguồn), gặp 403 (đúng mục đó).

## 4. FR và AC

### FR-232 Bỏ phiên PROD ở lõi
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-362 | jig-svc-loi | **Đi đầu, một commit chỉ chạm `cau/server.py`.** Bỏ import `prod_session` (`:13`) và lời gọi `refuse_write` (`:118-119`), sửa docstring `:60`, `:65`. Cổng gõ env (`confirm.refusal`) và mã (`needs_code`) giữ nguyên | Ép `prod_session.refusal` luôn từ chối, POST `/sm/luu` env PROD, gõ đúng «PROD»: phản hồi ra `can_phien_prod` thì sai. POST `/chay` env PROD gõ sai «PROD» mà đi qua thì sai. Một commit của AC này chạm tệp lõi khác ngoài `server.py` thì sai |
| AC-363 | jig-svc-loi | **Sau khi mọi màn đã thôi gọi `/phien-prod`.** Bỏ route `GET /phien-prod`, `dang-nhap`, `dang-xuat`, `ve-thap` ở `cau/core.py:58`, `:80-82`, phần SCOPE `:87-88`, và `CAU_PHIEN_PROD_TEP` ở `build-app.sh:71` | GET `/phien-prod` còn trả 200; `rg 'phien-prod' cau/ ui/ man/*/trang shell.html` còn kết quả thì sai |

### FR-233 Xoá phiên, xác nhận, hộp PROD access (Setup)
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-364 | jig-svc-setup | Tạo `cau/prod_access.py` gồm `NGUON`, `register(nguon, fn)`, `view(ws, fresh=False) -> {ds, san_sang, tong}` và `forget(nguon=None)`, theo C-PROD-1 và bảng cache ở §3. Thêm route `GET /setup/prod` và `POST /setup/prod/kiem` | 4 phép kiểm giả (Jenkins 401, Argo 200, `sts` rc≠0, Keycloak thiếu cấu hình): `view()` trả khác đúng 1 `san_sang` hoặc sai `ly_do` thì sai. Workspace không có PROD mà có phép kiểm nào được gọi thì sai. Hai GET liền nhau chạy hai lần `sts` thì sai. Phép kiểm treo 20 s mà quá 10 s chưa ra `loi` thì sai |
| AC-365 | jig-svc-setup | Hộp «PROD access» đầu tab Connections, 4 dòng, mỗi dòng có `data-prod-row`. Dòng tốt hiện ✓ + danh tính; dòng lỗi hiện `!` + lý do + nút sửa: Edit token (Jenkins, Argo), Sign in AWS, Edit login (Keycloak). `#setup/prod-<nguon>` mở Connections, cuộn tới dòng, nhấn và focus nút sửa (kể cả khi đang ở Connections). Lưu token thì dòng đó kiểm lại ngay. Gỡ khối Production ở Security (`setup.js:307`, `:312-314`, `:548-554`) và nhánh `argoSess` | Mở `#setup/prod-jenkins`: không gọi `scrollIntoView` trên `[data-prod-row=jenkins]` thì sai. Còn chuỗi «Sign in to PROD» ở `man/setup/` thì sai. Lưu token Jenkins PROD mà dòng Jenkins không chuyển sang `dang_kiem` thì sai. e2e WK trên Mac: dòng nằm ngoài khung nhìn thì sai |
| AC-366 | jig-svc-setup | `cau/confirm.py`: thêm mức `"low+prod"` cho `/api/gui` và `/api/luong`. Mức này đòi mã ở env không phải PREPROD/PROD **và ở PROD**; PREPROD chỉ gõ env như cũ. `CODE_PLACES` đổi câu theo | Bảng `needs_code` (mọi đường trong `CODE` × 6 env), so trước và sau: ô nào ngoài `/api/*`×PROD đổi giá trị thì sai. Gửi API PROD không có mã và cầu không đang nhớ mã (D-15) mà đi qua thì sai. PREPROD bị đòi mã thì sai |
| AC-367 | jig-svc-setup | **Bước cuối của PRD.** Xoá `cau/prod_session.py` và `tests/prod_session.py`. Chuyển cờ về env thấp sang `setup.json` (số phút `IDLE_MIN` đã ở đó). Thêm `GET /setup/nghi`. `_who()` chuyển sang Secrets (AC-382) | `rg 'prod_session' --glob '!docs/**' --glob '!CHANGELOG.md'` còn kết quả thì sai. Jenkins hay Waiting ở PREPROD không còn hỏi mã, hoặc ghi PREPROD không còn đòi gõ «PREPROD», thì sai |

### FR-234 Khung app
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-368 | jig-svc-vo | Bỏ:<br>- chip `#tb-prod` (`shell.html:680-689`);<br>- lệnh mở phiên trong bảng lệnh (`shell.html:1052`);<br>- toast và bộ bọc `can_phien_prod` (`ui/chung.js:223-228`);<br>- mã chết `chung.js:150` (PROD_KHOA) và `:189-212` (ppVe, ppKhung).<br>Đi cùng hoặc sau khi Setup gỡ khối Production và Secrets gỡ nút của mình | `rg 'tb-prod\|PROD_KHOA\|ppVe\|ppKhung\|ppToast\|can_phien_prod\|Sign in to PROD\|phien-prod' ui/ shell.html` còn kết quả thì sai |
| AC-369 | jig-svc-vo | Thành phần nút ghi PROD dùng chung, gồm:<br>- `JIG.prodGate(src, quyen, act)`: hàm thuần, trả bật/tắt kèm lý do;<br>- `JIG.prodNote`: callout cho lý do của nguồn;<br>- `JIG.prodBtn`: nút, lý do riêng của mục đặt cạnh nút, nối bằng `aria-describedby`;<br>- `JIG.openSetup(dich)`: đường duy nhất mở Setup;<br>- bộ chặn click `[data-pg-tat]`.<br>Có biến thể cho ô chọn và nút thanh lô (Waiting, lô Argo). `dang_kiem` hiện «Checking access…». Màn vẽ lại không làm nút bật lại | Test hàm thuần:<br>- `dang_kiem` → bật thì sai;<br>- `san_sang` + `quyen.build=null` → tắt, hoặc thiếu chữ «Permission not checked», thì sai;<br>- `tu_choi` → thiếu lý do hoặc thiếu đích `setup:prod:*` thì sai;<br>- `san_sang` + `quyen.build=false` → bật thì sai;<br>- không có `quyen` (API) + `san_sang` → tắt thì sai.<br>Lý do chỉ nằm trong `title` thì sai |
| AC-370 | jig-svc-vo | Connections thay dòng PROD session (`cau/connections.py:77-130`) bằng «PROD n/m ready» lấy từ `prod_access.view()`; m là số nguồn khác `khong_dung`. Bấm mở `#setup/prod-<nguồn đầu tiên chưa sẵn sàng>`. Nhịp kiểm ở nền giữ như hiện nay | 2/4 sẵn sàng mà dòng khác «PROD 2/4 ready» thì sai. Connections tự gọi `setup_check("jenkins_prod")` hay `sts` riêng thì sai. Mở app mà có lời gọi Keycloak thì sai |
| AC-371 | jig-svc-vo | `cau/activity.py`:<br>- ngừng ghi `prod-sign-in/out` (dòng cũ vẫn đọc được);<br>- `log_action(nguon=)` tự điền `danh_tinh` từ cache C-PROD-1;<br>- `write_res` trả `tu_choi` cho 401/403 để màn ghi một dòng kèm danh tính;<br>- lọc thêm chuỗi dạng token hex | Ghi một dòng PROD giả với `nguon="jenkins"`: dòng thiếu `danh_tinh` thì sai. Đưa chuỗi token Jenkins 34 ký tự hex vào thông điệp: chuỗi lọt vào Activity thì sai |
| AC-372 | jig-svc-vo | Tự về env thấp sau N phút không thao tác khi đang ở PROD (AC-330 giữ). Thời gian rảnh tính theo từng cửa sổ, gồm shell và mọi iframe. Đang bận không tính là rảnh. Có hộp «Stay on PROD» như prototype. Cờ và số phút đọc qua `/setup/nghi`; **mặc định bật, 15 phút** khi người dùng chưa lưu (Q-G) | Không thao tác 16 phút mà không về env thấp (khi bật) thì sai. Gõ phím trong iframe mỗi phút suốt 20 phút mà vẫn bị đẩy về thì sai. Đang bận qua 16 phút mà bị đẩy về thì sai. Bấm «Stay on PROD» mà vẫn bị đẩy về thì sai |

### FR-235 Jenkins
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-373 | jig-svc-jenkins | Phép kiểm C-PROD-1 cho Jenkins PROD: `prod_ready` và `forget_prod` ở `nguon/jenkins/client.py`, lệnh `kiem` của `jenkins_cfm.py` nằm ngoài khoảng tạm ngừng 15 phút, rồi đăng ký vào `prod_access`. Mở env PROD thì kiểm. Chưa `san_sang` thì Trigger, Replay, Helm, Rebuild và lập kế hoạch tắt, kèm lý do và Open Setup | Jenkins giả: thiếu địa chỉ, thiếu token, token sai dạng, 401, 403, treo 15 s. Ca nào có nút bật thì sai. Ca treo mà sau 10 s chưa ra `loi` thì sai. Trả 200 mà nút còn tắt vì lý do token thì sai |
| AC-374 | jig-svc-jenkins | C-PROD-2 theo job (`build`, `replay`) và theo build (`submit`, cho Waiting) qua `GET /jenkins/quyen?env=PROD`. Làm cả hai đường, tự chọn theo dấu hiệu của server (Q-B, không spike):<br>- **A:** Blue Ocean `permissions` (`start`, `configure`);<br>- **B:** liên kết trên trang job/build;<br>- `submit`: lấy `submitter` của bước chờ, so với nhóm trong `whoAmI` và cờ admin.<br>Gặp 403 thì học: mục đó thành false | Jenkins giả, job A có Build và job B không: B bật hoặc A tắt thì sai. A có Build mà không có Configure: Replay của A bật thì sai. Build có `submitter` là nhóm G và user không thuộc G: `submit` khác false thì sai. Ghi job A bị 403: lần sau A vẫn bật thì sai |
| AC-375 | jig-svc-jenkins | Bỏ gate ở `man/jenkins/cau/jenkins.py:451`, `:455`. Nút bật thì bấm, gõ PROD và mã là chạy | Token và quyền giả đều đủ: `/ke-hoach`, `/chay`, `/jenkins/replay` hay Rebuild ở PROD bị từ chối vì lý do khác gõ env hay mã thì sai |

### FR-236 Waiting on me
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-376 | jig-svc-cho | (Gộp AC-361.) Có build PROD thì dùng phép kiểm Jenkins PROD. Chưa `san_sang` thì:<br>- ô chọn của các dòng PROD tắt;<br>- nút Approve và Reject trên thanh lô tắt khi lô có dòng PROD;<br>- mỗi Project có đúng một dòng lỗi «Jenkins PROD: …» kèm Open Setup.<br>Số đếm không thành «?» | Thiếu token PROD:<br>- chọn được dòng PROD thì sai;<br>- có hai dòng lỗi PROD cho cùng Project thì sai;<br>- thiếu Open Setup thì sai;<br>- còn dòng «The GitLab token is missing…» thì sai;<br>- số đếm là «?» thì sai |
| AC-377 | jig-svc-cho | `quyen.submit` theo build, lấy từ AC-374. Build có `false` thì không chọn được dòng đó, lý do hiện cạnh dòng; `null` thì chọn được, kèm «Permission not checked» (Q-A). POST cũng kiểm lại `quyen`. Gặp 403 thì đánh dấu false và gọi `board.forget` | Build X có quyền, Y không: chọn được Y, hoặc không chọn được X, thì sai. POST thẳng Y mà đi qua thì sai |
| AC-378 | jig-svc-cho | Bỏ gate ở `man/cho/cau/approve.py:48-50` và `:141-143`. Giữ gõ «PROD» + mã, giữ kiểm cùng env (`:157`), giữ Activity. Các route cũ `/duyet*` từ chối build PROD, nonprod như trước (Q-F). Build nonprod và MR không đổi | Token và quyền đủ, gõ đúng: duyệt PROD bị từ chối vì phiên thì sai. Lô PROD có lẫn một mục UAT mà mục UAT được gửi thì sai. `/duyet` với build PROD mà đi qua thì sai. `/duyet` với build UAT bị từ chối thì sai |

### FR-237 Argo
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-379 | jig-svc-argo | Phép kiểm C-PROD-1 cho Argo PROD: `prod_ready()` ở `nguon/argo/cum.py`, đọc token Keychain `ARGO_PROD_TOKEN`, đăng ký vào `prod_access`. Setup bỏ `_check_argo` (`man/setup/cau/midnight.py:209-231`) và gọi hàm này. Mở PROD, hoặc PREPROD chạy trên cụm PROD, thì kiểm. Chưa `san_sang` thì Sync, Restart, Reload, Delete pod, Delete Secret tắt kèm lý do và Open Setup | Argo giả: thiếu token, JWT hết hạn, 401, 403, treo. Ca nào có nút ghi bật thì sai. JWT hết hạn mà trạng thái khác `het_phien` thì sai |
| AC-380 | jig-svc-argo | C-PROD-2 theo app qua `GET /argo/quyen`: `can-i applications/{sync,delete}/<proj>/<app>`. Gọi song song cùng pool 6, nên bảng không chậm thêm. App thiếu quyền thì nút của app đó tắt. Lô bỏ qua app thiếu quyền và báo. Gặp 403 thì học | Argo giả, app A sync được mà delete không: Restart hay Delete của A bật thì sai. Lô có app thiếu quyền mà app đó vẫn được gửi thì sai |
| AC-381 | jig-svc-argo | Bỏ `gate_cluster` ở `man/argo/cau/argo.py:17`, `:121`, `:151`, `:174`, `argo_xoa.py:18`, `:54`, `:130` và `nguon/argo/cum.py:14`. Hard refresh luôn bật. PREPROD chạy trên cụm PROD:<br>- gõ «PROD» (`PLAN_ENV` `__init__.py:51`, `argo.py:169`, `argo_xoa.py:126`, `typeToConfirm` `argo.js:603-683`, `:783`);<br>- callout «This PREPROD writes to the PROD cluster».<br>Trần 5 app chỉ áp env PROD; PREPROD trên cụm PROD không trần (Q-E) | Hard refresh ở PROD bị chặn thì sai. PREPROD trên cụm PROD mà gõ «PREPROD» vẫn đi qua thì sai. Lô PROD 6 app đi qua thì sai. Lô PREPROD trên cụm PROD 6 app bị chặn vì trần thì sai |

### FR-238 Secrets
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-382 | jig-svc-secret | Phép kiểm C-PROD-1 cho AWS PROD: `nguon/aws/prod.py`, gọi hàm `sts` của AC-355; hàm này trả `{rc, arn, account, luc}`. `_who()` chuyển từ `prod_session` sang đây. Đăng ký vào `prod_access`. Mở PROD mà chưa `san_sang` thì Fetch, Push tắt kèm lý do và Sign in AWS. Nút Sign in to PROD (`sm.js:368-371`) thay bằng Sign in AWS | aws giả, `sts` rc≠0: Fetch bật thì sai. Ngược lại, `sts` rc=0: Fetch tắt vì phiên thì sai. Còn chữ «Sign in to PROD» thì sai. Phép kiểm gọi `sts` bằng đường khác hàm của AC-355 thì sai |
| AC-383 | jig-svc-secret | C-PROD-2 theo secret:<br>- `doc`: lấy từ lỗi AccessDenied của lệnh `list` (`nguon/aws/sm_boto.py:102-109`), không tốn thêm lời gọi;<br>- `ghi`: lệnh `quyen` gọi `iam simulate-principal-policy` một lần cho mọi ARN của profile;<br>- AccessDenied thật lúc Fetch hay Push ghi đè cache.<br>Không gọi PutSecretValue để thử | aws giả, secret S1 đọc được mà không ghi được: Push của S1 bật thì sai. Gọi thử bằng PutSecretValue thì sai. Push bị AccessDenied mà lần sau nút vẫn bật thì sai |
| AC-384 | jig-svc-secret | Value PROD che mặc định ở cả 5 đường: `/sm/gia-tri`, `/sm/so-env`, `/sm/so` (so khác env), hộp Add missing fields, `/sm/truong` (Fill). Bấm Show một field thì chỉ field đó hiện. Thay một phần AC-350: nguồn PROD không còn điền sẵn value | Mở PROD: DOM hay phản hồi của 5 route chứa value thật trước khi bấm Show thì sai. Show field A mà field B cũng hiện thì sai |
| AC-385 | jig-svc-secret | (Sửa theo Q2-4 b2, 2026-12-08.) Không còn chặn riêng cho value PROD: Copy value, gợi ý ở Add missing và Fill, chép sang env khác đi như mọi field, cả ở cầu lẫn trang. Chỉ giữ che mặc định và Show từng field (AC-384, AC-394). Gỡ mọi chặn còn sót trong `sm.py`, `goi_y.py`, Add missing, Fill | Field PROD (bí mật hay thường) đã Show mà nút Copy tắt thì sai. Add missing ở UAT với nguồn PROD không gợi ý được value PROD, hoặc cầu từ chối, thì sai. Value PROD hiện ra khi chưa Show thì sai |
| AC-386 | jig-svc-secret | Bỏ chặn phiên ở `midnight.py:233`, `:262`, `:328`, `goi_y.py:39`, `sm.py:317`. Giữ gõ «PROD», mã và dải đỏ khi Fetch, Save, Push, xoá | Phiên AWS và quyền đủ, gõ đúng: Fetch PROD bị từ chối vì phiên thì sai. Push PROD không gõ «PROD» mà đi qua thì sai |
| AC-392 | jig-svc-secret | Bỏ trang Secrets cũ 1.22 (`/secret?cu=1`, `secret.js` và route chỉ trang này dùng); lối vào cũ chuyển sang màn Secrets Midnight. Đi trước hoặc cùng AC-368 (trang này còn dùng `PROD_KHOA`) | GET `/secret?cu=1` còn trả trang 1.22; `rg 'PROD_KHOA\|cu=1' man/secret ui shell.html` còn kết quả thì sai |

### FR-239 API
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-387 | jig-svc-api | Phép kiểm C-PROD-1 cho Keycloak PROD:<br>- dùng lại password grant (`goi_api.py:303-311`) và memo `kc_card`, timeout riêng 8 s;<br>- đọc thân JSON lỗi để phân biệt `invalid_grant` với `invalid_client`;<br>- danh tính lấy từ `preferred_username`;<br>- không tự thử lại khi sai thông tin;<br>- đăng ký vào `prod_access`.<br>Chưa `san_sang` thì Send và Run flow của request/luồng dùng Keycloak tắt kèm lý do; request không đăng nhập vẫn gửi được (Q-C). Bỏ chặn phiên khi đọc (`man/api/cau/api.py:94`, `:103`) | Keycloak giả trả 401 `invalid_grant`: Send của request dùng Keycloak bật thì sai; Send của request không đăng nhập tắt thì sai; có lần grant thứ hai trong 10 phút mà người dùng chưa lưu lại thì sai. Đọc request lưu sẵn ở PROD bị chặn thì sai. `client_secret` hay token lọt ra log hoặc phản hồi thì sai |
| AC-388 | jig-svc-api | Gửi ở PROD dùng mức `"low+prod"` của AC-366: `need_confirm` (`goi_api.py:487-495`) gọi `correct_code` ở PROD, trang dùng `JIG.guard` có ô env, ô mã và Touch ID (`api.js:446-450`). Run flow ở PROD:<br>- `/api/luong/doc` trả `buoc_ke` (gồm cả bước Jig tự thêm);<br>- hộp xác nhận liệt kê đủ các bước;<br>- xác nhận một lần (`:529`);<br>- `/api/luong` từ chối nếu danh sách bước tính lại khác danh sách đã liệt kê | Luồng 5 bước: hộp liệt kê dưới 5 bước, hoặc hỏi xác nhận từng bước, thì sai. Chưa có mã và cầu không đang nhớ mã mà vẫn chạy thì sai. Danh sách bước đổi giữa lúc xem và lúc chạy mà vẫn chạy thì sai. PREPROD bị đòi mã thì sai. Luồng toàn GET ở PROD chạy không hỏi xác nhận thì sai. Mã đang nhớ hay Touch ID vừa qua mà vẫn bắt gõ mã thì sai |

### FR-240 Danh tính trong Activity theo màn
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-389 | mỗi chủ màn ghi (Jenkins, Waiting, Argo, Secrets, API) | Mỗi thao tác ghi ở PROD, và ở PREPROD chạy trên cụm PROD, gọi `log_action(nguon=…)` của AC-371. Lần bị 401/403 cũng ghi một dòng. Mỗi chủ làm phần của mình trong AC màn tương ứng (AC-375, AC-378, AC-381, AC-386, AC-388), không làm AC riêng | Mỗi màn: ghi PROD với nguồn giả trả 403 mà Activity không có dòng 403 kèm danh tính thì sai |

### FR-241 Test của phiên PROD
| AC | Chủ | Điều phải đúng | Falsifier |
|---|---|---|---|
| AC-390 | theo bảng §5 | Mọi test của phiên PROD được viết lại theo D-78, hoặc xoá. Mỗi tệp còn giữ nằm trong danh sách `TESTS` của chủ theo §5 (hoặc `tests/LOI`) | `rg 'can_phien_prod\|prod_session\|phien-prod\|PROD_WRITE\|gate_cluster\|Sign in to PROD' cau/ man/ ui/ nguon/ tests/ shell.html argo_token.py argo_sso.py build-app.sh` còn kết quả thì sai. `make check` trên Mac đỏ vì test phiên thì sai. Tệp test ở §5 còn giữ mà không nằm trong `TESTS` hay `tests/LOI` nào thì sai |
| AC-391 | jig-svc-loi | Quét lại bằng chứng e2e toàn app sau đợt, vì commit của AC-362 làm lệch e2e của mọi đơn vị. Làm trước khi phát hành | `sj_dau.py phat-hanh` báo đơn vị nào lệch e2e thì sai |

### FR-242..FR-246 — PROD theo nguồn (D-80, Q1 và Q2 đã duyệt 2026-12-11)
Phát biểu đầy đủ, AC-410..426 và falsifier: `prod-theo-nguon.md` cùng thư mục; plan gộp: `plan-prod-theo-nguon.md`.

### FR-242 Cầu cho biết mỗi nguồn PROD đã được cấu hình chưa
Xem `prod-theo-nguon.md` §FR (AC-410, AC-426).

### FR-243 Thanh env của từng màn theo nguồn
Xem `prod-theo-nguon.md` §FR (AC-411, AC-412, AC-413, AC-423, AC-424, AC-425).

### FR-244 Secrets: PROD theo profile hoặc tệp env PROD
Xem `prod-theo-nguon.md` §FR (AC-416).

### FR-245 Bỏ cờ PROD của Project
Xem `prod-theo-nguon.md` §FR.

### FR-246 Có cấu hình mà token hỏng: tab hiện, nút ghi khoá
Xem `prod-theo-nguon.md` §FR (AC-412, AC-413).

## 5. Test phải viết lại hay xoá (đề xuất giao chủ, chốt ở Q-G)
| Chủ | Tệp |
|---|---|
| jig-svc-loi | `tests/pham_vi.py:453-457`, `tests/e2e_prod_cau.sh`, `tests/e2e_prod_kho.py`, `tests/e2e_yc_wk.sh`, `tests/wk_yc_gia.js` |
| jig-svc-vo | `tests/phien_prod.test.cjs` (xoá 10, viết lại 3, đổi 1 thành test âm), `tests/ws_nap.cjs`, `tests/ws_trang.test.cjs:91`, `:289`, `tests/e2e_pp_toast_wk.sh` (phần đo AC-332 chuyển sang e2e của AC-369), `tests/gop_jenkins.test.cjs:95`, `tests/cum_prod.py:128-130` |
| jig-svc-setup | `tests/prod_session.py` (xoá), `tests/bo_vai.py:50-71`, `man/setup/tests/*` (`setup_cau.py`, `setup_midnight.test.cjs`, `setup_dom.cjs`, `trang_thai.cjs`, `setup_proto.test.cjs`), `tests/cai_dat.py:1296` (nội dung khẳng định do Secrets đưa) |
| jig-svc-jenkins | ca Jenkins trong `tests/bo_vai.py:61` chuyển sang `man/jenkins/tests/jenkins_quyen.py` (mới) |
| jig-svc-cho | `man/cho/tests/cho_duyet.py:230-234`, `tests/e2e_cho_midnight_wk.sh` |
| jig-svc-argo | `man/argo/tests/argo_cau_midnight.py:455-508`, `man/argo/tests/argo_lo.test.cjs`, `tests/argo_xoa.py:224`, `tests/argo_sync.py:204`, `tests/jk_argo_loi.py:64` |
| jig-svc-secret | `tests/sm_prod.py`, `man/secret/tests/sm_trang.test.cjs:64-67`, `sm_do.test.cjs`, `e2e_sm_hold_wk.sh` (xoá), `tests/e2e_prod_wk.*`, `tests/e2e_secret.sh`, `tests/e2e_vai_wk.sh:61` |
| jig-svc-api | `man/api/tests/api_cau.py:121`, `:135-137`, `:153`, `tests/cong_cu_moi.py:183` |
| jig-svc-ssh | `tests/e2e_dong_phien*`: test SSH (AC-180), không liên quan phiên PROD, chỉ nhận chủ |

## 6. Câu hỏi cho Authority (Q1)
Các câu hỏi đưa Authority lần lượt, mỗi lần một nhóm.
- **Q-A (chung) — ĐÃ CHỐT 2026-12-08:** bật kèm «Permission not checked», học từ 403 đầu tiên (xem C-PROD-2).
- **Q-B (Jenkins, Argo) — ĐÃ CHỐT 2026-12-08:** «Đưa vào plan sau khi implement xong tôi sẽ chạy thử ở TEST ở phiên khác. phiên này chỉ implement và review code. không chạy gì». Không spike trước Plan. AC-374 làm cả hai đường đọc quyền (A Blue Ocean, B liên kết trang) và tự chọn theo dấu hiệu, không đọc được thì `null` (Q-A). AC-380 chấp nhận rủi ro RBAC chi tiết, bù bằng học từ 403. Plan có mục «Authority thử ở TEST» liệt kê việc cần thử thật.
- **Q-C (API) — ĐÃ CHỐT 2026-12-08** («đồng ý cả ba khuyến nghị»): (1) Keycloak chưa sẵn sàng thì chỉ tắt Send/Run flow của request/luồng dùng Keycloak; request không đăng nhập vẫn gửi được. (2) Gửi PROD: mã nhớ 15 phút hay Touch ID thay việc gõ mã (D-15), gõ «PROD» vẫn bắt buộc. (3) Luồng chỉ đọc ở PROD vẫn hỏi xác nhận.
- **Q-D (Secrets) — ĐÃ CHỐT 2026-12-08** («đồng ý cả hai khuyến nghị»): (1) field thường từ PROD chép/gợi ý được sang env khác, nhưng chỉ sau khi đã Show field đó; field bí mật vẫn không. (2) Bỏ trang 1.22 `/secret?cu=1` trong đợt này (AC-392).
- **Q-E (Argo) — ĐÃ CHỐT 2026-12-08** («không áp . để full»): PREPROD chạy trên cụm PROD KHÔNG chịu trần 5 app; trần chỉ áp env PROD (giữ chốt 02/12).
- **Q-F (Waiting) — ĐÃ CHỐT 2026-12-08** («đồng ý, từ chối PROD ở route cũ»): route cũ `/duyet*` từ chối build PROD; nonprod qua route cũ như trước.
- **Q-G (Khung, đội hình) — ĐÃ CHỐT 2026-12-08** («đồng ý cả hai, sửa chu.toml đi»):
  - Tự về env thấp khi rảnh ở PROD: **mặc định bật, 15 phút** với người chưa lưu cài đặt; ai đã tắt thì giữ tắt.
  - `chu.toml` đã sửa: `cau/prod_access.py` cho jig-svc-setup (cạnh `cau/prod_session.py` tới AC-367), `nguon/api/**` cho jig-svc-api (Plan: API không tạo `nguon/api/`, phép kiểm Keycloak ở `man/api/cau/kc_prod.py`; mẫu này gỡ khi đóng PRD). `chu.py kiem` báo «MẪU RỖNG» tới khi tệp được tạo.
  - Test: `chu.toml` để `tests/**` ở `ngoai`, nên test giao chủ bằng danh sách `man/<màn>/tests/TESTS` (và `tests/LOI` cho lõi, Khung). Mỗi chủ thêm tệp của mình theo bảng §5 vào danh sách đó trong AC-390. `tests/e2e_dong_phien*` vào `man/ssh/tests/TESTS`.
- **Lưu ý, không phải câu hỏi.** `/ke-hoach`, `/sm/lap`, `/sm/day-lap` và `/sm/day-thu` ở PROD không đòi gõ env, vì là bước lập kế hoạch. Bước ghi thật sau đó vẫn qua gõ env và mã. Bỏ phiên thì PROD ở các bước này chỉ còn được che bởi việc nút tắt khi token hay quyền chưa ổn.

## 7. Ngoài phạm vi
- Cấp quyền ở Jenkins, Argo, AWS IAM và Keycloak là việc quản trị.
- FR-228, FR-229, FR-231 có PRD riêng và giữ nguyên.
- Lỗi sẵn có, chưa mở AC: `STATUS_KIND` ở Activity thiếu `reveal`, `compare-env`, `paste-fill`, `unapprove-mr`, `close-mr`, nên các dòng này được ghi nhưng Activity không hiện.
