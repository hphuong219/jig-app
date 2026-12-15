# PLAN prod-theo-nguon.md (D-80): phần jig-svc-setup, 2026-12-11

Cây: jig-app @00a0a44 (feat/bo-phien-prod-2026-12-08). Dòng `tệp:dòng` theo HEAD này. AC-417 đổi số dòng sau khi gộp origin/v2.2.0 (f9f79f9 AC-465 chưa có ở nhánh, `git merge-base --is-ancestor f9f79f9 HEAD` = không).
Đã thử nhanh (worktree tách ở scratchpad, đã gỡ): `dung()` mới theo URL/profile, chạy 9 tệp test có prod_access. Kết quả: 6 tệp của chủ khác xanh, **1 tệp đỏ** là `man/argo/tests/argo_prod.py:168` (xem AC-410, phụ thuộc), cùng 2 tệp của Setup (đỏ đúng dự kiến, sửa trong AC-410).

## 0. Hợp đồng chốt cho chủ khác (AC-410)

```
prod_access.register(nguon, fn, nen=True, quen=None, co=None)
    co(ws: str) -> bool: «đã cấu hình». Chỉ đọc tệp hay biến: không mạng, không tiến trình con, không chặn, không đệm.
    Hàm co ném lỗi thì tính là False.
    Gọi register lại mà không truyền co: co về mặc định (bẫy cách ly test).
prod_access.cau_hinh(ws, nguon) -> bool      # thứ tự (ws, nguon) như dung/one. ws là mã workspace.
prod_access.cau_hinh_ds(ws) -> {"jenkins": b, "argo": b, "aws": b, "keycloak": b}
prod_access.dung(ws, nguon) == cau_hinh(ws, nguon)   # giữ tên: cau/connections.py:106, nguon/aws/prod.py:77 không phải sửa
```

Mặc định khi chủ nguồn không truyền `co`:
- **jenkins, argo:** `bool(to_chuc.cluster_url(nguon, "prod"))`. Thứ tự đọc là biến môi trường, rồi Setup, rồi devops.env (Q1-P7). URL là của cả máy, không theo ws.
  - Lead chốt 2026-12-11: Jenkins và Argo được truyền `co=` (vd `cum.prod_configured`, `client.prod_configured`). Không truyền thì dùng mặc định này. Hàm của chủ phải cùng luật URL; falsifier `cau_hinh(ws,"argo") == cum.prod_configured()` giữ hai bên không lệch.
  - Tên kw đã chốt là `co=`, không phải `cau_hinh=` như XÉT của Jenkins (xet/…-jenkins.md:10).
  - Thứ tự tham số là `cau_hinh(ws, nguon)`, không phải `(nguon, ws)` như XÉT của Waiting (xet/…-cho.md:20).
- **aws:** `env_profile.read()[ws].PROD` (profile PROD). Đây chỉ là luật tạm tới AC-416.
  - Secrets truyền `co=nguon.aws.prod.cau_hinh` (có profile PROD hoặc có tệp env PROD đã lưu) ở `man/secret/cau/__init__.py:14`.
- **keycloak:** False. API truyền `co=` theo luật «`kc.server` + `realm.PROD`» (mặc định đã duyệt).

Mặc định luôn đúng cho mọi ws (kể cả ws = "" ở test). Mất luật cũ «Project khai PROD» và «PREPROD uses PROD». PREPROD trên cụm PROD mà chưa có URL thì dòng là khong_dung, còn `cluster_state` báo Not set.

Khuôn dữ liệu ra (GET /setup/prod, khoá `prod_access` của /setup/m, one()):
- Mỗi dòng `ds[i]` có thêm `"co": bool`.
  - `co` KHÔNG thuộc `KHOA` (C-PROD-1 của chủ nguồn giữ nguyên). Nó là khoá do prod_access thêm lúc đọc, như `kiem_lai`, và không vào `_cache`.
  - `co == False` ⇔ `trang_thai == "khong_dung"`.
