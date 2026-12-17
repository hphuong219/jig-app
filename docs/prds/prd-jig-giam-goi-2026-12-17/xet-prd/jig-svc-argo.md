# XÉT PRD giảm gọi — phần Argo (jig-svc-argo), 2026-12-17

Nhánh release/2.4.4. Chỉ đọc mã và PRD, không sửa mã, không chạy Argo thật (Q-B). «SUY» là suy từ mã hay tài liệu Argo, chưa thử trên Argo thật.
Mỗi mục ghi: **giữ**, **sửa thành …**, **thêm edge …**, hoặc **thêm B-…**.

## 0. Trả lời bốn câu hỏi

**(a) AC-706: GET app theo tên**
- **Có cần `appNamespace` không?** Không, so với mã hiện có.
  - Mọi đường một app đang GET theo tên, không có `appNamespace`: tree trong bảng (`argo_token.py:368`), `read_app` (`:480-483`), Why? (`:566`, `:584`), Sync (`:908`, `:917`).
  - Skill cũng không dùng nó (`bo-skill/argo/scripts/argo.py:299-302`, grep không thấy `appNamespace` trong `argo_token.py`, `man/argo`, `nguon/argo`).
  - Nếu cụm bật apps-in-any-namespace thì tree của bảng đã hỏng từ trước. GET theo tên không thêm ràng buộc mới.
  - Có một điều phải giữ nguyên: `items = {name: i}` (`argo_token.py:362`) gộp các app trùng tên ở namespace khác nhau.
- **Có làm lộ app ngoài Project không?** Chỉ khi tên lấy từ trang.
  - Luật chọn dòng `rows_of` (`argo_token.py:272-288`) cần **cả danh sách** của cụm: app có tag của Project thì loại app chỉ khớp tên (`:281-282`).
  - Vì vậy `match_apps` (`argo.py` skill `:272-274`) trên một app không đủ để biết app đó có thuộc Project.
  - Tên phải đến từ `argo-tv` của cầu (`man/argo/cau/argo.py:57-96`). Ánh xạ này chỉ chứa app đã qua `rows_of` của chính Project, và phải khớp đúng (repo, ENV) của dòng.
- **`argo-tv` có luôn có tên không?** Không. Thiếu tên ở các ca sau:
  - mục quá `MEMBER_TTL` 600 s, tính từ lần Argo trả bảng (`argo.py:58`, `:94-95`). Ví dụ: Sync theo dõi tới 5 phút sau một lần đọc bảng đã cũ hơn 5 phút;
  - cầu khởi động lại;
  - đổi Project hay sửa repo (`runner.drop_memory`);
  - một repo có nhiều app trong cùng env (`trung`, hay nhiều app có tag): ánh xạ phải trả **đủ** các app đó.

  Vì vậy đường lùi «GET cả danh sách» là đường thường, phải có test riêng.
- **Thêm (SUY):** Argo CD bản mới (sau bản vá CVE-2022-41354) trả **403** cho app không tồn tại, không trả 404, để chống dò tên.
  - Argo giả của ta trả 404 (`man/argo/tests/argo_cau_midnight.py:146-147`).
  - Nếu chỉ lùi khi gặp 404 thì app vừa bị xoá sẽ hiện «Your Argo account cannot read this app.» Câu này sai.

**(b) B-7: sau Sync, bảng có poll định kỳ không?** Không.
- `argo.js` không có `setInterval`. `load()` chỉ chạy ở các chỗ sau:
  - mở màn (`:1574`);
  - Refresh (`:1536`), Try again (`:1526`);
  - đổi bộ Project của workspace (`khiWs`, `:1568-1572`);
  - đăng nhập xong (`:470`), Add repo (`:565`);
  - sau mỗi việc ghi (`:758`, `:813`, `:913`, `:918`, `:940`, `:946`, `:1048`).
