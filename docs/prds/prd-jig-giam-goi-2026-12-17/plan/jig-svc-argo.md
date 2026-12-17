# Plan — jig-svc-argo (màn Argo), PRD giảm gọi v3.2, 2026-12-17

Nhánh release/2.4.4 (dbd6f7c). Mã Argo không đổi từ d5c892d (`argo_token.py`, `man/argo/**`, `nguon/argo/**`), nên số dòng dưới đây đúng với mã hiện tại.
AC của Argo: AC-708, AC-710, AC-707, AC-706 + AC-513 (một commit), AC-514, phần Argo của AC-502 và AC-503. **AC-709 để ngoài** (Q1-4 chỉ (a)): không lập plan.
Đổi stack: **không**. Chỉ stdlib Python (`concurrent.futures`, `threading`, `io`), JS thuần.

## 0. Thứ tự, phụ thuộc, tệp chung

**Thứ tự commit (mọi AC đều sửa `argo_token.py`, nên làm nối tiếp, không song song):**
1. **AC-708** (chỉ `argo_token.py why_view`). Không chờ ai.
2. **AC-710** (chỉ `argo_token.py app_list`). Không chờ ai.
3. **AC-707**, sau lõi **AC-712** (thế hệ đệm cho `argo-aws:`; E-0.10).
4. **AC-706 + AC-513** (một commit), sau **AC-712** (`delete_buffer(prefix, starts=True)`).
5. **AC-514**, sau AC-513 (cùng `argo_xoa.work.look`, `delete_job xoa-xem`).
6. **Phần Argo của AC-502**, sau phần `keychain.py` của AC-502 (jig-svc-setup: `info`, `forget`).
7. **Phần Argo của AC-503**, sau AC-503 bước 1 của Setup (`_con`) và sau mục 6.

**Bỏ AC-709 có làm hỏng AC nào của Argo không:** không. AC-706, 707, 708, 710, 513, 514 không dùng `argo-cum`, `--cum`, `app-cay`. Không sửa `login.py` cho 709. Chữ còn sót trong PRD (lead dọn khi tiện, không chặn): §8 «pool mới ở AC-709 dùng `child_run`», E-A12..E-A14, B-12, D-126 không cần nhắc 709.

**Tệp chung / hai chủ:**
- `argo_token.py`: Argo; `keychain.py` của Setup chỉ được **gọi** (`info`, `forget`, `_con` nội bộ).
- `nguon/argo/anh.py` (Argo, Jenkins gọi): **không sửa**; giữ argv cũ (không `--ten`). Jenkins chỉ chạy lại `man/jenkins/tests/jenkins_argo.test.cjs`.
- `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md` (MỒ CÔI, lead): không AC nào của Argo **bắt buộc** dòng mới. `tests/pham_vi.py` không quét `argo_token.py` (`tests/pham_vi.py:188-189`), và không AC nào thêm biến module hay chỗ mở luồng ở `man/argo/cau`, `nguon/argo`. Đề nghị lead thêm hai dòng mô tả khoá đệm mới cạnh `pham-vi.md:101-103` (không có thì test vẫn xanh): `argo-bang:<ENV>:<repo>:<app>` (AC-706), `argo-aws:<app>` (AC-707).
- `.shield/chu.toml`: `tests/jk_argo_loi.py`, `tests/e2e_argo_midnight_wk.sh`, `tests/e2e_argo_midnight_wk.js`, `tests/e2e_argo_midnight_gia.py` đang MỒ CÔI (`chu.py ai`). Đề nghị giao cả bốn cho jig-svc-argo (Q1-7). Cần trước AC-706.
- `tests/cum_prod.py` (chủ Argo): **đồng ý để Jenkins thêm ca `ke-hoach-doc`** trong commit AC-690, vì Jenkins biết argv và skill giả cần gì. Điều kiện: chỉ thêm khoá mới vào `lan` (`tests/cum_prod.py:221-223`) và dòng `check` mới, không đổi `check` cũ, không đổi skill giả cho `gate`/`trigger`/`state`; chạy cả tệp xanh trước commit; ghi mã AC-690 trong `check`. Argo không tự thêm.
- `tests/jk_argo_loi.py`: Argo nhận. Tệp **không** chạy trong `make check` (chỉ `make loi-jenkins-argo`, `Makefile:200-201`; có ở `man/argo/tests/TESTS:16` nhưng `KT_MAN` chỉ lấy `man/…`). Giữ như vậy (bộ cài lỗi chạy vài phút). Receipt AC-255/AC-312 không đổi mã.

**Cách khai test (§4.8):** mọi tệp test mới đặt ở `man/argo/tests/` và khai ở `man/argo/tests/TESTS` là đủ (`Makefile:21`). Test mở rộng ở `tests/argo_xoa.py`, `tests/argo_why.py`, `tests/argo_sync.py` đã có đích `kt/tests/…` (`Makefile:113-122`). Không có tệp mới ở `tests/`.

**Đo (D-124):** mở rộng `man/argo/tests/do_tang_toc.py` (đã có, `AC = {...}` ở `:207`) thêm `AC-706`, `AC-707`, `AC-708`, `AC-710`, `AC-502`, `AC-503`, `AC-514`. Không vào `make check`. Phiên LÀM dán số trước/sau vào thông điệp commit; lead chép `do.md`. Ngưỡng giây chỉ đo ở đây; cổng trong check là số request, số con, hay t0 chồng nhau.

---

## 1. AC-708 (S): Why? song song