- `view()` có thêm `"co": {nguon: bool}` theo NGUON.
- `peek()` không thêm `co`.
- `ly_do` của khong_dung đổi theo nguồn:
  - jenkins: «No Jenkins PROD address. Add it in Setup › General.»
  - argo: «No Argo CD PROD address. Add it in Setup › General.»
  - aws: «No AWS PROD profile or saved PROD env file.»
  - keycloak: «No Keycloak PROD settings in API.»
- Trang (vo `JIG.withProd(envs, co)`) đọc `row.co` hay `view.co`. prodGate (`ui/jig.js:288`) không phải đổi.

Không có route mới và không có trạng thái cấp module mới (`co` nằm trong tuple của `_dang_ky`), nên **không cần dòng pham-vi.md và không cần MAC_GET**. Nếu lead muốn chữ đúng thì sửa mô tả dòng `prod_access._dang_ky` (pham-vi.md:127) thành «phép kiểm và hàm co của 4 chủ nguồn». Không bắt buộc.

## AC-410 (FR-242): «đã cấu hình» theo nguồn ở prod_access. Cỡ M

**Sửa:**
- `cau/prod_access.py`
  - `:1-7`: docstring thêm `co`.
  - `:33`: `_dang_ky` thành `nguon -> (fn, nen, quen, co)`.
  - `:49-53`: `register(..., co=None)`.
  - `:56-65`: `dung` thay bằng `cau_hinh`, `cau_hinh_ds`, và `dung = cau_hinh`. Bỏ `import du_an` (:15) và `THEO_CUM` (:26) nếu không còn dùng.
  - `:127-128`: `_mot` nhận khong_dung với `ly_do` theo nguồn, và gắn `co` vào mọi dòng trả ra (cả dòng cache, chép bản sao).
  - `:148-154`: `view` thêm `co`.
- `man/setup/cau/__init__.py:82` và `man/setup/cau/midnight.py:765`: không đổi (trả nguyên view).

**Test receipt:**
- `man/setup/tests/prod_access.py`
  - Viết lại ca 2, 2b, 3 (:126-150): bỏ «Project có PROD» và «PREPROD uses PROD». Đặt URL bằng `to_chuc.save`/`JENKINS_PROD_URL`.
  - Sửa ca 10 (:125) thành `set(r) - {"co"} == set(KHOA)`.
  - Thêm khối `check("AC-410", …)`, các ca sau:
    - **F1** «cau_hinh_ds không gọi tiến trình con hay mạng»: giả `subprocess.run/Popen`, `socket.socket`, `urllib.request.urlopen`, `owner.spawn` đều ném lỗi.
    - **F2** «xoá URL Jenkins PROD thì co False ngay, dòng khong_dung, không đệm»: lưu URL, đọc, xoá URL bằng to_chuc.save, đọc lại.
    - **F2b** «URL chỉ có trong devops.env (Q1-P7) cũng tính»: ghi `$DEVOPS_TOOL_HOME/devops.env` có `JENKINS_PROD_URL=`.
    - **F3** «Project `"prod": true`/envs có PROD, không URL: argo khong_dung. Project không PROD, có URL: argo kiểm (dang_kiem → kết quả fn)».
    - **F4** «aws: co giả (chỉ tệp) True, không profile: dòng aws khác khong_dung, fn aws được gọi». Thêm vế «co ném lỗi thì False».
    - **F5** «cau_hinh_ds không đổi `_cache`/`_dang`/`_gen`, không gọi fn».
    - **F6** «keycloak không đăng ký co: khong_dung; đăng ký co=True: chua_kiem (nen=False)».
    - **F7** «mỗi dòng view/one có `co`, `view()["co"]` đủ 4 khoá, `co` không vào `_cache`».
    - **F8** «register lại không co: co về mặc định».
    - **F9** (lead chốt) «`cau_hinh(ws,"argo") == cum.prod_configured()`, và jenkins tương tự với `client.prod_configured`, ở cả hai trạng thái có và không có URL». Test chạy hai trường hợp:
      - đăng ký thật (nguon/argo/cum nạp được từ test của Setup, không phải man.secret: ranh_gioi không cấm);
      - đã gỡ `co`, rơi về mặc định.
      Ca này chờ `prod_configured` có (AC-412/413). Trước đó, so với `bool(to_chuc.cluster_url(..,"prod"))`.