- `setPg` (`:620-630`) có đọc lại `/argo/bang`, nhưng chỉ lấy `src`, không thay dòng.
- Vậy sau AC-706, dòng khác chỉ cập nhật khi có Refresh, đổi env, đổi workspace, hay mở lại màn.
  - Mở lại màn ngay sau khi ghi **vẫn đọc mới**, vì việc ghi đã bỏ `argo-bang:ENV` (`argo.py:231`, `:260`; `argo_xoa.py:330`).
  - Chữ «mở lại màn sau 20 s» ở B-7 vì thế sai (xem §4).

**(c) AC-707**
- Dòng mở rộng chỉ dùng `secrets[].aws` của Why? (`argo.js:681-691`).
  - Chọn secret theo `a.secret`, không có thì secret đầu có ES.
  - Why? lỗi cả khung thì ô ghi `why_(k)`. Không có khoá thì ghi «—».
- Không ai dùng gì khác của Why? ở dòng mở rộng. Có một tác dụng phụ ngầm: Why? vừa đọc được đệm 10 s (`argo.py:543`).
  - Bấm Why? sau đó trúng đệm.
  - Mở Log sau đó cũng trúng đệm: `argo_log._why_pod` (`argo_log.py:53-61`) lấy ns và container của pod từ đệm Why?, nên không cần `log-dich`.
- **Jenkins không gọi `argo.why`.** Cột Argo của Jenkins là `/jenkins/argo` (`man/jenkins/cau/__init__.py:64`) → `nguon/argo/anh.py:43-73` → tiến trình con **`app-bang`**.
- `argo.why` được gọi ở các chỗ sau:
  - `argo_xoa.open_plan` (`argo_xoa.py:55`);
  - `argo_xoa.cause` (`:342`);
  - `argo_hoi` (Ask Claude, `argo_hoi.py:154`, doc=True);
  - `argo_log._why_pod`, chỉ đọc đệm.

**(d) AC-709: env thuộc hai cụm? namespace khác theo env?**
- **Có env đổi cụm:** PREPROD theo Setup «PREPROD uses» (`to_chuc.py:232-237`), có thể là prod hay nonprod, đổi được lúc đệm còn hạn. PROD luôn prod, env còn lại luôn nonprod.
- **Namespace:** không có namespace theo env ở mức danh sách.
  - GET `/api/v1/applications` chỉ chọn cụm (`instance_for_env` bị thay bằng cụm, `argo_token.py:209`, `:475`).
  - Env chỉ là tiền tố tên trong `match_apps`. Namespace là của từng app (`spec.destination.namespace`, `one_app` `:153`).
- Vậy khoá đệm chung phải gồm **cụm + tập env của Project thuộc cụm đó** (như `tim()` so `envs` ở `argo.py:653-654`), không chỉ tên cụm.

## 1. Từng AC

### AC-706: đọc lại một dòng (B-7)
**Giữ:** ý chính, và đường lùi «không biết tên thì GET cả danh sách».

**Sửa thành:**
1. Trang gửi thêm `app=<tên>` cùng `repo=` (`readRow`, `argo.js:724-732`).
   - Cầu (`table`, `argo.py:568-600`) chỉ đi đường theo tên khi `_member(app) == (repo, ENV)`. Không thì đi đường cũ (`only` = repo, GET cả danh sách).
   - Không tin tên của trang khi không khớp ánh xạ.
2. Tiến trình con nhận tên qua **cờ mới tường minh**, ví dụ `app-bang <tag> <env> <repo> --ten <app>`.
   - **Không** suy «một repo = đọc theo tên»: `anh.py:62` gọi `app-bang` với 1..20 repo và không có `argo-tv`. Jenkins phải giữ đường cũ.
3. Đường lùi: GET theo tên trả **403 hay 404** thì đọc cả danh sách như cũ, trong cùng tiến trình con.
4. Phân loại lỗi theo từng request.
   - Hiện tại 404 chỉ nhận ra được qua chữ «HTTP 404» trong stderr dùng chung (`error_kind`, `argo_token.py:497-499`; `redirect_stderr` đổi `sys.stderr` cho cả tiến trình).
   - Song song nhiều tên thì không được cắt stderr theo `mark`.