**Tệp:dòng**
- `argo_token.py:559-601` (`why_view`): sau `read_app` (`:567`) mở pool mới **4 luồng** (≤ 6, D-126): metadata (`revision_note`, `:572-575`, chỉ khi `ban` và không nhiều nguồn, không chart), tree (+ `pod_rows` pool 8 đã có, + `secret_rows` pool 1 đã có, `:580-586`), events (`:588`), can-i (`can_delete`, `:597`; `doc` thì bỏ). Pool pod mở sau khi tree về (đúng D-126).
- Ghép kết quả **sau khi mọi future xong**, theo đúng thứ tự khoá cũ: `ten … lech`, rồi `tin` (nếu có), rồi `pods, loi_pods, secrets`, rồi `quyen_xoa`. JSON byte-y bản cũ.
- stderr theo luồng (D-130, E-A10): thêm ở `argo_token.py` một lớp ghi `_Loi` (thay `sys.stderr` một lần trong `why_view`): `write` đi vào `threading.local().buf` nếu luồng có, không thì `err` chung. Mỗi phần tự đặt `buf = io.StringIO()` và gọi `error_kind(code, buf.getvalue())` thay cho `err.getvalue()[mark:]` (`:592`). Luồng con của `pod_rows`/`secret_rows` không cần buf riêng: chúng nuốt lỗi (`contextlib.suppress`), không đọc stderr.
- `SystemExit` bắt **trong** hàm từng phần (E-A11); phần lỗi ghi `loi_hong`/`loi_canh` như cũ; metadata lỗi thì không có `tin` như cũ; can-i lỗi thì `None` như `can_i`.
- Không dùng `with ThreadPoolExecutor` khi cần hạn: ở đây không có hạn riêng (con đã có hạn của cầu 60 s), nên `with` được.
- Số luồng tối đa của Why? là 4 + 8 + 1 = 13 request cùng lúc. **Báo lead:** D-126 ghi «3 + 8», AC-708 Việc ghi 4 phần (có metadata); NHỎ-4 cũ nêu thiếu `secret_rows`. Sửa con số ở D-126 thành «4 + 8 + 1»; pool mới vẫn là 4 ≤ 6.

**Test đơn vị:** tệp mới `man/argo/tests/argo_why_song.py` (khai `man/argo/tests/TESTS`). Argo giả theo khuôn `argo_cau_midnight.py:140-160`, ghi mốc vào/ra từng request, trễ 0,15 s:
- (a) golden: 16 ca của `argo_cau_midnight.py` chạy `why` trên mã cũ (bảng chụp trước khi sửa, lưu trong test) và mới: JSON khác byte là sai;
- (b) t0: request `/events` bắt đầu trước khi `/resource-tree` xong, và GET `can-i` bắt đầu trước khi `/events` xong: không chồng là sai;
- (c) tree 404 ∥ events 403, chạy 50 lần: có lần `loi_hong` mang câu 403 hay `loi_canh` mang câu 404 là sai;
- (d) can-i 500, metadata 404: khung còn đủ phần khác; một phần lỗi làm cả khung `loi` là sai;
- (e) `doc`: không có GET can-i.
- Chạy lại, không sửa: `tests/argo_why.py`, `tests/argo_xoa.py`, `tests/argo_hoi.py`, `tests/argo_log.py`, `man/argo/tests/argo_cau_midnight.py`.
- Mutant thêm vào `tests/jk_argo_loi.py`: «C29 Why? dùng stderr chung» (`buf` → `err`), bắt bởi (c). Thêm `man/argo/tests/argo_why_song.py` vào `TESTS` của bộ cài lỗi (`tests/jk_argo_loi.py:78-80`).
- `pham-vi.md`: không.

**Đo:** `do_tang_toc.py AC-708`: ms (ước ≈ 555 ms, ngưỡng PRD 650 ms, chỉ ghi `do.md`), số request.
**E2e:** không (đường trang không đổi). **Phụ thuộc:** không. **Cỡ:** S. **Stack:** không.
**units:** `[[unit]] id = "AC-708"  chu = "jig-svc-argo"  fr = ["FR-317"]  scope = ["argo_token.py", "man/argo/tests/**", "tests/jk_argo_loi.py"]  receipt_cmd = "python3 tools/bien_lai.py AC-708 man/argo/tests/argo_why_song.py tests/argo_why.py"`

---

## 2. AC-710 (S): Compare đọc hai cụm song song

**Tệp:dòng**
- `argo_token.py:174-191` (`app_list`, nhánh `len(groups) > 1`): mỗi cụm một hàm `doc(which, part)` tự dựng `own` (`:177`, E-A16) và `subprocess.run(..., timeout=80)` như cũ, trả `k` hay `{"loi": "argo"}`. Chạy bằng `ThreadPoolExecutor(len(groups))` (≤ 2), `list(ex.map(...))` giữ thứ tự nhóm. Vòng ghép `:182-191` giữ nguyên, chạy trên danh sách kết quả theo thứ tự nhóm (E-A15: `errs[0]` là lỗi nhóm đầu).
- Đây là tiến trình con (D-130): không stderr chung (đã `capture_output`), không `SystemExit` trong luồng.

**Test đơn vị:** tệp mới `man/argo/tests/argo_cmp_song.py` (khai TESTS). Hai Argo giả (nonprod, prod), mỗi cái trễ 1 s, ghi token nhận được và mốc:
- (a) golden: JSON khác byte bản tuần tự (chạy hàm cũ chép trong test) là sai, gồm ca một cụm `loi`, hai cụm `loi`, cụm prod chưa đặt URL;
- (b) t0: request đầu của cụm sau bắt đầu trước khi cụm đầu xong; không chồng là sai (cổng check). Thời gian > 1,5 s chỉ ghi `do.md`;
- (c) Argo nonprod nhận token prod hay ngược lại là sai;
- (d) một cụm trả 500/timeout mà mất `bang` của cụm kia là sai.
- Chạy lại: `tests/argo_sync.py` (AC-322 đệm `argo-app`), `man/argo/tests/argo_cau_midnight.py`, `man/argo/tests/argo_prod.py`.
- `pham-vi.md`: không (`argo_token.py` ngoài phạm vi quét).