- `man/setup/tests/setup_cau.py`, khối AC-364/365 (:328-:406)
  - Đặt URL Jenkins/Argo PROD trong to-chuc giả (`CAU_TO_CHUC_TEP`, :24) trước khối.
  - Keycloak giả `co=lambda ws: True` để giữ `tong == 4`.
  - Thêm một `check("AC-410", "GET /setup/prod có co theo nguồn …")`.

**Lệnh receipt:** `python3 tools/bien_lai.py AC-410 man/setup/tests/prod_access.py man/setup/tests/setup_cau.py`

**Falsifier sẽ thử (mutation, không commit):**
- (a) `cau_hinh` gọi `subprocess.run(["true"])`: F1 phải đỏ.
- (b) đệm kết quả `cau_hinh` 60 s: F2 phải đỏ.
- (c) giữ vế «Project có PROD» trong dung: F3 phải đỏ.
- (d) bỏ lời gọi `co` của aws: F4 phải đỏ.
- (e) `cau_hinh_ds` gọi `view()`: F5 phải đỏ.

**e2e:** không có (thuần cầu). Bộ hồi quy chủ khác nên chạy cùng: `man/argo/tests/argo_prod.py`, `man/jenkins/tests/jenkins_san_sang.py`, `man/secret/tests/sm_midnight.py`, `tests/cum_prod.py`, `tests/ket_noi.py`, `tests/nhat_ky_prod.py`, `man/argo/tests/argo_cau_midnight.py`. Thử nhanh đã xanh, trừ argo_prod.py:168.

**scope (units.toml):** `["cau/prod_access.py", "man/setup/tests/prod_access.py", "man/setup/tests/setup_cau.py"]`

**Phụ thuộc:**
- Không chờ AC nào. Phải làm TRƯỚC AC-411..416.
- **Chủ khác cùng commit hoặc cùng đợt:**
  - `man/argo/tests/argo_prod.py:168` (AC-379 «workspace không dùng cụm prod thì dòng argo khong_dung») đỏ khi AC-410 vào, vì nay có URL thì không còn khong_dung. Đúng D-80 (Argo Q-A2). Hai cách:
    - (i) lead giao jig-svc-argo sửa ca đó trong cùng đợt, tốt nhất ngay trước commit AC-410;
    - (ii) lead cho phép đưa `man/argo/tests/argo_prod.py` vào scope AC-410 và tôi sửa đúng một check.
  - Tôi đề nghị (i).
- **Khe chuyển tiếp từ AC-410 tới AC-412/413/416:** thanh env còn PROD theo Project, nhưng dòng không URL nay là khong_dung, và prodGate coi khong_dung là bật (`ui/jig.js:288`). Nút ghi PROD Jenkins/Argo khi chưa URL vẫn bị cầu chặn ở `cluster_state` (Not set), nên không có lời gọi PROD thật. Dù vậy, nên gộp AC-410 → 411..416 cùng một đợt merge.

**Cỡ:** M. Không chạm lõi. Không cần thêm stack.

## AC-417 (FR-245): bỏ ô tick PROD ở form Workspace và All projects. Cỡ S–M

**Trước khi làm:** lead gộp origin/v2.2.0 (có AC-465 f9f79f9, e874ead) vào nhánh. Nếu không gộp trước, lần gộp sau sẽ đem ô `data-proj-prod` về. Số dòng dưới đây theo HEAD 00a0a44 và sẽ lệch +~19 dòng ở vùng wsForm sau khi gộp.

**Sửa `man/setup/trang/setup.js`:**
- `:73` `mapEnvs` luôn có PROD (hộp Profiles `:776` cũng luôn có hàng PROD).
- `:948` bỏ `prod`, `prodSent`.
- `:957-959`:
  - bỏ `hasP`/`prodOn`;
  - `envs()` = env thấp của Project + `'PROD'` luôn có khi có Project (hàng profile).
  - Chip Environments chỉ còn env của Project (lọc PROD).