5. Trang, sau khi ghi một app (Hard refresh `:938-942`, Sync `:918`, cuối `follow` khi không `quiet` `:758`):
   - gọi `readRow` bản mới. Bản này **không** đòi `job` còn chạy: hiện `readRow` thoát khi `!job || job.done` (`:727`), mà Sync đã `JOBS.delete` trước đó (`:917`);
   - rồi `fillCommits([dòng])`, vì tag mới cần commit (`draw()` gọi ở `:429`, `redrawRow` không gọi).
6. **Lô giữ một `load(true)`**: `hardRefreshMany` (`:944-947`), lô Sync (`:1048`), lô Restart (AC-513).
   - Lý do: N lần đọc dòng là N tiến trình con, mỗi con 6 lần `security` cộng 2 request.
   - Chọn hết 30 app thì đọc dòng chậm hơn một lần đọc bảng.
7. Các đường lỗi giữ `load(true)` như cũ: POST Sync hỏng (`:913`), `doi` (`:813`). Đó là đường hiếm, không đáng đổi hành vi.

**Falsifier (thêm vào PRD):**
- Hard refresh 1 app, `argo-tv` ấm: có GET `/api/v1/applications` (danh sách), hoặc > 2 request Argo cho dòng (GET app + tree), hoặc > 1 tiến trình con đọc.
- Sync 1 app, từ POST tới toast: có GET danh sách. Toast «runs `<tag>`» không mang tag mới.
- Restart 1 app (sau AC-513): có GET danh sách từ POST tới toast.
- **Đường lùi:**
  - cầu vừa khởi động, `argo-tv` rỗng: Hard refresh vẫn ra dòng đúng, với đúng 1 GET danh sách;
  - `app=` không khớp `_member` (app của repo khác, hay app ngoài Project): cầu không GET app đó theo tên.
- **App bị xoá sau khi ghi:** Argo giả trả 403 (**thêm chế độ này**) hay 404. Dòng treo ở trạng thái cũ, hoặc hiện «cannot read this app», là sai. Đúng là trang đọc lại bảng một lần và dòng biến mất.
- Jenkins `/jenkins/argo` với 1 repo mà đi đường theo tên (đếm GET danh sách = 0) là sai.
- Dòng khác trong DOM đổi nội dung sau Hard refresh một app là sai: nghĩa là đã vẽ lại cả bảng.

**Thêm edge:**
- **E-A6 (đua với `load()`):** `load()` đang bay (Refresh bấm trước khi Sync xong) mà về **sau** `readRow` thì sẽ đè dòng mới bằng dữ liệu đọc trước khi ghi.
  - `readRow` phải so `turn`. Có `load()` đang bay thì bỏ kết quả dòng và để `load()` đó chạy, hoặc gọi `load(true)` một lần sau.
  - Hiện tại không có ca này, vì cuối việc luôn `load(true)`, tăng `turn` và thắng.
- **E-A7:** repo có nhiều app trong env (`trung`). Đọc dòng chỉ đọc đúng app `app=`. Các app khác của repo không đổi, không biến mất khỏi `D.rows`.
- **E-A8:** env đổi giữa lúc đọc dòng: giữ chặn `E !== JIG.env` (`:727`). Workspace đổi: `keyOf` gồm mã Project nên `findIndex` = -1, không vẽ. Test cả hai.
- **E-A9:** khoá đệm đường theo tên phải khác `argo-bang:ENV:repo`, vì kết quả chỉ có một app chứ không phải mọi app của repo. Đề xuất `argo-bang:ENV:repo:app`.
  - `hard_refresh` (`argo.py:231-233`) bỏ cả khoá này, hoặc đường dòng luôn đi với `moi=1` như hiện nay.
  - `runner.memory` không dọn khoá hết hạn (`argo.py:612-613`). Số khoá bị chặn bởi số app của Project, chấp nhận được.