**Đo:** `do_tang_toc.py AC-710` (ước ≈ 1,3 s → 0,7 s). **E2e:** không. **Phụ thuộc:** không. **Cỡ:** S. **Stack:** không.
**units:** `[[unit]] id = "AC-710"  chu = "jig-svc-argo"  fr = ["FR-317"]  scope = ["argo_token.py", "man/argo/tests/**"]  receipt_cmd = "python3 tools/bien_lai.py AC-710 man/argo/tests/argo_cmp_song.py tests/argo_sync.py"`

---

## 3. AC-707 (S–M): mở rộng dòng không chạy Why?

PRD v3.2 đã chọn: tọa độ ES lấy từ đệm bảng của cầu, **không** tin trang; đệm hết hạn thì đọc lại tree. Plan theo đúng chữ đó.

**Tệp:dòng**
- `argo_token.py:242-269` (`tree_summary`): tìm node ExternalSecret khớp `(ns, es)` của `sec` (cùng cách `secret_rows:645,652`), thêm `es_ns`, `es_nhom`, `es_ban` (group, version của node; không có node thì rỗng). Không đổi khoá cũ (bảng, `xoa-xem cay`, JK-ARGO đọc whitelist ở `nguon/argo/anh.py:36-40`, không lộ).
- `argo_token.py:643-656` (`secret_rows`): tách `aws_keys(spec) -> str` từ `:652-653`, `secret_rows` gọi lại (golden không đổi).
- `argo_token.py`: hàm mới `aws_view(env, app, *coords)` cạnh `secret_rows`; lệnh con mới `es-aws` ở `__main__` (cạnh `:938`, dòng chia `why`). Có đủ 4 tọa độ: 1 GET `/resource?…kind=ExternalSecret` qua `manifest_of`. Thiếu: GET `/resource-tree`, chọn Secret/ES như `tree_summary`, rồi 1 GET ES (2 request). Lỗi ES (403/404/khác) nuốt thành `{"aws": ""}` (E-A9); lỗi cả app (`dang-nhap`, `quyen` ở tree) trả `{"loi": …}`. In một dòng JSON, không value.
- `man/argo/cau/argo.py:573` (`table`, danh sách trường chép): thêm `es_ns`, `es_nhom`, `es_ban` (clean 253).
- `man/argo/cau/argo.py`: hàm mới `aws(app, new=False)` cạnh `why` (`:510-543`): `read_target(app)` (không `read_target_doc`, nên app chỉ có trong `argo-ngoai` bị từ chối `khong-app`); tọa độ lấy bằng `runner.memory.get` (chỉ đọc) ở `argo-bang:ENV`, rồi `argo-bang:ENV:<repo>` theo `_member`, chỉ mục còn hạn (`got[0] > now`, như `find_app:181`); `runner.memo("argo-aws:" + app, 10, fetch, new)`; câu `aws` qua `clean(…, 300)`.
- `man/argo/cau/__init__.py:25` (route `vi-sao`): `phan=aws` thì `argo.aws(q1(q,"app"), "moi" in q)`, không thì `why(..., doc=True)` như cũ. Không route mới, không TYPE_ALWAYS.
- Bỏ đệm `argo-aws:<app>` (E-0.10, N8 cũ) cạnh chỗ bỏ `argo-why`: `argo.py:231-233` (`hard_refresh`), `:259-260` (`sync_run`; hiện không bỏ `argo-why`, plan chỉ thêm `argo-aws`, không đổi gì khác), `argo_xoa.py:331` (cạnh `argo-why`). Đổi Project: `drop_memory` tự bỏ.
- `man/argo/trang/argo.js:681-691` (`readAws`): gọi `/argo/vi-sao?app=…&phan=aws`; đọc `k.aws` thay cho `k.secrets`; `k.loi` thì `why_(k)` như cũ; `aws` rỗng thì «—».

**Test đơn vị:** tệp mới `man/argo/tests/argo_aws.py` (khai TESTS), Argo giả đếm theo đường:
- (a) bảng vừa đọc (đệm còn): mở rộng > 1 request Argo là sai; đệm bảng hết hạn, `argo-tv` ấm: > 2 (tree + ES) là sai; `argo-tv` nguội: cho phép `app-ds` (không assert);
- (b) khoá AWS khác bản cũ (`why` trên cùng dữ liệu) là sai, gồm `dataFrom` + `data`, ES khác ns với Deployment (E-A8);
- (c) app chỉ có trong `argo-ngoai` (`tim()` trả) mà `phan=aws` có GET ES là sai;
- (d) ES 403, 404: kết quả `aws` rỗng, không `loi`; câu lỗi là sai;
- (e) Sync xong (`sync_run` giả ok) rồi `aws` trong 10 s trả khoá cũ là sai; tương tự `hard_refresh`, `argo_xoa` cuối việc;
- (f) `tree_summary`: ba khoá mới đúng group/version; không ES node thì rỗng.
- Trang, `man/argo/tests/argo_midnight.test.cjs`: thêm khối AC-707: mở rộng dòng có `es` gọi đúng `/argo/vi-sao?…phan=aws`, không gọi `/argo/vi-sao` không `phan`; ô hiện khoá; `loi` hiện `why_`; rỗng hiện «—»; sau đó mở Why? vẫn đủ pod, Log đủ container (test drawer cũ chạy lại).
- Chạy lại: `tests/argo_why.py`, `tests/argo_xoa.py`, `man/argo/tests/argo_cau_midnight.py`, `man/argo/tests/argo_tim.py`, `man/jenkins/tests/jenkins_argo.test.cjs` (nhờ Jenkins hay tự chạy, không sửa).
- `so_dom.cjs`/`trang_thai.cjs` (E-0.11): `man/argo/tests/trang_thai.cjs:110` thêm đáp `/argo/vi-sao?phan=aws`; đo 1:1 chạy **từng** TRANG_THAI, không `tat-ca`.
- `pham-vi.md`: không bắt buộc (dòng mô tả `argo-aws`, xem §0).