- `:990-994`:
  - bỏ ô `data-ws-prod`;
  - bỏ chip PROD ở All projects;
  - bỏ câu «This project has PROD jobs: tick PROD to use them.» (bỏ hẳn, mặc định đã duyệt Q-3);
  - bỏ `seen`, `pb.onchange`.
- `:1043`, `:1054-1056`: bỏ `wantProd/hadProd` và POST `/du-an/prod`.
- `:1060`: bỏ luật «bỏ tick thì xoá profile PROD». Chọn «—» ở hàng PROD thì Save gửi `workspaces.<id>.PROD: ""` (đường `aws` đã có).
- `:1083`: `prodSent` thay bằng «profile PROD đổi (đặt hoặc xoá)» → `reloadTools(TOOL_FRAMES)`.
- Khối AC-465 sau gộp: bỏ `pp/ownP/lone/tickOf/flips`, ô `data-proj-prod` ở projRow, và khối POST `/du-an/prod` theo nhóm.

**Sửa tệp khác:**
- `man/setup/trang/setup.css`: bỏ `.st-wsf-prod` (và luật của AC-465 sau gộp).

**Test receipt** `man/setup/tests/setup_midnight.test.cjs`:
- Sửa các ca M-ST15 `:600-616` (`:612` bỏ assert `/du-an/prod`), AC-334 `:700-735`, AC-461 `:738-768`, cùng 5 ca AC-465. Các ca AC-461/AC-465 đổi tên hay gỡ vì hành vi bị huỷ, để `bien_lai` không bắt mã cũ.
- Thêm `test('AC-417: …')`:
  - **G1** New, Edit, All projects không có `[data-ws-prod]`, `[data-proj-prod]`;
  - **G2** Save ba kiểu (không chạm gì; chọn profile PROD; chọn «—») không có POST `/du-an/prod`;
  - **G3** Project không khai PROD vẫn có `[data-aws="PROD"]`, liệt kê mọi profile, không đoán;
  - **G4** chọn «—» → `workspaces.<id>.PROD: ""`; đổi profile PROD → nạp lại các màn (jigNapLai/reloadTools);
  - **G5** nguồn setup.js không còn chuỗi `du-an/prod` (đọc tệp trong test).

**Lệnh receipt:** `python3 tools/bien_lai.py AC-417 man/setup/tests/setup_midnight.test.cjs`

**Falsifier sẽ thử:**
- trả lại ô `data-ws-prod`: G1 phải đỏ;
- trả lại POST ở :1056: G2/G5 phải đỏ;
- `mapEnvs` lại theo `hasProd`: G3 phải đỏ;
- bỏ reloadTools khi profile PROD đổi: G4 phải đỏ.

**e2e (chỉ nêu):** `make do-1-1-mac MAN=setup TRANG_THAI=workspaces CONG=8577` trên Mac (lệch M-ST15 đã miễn trừ).

**scope:** `["man/setup/trang/setup.js", "man/setup/trang/setup.css", "man/setup/tests/setup_midnight.test.cjs", "man/setup/tests/setup_proto.test.cjs", "tests/proto/mien_tru.json", "docs/prds/prd-jig-midnight-prototype-2026-11-30/kiem-ke/setup.md"]`

**Phụ thuộc:**
- Gộp v2.2.0 (AC-465) trước.
- Làm cùng đợt với AC-418 (vo gỡ `du_an.set_prod`, `project.prod_set`). Lý do: Setup bỏ ô trước mà du_an còn đọc `"prod"` thì Project đã bật PROD không còn chỗ tắt.
- AC-411 phải lọc `"PROD"` cũ trong `envs` của Project thường (du_an.py:329 ghi thẳng vào envs).
- `man/setup/tests/tim_du_an.py:141-147` (test prod_set) là tệp của Setup nhưng thuộc hành vi AC-418. Đề nghị đưa tệp này vào scope AC-418 của vo và sửa cùng commit gỡ `set_prod`.