**Thêm B (mở rộng B-7, xem §4):** sau khi ghi một app, nhãn «Read HH:MM», ghi chú `trung`/`khong`, thứ tự sắp và bộ lọc **không** cập nhật.
- Ví dụ: đang lọc OutOfSync mà Sync xong thì dòng vẫn hiện tới lần đọc bảng kế tiếp.
- Ô tóm tắt **có** cập nhật, vì `redrawRow` gọi `drawSum` (`:437`).
- `/bang` của Jenkins (`readLatestBuilds`, `:673-677`) và `/argo/quyen` (`readQuyen`, `:599`) **không** gọi lại sau khi ghi một app. Đây là thay đổi **có lợi**: bớt 1 lời gọi Jenkins mỗi lần ghi.

**Phụ thuộc AC-513:** sửa chữ ở PRD cho khớp plan AC-513 (`plan/jig-svc-argo.md` của PRD 12-10, §AC-513).
- AC-513 bỏ `readRow` giữa các bước, nhờ cây `cay` và `app` mà `/argo/xoa/tien-do` trả.
- AC-706 chỉ thay `load(true)` **cuối** một app không `quiet`. Plan AC-513 đang ghi `if (!opt.quiet) await load(true)` ở chỗ đó.
- Hai AC làm chung một commit, hoặc AC-513 trước. Số dòng của plan 12-10 đã lệch: `follow` nay ở `:734-760`, `runBatch` ở `:1036-1075`.

### AC-707: mở rộng dòng không chạy Why? (B-8)
**Sửa thành:**
- Dùng lại `/argo/vi-sao?app=&phan=aws` thay cho route mới.
  - Không phải khai route hay SCOPE mới (`man/argo/cau/__init__.py:25`, `:49`).
  - Cầu giả 1:1 `trang_thai.cjs:114` bỏ qua tham số lạ và vẫn trả `secrets`, nên `make do-1-1` không treo (E-0.11).
- Nhánh `phan=aws` dùng `read_target` (app của bảng), **không** dùng `read_target_doc`. Dòng mở rộng chỉ có ở app của bảng (`argo.js:525`).
- **Một request cần đủ group, version, namespace của ExternalSecret.** `resource_query` (skill `:299-302`) mặc định version «v1», group rỗng, mà ES là `external-secrets.io/v1beta1` hay `v1`.
  - `tree_summary` (`argo_token.py:242-269`) hiện chỉ giữ `es` (tên) và `ns` của Deployment, không phải ns của ES.
  - Vậy phải **thêm khoá** `es_ns`, `es_nhom`, `es_ban` vào `tree_summary`, và thêm vào danh sách trường mà `table()` chép (`argo.py:589-595`).
  - Không thêm khoá thì phải chấp nhận 2 request (resource-tree + manifest), và falsifier «> 1 request» đổi thành «> 2».
- Đệm kết quả `phan=aws` ở khoá riêng (`argo-aws:<app>`). **Không** ghi vào `argo-why:<app>`.
  - Lý do: drawer Why? và `argo_log._why_pod` (`argo_log.py:56-61`) đọc khoá đó và cần `pods`. Bản thiếu `pods` sẽ làm Log mất container.
- Rút khoá AWS bằng **cùng một hàm** với `secret_rows` (`argo_token.py:643-656`): `dataFrom[].extract.key` + `data[].remoteRef.key`, bỏ trùng, nối «, ».

**Falsifier (thêm):**
- `phan=aws` đọc được ES khi `app` chỉ có trong `argo-ngoai` (AC-552) là sai.
- ES đọc lỗi (403, 404) mà ô hiện câu lỗi thay vì «—» là sai. Bản cũ nuốt lỗi ES ở `secret_rows` (`:651`) và trả `aws` rỗng.
- Lỗi cả app (dang-nhap) mà ô không hiện đúng `why_(k)` như cũ là sai.
- Sau khi mở rộng, mở Why? mà drawer thiếu pod, hay Log không có container, là sai. Đó là dấu đệm bị ghi đè.