**Đo:** `do_tang_toc.py AC-707`: request khi mở rộng, trước ≥ 6, sau 1.
**E2e Mac (Authority, Argo giả `e2e_argo_midnight_gia.py`):** chỉ nếu lead giao `tests/e2e_argo_*`: khối `KB.aws707` mở rộng dòng có ES, `argo.jsonl` có > 1 request Argo là sai. Không bắt buộc cho receipt.
**Phụ thuộc:** AC-712 (thế hệ cho `argo-aws:` khi Sync chen giữa lượt đọc). **Cỡ:** S–M. **Stack:** không.
**Đổi hành vi:** B-8 (Why? sau khi mở rộng phải đọc, Log thêm 1 `log-dich`).
**units:** `[[unit]] id = "AC-707"  chu = "jig-svc-argo"  fr = ["FR-317"]  scope = ["argo_token.py", "man/argo/**"]  after = ["AC-712"]  receipt_cmd = "python3 tools/bien_lai.py AC-707 man/argo/tests/argo_aws.py man/argo/tests/argo_midnight.test.cjs"`

---

## 4. AC-706 + AC-513 (M + M, một commit): đọc lại một dòng chỉ đọc app đó; lô Restart không đọc bảng sau mỗi app

Hai việc cùng sửa `follow` và `runBatch` của `argo.js`, nên PRD bắt một commit. Phiên LÀM làm AC-513 trước trong cây làm việc, chạy test hẹp, rồi AC-706, commit một lần mang cả hai mã. **Xin lead (NHỎ-11 cũ, không chặn):** cho phép hai commit liền nhau trên cùng nhánh; một commit gộp hai việc M là gần L.

### 4.1 Cầu và con (AC-706)
- `man/argo/cau/__init__.py:29` (route `/argo/bang`): thêm `q1(q, "app")` vào `argo.table`.
- `man/argo/cau/argo.py:551-584` (`table(env, new, only, app="")`): `app` chỉ dùng khi `only` có và `_member(app) == (only, e)` (`:84-95`, E-A1); không khớp thì đi đường cũ, `app` không vào argv. Khoá `argo-bang:E:only:app`; con `child("app-bang", tag, e, "--ten", app, only, …)`. `_remember` (`:582`) ghi `argo-tv` cho dòng đó như ánh xạ đã có (miễn trừ D-129, không chỗ ghi mới).
- Bỏ đệm (Việc 4): thay `argo.py:231-233` (`hard_refresh`, giữ `find_app` **trước** khi bỏ, AC-328, bay.md) và `argo.py:260` (`sync_run`) và `argo_xoa.py:330` bằng hai lời gọi: `runner.delete_buffer("argo-bang:" + env)` (khoá đúng) và `runner.delete_buffer("argo-bang:" + env + ":", starts=True)` (mọi `:repo`, `:repo:app`). Không dùng một tiền tố `"argo-bang:"+env` trần, để `…:PT` không bao giờ khớp env khác có cùng đầu chữ.
- `argo_token.py:947-948` (`__main__ app-bang`): tách `--ten <app>` ngay sau env, trước danh sách repo theo vị trí; truyền `ten` vào `app_table`.
- `argo_token.py:352-382` (`app_table(tag, env, repos, ten="")`): có `ten` thì GET `/applications/<ten>` (`read_app`, `:480`), kiểm `rows_of(A, {ten: i}, env, tag, repos)` ra đúng một dòng, rồi GET tree (đúng 2 request). GET app trả 403 (mã 4) hay 404 (chữ `HTTP 404` trong stderr **của riêng request đó**, đánh dấu vị trí như `:591`) thì rơi về đường cũ (cả danh sách) trong cùng con (E-A3, E-A7). Lỗi khác (3 `dang-nhap`, 5xx) trả `loi` như cũ. Đầu ra đường theo tên: `{"apps": [dòng], "trung": {}, "khong": []}` (B-7: ghi chú `trung`/`khong` không cập nhật).
- `nguon/argo/anh.py:59`: không sửa (không `--ten`).

### 4.2 Cầu (AC-513, phần P5 của plan 12-10)
- `man/argo/cau/argo_xoa.py:211-215` (`work.look`): ghi `j["cay"]` (bản `argo.clean` theo khuôn trường của `table()` `:573`) dưới `jobs_lock`, thay cả object. `step()` (`:198`) đặt cờ cần health; lần `look()` kế gọi `xoa-xem … app` thêm 1 GET app và ghi `j["app"] = {health, sync}` (FR-193 vẽ Progressing).
- `argo_token.py:831-839` (`delete_job xoa-xem`): tham số cuối tuỳ chọn `app` → in thêm `"app": {health, sync}` từ `read_app`.
- `progress()` (`:183`) sao nông là đủ.

