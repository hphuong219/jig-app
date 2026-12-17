# Review PRD v2 «giảm gọi» — jig-lead, 2026-12-17

Kiểu: REVIEW, chỉ đọc. Không sửa prd.md, units.toml, chu.toml. Nhánh release/2.4.4 (02c6c6e). PRD **chưa** qua Q1.
Nguồn đã đọc: yeu-cau.md, goi-chung-song-song.md, tong-hop.md, prd.md, xet-prd/*.md (7 chủ), PRD và plan 12-10. Có kiểm mã ở vài chỗ nghi ngờ (ghi `tệp:dòng`).

Tổng: **6 chặn Q1, 21 nên sửa, 11 nhỏ.** Xếp nặng trước.

---

## A. CHẶN Q1

### A1. Edge do AC dẫn tới không còn định nghĩa ở đâu cả (mục 1, 2, 3)
- **Chỗ:** §1 dòng 14; Edge của từng AC; §5.2–§5.6.
- **Sự thật:** PRD v1 bị ghi đè, mà thư mục chưa commit (`git status`: `?? docs/prds/prd-jig-giam-goi-2026-12-17/`), nên chữ v1 đã mất. Các mã sau vẫn được AC dẫn tới, nhưng tìm cả thư mục không ra định nghĩa nào: **E-G2, E-S2, E-S4, E-S5, E-S7, E-S8, E-A1, E-A4, E-J1..E-J6, E-J8, E-K2, E-K3, E-C1**.
  - xet-prd chỉ bình về các mã đó, kiểu «E-J1 đến E-J6: giữ», «Sửa E-S2…», chứ không chép lại ca.
  - Có mã định nghĩa cũ là **sai**: secret báo E-S2 cũ (status riêng cho từng secret) sai, đáp đúng là «một secret hỏng thì cả lệnh rc ≠ 0». PRD vẫn ghi «E-S2» mà không kèm bản đã sửa.
- **§1 dòng 14** lấy «mọi edge trong xet-prd» làm một phần của AC. Như vậy là lấy luôn những đề xuất PRD đã bác: giữ Filters, AC-694 dùng `mr_rows`, thiết kế AC-709 khác, Close của Waiting. Lấy luôn cả các mã đang trùng nhau (A2).
- **Vì sao chặn:** Authority yêu cầu đúng điều này: «Define luôn các edge case kỹ». Tới lúc LÀM, lead không có gì để chép.
- **Sửa:**
  - thêm phụ lục §5.x ngay trong PRD: một bảng duy nhất, mỗi dòng gồm mã | AC | ca | đúng là | falsifier;
  - đánh số lại một lần cho cả bảng;
  - bỏ câu «edge trong xet-prd là một phần của AC»;
  - commit thư mục PRD để không mất bản nữa.

### A2. Mã trùng: D-123, E-C*, B-* (mục 3)
- **D-123 đã có chủ.** «D-123: bộ não agent Jig», commit `52aeac7`/`b9dbd72`, `.claude/agent-memory/jig-lead/MEMORY.md:136`. PRD dùng lại mã đó cho «bản tuần tự cũ là đáp án». Phải đánh lại D-123..D-130 thành **D-124..D-131**, sửa mọi chỗ dẫn tới, và cả `jig-svc-argo/MEMORY.md:33` (đang dẫn «D-125»).
- **E-C trùng ba nghĩa:**
  - §5.6 dùng E-C5..E-C8 cho AC-506: tạm ngừng, thứ tự khoá, sắp, không lồng pool;
  - §8 dòng 526-527 dẫn «E-C5 của Waiting» (Close 3 GET) và «E-C6 của Waiting» (Git ghi mà Waiting không biết);
  - AC-697 dùng E-C2..E-C4 của cho, trong khi ở `xet-prd/jig-svc-jenkins.md` §4 thì E-C3/E-C4 lại nghĩa là tạm ngừng và thứ tự khoá.

  Lúc chép «đủ edge» theo §1 sẽ chép nhầm.
- **B-* lệch nhau giữa xet-prd và PRD:** jenkins gọi «B-10» thì PRD là B-11; argo gọi B-10, B-11 thì PRD là B-12, B-13. B-1 bỏ trống.
- **Sửa:** gộp vào phụ lục A1, đặt tiền tố riêng cho từng màn (E-W* cho Waiting, E-JW* cho AC-506), rồi ghi một dòng ánh xạ từ mã cũ trong xet-prd sang mã mới.

### A3. AC-701(a) «khung xương vẽ trước» chỉ che chờ: trái lời Authority (mục 1)
- **Chỗ:** AC-701 Việc (a); falsifier «khung xương hiện sau phản hồi đầu tiên»; B-4.
- Authority: «bỏ mọi AC chỉ che chờ», `yeu-cau.md:7`. Khung xương không bớt một lời gọi nào, cũng không rút ngắn lời gọi nào.
- Phần (b), (c), (d) mới giảm thời gian thật.
- **Sửa:** bỏ (a), bỏ falsifier khung xương và B-4. Nếu lead vẫn muốn giữ thì phải thành một câu Q riêng, ghi rõ «chỉ che chờ».

### A4. AC-712 (lõi, đi đầu) thiếu một phần và tự mâu thuẫn (mục 2, 3, 4, 5)
- **Hàm không có thật.** AC-712 ghi «`delete_buffer` và `forget` tăng thế hệ». `cau/runner.py` không có `forget`. Các điểm bỏ đệm thật là:
  - `delete_buffer(lock, every)` (`:656`), kể cả nhánh `every=True` (đăng nhập Argo);
  - `drop_memory` (`:650`, `on_change`);
  - `_settle` pop khi lỗi (`:643`), `_refresh` pop (`:621`).
- **Thiếu phần thứ ba của L-1 (b)** (`xet-prd/jig-svc-loi.md:88`): «single_flight không cho request mới gộp vào lượt bắt đầu trước thế hệ hiện tại».
  - Docstring `memo` (`runner.py:~588`) ghi rõ «`new` … vẫn gộp với lượt đang chạy».
  - Thiếu phần này thì Refresh hay đọc lại ngay sau khi ghi vẫn nhận bản cũ: AC-697 F2, dòng Argo sau ghi (AC-706) và E-0.10 vẫn đỏ chập chờn.
- **Falsifier tự mâu thuẫn.** Falsifier «hai request cùng khoá cùng lúc mà ra 2 lượt đọc» trái với bản sửa đúng: request đến sau `delete_buffer` **phải** mở lượt mới. Sửa thành «hai request **cùng thế hệ** …».
- **«Đổi hành vi: không» chưa đúng.** Nghĩa FR-226 đổi: `new` không còn gộp với lượt của thế hệ cũ, nên có thể có 2 lượt đọc cùng khoá chạy cùng lúc. Người dùng không thấy, nhưng phải ghi ra.
- **Thiếu nhánh «không».** Nếu Q1-1 = không, PRD phải ghi lối (a) của loi: giới hạn đã biết, cửa sổ 1–4 s. Khi đó bỏ ý 3 của E-0.10 và nới AC-697 F2. Hiện không có nhánh này.
- **Test không chạy trong cổng.** Test đặt ở `tests/LOI`, mà `make check` không chạy `tests/LOI` (Makefile:17 chỉ sinh đích từ `man/*/tests/TESTS`, cộng các dòng `kt/tests/*` khai tay). Trái falsifier của AC-711. Xem B19.

### A5. AC-507/AC-520 kế thừa mà chưa XÉT lại, và trái XÉT của chủ (mục 2, 6)
- **Chỗ:** D-127 dòng 51; §4.7 dòng 396; §7 Jenkins, Waiting.
- jig-svc-jenkins: «AC-507 (`doc-url`) **không** nằm trong D-127. Đừng làm kèm» (`xet-prd/jig-svc-jenkins.md:147`). cho hỏi Q-C1. PRD lặng lẽ thêm cả hai.
- Định nghĩa 12-10 của AC-507 («build PROD luôn đọc mới quyền submit lúc POST», «bỏ qua tạm ngừng 15 phút») viết **trước** AC-603. Từ AC-603, quyền submit chuyển sang đệm ở cầu: `nguon/jenkins/client.py:7,199` (`submit_overlays`), `waiting_src.py:45-54`.
  - Chưa chủ nào đối chiếu AC-507 với thiết kế mới này.
  - Plan 12-10 cho AC-507 phụ thuộc AC-377/378, cũng chưa kiểm lại.
- **Sửa:**
  - hoặc bỏ AC-507/520 khỏi D-127 và ghi vào §8;
  - hoặc gọi jig-svc-jenkins và jig-svc-cho XÉT lại riêng hai AC này trước Q1, rồi đưa thành câu Q.

### A6. Q1 thiếu những thứ Authority phải quyết (mục 7)
- **B-9 mở rộng.** §6 ghi «mở rộng thì Authority xem lại» nhưng §9 không có câu nào. Ca nặng nhất: Keychain vừa khoá (máy ngủ dậy) mà Setup và Connections vẫn hiện «Connected» tới 20 s, hoặc lâu hơn nếu E-K3b đúng.
- **B-12 (AC-709).** Đổi env trong 20 s thì sync, health, tag có thể cũ tới 20 s, **không có nhãn**. Authority vừa bác «hiện bản cũ», nên chỗ này phải hỏi, không để «Ghi chú».
- **B-11 / E-J11.** Hạn L của `ke-hoach-doc` chưa có số. Jenkins rất chậm có thể làm hỏng cả kế hoạch, ở chỗ bản cũ chỉ chậm. Cần chốt L (đề xuất ≥ 300 s).
- **Phạm vi bị bớt so với goi-chung mà Authority đã gật:**
  - S5 `Filters`: AC-702 bỏ;
  - S8 Keychain 4 → 1: D-126 nói không có lợi;
  - g: AC-696, đã có Q1-4.

  Cần một câu gom lại để Authority thấy cả ba.
- **Câu Authority hỏi lại chưa trả lời.** Về TLS và credential SSO, Authority hỏi «Cần đo gì, expected kết quả như thế nào». PRD §1 và §8 chỉ ghi «đo trên Mac trước, PRD riêng». Cần một mục ngắn: đo gì, đo thế nào, ngưỡng nào thì làm. Ví dụ: số bắt tay TLS trên một lượt bảng Argo và Jenkins, ms mỗi lần bắt tay qua VPN; ngưỡng làm là tiết kiệm > X% thời gian lượt.
- **Thêm câu cho A3 (khung xương), A5 (AC-507/520) và B17 (AC-501).**

---

## B. NÊN SỬA

### B1. AC-706: «tên chỉ lấy từ argo-tv» mâu thuẫn E-A7
- Việc ghi «không lấy tên do trang gửi». E-A7, được dẫn ngay trong AC, lại cần đọc **đúng app=** khi một repo có nhiều app.
- Theo Argo: trang gửi `app=`, cầu chỉ nhận khi `_member(app) == (repo, ENV)`.
- Còn thiếu so với xet-prd argo §1:
  - lô (`hardRefreshMany`, lô Sync, lô Restart) **giữ một `load(true)`**;
  - đường lỗi (POST Sync hỏng, `doi`) giữ `load(true)`;
  - `hard_refresh` bỏ cả khoá `argo-bang:ENV:repo:app`;
  - phân loại lỗi 403/404 theo từng request, không theo stderr chung;
  - falsifier: Jenkins `/jenkins/argo` 1 repo đi đường theo tên; dòng khác trong DOM bị đổi; Argo giả có chế độ 403;
  - `argo_midnight.test.cjs:295-321` (FR-193 «xong thì đọc lại cả bảng») phải viết lại.
- B-7 còn thiếu:
  - chỉ áp cho **một app**;
  - «Read HH:MM», bộ lọc, thứ tự sắp, ghi chú `trung`/`khong` không cập nhật;
  - Jenkins `/bang` và `/argo/quyen` không gọi lại.

### B2. AC-709 thiếu so với thiết kế của Argo
- Thiếu:
  - `new` (`moi=1`) phải bỏ qua `argo-ds`;
  - lệnh con chỉ đọc tree;
  - cờ `--cum` chỉ do cầu gửi, để `anh.py` (Jenkins) giữ khuôn;
  - `memo` một khoá theo cụm, không ghi thẳng `runner.memory` cho từng env (loi 1c);
  - điểm bỏ đệm cụ thể, gồm `login.py:78,:99` với `every=True`.
- Falsifier còn thiếu:
  - SIT lạnh mà số GET tree > số app của SIT;
  - sau Sync, `load(true)` lấy sync cũ từ `argo-ds`;
  - đổi «PREPROD uses» trong lúc đệm còn hạn;
  - `/jenkins/argo` có khoá `khac`.

### B3. AC-690: falsifier không quyết được, ngưỡng sát
- «> 3 GET mỗi repo (≤ 1 nếu có lớp gộp tree)» để người làm tự chọn ngưỡng. Phải chốt (i) wrapper tree hợp, hay (ii) ≤ 3 GET.
- **Phụ thuộc dữ liệu chưa ghi:**
  - gate → kế hoạch: `root` lấy từ `GATE_LINE` của log gate, `man/jenkins/cau/jenkins.py:166-176`;
  - trong mỗi repo: `tham-so` → `trigger` → `state`, `:172-183`.

  goi-chung §Jenkins thiếu hai dòng «Tuần tự» này.
- **Ước tính:** gate (2 vòng × 0,3 s) + kế hoạch (2 vòng × 0,45 s) + 2 lần khởi con ≈ 1,7–1,9 s, sát ngưỡng 2,0 s trên .203 dùng chung. Ghi rõ ước tính, hoặc chọn (i).
- Danh sách test thiếu `jenkins_ghi_prod.py` và `tests/e2e_gop_kho.py`.
- Thiếu «PAUSE tắt cho `ke-hoach-doc`» (E-0.5 jenkins).

### B4. AC-691: chữ «thêm `actions[_class,causes[...]]`» dễ làm mất `parameters`
- Ghi đúng tree đầy đủ `actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]` (`jenkins_cfm.py:309-310`).
- Thêm đo `status_table("")` (E-J9).

### B5. AC-698 thiếu edge chính
- Thiếu E-S1b: key không còn trong tệp giữa `/sm/luu` và `/sm/day-thu`. Skill trả `items` rỗng, và trang **không được** báo «AWS already has this value» (`sm.js:1040`).
- Thiếu kiểm `keys` theo `SECRET_NAME`: ≤ 1 key, phải có trong tệp, sai thì «Invalid request.».
- Thiếu falsifier chứng minh B-3: một secret khác AccessDenied mà vẫn báo «Could not compare».
- Thiếu việc sửa `sm_dien.test.cjs:275`.

### B6. AC-699: golden của E-S2 phải ghi tường minh
- Golden đúng: một secret hỏng thì cả lệnh rc ≠ 0, câu `sm.py:378` (`aws_sm.py:631-637`).
- Thêm E-S2b (đủ khoá của plan: account, file_sha256, …) và E-S2c (thiếu skill thì `so` cũng hỏng).

### B7. AC-700: chữ Việc chưa theo xet-prd
- Việc vẫn ghi «khởi kiểm quyền trước `sm_push_plan`». Phải là: `secrets()` → `_rights(wait=False)` chạy trong luồng `owner.spawn`, **song song** với plan. Lý do: danh sách lạnh ở `midnight.py:442`.
- Thêm E-0.14: không chờ luồng khi đang giữ `sm_lock`.

### B8. AC-703: hai chủ đề nghị trái nhau về chỗ đặt khoá
- loi đề nghị đặt khoá ở `cau/export.py` (Setup). secret đề nghị khoá phía Secrets, `export.py` không đổi (E-S8c). PRD theo loi mà không ghi vì sao.
- Nếu khoá đặt ở `export.py` thì phải định nghĩa nút xuất của Setup (`setup_export`, `cau/export.py:44`, đọc giá trị trả về) khi đang có lượt nền: chờ, gộp, hay báo bận? Đây là rủi ro chéo màn.
- Thiếu:
  - E-S8d: gọi `export.run_export` lúc chạy, vì các test vá theo tên (`sm_repo_dung.py:106-113`, `tests/cai_dat.py:1222-1272`);
  - E-S8b: chạy sau khi nhả `sm_lock`.
- **Q1-2:**
  - phương án (b) «chỉ dòng ở Activity» cũng cần vo (`STATUS_KIND`). PRD chỉ ghi vo cho (a);
  - đề xuất (a) là **thêm tính năng** trong một PRD tốc độ (secret đề nghị (c)). Nên đề xuất (c) hoặc tách ra;
  - L-9 bắt luồng nền tự bắt lỗi và ghi nhật ký ở mọi phương án.

### B9. AC-701 thiếu falsifier và hợp đồng chéo màn
- Thiếu falsifier «mở màn chạy > 1 tiến trình `who` cho cùng profile» (`sso.sts` chưa có single-flight, `sso.py:114-145`).
- (d) «có profile quá hạn mà đọc config > 1 lần» trái số của secret (≤ 2, trừ khi truyền `items`). Phải chọn.
- Hợp đồng với vo (`sso.profiles/sts/forget/session_ok`, `cau/connections.py:73,78`) chưa có trong E-0.12.

### B10. AC-702 thiếu edge
- E-S7b: `CreatedDate` khi không có `LastChangedDate`.
- E-S7d: Refresh bỏ cả đệm ARN lẫn `sm-ds`; lượt nền AC-451 dùng đệm ARN; có khoá và trần kích thước.

### B11. AC-707 thiếu so với xet-prd argo
- Dùng lại `/argo/vi-sao?phan=aws`: không phải thêm SCOPE, không phải thêm đáp giả 1:1.
- Đọc bằng `read_target`, không dùng `read_target_doc`.
- Rút khoá bằng cùng hàm với `secret_rows` (`argo_token.py:643-656`).
- `dang-nhap` thì ô hiện `why_(k)`.
- Thêm E-A4b.
- B-8 thêm: mở Log tốn thêm 1 `log-dich`; khoá AWS có thể «—» tới lần đọc bảng kế tiếp.

### B12. AC-506: E-C1b của cho chưa chốt
- Lỗi một build thì giữ tiền tố tới build lỗi đầu tiên (như cũ), hay giữ mọi build đọc được? Chưa chốt thì golden chưa có. Chọn cách thứ hai thì phải vào §6.
- Ghi rõ D-125 «mỗi cụm» là câu trả lời cho Q-P1.

### B13. AC-693
- Thiếu falsifier cho nhánh `check=True`: `mr-mot --kiem` > 2 GET, hoặc 2 GET không chạy gối nhau (cho §3.1).
- «Đã xác nhận» mâu thuẫn với «còn phải kiểm trên GitLab thật». Ghi: không phát hành trước khi E-G1 được kiểm trên Mac.
- Thêm falsifier thời gian > 1,0 s.

### B14. AC-694 thiếu falsifier và một bẫy
- Thiếu falsifier: chi tiết trả 500 thì câu «… Nothing was closed.» và không PUT.
- Thêm ca `close` vào `do_toc.py`.
- Bẫy rẽ nhánh ở `gl_cmd.py:456`.

### B15. E-0.12 thiếu bên dùng chung
- Bên gọi `argo.why` cho AC-707/708: `argo_xoa:55,:342`, `argo_hoi:154`, `argo_log._why_pod`.
- `tests/jk_argo_loi.py`.
- Hợp đồng `sso` (vo).
- E-K8: kho thử không đệm. Nếu đệm thì 4 e2e chỉ đỏ trên Mac.
- Hợp đồng `mr_rows(check=True)` theo cho §2.5.

### B16. Q1-7 sót tệp mồ côi, và một tệp hai chủ cùng sửa
- Thêm (đã kiểm `chu.py ai`): `tests/e2e_gop_kho.py`, `tests/khung_huy.py`, `tests/sm_dien.py`, `tests/e2e_secret_midnight_gia.py`, `tests/jk_argo_loi.py`, `tests/fake_security.py`.
- `tests/pham_vi.py` bị **hai chủ** cùng sửa: Jenkins ở AC-690, Secrets ở AC-699 (`:262`). Giao cho Jenkins thì Secrets phải mở AC phụ, hoặc xếp tuần tự.

### B17. AC-501 (pyc) bị sót
- Đã duyệt ở 12-10 nhưng chưa làm: `app/main.swift:1560` vẫn đặt `PYTHONDONTWRITEBYTECODE=1`.
- Mỗi lời gọi là một tiến trình Python mới, nên AC này giảm thời gian **mọi** lời gọi của bốn màn.
- Đưa thành câu Q.

### B18. D-125 mâu thuẫn AC-708
- D-125 ghi «pool pod chạy sau khi pool ngoài xong». AC-708 ghi «sau khi có tree». Theo AC-708, pool pod chồng lên events và can-i, tối đa 3 + 8 luồng.

### B19. AC-711 tả sai cách `make check` chọn test
- AC-711 ghi «make check chỉ chạy đường `man/…`». Sai: Makefile còn có các dòng `kt/tests/*` khai tay. `nguon/*/TESTS` và `tests/LOI` thì không tự chạy.
- Ghi đúng cách khai test mới ở `tests/` (AC-712, `tests/keychain.py`).

### B20. L-2 chưa có phép kiểm
- Kiểm tĩnh `ThreadPoolExecutor` trần trong cầu (mẫu `clean_env` của AC-644) chưa vào PRD. D-128 chỉ có luật, không có test giữ luật.

### B21. AC-705: khoá nhớ chưa đúng
- Khoá phải là `(realpath(aws), mtime, size)`, vì `aws` thường là symlink của Homebrew.
- Không nhớ kết quả `(0,0)` (`sso.py:204-207`).

---

## C. NHỎ
- C1. Khoảng AC-688/689 bỏ trống: kiểm chúng chưa được giữ ở worktree khác (`jig-app-focus`, `jig-app-td-241`).
- C2. Nếu Q1-4 = giữ AC-696 thì phải thêm lại:
  - B-1/B-1b: mất `JIG_KIEM_LAI`; tag có thể gắn vào commit cũ; mất việc làm ấm `bang:SIT`;
  - falsifier `/jenkins/hang?env=SIT`;
  - sửa dòng `mr.py:182`.
- C3. Q1-6 nên dẫn: Authority đã chốt Q1-4a ngày 12-10. Đây là câu xin lật một quyết định.
- C4. B-13 thêm `find_app` (đường lạnh của mọi kế hoạch ghi).
- C5. E-A16 (AC-514 trúng đệm Why? ít hơn sau AC-707).
- C6. B-9: thêm danh sách «không đổi» của setup §4 mục 4.
- C7. AC-695: route `_num(q,"pl")`, `mau_mr.cjs`, khẳng định `pl=` trong `git_midnight.test.cjs`.
- C8. L-5: Argo gọi con bằng `subprocess.run`, nên Cancel không dừng được. Chỉ ghi lại.
- C9. B-5: thêm ý «secret bị từ chối không đệm, nên quyền mới cấp hiện ở lượt list kế tiếp».
- C10. Docstring `nguon/gitlab/client.py:2` (việc của git, sau AC-697).
- C11. Vận hành: `../shield/chu.py` không tồn tại. Bản chạy được là `../factory-agent/shield/chu.py`. Sửa `chu.toml`/khuôn hoặc `van-hanh.md`.

---

## D. Thứ tự và rủi ro chéo màn (chuẩn bị Plan)
1. **AC-712 trước mọi AC có e2e** (làm mất e2e). Nếu có AC-501 thì đi cùng đợt e2e Mac đầu tiên.
2. **Keychain:** AC-502 (Setup) → AC-503 bước 1 (khoá theo tên, E-K6) → phần Argo của 502/503.
   - AC-708/710 thêm luồng trong `argo_token`. Chúng phải đọc `ARGO_PROD_TOKEN` trước khi mở pool, hoặc đi sau AC-503 bước 1.
   - Sửa ca gián điệp SSH (`ssh_gitlab_login.py:1690`) phải vào cùng đợt với AC-502, nếu không ca đó xanh giả.
3. **Jenkins** (một chủ, chung `jenkins_cfm.py`): AC-690 → AC-691 → AC-692 → AC-506 (→ AC-507 nếu giữ).
   - Sau AC-691: chạy lại `man/secret/tests/sm_cmp_jenkins.py` và test Git `tag.py`.
   - Sau AC-506: chạy lại `cho_duyet.py`.
4. **Git và Waiting:** AC-693/694/695 (git) và AC-697 (cho) không chung tệp. Chạy lại `cho_duyet.py` sau mỗi AC đụng `gl_cmd.mr_rows`, vì AC-695 thêm khoá `pipeline_id` vào hàng Waiting nhận.
5. **Secrets** (chung `midnight.py`/`sm.py`/`sm_ds.py`/`sso.py`), làm tuần tự:
   - AC-698 → AC-699 → AC-700;
   - AC-701c và AC-516 cùng `sso.sts`/`remember` (E-S12/E-S14);
   - AC-702 và AC-516 cùng `sm_boto`.
   - AC-703 cần Setup làm khoá trước, cộng vo nếu Q1-2 = (a) hoặc (b).
6. **Argo** (chung `argo.py` `table()`, cờ `app-bang`): AC-513+706 cùng một commit → AC-707 (thêm khoá `tree_summary`) → AC-709 → AC-708/710.
   - Sau 706/709: chạy lại `jenkins_argo.test.cjs`, khối JK-ARGO, `tests/jk_argo_loi.py`.
7. **Tệp chung hai chủ:** `tests/pham_vi.py` (Jenkins AC-690, Secrets AC-699). Xếp tuần tự hoặc dùng `git add -p`.
8. **AC-711:**
   - đo fd và trần WebKit khi mở 3–4 màn cùng lúc, đo sau AC-712;
   - phần đo trên Mac do Authority chạy: E-G1, E-G12, 403 của Argo, RAM của Compare, E-K3b;
   - AC-693 không phát hành trước khi E-G1 được xác nhận.

## E. Mục 5: các chỗ «không đổi» mà thật ra có đổi
- **AC-712:** đổi nghĩa FR-226 (A4).
- **AC-706:** nhiều hơn những gì B-7 đang ghi (B1).
- **AC-707:** B-8 thiếu ý Log (B11).
- **AC-506:** phụ thuộc E-C1b (B12).
- **AC-693:** đúng chỉ khi E-G1 đúng trên GitLab thật.
- Đã kiểm mã, các «Trước» sau là đúng:
  - B-6 (lỗi xuất không báo ở đâu);
  - B-2 (`man/cho/cau/mr.py:51` gọi `gl.mr_list(True)`, `:74` chỉ `delete_buffer("mr")`);
  - B-13 (`man/argo/cau/argo.py:25` timeout 90);
  - đường gate → kế hoạch (`jenkins.py:166-183`).