**Thêm edge E-A4b:** ES ở namespace khác Deployment, ES đổi tên sau lần đọc bảng (bảng cũ), app có Secret làm tay đứng trước Secret có ES.
- Kết quả phải giống bản cũ, hoặc ghi rõ ở B-8 là có thể «—» tới lần đọc bảng kế tiếp.

**Thêm vào B-8:** mở Log ngay sau khi mở rộng không còn trúng đệm Why?, nên tốn thêm một `log-dich` (2 request).

### AC-708: Why? song song (không đổi hành vi, nếu làm đúng)
**Giữ** ngưỡng 650 ms (SUY: app + tree + pod = 3 × 0,15 s + khoảng 105 ms chi phí con đo ngày 17 ≈ 555 ms).

**Thêm edge (bắt buộc, không thì «không đổi» là sai):**
- **E-A10 (stderr dùng chung):**
  - `why_view` phân loại lỗi tree và events bằng `err.getvalue()[mark:]` (`argo_token.py:583-591`). Chạy song song thì «HTTP 404» của tree có thể rơi vào đoạn của events.
  - Hậu quả: `loi_canh` ghi «Argo has no events» thay vì «did not return». Cũng có thể `loi_pods` sai (`:592-593`).
  - Cách sửa: luồng tự giữ stderr riêng (đối tượng ghi theo `threading.local`), hoặc phân loại trong luồng.
  - Test: tree 404 ∥ events 403 cho đúng hai câu, chạy 50 lần.
- **E-A11 (`SystemExit` trong luồng):** skill `die()` gọi `sys.exit`. `Future.result()` ném lại `SystemExit` ở luồng chính, nên cả khung thành `loi` thay vì chỉ phần đó. Mỗi luồng phải tự bắt `SystemExit`.
- **E-A12 (trần D-125):** Why? song song mở 4 luồng ngoài, cộng `POD_PAR = 8` (`argo_token.py:604`), cộng 1 luồng secret, tức tối đa 13 kết nối tới Argo, quá «Argo ≤ 6».
  - `POD_PAR = 8` đã có từ AC-454, nên mã hiện tại đã vượt D-125.
  - **Hỏi lead:** D-125 tính theo từng pool hay tổng kết nối mỗi tiến trình con? Nếu tính tổng thì cần một semaphore chung 6, và Why? có hơn 6 pod sẽ chậm hơn ngưỡng.
- **Bên gọi phải chạy lại:**
  - `tests/argo_why.py`, `tests/argo_xoa.py` (`open_plan`, `cause`), `tests/argo_hoi.py` (Ask Claude, doc=True), `tests/argo_log.py` (`_why_pod`);
  - `argo_cau_midnight.py` (16 ca).

### AC-709: danh sách dùng chung giữa các env cùng cụm
**Sửa thành:** chữ «cầu đệm bảng các env của cụm» hiểu đúng nghĩa đen sẽ làm **chậm hơn**.
- Bảng có tree của từng app (`argo_token.py:365-378`). Đệm sẵn bảng mọi env nonprod nghĩa là lần mở SIT đọc tree của app SIT + UAT + DEV + PT (+ PREPROD).
- Như vậy lần mở đầu tăng từ 1 + N lên 1 + ΣN request, mà phần lớn bảng hết hạn sau 20 s trước khi người dùng đổi env.
- Đề xuất:
  1. `app-bang` (khi cầu truyền cờ `--cum <env,env…>`) tính `rows_of` cho **mọi** env của cụm từ cùng một danh sách. Tree chỉ đọc cho env được hỏi. Trả thêm khoá `khac: {ENV: {apps (không tree), trung, khong}}`.
  2. Cầu đệm `khac` ở `argo-ds:<cụm>`, khoá gồm tập env (như `argo.py:653`), 20 s.
  3. `table(E)` hết đệm `argo-bang:E` mà còn `argo-ds` có E: gọi con `app-cay <env> <tên…>`, chỉ đọc tree, rồi ghép.
  4. `new` (`moi=1`: Refresh, sau khi ghi) bỏ qua `argo-ds`.