### 4.3 Trang (`man/argo/trang/argo.js`)
- `readRow(a, opt = {})` (`:724-732`): `opt.sauGhi` thêm `&app=${q(a.ten)}` và bỏ điều kiện `!job || job.done` (`:727`). Chụp `const t = turn` trước khi gọi (không tăng `turn`); về mà `turn !== t` (một `load` mới hơn đã bắt đầu) thì bỏ. Ghi `FRESH.set(keyOf(a), t)`; trong `load()` (`:478-517`), lượt `my <= FRESH.get(key)` giữ dòng của `readRow` thay cho dòng cũ (E-A4). Sau ghi: `drawSum()`, `fillCommits([dòng])` (`:649`); không gọi `readLatestBuilds`, `/argo/quyen` (B-7). Không tìm thấy dòng trong `k.apps` (app bị xoá, E-A3) thì `load(true)` một lần: dòng không treo, không câu «cannot read».
- `follow` (`:734-760`), AC-513: giữa bước, `x.cay` có thì gộp `x.cay` và `x.app` vào `D.rows[i]` rồi `redrawRow` (thay `readRow` ở `:755`); không có `cay` (cầu cũ) thì `readRow(cur)` như cũ. Cuối việc (`:758`): `b.fail` → `if (!opt.quiet) await load(true)` (đường lỗi giữ đọc bảng, NHỎ-7 cũ); thành công và không `quiet` → `await readRow(cur, {sauGhi: true})` trước toast; `quiet` → không đọc gì.
- `sync` (`:913-920`): POST hỏng (`:913`) giữ `load(true)`; sau `syncWatch` thay `await load(true)` (`:918`) bằng `await readRow(a, {sauGhi: true})`, toast lấy `tag` sau khi đọc (falsifier «toast không mang tag mới»).
- `hardRefresh` (`:937-942`): `r.ok` → `readRow(a, {sauGhi: true})`; lỗi giữ `load(true)`.
- `hardRefreshMany` (`:943-946`) và nhánh Sync của `runBatch` (`:1048`): giữ một `load(true)`.
- `runBatch` nhánh Restart/Reload (`:1052-1070`): thêm `if (el.isConnected) await load(true)` trước `batchDone` (`:1068`), như `:1048`.
- Lưu ý E-A18: sau AC-706 `argo-tv` của app khác không còn được làm mới; mở kế hoạch app khác sau 600 s rơi `app-ds`. PRD chấp nhận (B-7). Không sửa thêm.

### 4.4 Test đơn vị
- Tệp mới `man/argo/tests/argo_dong.py` (khai TESTS), cầu + con thật, Argo giả đếm (GET danh sách `/api/v1/applications` khác GET `/applications/<tên>`, gia-lap.md), thêm chế độ «app **không có** trong store thì 403» (hiện `argo_cau_midnight.py:146-147` trả 404; `MODE app403` có sẵn chỉ cho app có trong store):
  - (a) `argo-tv` ấm: `table(E, True, repo, app)` có GET danh sách, > 2 request, hay > 1 con là sai; `hard_refresh` cả luồng = 1 GET `?refresh=hard` + 2;
  - (b) `argo-tv` rỗng (E-A2): đi đường cũ, đúng 1 GET danh sách, dòng đúng;
  - (c) `app=` không khớp `_member` (repo khác, env khác, tên lạ): có GET theo tên, hay tên vào argv, là sai;
  - (d) app bị xoá: 404 và 403 đều rơi về danh sách trong cùng con; `loi` là sai;
  - (e) sau `hard_refresh`, `sync_run`, `argo_xoa` cuối việc: còn mục `argo-bang:E`, `argo-bang:E:repo`, `argo-bang:E:repo:app` là sai; mục `argo-bang:PREPROD` khi bỏ `PROD` bị mất là sai;
  - (f) `anh.rollout` (JK-ARGO) có `--ten` trong argv là sai;
  - (g) `xoa-xem … app` có `app.health`; `progress()` giữa job có `cay`; mỗi lần đổi bước đúng 1 GET app; trong job không GET danh sách (AC-513).
- `man/argo/tests/argo_midnight.test.cjs:295-321` (FR-193) viết lại (Việc 7): giữa bước không GET `/argo/bang` khi tiến độ có `cay`; dòng vẽ pod/health của `cay`; cuối việc một app: đúng 1 GET `/argo/bang?…repo=…&app=…&moi=1`, 0 GET bảng không `repo`. Thêm: Hard refresh, Sync một app không GET bảng không `repo`; phần tử `[data-app]` của dòng khác **cùng tham chiếu** trước/sau; cầu giả đổi health dòng khác giữa hai lần đọc mà dòng đó đổi theo là sai; `load()` chậm về sau `readRow` không đè dòng mới (E-A4); đổi env giữa lúc đọc không vẽ (E-A6); repo hai app (`trung`) chỉ đổi đúng app (E-A5).
- `man/argo/tests/argo_lo.test.cjs` (cầu giả `:607-650`): lô Restart 3 app, đếm GET `/argo/bang` có `moi=1` không `repo=`: khác 1 là sai (hiện 3); lô Sync, Hard refresh lô vẫn 1. Chạy kèm `--test-force-exit --test-timeout=30000` (bay.md).
- `man/argo/tests/argo_cau_midnight.py` khối AC-288 (`:387-418`): chạy lại, sửa số lời gọi nếu đếm (ghi ngoại lệ D-124 trong commit nếu đổi assert).
- `tests/jk_argo_loi.py` (Việc 8): viết lại T12 (`:62`) neo vào dòng gộp `x.cay` của `follow`; thêm «T17 `app=` không khớp `_member` vẫn đi đường theo tên» (`argo.py` điều kiện `_member(app) == (only, e)` → `app`), «C30 chỉ lùi khi 404, bỏ 403» (`argo_token.py` điều kiện mã 4), «T18 `readRow` sau ghi đòi job còn chạy» (bỏ `opt.sauGhi ||`), «C31 bỏ đệm không theo tiền tố» (bỏ lời gọi `starts=True` ở `hard_refresh`). Thêm `man/argo/tests/argo_dong.py`, `man/argo/tests/argo_lo.test.cjs` vào `TESTS` của bộ cài lỗi (`:78-80`). Chạy `python3 tests/jk_argo_loi.py T12 T17 T18 C30 C31` trong vòng sửa; cả bộ một lần trước commit.
- Chạy lại, không sửa: `man/jenkins/tests/jenkins_argo.test.cjs`, `man/argo/tests/argo_tim.test.cjs` (stub `/argo/bang` `:84-85`), `man/argo/tests/argo_quyen.test.cjs`, `tests/argo_sync.py`, `tests/argo_xoa.py`.
- E-0.11: `man/argo/tests/trang_thai.cjs:110-111` lọc theo `app=` khi có; đo 1:1 từng TRANG_THAI.
- `pham-vi.md`: không bắt buộc (dòng mô tả khoá `argo-bang:E:repo:app`, §0).