**Lead phải thêm:**
- Một dòng miễn trừ prototype M-ST mới ở §9 `docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md` (sau M-ST17; kiểm v2.2.0 xem M-ST18 đã dùng chưa). Nội dung: «form Workspace và All projects không còn ô PROD; PROD theo nguồn (D-80); hàng profile AWS PROD luôn có».
- Có dòng đó rồi tôi mới thêm khoá vào `tests/proto/mien_tru.json` và dòng `kiem-ke/setup.md` mục G.

**Cỡ:** S–M. Không chạm lõi (route `/du-an/prod` gỡ ở AC-420 của loi). Không cần thêm stack.

## AC-419 (FR-243/246): Connections và General theo URL, không theo «Project có PROD». Cỡ S

**Sửa `man/setup/trang/setup.js`:**
- `:72`: `hasProd` chỉ còn nghĩa AWS (`!!awsMap().PROD`). Đổi tên thành `awsProd` để không ai dùng nhầm cho Jenkins/Argo.
- `:226`: `counted` của phần prod = có URL (`!!url`), không theo hasProd.
- `:271`: `prEnvs` luôn có PROD, cộng PREPROD khi PREPROD uses PROD.
- `:272`, `:274`: bỏ «No PROD env in <ws>…» / «No PROD env in this workspace».
- `:396-397`: `off` của phần prod = không URL (nhánh `!url` đã có). Bỏ `!hasProd()`.
- `:658`: chữ khong_dung = `r.ly_do` (theo nguồn của AC-410), thay «Not used in <ws>».
- `:665-667`: `none` = mọi dòng `co === false`. Câu mới: «No PROD source is set up. Add a Jenkins or Argo PROD address in General, or an AWS PROD profile in Workspaces.»
- `:1126`: giữ nguyên.

**Sửa tệp khác:**
- `man/setup/tests/setup_dom.cjs:35,60`: `paFx` thêm `co` (nguồn không nêu → `co: false`, khong_dung).

**Test receipt** `man/setup/tests/setup_midnight.test.cjs`, thêm `test('AC-419: …')`:
- **H1** Project không PROD, không profile PROD, có URL Jenkins PROD: phần `[data-u="jenkins:prod"]` không có `.off`, ô token PROD bật, `counted` vào tổng «x/y connected»;
- **H2** không URL, không profile: hộp PROD access có `[data-pa-none]` với câu mới;
- **H3** epChips «PROD address is used by» có chip PROD;
- **H4** dòng khong_dung hiện `ly_do` theo nguồn, không «Not used in».

**Lệnh receipt:** `python3 tools/bien_lai.py AC-419 man/setup/tests/setup_midnight.test.cjs`

**Falsifier sẽ thử:**
- giữ `!hasProd()` ở :396: H1 phải đỏ;
- `prEnvs` lọc theo `W.envs`: H3 phải đỏ;
- câu cũ ở :667: H2 phải đỏ.

**e2e (chỉ nêu):** `tests/e2e_setup_prod_wk.sh` (AC-365, WK trên Mac, chạy nền) với to-chuc giả có URL Jenkins PROD và Project không PROD.

**scope:** `["man/setup/trang/setup.js", "man/setup/tests/setup_midnight.test.cjs", "man/setup/tests/setup_dom.cjs", "tests/e2e_setup_prod_wk.sh"]`

**Phụ thuộc:** AC-410 (`co`, `ly_do` theo nguồn). Làm cùng đợt AC-411: trước AC-411 thì `W.envs` còn PROD và H1 vẫn qua một phần. AC-417 và AC-419 cùng sửa setup.js nên làm tuần tự (417 trước vì phải gộp v2.2.0).

**Cỡ:** S. Không chạm lõi. Không cần thêm stack. Không cần dòng pham-vi.

## Thứ tự đề xuất trong phần Setup
1. AC-410 (cùng đợt: argo sửa argo_prod.py:168).
2. Gộp v2.2.0.
3. AC-417 (cùng AC-418 của vo).
4. AC-419 (sau AC-411).

## Câu hỏi còn mở
Không có câu hỏi cho Authority (Q-1, Q-2, Q-3 đã có mặc định duyệt). Lead cần chọn (i) hay (ii) cho argo_prod.py:168, và chọn chủ sửa tim_du_an.py:141-147.