- `anh.py` (Jenkins) không truyền cờ, nên khuôn ra không đổi.

**Falsifier (thêm):**
- Mở SIT lạnh mà số GET resource-tree > số app của SIT.
- Sau Sync ở SIT, `load(true)` trả sync/health cũ lấy từ `argo-ds`. Tức đường ghi chưa bỏ `argo-ds`, hay `new` không bỏ qua nó.
- Đổi «PREPROD uses» trong lúc `argo-ds:nonprod` còn hạn mà PREPROD vẫn lấy từ danh sách nonprod.
- `/jenkins/argo` có khoá `khac`, hay đổi số request.

**Thêm edge:**
- **E-A5 (mở rộng):** bỏ `argo-ds` ở mọi điểm ghi:
  - `sync_run` (`argo.py:259-260`), `hard_refresh` (`:231`), `argo_xoa` cuối việc (`argo_xoa.py:329-330`);
  - đăng nhập (`login.py:78`, `:99`, `every=True`, vì token người khác có thể ra danh sách RBAC khác);
  - đổi Project: tự bỏ, vì `counter_lock` + `drop_memory`.
- **E-A13:** workspace nhiều Project gọi `/argo/bang` theo từng Project (`argo.js:487-488`). `argo-ds` theo Project nên **không** chia giữa các Project. Chia chung giữa Project là việc khác: đổi khoá toàn cục, giữ danh sách thô. Ghi ngoài phạm vi.

**Thêm B-10:** đổi env trong 20 s thì sync, health, tag của env mới có thể cũ tới 20 s, vì lấy từ lần đọc env trước. Pod và tree vẫn mới. Trước đây env chưa đọc trong 20 s thì luôn mới. Nhãn «Read HH:MM» vẫn là giờ máy. «Đổi hành vi: không» ở AC-709 là sai, phải ghi B-10 (ghi chú, không cần Q).

### AC-710: Compare hai cụm song song
**Giữ.**

**Thêm edge:**
- **E-A14 (thứ tự):**
  - ghép `bang`, `trung`, `khong_doc`, `ly_do` theo thứ tự nhóm cụm (thứ tự env), không theo luồng xong trước (`argo_token.py:175-191`);
  - `errs[0]` khi mọi cụm lỗi là lỗi của nhóm đầu;
  - JSON giống byte với bản tuần tự.
- **E-A15 (token):** mỗi luồng dùng `own` của riêng nó (`:176`), tạo **trong** vòng lặp. Không dùng chung dict giữa hai luồng.

**Thêm B (có lợi, ghi chú):**
- Cầu cắt `app-ds` ở 90 s (`argo.py:25`), mỗi cụm có trần 80 s (`argo_token.py:177`).
- Tuần tự: hai cụm mỗi cụm 50 s thì Compare và `find_app` đường lạnh báo «Argo did not answer in time».
- Song song thì không báo nữa.
- `find_app` (`argo.py:190`) là đường của mọi kế hoạch ghi khi đệm nguội, nên cũng nhanh hơn.

### AC-513, AC-514 (kế thừa)
**Giữ** định nghĩa của PRD 12-10. Kiểm lại ngày 17: cả hai chưa vào mã. `argo_xoa.py:55` vẫn gọi `argo.why(app, True)`, `follow` vẫn `readRow` + `load(true)`.
- AC-380 đã vào mã (`can_i_get` / `can_i_put`, `argo.py:420-451`), nên AC-514 không còn chờ.
- **Thêm edge E-A16:** AC-514 đổi `open_plan` của kiểu `nap`/`secret` sang `argo.why(app)` không ép (đệm ≤ 10 s).
  - Đệm đó có thể là bản do người dùng mở Why? trước đó.
  - Sau AC-707, dòng mở rộng không còn nạp đệm này. Hành vi của AC-514 không đổi, chỉ trúng đệm ít hơn.