### 4.5 Đo, e2e
- `do_tang_toc.py AC-706`: Hard refresh, Sync một app: GET danh sách 1 → 0, con đọc 1 → 1, request đọc dòng N+1 → 2. AC-513: lô Restart 3 app đọc bảng 3 → 1.
- **E2e Mac (Argo giả, Authority chạy, cần lead giao `tests/e2e_argo_*` và thêm scope):** khối `KB.dong706` (Hard refresh một app: `argo.jsonl` có GET `/api/v1/applications` là sai) và `KB.lo513` (lô Restart 2 app: từ POST `/argo/xoa` đầu tới toast tổng > 1 GET danh sách là sai), sau `KB.lo326` trong `tests/e2e_argo_midnight_wk.js`. Lệnh: `python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh`, cổng 86xx riêng (thu.md).

**Phụ thuộc:** AC-712 (`delete_buffer(…, starts=True)`; thế hệ cho falsifier «dòng sau ghi»); chu.toml giao `tests/jk_argo_loi.py` và `tests/e2e_argo_*`. **Cỡ:** M + M. **Stack:** không.
**Đổi hành vi:** B-7.
**units:**
`[[unit]] id = "AC-706"  chu = "jig-svc-argo"  fr = ["FR-317"]  scope = ["argo_token.py", "man/argo/**", "tests/jk_argo_loi.py", "tests/e2e_argo_midnight_wk.js", "tests/e2e_argo_midnight_wk.sh", "tests/e2e_argo_midnight_gia.py"]  after = ["AC-712"]  receipt_cmd = "python3 tools/bien_lai.py AC-706 man/argo/tests/argo_dong.py man/argo/tests/argo_midnight.test.cjs man/argo/tests/argo_lo.test.cjs"`
`[[unit]] id = "AC-513"  chu = "jig-svc-argo"  fr = ["FR-275"]  scope = (như AC-706)  after = ["AC-712"]  receipt_cmd = "python3 tools/bien_lai.py AC-513 man/argo/tests/argo_lo.test.cjs man/argo/tests/argo_midnight.test.cjs man/argo/tests/argo_dong.py"`

---

## 5. AC-514 (M): mở hộp Restart không đọc Why? mới; một Restart hỏi can-i ≤ 1 lần

AC-380 đã có đệm `argo-cani` (`man/argo/cau/argo.py:404-456`: `can_i_get`, `can_i_put`, `can_i_forget`), nên plan 12-10 rút gọn: không thêm đệm mới, chỉ dùng đệm có sẵn.

**Tệp:dòng**
- `man/argo/cau/argo_xoa.py:47-117` (`open_plan`):
  - kiểu `rs`, `restart`, `pod`: bỏ `argo.why(app, True)` (`:55`). `day_luc = argo.last_push(env)`. Thứ tự pod lấy từ `pods` của `argo-why:<app>` **chỉ khi** mục đệm còn hạn (`runner.memory.get`, chỉ đọc), không thì theo `k["pod"]`;
  - kiểu `nap`, `secret`: vẫn cần `secrets` (es, aws) → `argo.why(app)` không ép (đệm ≤ 10 s) thay `why(app, True)` (E-A17: sau AC-707 ít trúng đệm hơn, hành vi không đổi);
  - quyền: `argo.can_i_get(env, app, "delete", 60)` là True thì truyền `--biet` cho `xoa-ke-hoach`; False thì từ chối `quyen` ngay, 0 can-i; None thì con hỏi rồi `can_i_put` theo `co_xoa` (đã có `:64`), thêm `can_i_put(…, True)` khi `co_xoa` True;
  - kiểu `rs`: đọc `rs` từ `k["cay"]` (con in thêm), bỏ `xoa-xem` (`:84`).
- `argo_xoa.py:146-152` (`run`, `xoa-kiem`) và `:218-219` (`work.delete`, `xoa`): truyền `--biet` khi `can_i_get(…, 60)` là True; 403 lúc xoá giữ `can_i_put(…, False, hoc=True)` và `Stop("dung")` (`:221-224`).
- `argo_token.py:821-866` (`delete_job`): bỏ cờ `--biet` khỏi `rest` trước mọi chỉ số vị trí (`xoa-kiem` có `rest[2]` rỗng được); có cờ thì bỏ `can_delete` (`:834`), coi `yes = True`. `xoa-ke-hoach` in thêm `cay` (1 GET tree, `tree_summary`). Argo vẫn chặn DELETE theo RBAC (403 → `quyen`).
- `nguon/argo/login.py:78`, `:99`: thêm `runner.delete_buffer("argo-cani", every=True)` (đăng nhập lại có thể là người khác; nonprod `ai = ""`, `argo.py:412-415`). Khoá đúng một tên, không cần AC-712.
- Docstring `argo_xoa.py:3`, `:121`: «can-i đệm ≤ 60 s ở đường ghi (Q1-9 của 12-10)».

**Test đơn vị:** mở rộng `tests/argo_xoa.py` (đã có `kt/`), Argo giả `:86` đếm `/api/v1/account/can-i/`, con, GET manifest pod:
- (a) mở Restart (`rs`) rồi gửi trong 60 s tới khi job xong: can-i > 1 là sai (hiện 4);
- (b) gửi sau 61 s (lùi `luc` của mục): > 2 là sai;
- (c) mở hộp `rs`: > 1 con hay > 0 GET manifest pod là sai;
- (d) can-i yes nhưng DELETE ReplicaSet 403: `ket_qua` khác `dung`, hay mở lại hộp vẫn hỏi can-i (đệm phải False) là sai;
- (e) ca can-i no, 500 có sẵn (`:280-293`) giữ nguyên;
- (f) `login.argo_app_report({"trang":"xong"})` rồi mở hộp: không hỏi lại can-i là sai.
- Chạy lại: `man/argo/tests/argo_cau_midnight.py` (AC-288), `man/argo/tests/argo_prod.py` (AC-380 «hai lời gọi trong 5 phút chỉ một can-i»), `man/argo/tests/argo_quyen.test.cjs`.
- `pham-vi.md`: không. Dòng `login.argo_login()` `pham-vi.md:29` đã nói «bỏ đệm Argo ở mọi Project».

**Đo:** `do_tang_toc.py AC-514`: `rs` 4 can-i, 3 con lúc mở → 1, 1. **E2e:** tuỳ lead, khối `KB.rs514` (> 1 GET can-i là sai). **Phụ thuộc:** AC-513 (cùng `look`, `xoa-xem`). **Cỡ:** M. **Stack:** không.
**units:** `[[unit]] id = "AC-514"  chu = "jig-svc-argo"  fr = ["FR-275"]  scope = ["argo_token.py", "man/argo/**", "nguon/argo/login.py", "tests/argo_xoa.py"]  after = ["AC-513"]  receipt_cmd = "python3 tools/bien_lai.py AC-514 tests/argo_xoa.py man/argo/tests/argo_prod.py"`

---

## 6. Phần Argo của AC-502 (S): `argo_token.status` dùng `keychain.info`

**Hợp đồng với Setup** (ky-thuat-q1.md Q1-3): `keychain.info(name, fresh=False) -> {"co": bool, "exp": float | None}`, đệm 20 s, không đệm lỗi, không giữ value, ném `KeychainError` khi Deny như `get`. Setup đặt khác thì chỉ đổi tên gọi. Không có `info` thì phần này dừng; Argo không tự giải JWT từ đệm (D-111).

**Tệp:dòng**
- `argo_token.py:70-79` (`status`): prod → biến `ARGO_PROD_TOKEN` của tiến trình trước (giữ thứ tự `:40-41`), không có thì `keychain.info("ARGO_PROD_TOKEN")`; nonprod → `keychain.info("ARGO_NONPROD_TOKEN")`, không có hay `KeychainError` thì tệp `FILE` (`:51-55`) như cũ. `con_phut` tính từ `exp` như `:79`. Tách `_exp(t)` dùng chung. Value không JWT: `co: False` như nay (E-K7).
- `nguon/argo/login.py`: **không sửa** cho AC-502 (E-K1). Đã soát: token đăng nhập bằng app Mac đi qua `/cai-dat/argo` → `keychain.put` (Setup, `put` tự `forget`); `run_argo_login` → `cai_dat.migrate_argo_file` (Setup, `forget` vô điều kiện).
- `nguon/argo/cum.py:28` (`token_state`): không đổi chữ, tự hưởng đệm.

**Test đơn vị:** tệp mới `man/argo/tests/argo_token_dem.py` (khai TESTS), `security` giả có đếm (`JIG_SECURITY_BIN`, khuôn `tests/argo_sync.py:93`):
- (a) `/argo/bang?env=SIT` hai lần trong 20 s: lần hai > 0 `security` là sai (hiện 1);
- (b) `status()` trả `con_phut` khác cách tính cũ trên cùng JWT là sai; value không JWT khác bản cũ là sai;
- (c) Deny: không rơi về tệp (ca `tests/keychain.py:134` chạy lại, không sửa);
- (d) `run_argo_login` rc 0 với con giả ghi Keychain giả: `argo_view()` ngay sau vẫn `co: false` là sai.
- Chạy lại: `tests/keychain.py`, `tests/ket_noi.py`, `tests/cai_dat.py`, `man/argo/tests/argo_prod.py`.
- `pham-vi.md`: không.

**Đo:** `do_tang_toc.py AC-502`. **E2e:** không (Keychain thật chỉ trên Mac; Setup chạy 4 e2e kho thử E-K8). **Phụ thuộc:** `keychain.info`/`forget` của Setup (AC-502). **Cỡ:** S. **Stack:** không.
**units:** `[[unit]] id = "AC-502-argo"  chu = "jig-svc-argo"  fr = ["FR-271"]  scope = ["argo_token.py", "man/argo/tests/**"]  after = ["AC-502"]  receipt_cmd = "python3 tools/bien_lai.py AC-502 man/argo/tests/argo_token_dem.py tests/keychain.py"` (lead chọn: mục riêng hay gộp vào AC-502 của Setup với `chu` Setup và receipt có thêm tệp Argo)

---