### AC-502, AC-503 (phần Argo)
**Giữ** theo plan 12-10. `keychain.py` vẫn chưa có `info`/`_con`. Phần Argo của AC-503 (đọc `ARGO_NONPROD_TOKEN` của tiến trình trước) không chờ Setup.

**Sửa falsifier AC-503** (đã báo ở plan 12-10, PRD vẫn chưa sửa):
- bước 1: «nonprod > 4, prod > 5 lần `security` mỗi tiến trình con»;
- bước 2: «prod > 2».

Lý do: `NO_EXPORT` loại `ARGO_PROD_TOKEN` khỏi `export_env` (`keychain.py:29`), nên tiến trình con prod luôn đọc thêm 1 lần.

**E-K1:** đúng cho Argo ở `login.py:78` (`trang == "xong"`) và `:99` (sau `migrate_argo_file`). Thêm: nếu làm AC-709 thì cùng chỗ đó bỏ luôn `argo-ds`.

**B-9 ở màn Argo:** chip token đầu trang (`cum.token_state`, `argo.py:577`) có thể hiện «có» tới 20 s sau khi token bị xoá ngoài Jig. Lần đọc bảng kế tiếp vẫn báo `dang-nhap` đúng, vì tiến trình con đọc Keychain thật.

## 2. Edge chung E-0.* ở màn Argo
- **E-0.1:** giữ. `ex.map` của bảng đã giữ thứ tự (`argo_token.py:372`). AC-708 và AC-710 phải ghép theo thứ tự cố định (E-A14).
- **E-0.2:** **sửa thành** ghi rõ «`SystemExit` trong luồng phải bắt **trong** luồng; `Future.result()` ném lại ở luồng chính» (E-A11).
- **E-0.3:** ở Argo không áp dụng. Mọi chỗ song song mới nằm trong tiến trình con `argo_token.py`, không có `du_an.scope` hay contextvars. Cầu không thêm luồng.
- **E-0.4:** giữ. Áp cho AC-710 (E-A15) và AC-709 (khoá gồm cụm).
- **E-0.5:** **thêm** «`contextlib.redirect_stderr` đổi `sys.stderr` của cả tiến trình» vào danh sách trạng thái dùng chung (E-A10). `A.instance_for_env` gán một lần trước khi mở luồng thì an toàn.
- **E-0.6:** **sửa thành** hỏi lead về `POD_PAR = 8` (E-A12).
- **E-0.7:** giữ. Ghi thêm số thật:
  - mỗi request của skill có timeout 60 s (`argo.py` skill `:245`);
  - cầu cắt Why? ở 60 s (`child` mặc định, `argo.py:150`), bảng ở 120 s (`:584`), `app-ds` ở 90 s.
- **E-0.9:** giữ. Thêm E-A6 (đua `load()`/`readRow`) và E-A8.
- **E-0.10:** giữ. Đệm mới của Argo là `argo-bang:ENV:repo:app`, `argo-aws:<app>`, `argo-ds:<cụm>`. Điểm bỏ ghi ở các mục trên.
- **E-0.11:** giữ.
  - `trang_thai.cjs:110-114`: nếu AC-707 dùng `phan=aws` thì không phải thêm đáp.
  - Nếu `readRow` sau khi ghi gửi `app=` thì cầu giả `/argo/bang` (`:110`) phải lọc theo `app`. Không lọc thì trả cả repo; trang vẫn `find` theo tên nên không hỏng.
  - `argo_midnight.test.cjs:295-321` (FR-193) **phải viết lại**. Câu «xong thì đọc lại cả bảng» (`:316`) là hành vi cũ.
- **E-0.12:** **sửa thành** «`argo_token.py app-bang` (Jenkins cột Argo qua `nguon/argo/anh.py:62`)». **Bỏ** «`argo.why` (Jenkins cột Argo)»: Jenkins không gọi `argo.why`.
  - Bên gọi `argo.why`: `argo_xoa` (`:55`, `:342`), `argo_hoi` (`:154`), `argo_log._why_pod` (`:56`, đọc đệm).
  - Bên gọi `app-bang` phải chạy lại: `man/jenkins/tests/jenkins_argo.test.cjs`, khối JK-ARGO ở `argo_cau_midnight.py:320-326`, `tests/jk_argo_loi.py`.