## 7. Phần Argo của AC-503 (S): con `argo_token.py` đọc mỗi token tối đa một lần

**Tệp:dòng**
- `argo_token.py:60-67` (`scope(which, t=None)`): nhận `t`, không đọc lại.
- `argo_token.py:82-94` (`run`), `:207-219` (`app_list` nhánh một cụm), `:460-470` (`sync_client`): đọc `t = read_token(which)` **một lần**, kiểm `_exp(t)` thay `status(which)`, rồi `scope(which, t)`. Câu lỗi, mã thoát giữ nguyên.
- Token đọc ở luồng chính **trước** mọi pool (E-K6): `sync_client` chạy trước pool của AC-708; `app_table` tree pool sau `client(env)`; `rights_view` (`:687-710`) sau `scope`. Kiểm lại `client()` có đi qua `scope(which, t)`.
- Không thêm biến module giữ token (`argo_token` cũng được cầu nhập: `cum.py:17`, `login.py:18`; D-111).
- Kết quả: nonprod 6 → 4 (cần `_con` của Setup cho lần `read_token` nonprod sau `export_env`), prod 6 → 5 (4 `export_env` + 1 `ARGO_PROD_TOKEN`, `NO_EXPORT` D-18; không phụ thuộc `_con`).

**Test đơn vị:** `man/argo/tests/argo_token_dem.py` (cùng tệp mục 6), con thật `argo_token.py app-xem sit <app>`, `why sit <app>`, `app-bang`, `quyen` với `security` giả có đếm và Argo giả:
- (a) nonprod > 4, prod (PROD, PREPROD theo cụm PROD) > 5 lần `security` là sai;
- (b) một con đọc cùng một tên > 1 lần (log `security` theo `-a`) là sai;
- (c) 16 tổ hợp có/không cho 4 token: JSON khác bảng chụp từ mã cũ là sai;
- (d) token `ARGO_NONPROD_TOKEN` trong biến của cầu lọt sang con (`child_env` `argo.py:108-113` vẫn bỏ) là sai;
- (e) `why` (pool AC-708) mở 4 luồng mà log có > 1 dòng `-a ARGO_PROD_TOKEN` là sai (E-K6).
- Chạy lại: `tests/argo_sync.py`, `man/argo/tests/argo_cau_midnight.py`, `man/argo/tests/argo_prod.py`, `tests/cum_prod.py`.

**Đo:** `do_tang_toc.py AC-503`. **E2e:** không. **Phụ thuộc:** AC-503 bước 1 của Setup (`_con`), mục 6. **Cỡ:** S. **Stack:** không.
**units:** `[[unit]] id = "AC-503-argo"  chu = "jig-svc-argo"  fr = ["FR-271"]  scope = ["argo_token.py", "man/argo/tests/**"]  after = ["AC-503", "AC-502-argo"]  receipt_cmd = "python3 tools/bien_lai.py AC-503 man/argo/tests/argo_token_dem.py tests/argo_sync.py"`

---

## 8. Việc Authority cần thử thật (Q-B: chỉ nonprod, không PROD, không ghi)

| Mã | AC | Việc | Mong đợi |
|---|---|---|---|
| E-A3 | 706 | Script chủ màn viết, chỉ GET `/api/v1/applications/<tên không có>` trên Argo nonprod, không ghi | Mã 403 hay 404; ghi vào bay.md và `do.md`. Mã khác thì báo Argo trước khi merge 706 |
| e2e Argo | 706+513 (707, 514 tuỳ lead) | `python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh` (Argo giả, cổng 86xx riêng, `SAS_JIG_THU_MUC` riêng) | XANH, có dòng `KB.dong706`, `KB.lo513` |
| đo | 706, 707, 708, 710 | Trên Jig thật, nonprod: Hard refresh một app, mở rộng dòng có ES, mở Why?, Compare | Ghi cặp trước/sau vào `do.md` (thời gian; số request đọc từ nhật ký cầu) |
| E-0.13 | 706 | Kịch bản của jig-svc-ssh (0/1/4 tab SSH, 8 `fetch` song song ở màn Argo) | Ghi trễ vào `do.md`; không ngưỡng cho trang |

## 9. Việc cho lead hay chủ khác (không chặn, trừ dòng 1)
1. **Lead (chặn AC-706):** `.shield/chu.toml` giao `tests/jk_argo_loi.py`, `tests/e2e_argo_midnight_wk.sh`, `.js`, `tests/e2e_argo_midnight_gia.py` cho jig-svc-argo; scope units như §4.
2. Lead: sửa D-126 «3 + 8» thành «4 + 8 + 1» (AC-708 có metadata; `secret_rows` pool 1 có từ AC-454).
3. Lead: tuỳ chọn hai dòng mô tả khoá đệm ở `pham-vi.md` (§0).
4. Lead: AC-502, AC-503 có cả phần Setup và phần Argo; chọn mã riêng (`AC-502-argo`) hay gộp receipt.
5. Jenkins: thêm ca `ke-hoach-doc` vào `tests/cum_prod.py` trong AC-690 theo điều kiện ở §0; chạy lại `jenkins_argo.test.cjs` sau AC-706, AC-707.
6. Lõi: AC-712 phải có `delete_buffer(prefix, starts=True)` cho khoá thường (không `every`). AC-713 miễn trừ (tệp, hàm) cho Argo: `argo._remember`, `argo._cani`, `argo._seen` (ghi `runner.memory` dưới `du_an.guard`, AC-511, AC-380, AC-552). `argo_token.py` là tệp con, ngoài phạm vi quét.
7. Setup: giữ tên `keychain.info`/`forget` như ky-thuat-q1.md; báo Argo nếu đổi.