## 3. Chỗ «sửa chỗ này chết chỗ khác» (tóm)
| Sửa | Chết ở đâu | Chặn bằng |
|---|---|---|
| `app-bang` đọc theo tên khi 1 repo | Jenkins cột Argo (`anh.py:62`) không có `argo-tv` | cờ `--ten` tường minh |
| Chỉ lùi khi 404 | app xoá trên Argo thật ra 403: hiện «cannot read» | lùi cả 403; Argo giả thêm chế độ 403 |
| `readRow` sau Sync | `readRow` thoát khi job xong (`argo.js:727`): dòng không đổi | `readRow` bản sau ghi không đòi job |
| Bỏ `load(true)` | tag mới không có commit; `load()` cũ về sau đè dòng | `fillCommits`; so `turn` (E-A6) |
| Why? song song | stderr chung làm câu lỗi phần này lẫn sang phần kia | stderr theo luồng (E-A10) |
| `phan=aws` ghi vào `argo-why` | drawer Why? và Log mất pod, container | khoá đệm riêng |
| Đệm bảng mọi env | gấp nhiều lần số tree lúc mở; sau Sync trả bản cũ | đệm danh sách không tree; `new` bỏ qua; đường ghi bỏ `argo-ds` |
| PREPROD đổi cụm | lấy danh sách nhầm cụm | khoá gồm tập env (như `tim`) |

## 4. Thay đổi hành vi chưa ghi ở §6 hoặc ghi sai
- **B-7, sửa chữ:**
  - «Dòng khác cập nhật ở lần đọc bảng kế tiếp: Refresh, đổi env (env đó quá 20 s), đổi workspace, mở lại màn (đọc mới ngay, vì đệm env đã bị bỏ khi ghi).» Bỏ chữ «sau 20 s».
  - Thêm: chỉ áp cho **một app**; lô vẫn đọc cả bảng một lần.
  - Thêm: nhãn «Read HH:MM», bộ lọc, thứ tự sắp, ghi chú `trung`/`khong` không cập nhật; ô tóm tắt có cập nhật.
  - Thêm: Jenkins `/bang` và `/argo/quyen` không gọi lại sau khi ghi một app.
- **B-8, thêm:** mở Log ngay sau khi mở rộng dòng không còn trúng đệm Why? (thêm 1 `log-dich`). Khoá AWS có thể «—» tới lần đọc bảng kế tiếp khi ES vừa đổi tên.
- **B-10 (mới, AC-709):** đổi env trong 20 s thì sync, health, tag có thể cũ tới 20 s. Hiện AC-709 ghi «không đổi», là sai.
- **B-11 (mới, AC-710, có lợi):** Compare và `find_app` lạnh với hai cụm chậm không còn quá giờ ở 90 s.
- AC-708 «không đổi» chỉ đúng khi có E-A10 và E-A11.

## 5. Chủ khác, lõi, stack
- **Lõi:** không. `runner.memo` và `delete_buffer` chỉ gọi.
- **Stack:** không. Chỉ dùng `concurrent.futures` và `threading.local` của stdlib.
- **Chủ khác:**
  - jig-svc-jenkins chỉ chạy lại `jenkins_argo.test.cjs`, không sửa.
  - Setup: AC-502 phần `keychain.py` như cũ.
- **Lead:**
  - (1) D-125 với `POD_PAR = 8` (E-A12);
  - (2) chốt AC-709 theo §1 hay bỏ;
  - (3) sửa E-0.12;
  - (4) sửa falsifier AC-503 (prod 5);
  - (5) nếu có biến module mới (stderr theo luồng ở `argo_token.py` là biến module) thì thêm dòng `pham-vi.md`. Nếu `tests/pham_vi.py` chỉ quét `man/argo/cau` thì không cần.
