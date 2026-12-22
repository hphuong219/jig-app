---
title: "Jig: giảm thời gian gọi — gom và song song ở Jenkins, Git, Secrets, Argo (+ Keychain, Waiting, lõi đệm)"
status: v3.3 (gộp Plan: sửa theo plan/<chủ>.md), Q1 đã duyệt 2026-12-17 (theo đề xuất, §9.1); chờ cổng Q2 — sửa theo review-ky-thuat.md (3 chặn, 12 nên sửa) và XÉT Q1-8 (Jenkins), Q1-5 (Waiting); v3.1 sửa theo xet-v3/ (8 chủ soát với mã và trí nhớ, cộng lead tự soát) — 13 chặn và các mục nên sửa; mục NHỎ để lại cho bước Plan (xem §10). Chờ cổng Q1
created: 2026-12-17
nhanh: release/2.4.4
---
# PRD: giảm thời gian gọi bằng gom và song song

**Nguồn:**
- `yeu-cau.md`: lời Authority;
- `xet/<chủ>.md`: XÉT đầu, có số đo;
- `goi-chung-song-song.md`;
- `xet-prd/<chủ>.md`: XÉT PRD v2;
- `review-lead.md`: review độc lập.

**PRD này tự đủ.** Mọi edge case nằm ở **§5, phụ lục edge**. Báo cáo `xet-prd/` chỉ là nguồn lập luận, không phải phần của AC. Mã edge trong `xet-prd/` đã đánh lại; bảng ánh xạ ở §5.9.

## 1. Mục tiêu và người dùng
- **Người dùng:** Developer, Release approver, DevOps (`docs/prds/personas-jig-2026-11-20.md`).
- **Mục tiêu:** giảm **thời gian gọi thật**, bằng một trong hai cách:
  - gom nhiều lời gọi thành một, hoặc bỏ lời gọi thừa;
  - cho các lời gọi độc lập chạy song song.
- **Không phải mục tiêu:**
  - Hiện bản cũ hay khung xương trong lúc chờ. Authority ngày 2026-12-17: cách này không giảm thời gian gọi.
  - Giữ kết nối TLS, giữ credential SSO, gom Keychain bằng `security -i`. Ba việc này phải đo trên Mac trước, theo §8.1.
  - Bỏ tiến trình con của mỗi lời gọi: đổi lõi, cỡ L.
- **Bất biến** (mọi AC phải giữ, trừ chỗ ghi ở §6):
  - khuôn JSON giữ nguyên, chỉ được thêm khoá;
  - câu lỗi, câu chặn, thứ tự dòng log giữ nguyên;
  - lệnh ghi không song song hoá và không tự thử lại;
  - FR-100: cầu không giữ value token;
  - kiểm phạm vi Project (FR-133) và kiểm PROD (C-PROD-1, quyền submit) giữ nguyên.

## 2. Quyết định
- **D-124: bản tuần tự cũ là đáp án.**
  - Mỗi AC có test golden so đầu ra mới với đầu ra cũ trên cùng dữ liệu giả, cộng ngưỡng số lời gọi hoặc số vòng.
  - Thời gian đo trên .203 với dịch vụ giả trễ 0,15 s mỗi lời gọi.
  - Test cũ đang giả lệnh theo tên được thêm đáp giả cho lệnh mới; mọi assert cũ giữ nguyên.
  - Ngưỡng thời gian tuyệt đối chỉ dùng khi đủ xa số ước tính. Không đủ xa thì làm cổng bằng số vòng hoặc t0, còn thời gian ghi vào `do.md`.
  - **Trong `make check` (chạy song song `-j`, từ AC-687) chỉ làm cổng bằng số lời gọi, số vòng hay t0 tương đối.** Mọi ngưỡng giây trong falsifier bên dưới đo ở `make do-…` hoặc `CHECK_J=1`, ghi `do.md`, không phải cổng của check.
  - Số ước dùng chung: mỗi tiến trình con khoảng 0,12 s trên .203 (đo của Jenkins); số 0,27 s là CPU lúc tải nặng.
  - Assert cũ được đổi chỉ khi ghi rõ là ngoại lệ ở AC đó (hiện có: `tests/e2e_prod_wk.js:43`, AC-699).
- **D-125: lệnh ghi giữ tuần tự, dừng ở phần tử hỏng đầu tiên.** Chỉ phần đọc và kiểm trước được song song, và phải xong **hết** trước lần ghi đầu tiên.
- **D-126: trần song song áp cho từng pool **mới thêm**.**
  - Jenkins và Argo ≤ 6 luồng mỗi cụm; GitLab và AWS ≤ 8 luồng.
  - Pool đã có giữ nguyên, không tính là vi phạm: Argo `POD_PAR = 8`, GitLab danh sách 8 + 2, `mr_read` 6.
  - Pool lồng nhau: pool trong chỉ mở sau khi việc nó phụ thuộc đã xong. Ví dụ ở Why?, pool pod mở sau khi tree về; nó được phép chạy cùng lúc với events và can-i, tối đa 4 + 8 + 1 request cùng lúc (AC-708: pool mới 4 phần gồm metadata, tree, events, can-i; pod pool 8 và `secret_rows` pool 1 đã có).
  - Chỉ dùng `concurrent.futures` và `threading` của stdlib.
- **D-127: Keychain.**
  - AC-503 bước 1 (`_con`) chỉ bỏ lần đọc thứ hai của **cùng một** token: Argo nonprod 6 → 4 lần, prod 6 → 5 lần.
  - Compare with code của Secrets đọc 4 token khác nhau nên **không** được lợi ở đợt này. Lợi chỉ có ở bước 2 (`security -i`, §8.1).
  - Không làm `export_env(names=…)`, vì Q1-2 ngày 2026-12-10 đã bỏ.
- **D-128: kế thừa từ `prd-jig-tang-toc-2026-12-10`** (đã duyệt, chưa vào mã trên release/2.4.4).
  - Kế thừa: AC-502, AC-503 (gồm phần Argo), AC-506, AC-513, AC-514, AC-516. AC-501 tuỳ Q1-9.
  - Định nghĩa giữ như PRD đó, cộng phần sửa ở §4.7.
  - AC-374 đã tách thành AC-602..605 và đã vào mã; AC-380 cũng đã vào mã. Mọi ràng buộc thứ tự gắn với hai AC này hết hiệu lực.
  - **Không** kế thừa ở đợt này: AC-507, AC-520 (định nghĩa viết trước AC-603, chưa XÉT lại) và AC-518 (song song lệnh ghi). Xem §8 và Q1-6.
- **D-129: luật luồng trong cầu** (theo XÉT của jig-svc-loi). **Áp cho mã mới thêm ở đợt này.** Mã cũ đang chạy được giữ và vào danh sách miễn trừ của AC-713 kèm lý do (SSH 11 chỗ, Setup `midnight.py:332,547`, Waiting `waiting.py`/`board.py`, `cau/main.py`, `nguon/jenkins/client.py:251,376`, `nguon/aws/sso.py:214`; Argo ghi `runner.memory` ở `argo.py:81,422,613`). Không «sửa cho đúng luật» mã cũ nếu không có AC riêng của chủ đó. Riêng luồng SSH **không** được đổi sang `owner.spawn`, vì hàm này ghim Project:
  - `.submit`/`.map` của pool và `threading.Thread` trong cầu đi qua `runner.submit`, `runner.pmap` hay `owner.spawn`. Tạo `ThreadPoolExecutor` thì được. Hai mẫu tương đương cũng được: `submit(contextvars.copy_context().run, …)` và `Thread(target=contextvars.Context().run, …)`;
  - màn và `nguon/` không gọi hàm `_…` của `runner`. Không thêm chỗ mới ghi thẳng `runner.memory`; bỏ đệm thì qua `runner.delete_buffer` (gồm dạng tiền tố của AC-712);
  - `threading.local` (`codes.request`, `activity.memory_mark`) không theo sang luồng con, nên kiểm mã và `log_action` chỉ làm ở luồng của request;
  - luồng nền dùng chung **mới thêm** bọc `runner.task("")`, tự bắt lỗi và ghi `activity.log_event` (không áp ngược cho SSH, nơi không dùng tác vụ hay Cancel). Lưu ý: `log_event` chỉ ghi nhật ký cầu, **không** hiện ở trang Activity (trang đọc `log_action`, `cau/activity.py:44,66-89`). Ngoại lệ duy nhất được phép, chỉ khi Q1-2 = (b): lượt xuất nền gọi `log_action("export", "loi", …)`, kèm kiểu mới trong `STATUS_KIND`; luồng nền đã ghim Project nhờ `owner.spawn` và không có `memory_mark`;
  - chỗ cần giữ timeout thì không dùng `with ThreadPoolExecutor`, mà dùng `shutdown(wait=False, cancel_futures=True)`, và mỗi phần tử có hạn riêng;
  - `runner.pmap` ném lỗi của phần tử đầu và vứt các kết quả khác, nên chỗ cần kết quả từng phần tử phải bọc `fn` để tự bắt lỗi;
  - không chờ pool khi đang giữ `du_an.guard`, `runner._flights_lock`, `sm_lock` hay `sm_ds._quyen_khoa`; không gọi `memo` lồng cùng khoá trong pool.
- **D-130: luật luồng trong tiến trình con** (`argo_token.py`, `jenkins_cfm.py`, `sm_boto.py`, `gl_cmd.py`, `waiting_read.py`):
  - `SystemExit` từ `die()` hay `need()` của skill bắt **trong** luồng;
  - client hay token dựng **một lần trước pool** (E-0.2);
  - stderr hay log của từng phần tử tách theo luồng, không dùng `redirect_stderr` chung.
- **D-131: không sửa skill đã ghim** (`bo-skill/jenkins`, `bo-skill/aws-sm`).
  - Song song hoá làm trong mã Jig: gán lại hàm của skill trước `J.main()`, hoặc nạp hàm skill bằng `importlib`.
  - Lý do: sửa skill phải đổi bảng sha ở `bo-skill/README.md` (của jig-svc-loi), và `tests/bo_skill.py` phải xanh.

## 3. Yêu cầu chức năng
#### FR-313 (Jenkins)

  - Check gate and build plan đọc song song trong một tiến trình con;
  - bảng không GET riêng từng build khi dữ liệu đã có trong cây bảng;
  - Replay plan đọc song song.
#### FR-314 (Git)

  - không đọc bình luận của MR không có bình luận;
  - Close chỉ đọc chi tiết MR;
  - ngăn kéo đọc một vòng.
#### FR-315 (Waiting)
 Merge chỉ đọc đúng MR đó và bỏ đệm Git sau mọi lần gửi.
#### FR-316 (Secrets)

  - dry-run chỉ đọc secret cần đọc, và đọc song song;
  - mở màn không hỏi nối tiếp;
  - liệt kê chỉ đọc lại secret đã đổi;
  - xuất DevOps và kiểm quyền PROD không chặn request chính.
#### FR-317 (Argo)

  - thao tác một app chỉ đọc lại app đó;
  - mở rộng dòng không chạy Why?;
  - Why? và Compare đọc song song;
  - danh sách app dùng chung giữa các env cùng cụm.
#### FR-318 (Lõi)
 bỏ đệm thì lượt đọc đang chạy không ghi lại bản cũ, và request đến sau không gộp vào lượt cũ.
- **FR-271, FR-273, FR-275, FR-276:** kế thừa PRD 12-10.

## 4. Tiêu chí nghiệm thu
Mỗi AC ghi: việc, trước → sau, falsifier, edge (§5), đổi hành vi (§6).

### 4.0 Lõi (jig-svc-loi): làm trước mọi AC có e2e
**AC-712 (FR-318, S; tuỳ Q1-1): đệm có thế hệ theo khoá** (`cau/runner.py:539-660`)
- **Việc:**
  1. **Mọi** đường xoá khỏi `runner.memory` đều tăng thế hệ:
     - `delete_buffer(lock, every)` (`:656`), gồm cả nhánh `every=True`;
     - `drop_memory` (`:650`);
     - nhánh pop ở `_settle` khi lỗi (`:642`) và ở `_refresh` (`:620`);
     - pop hay clear thẳng từ ngoài lõi: `nguon/gitlab/client.py:99-103` (`drop_details`) và 6 chỗ `runner.memory.clear()` của Setup (`man/setup/cau/setup.py:43,100`, `midnight.py:387,476,648,656`).
     - Cách làm: `runner.memory` thành lớp con `dict`, trong đó `pop`, `__delitem__`, `clear`, `popitem` tự tăng thế hệ (`clear` tăng một thế hệ chung). `pop`/`__delitem__` tăng **cả khi khoá vắng** (E-L4). Các phương thức này **tự lấy** `du_an.guard` (RLock, `du_an.py:75`), vì `drop_details` và 6 chỗ clear của Setup không giữ khoá nào. `get` và `__setitem__` giữ nguyên, vì Argo đang dùng (`argo.py:69-86`, `argo_log.py:56-72`).
     - Giá trị thế hệ lấy từ **một bộ đếm toàn cục chỉ tăng**; không dọn `_the_he` (kể cả trong `drop_memory`), để không có khoá nào quay về 0.
     - Thứ tự khoá: `du_an.guard` rồi mới `runner._flights_lock`; không chỗ nào giữ `_flights_lock` rồi xin `guard`.
  2. Thêm `runner.delete_buffer(prefix, starts=True)` (bỏ theo tiền tố). Hàm này tăng thế hệ cho mọi khoá khớp, **kể cả khoá đang có lượt đọc trong `_flights` mà chưa có mục đệm**. Nhánh `every=True` (mọi Project) cũng quét `_flights` (khoá đuôi `"|"+lock`); tổ hợp `starts=True, every=True` được định nghĩa (AC-709 dùng cho `argo-cum:`). Git đổi `drop_details` sang gọi hàm này ở AC-716.
  3. `_settle` không ghi vào đệm khi thế hệ đã đổi kể từ lúc lượt đọc bắt đầu, nhưng vẫn trả kết quả cho các request đang chờ lượt đó. Cùng điều kiện «thế hệ còn khớp» áp cho **cả ba nhánh**: ghi, pop khi lỗi ở `_settle` (`:642`), pop khi ngoại lệ ở `_refresh` (`:619-620`) (E-L2). Việc tăng thế hệ và pop nằm dưới `du_an.guard`; `_settle` so thế hệ trong cùng khối với lúc ghi.
  4. `single_flight` không cho request mới gộp vào lượt bắt đầu ở thế hệ trước. Giữ chữ ký `single_flight(k, version, func)`, vì Argo gọi thẳng (`argo.py:481`); hàm này tự lấy thế hệ rồi gọi hàm trong `_single_flight(k, version, g0, func)`. `memo`/`_refresh` chụp `g0` một lần và truyền vào hàm trong, để khoá lượt và phép so ở `_settle` dùng cùng `g0`. Khoá của lượt giữ khoá đệm ở vị trí 0 (`sm_midnight.py:917`, `tests/tac_vu.py:225` đọc). Lượt làm mới nền `cu_toi_da` (hai khoá đang dùng: `mr-<state>` 300 s, `sm-ds` 600 s) theo cùng luật.
  5. Biến module mới của `runner` có dòng ở `pham-vi.md` trong cùng commit (§4.8).
- **Test:** tệp mới `tests/dem_the_he.py`, chủ jig-svc-loi, khai theo §4.8. Nhận luôn `tests/tac_vu.py` (đang mồ côi).
- **Falsifier:**
  - một lượt đọc chậm 1 s bắt đầu trước `delete_buffer`, về sau đó, mà lần đọc kế tiếp nhận bản của lượt chậm;
  - như trên, với `gl.drop_details()` (falsifier khoá lạnh của ngăn kéo chỉ xanh sau AC-716) và với `runner.memory.clear()` thay cho `delete_buffer`;
  - khoá lạnh (chưa có mục đệm) đang có lượt đọc, bỏ theo tiền tố, bằng `delete_buffer(lock)` thường hay `every=True`, mà lượt đó vẫn ghi;
  - lượt **lỗi** của thế hệ cũ về sau khi bỏ đệm mà xoá mục của thế hệ mới;
  - `pop`/`clear` gọi từ luồng không giữ khoá chen giữa «so thế hệ» và «ghi» của `_settle` mà bản cũ vẫn vào đệm;
  - request `new=True` đến sau `delete_buffer` mà gộp vào lượt cũ;
  - hai request **cùng thế hệ**, cùng khoá, cùng lúc mà ra 2 lượt đọc;
  - lượt nền `cu_toi_da` ghi đè sau khi đã bỏ đệm;
  - `tests/bat_bien.py`, `tests/tac_vu.py`, `man/secret/tests/sm_midnight.py`, `man/argo/tests/*`, `tests/argo_why.py`, `tests/argo_sync.py` đỏ.
- **Edge:** E-L1..E-L5.
- **Đổi hành vi: CÓ (B-14).** Nghĩa FR-226 đổi, người dùng không thấy.
- **Nếu Q1-1 = không:** ghi giới hạn đã biết (cửa sổ 1–4 s); bỏ ý 3 của E-0.10; AC-697 F2 và falsifier «dòng sau ghi» của AC-706 chỉ đo sau khi lượt đọc đang chạy đã xong.

**AC-713 (S; tuỳ Q1-1): kiểm tĩnh luật luồng của cầu** (D-129)
- **Việc:**
  - mở rộng phép quét AST đã có ở `tests/pham_vi.py:186-225` (AC-201), hoặc viết tệp mới `tests/luong_cau.py` chạy nhanh. **Không** gắn vào `ssh_gitlab_login.py`, vì tệp này là test găng khoảng 200 s;
  - dùng `ast`, không dùng grep. Bắt lời gọi `X.submit(`/`X.map(` mà X không phải `runner`, và `threading.Thread(` ngoài `cau/owner.py`. Chấp nhận hai mẫu tương đương của D-129;
  - phạm vi: `cau/`, `man/*/cau/`, `nguon/*/`. Loại `man/*/tests/`, `tests/`, và các tệp chạy trong tiến trình con (theo D-130): `nguon/gitlab/gl_cmd.py`, `nguon/jenkins/quyen_doc.py`, `nguon/aws/sm_boto.py`, `nguon/jenkins/wf_cfm.py`, `nguon/jenkins/waiting_read.py`, `doi_chieu_env.py` (v3.3: chạy qua `COMPARE_PY`, `man/secret/cau/sm.py:45`; Secrets S7);
  - thêm luật cấm `owner.spawn` và `du_an.pin` trong `man/ssh/cau/` (đề nghị của SSH, plan/jig-svc-ssh.md §2), để bắt falsifier `sessions.py:69` mà không gắn vào test găng; miễn trừ `nguon/aws/sso.py` `sso.start`;
  - **danh sách miễn trừ khởi tạo** chứa mọi chỗ cũ nêu ở D-129, ghi theo (tệp, tên hàm), không theo số dòng. Chỉ bắt `.map(` khi bên gọi là pool (dùng lại phép quét `thang` ở `tests/pham_vi.py:228`). Thêm luật thứ tự khoá của AC-712: không chỗ nào giữ `_flights_lock` rồi xin `du_an.guard`. Lý do của từng chỗ do chủ màn cấp (SSH: bảng §1.3 của `xet-v3/jig-svc-ssh.md`);
  - kiểm thêm: không có chỗ **mới** ghi `runner.memory[…] =` ngoài `cau/runner.py` và danh sách miễn trừ.
- **Falsifier:**
  - test đỏ trên mã release/2.4.4 trước khi có AC nào khác;
  - thêm một `ex.submit` trần vào `man/secret/cau/` mà test không đỏ;
  - đổi `man/ssh/cau/sessions.py:69` sang `owner.spawn` mà không có gì đỏ (test SSH phải bắt).
- **Đổi hành vi:** không.

### 4.1 Jenkins (jig-svc-jenkins)
**AC-690 (FR-313, M): Check gate and build plan, gom và song song**
- **Tệp:** `man/jenkins/cau/jenkins.py:145-189` (`build_plan`), `:225-238` (`run_batch`); `jenkins_cfm.py:990-1044` (gốc repo). Không sửa skill (D-131).
- **Việc:**
  - lệnh mới `jenkins_cfm ke-hoach-doc`: một tiến trình con đọc phần của mọi repo, pool ≤ 6;
  - mỗi repo vẫn đi `tham-so` → `trigger` chạy thử → `state` nối tiếp (phụ thuộc dữ liệu), tối đa 3 GET mỗi repo, các repo song song;
  - gate song song: trước `J.main()` gán `J.cmd_gate` bằng bản chạy pool, `J.out` theo từng luồng;
  - gate → kế hoạch vẫn nối tiếp, vì `root` lấy từ `GATE_LINE` (`jenkins.py:166-176`);
  - gate là tiến trình riêng, chốt theo cụm của `GATE_SRC` (E-J6);
  - `build_plan` tự gọi `owner.need_scope()` (E-J1);
  - hạn của `ke-hoach-doc` là L (Q1-8; đề xuất 720 s = ⌈20/6⌉ × 3 × 60 s, không bao giờ cắt trước hạn từng GET), mỗi GET 60 s; `tham-so` giữ hạn 30 s riêng như cũ bằng future con `result(timeout=30)` (quá hạn thì `names = None`, giữ params như rc ≠ 0 cũ), vì `Jenkins.get` không nhận `timeout`;
  - cầu gọi `runner.run("ke-hoach-doc", env, <một đối số JSON>, limit=L)` (đối số rời, `cau/runner.py:186`); con in JSON với `ensure_ascii`;
  - **lệnh ghi:** `ke-hoach-doc` không nhận `--yes`; mỗi luồng chạy `J.main()` với argv riêng của luồng (vá tạm `argparse.ArgumentParser.parse_args` đọc `threading.local`), để giữ đúng `Namespace` của skill, câu «[LỖI] HTTP …» và exit 4 do khối `except` của `J.main` in (skill `jenkins.py:1002-1012`); sau khi parse ép `yes=False`. Client của `ke-hoach-doc` có `post` ném lỗi (lớp chặn thứ hai, vì `Guarded` cho post đi thẳng, `jenkins_cfm.py:120`). Lệnh không thêm vào `READS` (`jenkins_cfm.py:987`), để lỗi vẫn ra log theo repo;
  - client Jenkins dựng **một lần trước pool** (D-130): `pin(which)` rồi `J.Jenkins = lambda *a, **k: <client đã dựng>`, giữ `Guarded`. `ke-hoach-doc` **không** dựng `GitLab()` (trigger và state không dùng; SIT không có gate, `man/jenkins/cau/jenkins.py:162-163`). Gate dựng `GitLab()` một lần: luồng chính gọi `cmd_gate` gốc với `specs=[]` để kiểm env, dựng client và in hướng dẫn đúng một lần, rồi mới mở pool. `need()` chỉ chạy ở luồng chính;
  - stdout/stderr theo luồng: trong lúc chạy pool, thay `sys.stdout`/`sys.stderr` bằng proxy định tuyến theo `threading.local` (bắt cả `out`, `die`, `guide_fill` in thẳng); `SystemExit` bắt trong hàm của từng phần tử như `table()` (`jenkins_cfm.py:322`);
  - đầu ra: mỗi repo trả stdout và stderr riêng của từng lệnh; `cai_dat.trim_guide(out + err)` áp **theo từng lệnh** như `runner.run` cũ. JSON của `ke-hoach-doc` không chứa `GUIDE_MARK` thô;
  - cắt theo **chỉ số hỏng nhỏ nhất** `cut` (dưới khoá), không dùng cờ dừng chung: phần tử `i > cut` bỏ, kiểm lại trước **mỗi** GET; phần tử `i < cut` luôn chạy hết (E-J7). Kế hoạch: «hỏng» là `trigger` rc ≠ 0 (`man/jenkins/cau/jenkins.py:180-181`); 401 ở `tham-so` hay `state` **không** cắt, vì bản cũ bỏ qua rc hai lệnh này (`:136-142,183`). `is_value` không có I/O: cầu tính trước, chỉ gửi các repo đứng trước repo `is_value` hỏng đầu tiên. Gate: lỗi ném ra (401/403) là chỗ cắt;
  - `run_batch` dùng gate song song ở bước kiểm lại; POST vẫn tuần tự (D-125).
- **Trước:** 1 + 3n tiến trình con, 5n GET nối tiếp; n = 10 khoảng 11 s (SUY từ 0,27 s mỗi con).
- **Sau (ước):** 2 tiến trình con; gate 2·⌈n/6⌉ vòng + kế hoạch 3·⌈n/6⌉ vòng; n = 10 khoảng 2,0–2,3 s.
- **Falsifier** (`man/jenkins/tests/ke_hoach_song_song.py`; Jenkins và GitLab giả trễ 0,15 s; 10 repo, UAT):
  - > 2 tiến trình con; > 3 GET mỗi repo; gate > 2·⌈n/6⌉ vòng; kế hoạch > 3·⌈n/6⌉ vòng (đo bằng mốc giờ phía dịch vụ giả, không đo thời gian tổng; với 10 repo là 4 và 6);
  - **Jenkins giả nhận POST bất kỳ, hay GET có `/build` hoặc `buildWithParameters`, trong `/ke-hoach`**;
  - thiếu `GITLAB_PAT` hay token Jenkins sai dạng mà hướng dẫn in > 1 lần, hoặc có dòng ✅/❌;
  - SIT, `GITLAB_PAT` rỗng, mà kế hoạch khác bản cũ (bị chặn vì dựng `GitLab()`);
  - repo 404 mà log thiếu câu «[LỖI] HTTP 404 …» hay exit khác 4;
  - `trigger` của repo 4 hỏng mà log của repo 1..3 thiếu hay cụt; 401 ở `tham-so` mà kế hoạch dừng;
  - `need()`/`jenkins_creds` > 1 lần mỗi cụm;
  - repo thứ 3 có log chứa hướng dẫn token mà JSON kế hoạch hỏng hay mất repo khác;
  - Jenkins giả trả 401 ở spec đầu mà số lời gọi bị từ chối: gate > 6, kế hoạch > 12;
  - tổng thời gian ghi `do.md` (đo ở `make do-…`, không phải cổng của check);
  - `muc`, `log`, `chan`, `ly_do` khác bản cũ từng byte (bỏ khoá `ma` ngẫu nhiên);
  - `/ke-hoach` gọi ngoài phạm vi Project mà chạy được;
  - sau khi thêm đáp giả `ke-hoach-doc`, assert cũ của `khong_tu_duyet.py`, `jenkins_hang.py`, `jenkins_ghi_prod.py`, `tests/pham_vi.py`, `tests/gop.py`, `tests/e2e_gop_kho.py`, `tests/e2e_ma_nho.sh`/`.cjs`, `tests/e2e_gop_cau.sh`, `tests/e2e_gop_wk.js` đỏ; `tests/cum_prod.py:205` thêm ca `ke-hoach-doc` (PROD chỉ mang token PROD, gate PROD chốt cụm PREPROD).
- **Edge:** E-J1..E-J10, E-J20.
- **Đổi hành vi: CÓ (B-11).**

**AC-691 (FR-313, M): bảng bỏ GET `api/json` từng build**
- **Tệp:** `jenkins_cfm.py:309-356`, `nguon/jenkins/wf.py:78-109`, `wf_cfm.py:46-84`, `man/jenkins/cau/bang.py:137`.
- **Việc:**
  - tree bảng đổi thành `actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]`;
  - `table()` thêm `nguyen_nhan` và `ngat` cho từng ô, tính bằng chung một hàm với `wf_cfm.read_one`;
  - `bang.rows` đưa `so`, `kq`, `nguyen_nhan`, `ngat` vào `items`;
  - `read_one` bỏ GET `api/json` khi đã có dữ liệu bảng;
  - `lastSuccessfulBuild` vẫn GET như cũ;
  - `wf.details` giữ chữ ký; bên gọi khác (`bang.why`, `bang.compare`, `_replay_items`) đi đường cũ.
- **Trước (ĐO):** 20 repo, lạnh 53 lời gọi (26 wfapi + 27 api/json), 1,95 s.
- **Falsifier:**
  - lạnh (`status_table(new=True)`) > 33 lời gọi, hoặc `buoc` > 6 vòng; thời gian ghi `do.md`;
  - poll có 4 build đang chạy mà > 5 lời gọi;
  - JSON `bang` của `status_table` (Secrets đọc ở `sm.py:667-680`) hay `hang` của `/bang` khác bản cũ, kể cả `rc`, `sha`, `so`;
  - Replayed mất `dau`; Rejected mất `tu_choi`; build bị xoá mất `doc_loi`;
  - `jenkins_hang.py`, `jenkins_midnight.test.cjs`, `man/secret/tests/sm_cmp_jenkins.py`, `man/git/tests/tag.py` đỏ.
- **Edge:** E-J11..E-J16.
- **Đổi hành vi:** không.

**AC-692 (FR-313, S–M): Replay plan song song** (`jenkins.py:321-389`, `wf_cfm.py:104-120`, `wf.py:119-123`)
- **Việc:**
  - lệnh mới nhận nhiều URL, pool ≤ 6; trong một build, 3 GET (`replay/`, job `api/json`, build `api/json`) chạy song song (chấp nhận 2 GET thừa, E-J19);
  - lệnh `replay-xem <url>` một URL giữ khuôn in cũ.
- **Falsifier:**
  - 6 build, đệm `_done` trống: > 2 tiến trình con hoặc > 1 vòng sau `buoc`; thời gian ghi `do.md`;
  - `diff`, `bam`, câu chặn khác bản cũ;
  - lỗi trả về không phải lỗi đầu tiên theo thứ tự build.
- **Edge:** E-J17..E-J19.
- **Đổi hành vi:** không.

### 4.2 Git (jig-svc-git)
**AC-693 (FR-314, S): bỏ đọc discussions của MR không có bình luận**
- **Tệp:** `nguon/gitlab/gl_cmd.py:262-272`; không đụng `:317`.
- **Việc:**
  - MR có `user_notes_count == 0` (so bằng int, không dùng `not`) thì không đọc discussions, và mang `pre["discussions"] = []` vào `row`;
  - MR thiếu trường thì đọc như cũ;
  - nhánh `mr_rows(check=True)` giữ chi tiết ∥ approvals, không đọc discussions;
  - sửa docstring `nguon/gitlab/client.py:2` (Waiting không còn dùng `mr_list` sau AC-697).
- **Đã xác nhận từ mã:** `user_notes_count` đếm mọi note `system = false`, gồm note MARK (`jig_mr.py:94`) và mọi note resolvable. Vẫn phải xác nhận trên GitLab thật (AC-711). **Không phát hành AC-693 trước khi xác nhận xong.**
- **Cách đo E-G1:** thêm khoá `doc_gop.bo_ds` (số MR bỏ đọc discussions; chỉ thêm khoá). Trên Mac, so `thread`/`env` từng MR của `/git/mr/ds?state=opened&moi=1` giữa bản cũ và bản mới, cùng dữ liệu; kèm `/git/mr/xem` cho các MR có count 0. Ghi phiên bản GitLab (`GET version`).
- **Cổng đếm lời gọi** đặt ở `gl_lenh.py` (chạy trong check). `do_toc.py` không có trong TESTS, chỉ dùng đo thời gian.
- **Trước (ĐO):** 60 MR, 63 lời gọi, 1,50 s ở 0,15 s.
- **Falsifier** (`do_toc.py open`, 60 MR, 50 MR có `user_notes_count: 0`):
  - > 13 lời gọi (cổng); thời gian (bản cũ 1,50 s) ghi `do.md`;
  - MR có note MARK mất env;
  - MR có thread chưa xong mất badge «N threads» hay câu lý do;
  - ca thiếu trường (`gia_gitlab.py` hiện tại) mà bị bỏ đọc, hoặc > 65 lời gọi;
  - MR bị bỏ đọc mà `row()` vẫn tự gọi discussions;
  - `mr-mot --kiem p:i` > 2 GET, hoặc 2 GET không gối nhau.
- **Edge:** E-G1..E-G3.
- **Đổi hành vi:** không.

**AC-694 (FR-314, S): Close chỉ đọc chi tiết MR**
- **Tệp:** `man/git/cau/mr.py:295-327`, `nguon/gitlab/client.py`, `gl_cmd.py:456-460`.
- **Việc:**
  - dạng mới `mr-mot --dong <pid> <iid>` (`one()` + `row(threads=False, pre={"approvals": {}})`) và hàm client mới;
  - sửa thứ tự rẽ nhánh ở `gl_cmd.py:456`;
  - **không** dùng `mr_rows(check)`;
  - `gl.mr_row` giữ nguyên (Close ở Waiting dùng nó).
- **Trước (ĐO):** 4 lời gọi nối tiếp, 0,86 s.
- **Falsifier** (cổng ở `mr_dong.py`; ca `close` ở `do_toc.py` chỉ để đo thời gian):
  - khác đúng 1 GET đọc và 1 PUT, hoặc có GET bắt đầu sau GET đầu ≥ GL_TRE/2;
  - 4 câu của `current_mr` (`mr.py:298-304`) khác bản cũ;
  - 4 ca của `mr_dong.py:17-44` đỏ;
  - chi tiết trả 500 mà câu không phải «… Nothing was closed.», hoặc vẫn PUT.
- **Edge:** E-G4, E-G5.
- **Đổi hành vi:** không. Close hiện không dùng discussions (`mr.py:315-327`).

**AC-695 (FR-314, M): ngăn kéo đọc một vòng**
- **Tệp:** `gl_cmd.py:123,170-171,389-397`; `man/git/cau/mr.py:285-292`; route `man/git/cau/__init__.py:42`; `git.js:39-45,484`.
- **Việc:**
  - GraphQL lấy `headPipeline { id status }`;
  - tách số ra khỏi `gid://…`;
  - hàng thêm khoá `pipeline_id`;
  - trang gửi `pl` khi có id;
  - pool ngăn kéo ≥ 5, gửi jobs ở vòng 1.
- **Phụ thuộc:** AC-717 (gỡ lượt Approve khỏi e2e Git) xong trước, nếu không e2e đỏ sẵn vì lý do khác.
- **Falsifier** (cổng theo t0 ở `gl_lenh.py`, thời gian ghi `do.md`):
  - khi `pl` đúng mà `|t0_jobs − t0_chi_tiết| ≥ GL_TRE/2`, hoặc khác 5 lời gọi;
  - `pl` cũ hay của MR khác mà hiện job;
  - thiếu `pl` mà lỗi;
  - `git_midnight.test.cjs` thiếu khẳng định có `pl=` khi hàng có id, không có khi null;
  - `tests/e2e_git_midnight_gia.py` đỏ (thêm `headPipeline.id = gid://gitlab/Ci::Pipeline/{iid*10}`, khớp REST `:93`);
  - e2e mở ngăn kéo MR có pipeline mà request không mang `pl=`, hoặc chặng không hiện;
  - chạy lại `man/cho/tests/cho_duyet.py` (hàng `mr_rows` có thêm `pipeline_id`).
- **Edge:** E-G6..E-G9.
- **Đổi hành vi:** không.

**AC-716 (FR-318, S; sau AC-712; tuỳ Q1-1): ngăn kéo Git không ghi lại bản cũ sau ghi**
- **Tệp:** `nguon/gitlab/client.py:99-111`.
- **Việc:** `drop_details` gọi `runner.delete_buffer("mr-xem-", starts=True)` thay vì tự pop `runner.memory`.
- **Falsifier:** lượt `mr-xem` chậm 1 s bắt đầu trước `drop_pages()`, về sau đó, mà lần mở ngăn kéo kế tiếp nhận bản cũ.
- **Nếu Q1-1 = không:** ghi vào giới hạn đã biết cùng cửa sổ 1–4 s.
- **Đổi hành vi:** không.

**AC-717 (S): e2e Git bỏ lượt Approve đã gỡ ở 2.4.2**
- **Tệp:** `tests/e2e_git_midnight_wk.sh:94-102`, `tests/e2e_git_midnight_wk.js:38`, `tests/e2e_git_midnight_gia.py` (ba tệp mồ côi, giao Git).
- **Việc:** gỡ lượt Approve và bỏ approve khỏi e2e (Approve đã gỡ ở AC-686).
- **Falsifier:** e2e trên Mac đỏ ở mã hiện tại sau khi sửa.
- **Đổi hành vi:** không (chỉ test).

### 4.3 Waiting (jig-svc-cho)
**AC-697 (FR-315, S): Merge từ Waiting chỉ đọc đúng MR đó và bỏ đệm Git**
- **Tệp:** `man/cho/cau/mr.py:3,51-58,74`; `man/cho/cau/board.py:36-50,85-103`; `man/cho/tests/cho_duyet.py:526-535` (khối F2 đặt trước `:540`, nơi ca Close thay `drop_pages` bằng hàm rỗng, hoặc trả lại hàm thật).
- **Việc:**
  - `gl.mr_rows([(pid, iid)], check=True)` thay cho `gl.mr_list(True)`. Nhánh `m.get("loi")` đứng trước mọi chỗ dùng `m["dich"]`;
  - thay `runner.delete_buffer("mr")` ở `:74` bằng `gl.drop_pages()`, chạy sau **mọi** lần gửi Merge (rc 0, 1, 124, `khong_ro`); giữ `board.forget(du_an.code(), "gitlab")` như `mr.py:40,75` (đối số là **mã Project**, không phải pid GitLab);
  - Close đã có sẵn (`mr.py:38`). Waiting không có Approve MR (gỡ từ 2.4.2).
  - **Đệm riêng của Waiting:** `board.forget(…, "gitlab")` tăng thế hệ theo (Project, nguồn); `_read_once` không ghi phần của nguồn đã đổi thế hệ (E-W4). `board.cache` không đi qua `runner.memo` nên AC-712 không phủ. Thế hệ để ở dict riêng (vì `drop()` pop cả mục `cache`); chụp trong cùng khối `board_lock` với `have`, trước `waiting_src.read` (`board.py:87-103`); bỏ ghi theo từng nguồn, phần Jenkins của cùng lượt vẫn ghi; không thêm khoá mới.
  - **Nếu Q1-5 = giữ tên service:** giữ đúng hành vi cũ (`jenkins_cfm.py:445,464`): chỉ repo có link **ngoài nhóm** ghi tên service; MR trong nhóm ghi tên cuối đường GitLab. Hàm tra ngược đặt trong `man/cho/cau/mr.py` (không có `du_an.ten_tu_gitlab`, không chạm vo): duyệt `config.SERVICES` theo thứ tự, so đuôi đường lấy từ `m["url"]` với `du_an.gitlab(r)` (`du_an.py:507`) có ranh giới `/`; `url` rỗng hay không khớp thì dùng `m["repo"]`. Project lấy từ `du_an.scope` của request (`X-Jig-Project`, `man/cho/cau/__init__.py:31,43`), không suy từ pid.
- **Trước (SUY từ `jenkins_cfm.py:469-505`):** Merge 1 MR trong nhóm 30 MR mở: 1 GET danh sách mỗi nguồn + 2N GET (pool 6), ≥ 61 lời gọi. **Sau:** 2 GET song song. Cổng là F1; thời gian (GitLab giả 0,15 s) ghi `do.md`, chủ cho đo.
- **Falsifier** (khối AC-697 trong `cho_duyet.py`):
  - F1: không đúng 1 lời gọi `mr_rows([(7,3)], check=True)`, hoặc có lời gọi `mr_list` hay `runner.run("mr-ds")`;
  - F2: sau rc 0, 1, 124 hay `khong_ro`, `mr-opened`, `mr-xem-7-3` hay khoá `mr` còn trong đệm;
  - F2b: lượt `_read_once` chậm bắt đầu trước `board.forget`, về sau, mà `view()` kế tiếp còn MR đó;
  - F3: đệm của Project khác bị bỏ;
  - F4: câu lỗi khác bản cũ, trừ các ca B-2b, B-2c và ca 404 của E-W1;
  - F5 (nếu Q1-5 = giữ): repo có link ngoài nhóm, service `svc-a`, đường `…/alpha`, mà dòng Activity `merge-mr` có `repo != "svc-a"`;
  - F5b (nếu Q1-5 = giữ): repo **trong** nhóm mà dòng Activity không ghi tên cuối đường GitLab như bản cũ.
- **Edge:** E-W1..E-W4.
- **Đổi hành vi: CÓ (B-2, B-2b, B-2c, B-2d).**

### 4.4 Secrets (jig-svc-secret)
**AC-698 (FR-316, S): Save and push một field chỉ dry-run secret đó**
- **Tệp:** `sm.js:1036-1046`, `midnight.py:423-437`, `sm.py:362-381`.
- **Việc:**
  - `/sm/day-thu` nhận `keys` và truyền `--keys` cho skill;
  - cầu kiểm `keys`: tối đa 1 key, khớp `SECRET_NAME`, có trong tệp; sai thì «Invalid request.»;
  - tab Push vẫn dry-run cả tệp;
  - sửa `sm_dien.test.cjs:275`.
- **Falsifier** (aws giả đếm, tệp 36 secret):
  - > 1 GetSecretValue;
  - `muc` hay `push_plans[ma]["khoa"]` có key khác `s.key`;
  - field khác của cùng secret lệch mà «other fields differ» không báo;
  - một secret khác bị AccessDenied mà vẫn báo «Could not compare with AWS» (hiện đỏ: đây là B-3).
- **Edge:** E-S1, E-S2.
- **Đổi hành vi: CÓ (B-3)**, có lợi.

**AC-699 (FR-316, M): dry-run Push song song**
- **Tệp:** `nguon/aws/sm_boto.py`, `sm.py:362-381`.
- **Việc:**
  - lệnh `so` trong `sm_boto` nạp hàm skill đã ghim bằng `importlib` từ `client.SM_PY` (`_current_value`, `_field_diff`, `canon`, `is_empty`, `sha256_file`, `caller_identity`, `session`, `now`, `write_json`, `PLANS_DIR`); chỉ vòng lặp chạy song song, pool 8;
  - phần quyết định status (`aws_sm.py:670-690`, không phải hàm) chép lại y chuỗi `detail` (gồm « [GHI RỖNG]»), cờ `allow_empty`; `parse_diff` (`sm.py:383`) đọc chuỗi này;
  - `so` nhận `--keys` cùng luật `not_in_file` (giữ AC-698); vùng lấy như skill (`AWS_REGION` → `AWS_DEFAULT_REGION` → `ap-southeast-1`), **không** theo vùng của profile; plan ghi vào `PLANS_DIR/upload_plan.json` bằng `write_json`, khoá `plan_file` như cũ;
  - thứ tự: AC-698 trước AC-699;
  - `--execute` vẫn đi skill;
  - thêm bản giả của `so` vào các test đang giả dry-run theo đường skill.
- **Trước:** 36 secret tuần tự, khoảng 3,7 s (SUY, trễ giả 100 ms).
- **Falsifier** (boto3 giả trễ 100 ms, 36 secret):
  - > 1,0 s;
  - plan khác bản skill;
  - `--execute` ngay sau plan mới mà báo DRIFT oan;
  - test golden (trong check) chạy skill `upload` và `so` trên cùng boto3 giả, có và không có `--keys`: sửa một chuỗi `detail` trong bản sao skill tạm mà test không đỏ;
  - `plan["region"]` khác bản skill khi profile có vùng khác mặc định;
  - **ngoại lệ D-124 có ghi:** `tests/e2e_prod_wk.js:43` đổi thành «1 lần `so`, 0 lần skill `upload` không `--execute`».
- **Edge:** E-S3..E-S7.
- **Đổi hành vi: CÓ (B-10)**, nhỏ.

**AC-700 (FR-316, S): PROD kiểm quyền ghi song song với dry-run**
- **Tệp:** `midnight.py:428-444`, `nguon/aws/sm_ds.py:98-152`.
- **Việc:**
  - `secrets()` → `_rights(wait=False)` chạy trong luồng `owner.spawn`, song song với `sm_push_plan`;
  - `sm_ds.permissions(wait)` gặp lượt đang chạy của cùng (profile, role) thì chờ lượt đó, qua `Event` hoặc `runner.single_flight`;
  - không chờ luồng khi đang giữ `sm_lock`.
- **Falsifier** (`quyen` giả 1 s, dry-run giả 1 s):
  - `/sm/day-thu` PROD > 1,5 s;
  - một lần dry-run có > 1 tiến trình `quyen`;
  - `quyen.ghi` khác bản tuần tự;
  - `quyen` trả `ghi=false` cho một secret mà mục đó vẫn chọn được, hoặc thiếu `chan`;
  - luồng quyền ném ngoại lệ mà mục không mang `ghi: null` cùng câu như bản tuần tự (kiểm quyền lỗi **không** chặn Push: AC-383, giữ nguyên);
  - Refresh (`sm_ds.forget`) trong lúc lượt `quyen` đang chạy mà request sau gộp vào lượt cũ.
- **Edge:** E-S8.
- **Đổi hành vi:** không.

**AC-701 (FR-316, S–M): mở màn không hỏi nối tiếp**
- **Tệp:** `sm.js:24,101-163,241,302`, `sso.py:90-145`, `midnight.py:151-187,265-273,351-361`.
- **Bỏ:** phần «khung xương vẽ trước» (chỉ che chờ).
- **Việc:**
  - (b) có `JIG.ws().ma` và profile đã nhớ (`sm-prof-<ws>`) thì gọi `/sm/ds` song song với `/sm/profile`. Chỉ **vẽ** khi `/sm/profile` đã trả, `pickCur()` vẫn là profile đó và `status === 'ok'`; ngược lại bỏ kết quả;
  - (c) `sso.profiles(check)` hỏi sts các profile song song, pool ≤ 8, mỗi việc trong `copy_context()`. `sso.sts` có single-flight theo profile; `fresh=True` không dùng chung kết quả lượt cũ; `forget()` thắng lượt đang chạy;
  - (d) nhớ `profiles()` trong một request qua contextvar, **chỉ ở `midnight.profiles`**; `sso.profiles`, `_token_fresh`, `session_ok` luôn đọc cache (luồng Sign in mang contextvar của request nếu chạy qua `owner.spawn`). `sso.py:214` vào miễn trừ AC-713;
  - sau `forget()` (sts), request mới không gộp vào lượt bắt đầu trước đó (ca: Sign in → `prod_ready`, `forget_prod`); `sts_peek` giữ nghĩa chỉ đọc bản nhớ ≤ 60 s;
  - hợp đồng `sso.profiles/sts/forget/session_ok` với vo (`cau/connections.py:73,78`) giữ nguyên.
- **Falsifier:**
  - 3 profile quá hạn, sts giả 1 s: `/sm/profile` > 1,5 s;
  - mở màn có profile đã nhớ mà > 1 tiến trình `who` cho cùng profile;
  - một `/sm/fetch-mot` đọc `cai_dat.read_aws` > 1 lần khi mọi profile còn hạn, > 2 lần khi có profile quá hạn;
  - profile đã gỡ khỏi workspace mà danh sách vẫn hiện;
  - đổi workspace mà hiện secret của workspace cũ;
  - Sign in không chạy `who` mới (`sm_midnight.py:550-566` đếm `who == 1`), hoặc phiên SSO bị thu hồi mà vẫn báo signed in (AC-665).
- **Edge:** E-S9..E-S12.
- **Đổi hành vi:** không.

**AC-702 (FR-316, M): liệt kê chỉ đọc lại secret đã đổi**
- **Tệp:** `nguon/aws/sm_boto.py:97-129`, `sm_ds.py:38`, `midnight.py:275`.
- **Việc:**
  - cầu giữ `{ARN: (LastChangedDate đủ độ chính xác, keys, doc)}` theo profile (không có value) và truyền qua stdin cho `sm_boto list`;
  - chỉ GetSecretValue secret có ngày khác, chưa biết hoặc vắng ngày;
  - secret `keys=None` (bị từ chối) thì không đệm; đệm chỉ `keys`, không đệm `doc` (quyền có thể bị thu hồi hay đổi role cùng ARN);
  - Refresh bỏ cả đệm ARN lẫn `sm-ds`;
  - đệm có khoá và trần kích thước;
  - bỏ phần `Filters`.
- **Falsifier:**
  - lượt list thứ hai liền nhau có GetSecretValue;
  - secret đã đổi mà keys cũ;
  - hai lần Put trong cùng một giây mà lượt sau dùng keys cũ;
  - xoá rồi tạo lại cùng tên mà dùng đệm cũ;
  - Refresh không đọc lại `doc`;
  - đệm có value.
- **Edge:** E-S13..E-S15.
- **Đổi hành vi: CÓ (B-5).**

**AC-703 (FR-316, S): xuất DevOps chạy nền**
- **Tệp:** `midnight.py:411` (Fetch), `sm.py:589` (Add missing), `sm.py:650` (Save). Push không gọi xuất. Khoá chống chạy chồng ở `cau/export.py` thuộc AC-715 (Setup).
- **Việc:**
  - gọi `export.run_export` qua `owner.spawn`, **sau khi nhả `sm_lock`**, bọc `runner.task("")`; gọi theo tên module lúc chạy (E-S18). Ở `sm.py:589,650` và `midnight.py:411`, lời gọi xuất hiện nằm **trong** `try` trước `finally: sm_lock.release()`: phải dời ra sau khối `finally`, và chỉ spawn ở đường thành công;
  - chống chạy chồng do `cau/export.run_export` lo (AC-715), phủ cả đường bật chia sẻ của Setup; phụ thuộc AC-715;
  - lỗi ghi `activity.log_event` («XUAT loi»), tức chỉ nhật ký cầu (Q1-2 = c). Nếu Q1-2 = (b): thêm `log_action("export", "loi", …)` từ luồng nền theo ngoại lệ D-129, thêm kiểu trong `STATUS_KIND`, và chạm vo (trang Activity). Nếu Q1-2 = (a): thêm cả kênh đẩy báo tới trang, việc của vo, mở AC riêng.
- **Falsifier:**
  - `devops_xuat` giả ngủ 3 s mà `/sm/fetch-mot` lâu hơn `get` cộng 1 s;
  - hai lượt xuất chạy chồng;
  - Fetch thứ hai bị «already running» vì đang xuất;
  - Cancel request mà giết lượt xuất;
  - xuất lỗi mà không có dòng nhật ký cầu.
- **Edge:** E-S16..E-S18.
- **Đổi hành vi: CÓ (B-6).**

**AC-704 (FR-316, S): Compare with code dùng pool GitLab 8** (`doi_chieu_env.py:142,196`)
- **Falsifier** (12 repo giả trễ 300 ms; đo từ dòng «Pulling code» tới dòng kế, không tính `export_env`):
  - có đệm > 0,75 s; lạnh > 1,4 s;
  - kết quả khác bản cũ.
  - Phép chặn lùi (đã xanh): 429 làm hỏng cả lượt.
- **Edge:** E-S19.
- **Đổi hành vi:** không.

**AC-705 (FR-316, S): Sign in nhớ phiên bản AWS CLI** (`sso.py:203-207`)
- **Việc:** khoá nhớ `(realpath(aws), mtime, size)`; không nhớ `(0,0)`; có hàm bỏ nhớ cho test (như `sso.forget`), để mọi check AC-357 của `sm_midnight.py:123-129,424,446` (đổi phiên bản bằng `AWS_VER` trên cùng tệp) giữ nguyên.
- **Falsifier:**
  - hai lần Sign in liền nhau chạy `aws --version` 2 lần;
  - `brew upgrade` đổi đích symlink mà vẫn dùng cờ cũ.
- **Đổi hành vi:** không.

### 4.5 Argo (jig-svc-argo)
**AC-706 (FR-317, M; cùng commit với AC-513): đọc lại một dòng chỉ đọc app đó**
- **Tệp:** `man/argo/cau/argo.py:57-96,231-233,259-260,568-600`; `argo_token.py:272-288,360-378,497-499`; `argo.js:724-760,913-947,1036-1075`.
- **Việc:**
  1. Trang gửi `app=<tên>` cùng `repo=`. Cầu chỉ đi đường theo tên khi `_member(app) == (repo, ENV)`; không khớp thì đi đường cũ.
  2. Con nhận tên qua cờ tường minh `app-bang … --ten <app>`, tách `--ten` trước khi đọc danh sách repo theo vị trí (`argo_token.py:947`). `nguon/argo/anh.py:59` (Jenkins) không truyền cờ, nên giữ đường cũ.
  3. GET theo tên trả 403 hay 404 thì đọc cả danh sách trong cùng con. Phân loại lỗi theo từng request.
  4. Khoá đệm riêng `argo-bang:ENV:repo:app`. **Mọi** điểm ghi bỏ đệm bảng bằng `runner.delete_buffer("argo-bang:"+env, starts=True)` (AC-712), phủ cả `:repo` và `:repo:app`: `hard_refresh` (`argo.py:231-233`), `sync_run` (`:259-260`, hiện chỉ bỏ `argo-app` và `argo-bang:ENV`), `argo_xoa.py:329-332`. Cầu gọi đúng route `?env=&repo=&app=&moi=1` và kiểm `app` bằng `_member` trước khi vào argv.
  5. Sau khi ghi **một** app (Hard refresh, Sync, cuối `follow` không `quiet`): gọi `readRow` bản mới (không đòi job còn chạy), rồi `fillCommits([dòng])`, và so `turn` để không bị `load()` cũ đè. `readRow` chỉ **chụp** `turn`, không tăng, kẻo huỷ `load` đang chạy.
  6. Lô Sync và Hard refresh lô **giữ** một lần `load(true)`. Lô Restart/Reload **thành** một lần (AC-513: `follow` quiet không đọc bảng; `runBatch` thêm một `load(true)` sau vòng). Hiện `follow` đọc bảng không điều kiện (`argo.js:758`), nên lô Restart N app đang đọc N lần. Đường lỗi (POST Sync hỏng, `doi`) vẫn `load(true)`.
  7. Viết lại `argo_midnight.test.cjs:295-321` (FR-193).
  8. Viết lại mutant T12 của `tests/jk_argo_loi.py:62` (neo vào `argo.js:755`) theo đường `cay` của AC-513. Thêm mutant «`app=` không khớp `_member` vẫn đi đường theo tên», «chỉ lùi khi 404, bỏ qua 403», «`readRow` sau ghi đòi job còn chạy»; mỗi mutant có test bắt.
  9. Ghi `argo-bang:ENV:repo:app` qua `_remember` dưới `du_an.guard` như ánh xạ màn đã có (miễn trừ D-129).
- **Falsifier** (Argo giả đếm, có thêm chế độ 403):
  - với `argo-tv` ấm, Hard refresh 1 app mà có GET danh sách, hoặc **phần đọc dòng** có > 2 request hay > 1 con (cả luồng có thêm 1 GET `?refresh=hard`);
  - Sync 1 app, từ POST tới toast, mà có GET danh sách, hoặc toast không mang tag mới;
  - Restart 1 app (sau AC-513) mà có GET danh sách;
  - `argo-tv` rỗng mà Hard refresh không ra đúng dòng với đúng 1 GET danh sách;
  - `app=` không khớp `_member` mà cầu GET app đó theo tên;
  - app bị xoá (403 hay 404) mà dòng treo, hoặc hiện «cannot read this app»;
  - `/jenkins/argo` 1 repo mà đi đường theo tên;
  - phần tử `[data-app]` của dòng khác bị thay (so tham chiếu nút trước/sau Hard refresh một app); và Argo giả đổi health của dòng khác giữa hai lần đọc mà dòng đó đổi theo;
  - `jenkins_argo.test.cjs`, khối JK-ARGO, `tests/jk_argo_loi.py` đỏ.
- **Edge:** E-A1..E-A7, E-A18.
- **Đổi hành vi: CÓ (B-7).**

**AC-707 (FR-317, S–M): mở rộng dòng không chạy Why?**
- **Tệp:** `argo.js:681-691`; `argo_token.py:242-269,643-656`; `argo.py:589-595`.
- **Việc:**
  - dùng lại `/argo/vi-sao?app=&phan=aws`;
  - nhánh này đọc bằng `read_target`, không dùng `read_target_doc`;
  - `tree_summary` thêm `es_ns`, `es_nhom`, `es_ban`, và `table()` chép thêm các khoá đó;
  - rút khoá AWS bằng cùng hàm với `secret_rows`;
  - đệm ở `argo-aws:<app>`, không ghi vào `argo-why`; bỏ `argo-aws:<app>` cùng chỗ bỏ `argo-why` (`sync_run` `argo.py:259-260`, `hard_refresh` `:231-233`, `argo_xoa.py:329-330`); đổi Project tự bỏ;
  - tọa độ ES (tên, ns, group, version) lấy từ đệm bảng của cầu; **không** tin tọa độ trang gửi. Đệm bảng hết hạn thì cầu đọc lại tree (đường lùi);
  - lỗi cả app (dang-nhap) thì ô hiện `why_(k)` như cũ.
- **Falsifier:**
  - > 1 request khi mở rộng một dòng **lúc đệm bảng còn hạn**; > 2 (tree + ES) khi đệm bảng hết hạn mà `argo-tv` ấm; `argo-tv` nguội thì đường lùi `app-ds` được phép;
  - Sync xong, mở rộng lại trong 10 s mà khoá AWS cũ;
  - khoá AWS khác bản cũ;
  - app chỉ có trong `argo-ngoai` mà đọc được ExternalSecret;
  - ES lỗi 403 hay 404 mà ô hiện câu lỗi thay vì «—»;
  - drawer Why? thiếu pod, hay Log thiếu container, sau khi mở rộng.
- **Edge:** E-A8, E-A9.
- **Đổi hành vi: CÓ (B-8).**

**AC-708 (FR-317, S): Why? song song** (`argo_token.py:559-604`)
- **Việc:**
  - sau GET app: metadata ∥ tree ∥ events ∥ can-i;
  - pool pod mở khi tree về (D-126);
  - stderr theo luồng và `SystemExit` bắt trong luồng (D-130).
- **Falsifier:**
  - > 650 ms;
  - JSON khác bản cũ ở 16 ca `argo_cau_midnight.py`;
  - tree 404 ∥ events 403 chạy 50 lần mà có lần lẫn câu;
  - lỗi một phần làm hỏng cả khung;
  - `tests/argo_why.py`, `argo_xoa.py`, `argo_hoi.py`, `argo_log.py` đỏ.
- **Edge:** E-A10, E-A11.
- **Đổi hành vi:** không.

**AC-709 (FR-317, M; tuỳ Q1-4): danh sách app dùng chung giữa các env cùng cụm**
- **Tệp:** `argo.py:548-613,653-654`, `argo_token.py:209,365-378`.
- **Việc:**
  - cầu truyền `--cum <env,…>` cho `app-bang`; con tính `rows_of` cho mọi env của cụm từ một danh sách, chỉ đọc tree cho env được hỏi, và trả thêm `khac: {ENV: {apps (không tree), trung, khong}}`;
  - cầu `memo` một khoá `argo-cum:<cụm>` (TTL 20 s), cất `envs` trong giá trị như `tim()` (`argo.py:647-650`); lệch tập env thì `memo(..., new=True)`. Không ghi thẳng `runner.memory` từng env;
  - khi `table(E)` hết đệm mà còn `argo-cum` có E: chạy con `app-cay <env> <tên…>` chỉ đọc tree;
  - `new` (`moi=1`) bỏ qua `argo-cum`;
  - bỏ `argo-cum` ở mọi điểm ghi (`sync_run`, `hard_refresh`, `argo_xoa.py:329-330`) và ở **bốn** điểm đăng nhập: `login.py:78,99` (Argo), `man/setup/cau/setup.py:62`, `man/setup/cau/midnight.py:469` (Setup). mỗi điểm gọi một dòng `runner.delete_buffer("argo-cum:", starts=True, every=True)` (AC-712), không cần hàm mới; hai dòng ở Setup chạm chủ Setup;
  - không chia giữa các Project;
  - con gọi qua `runner.child_run`;
  - `anh.py` không truyền cờ.
- **Falsifier:**
  - đổi SIT → UAT trong 20 s mà có GET danh sách;
  - SIT lạnh mà số GET tree > số app SIT;
  - bảng UAT khác bản đọc riêng;
  - sau Sync, `load(true)` lấy sync cũ từ `argo-cum`;
  - đổi «PREPROD uses» trong lúc đệm còn hạn mà PREPROD dùng danh sách nhầm cụm;
  - PROD dùng danh sách nonprod;
  - `/jenkins/argo` có khoá `khac`.
- **Edge:** E-A12..E-A14.
- **Đổi hành vi: CÓ (B-12)**, cần Q1-4. **v3.3: để ngoài đợt này theo Q1-4 (§9.1); giữ định nghĩa để mở lại nếu cần.**

**AC-710 (FR-317, S): Compare đọc hai cụm song song** (`argo_token.py:174-191`)
- **Việc:**
  - ghép theo thứ tự nhóm cụm;
  - mỗi luồng tự tạo `own` riêng.
- **Falsifier:**
  - hai cụm mỗi cụm trễ 1 s mà > 1,5 s;
  - JSON khác byte bản tuần tự;
  - token cụm này lọt sang cụm kia;
  - một cụm lỗi làm mất cụm kia.
- **Edge:** E-A15, E-A16.
- **Đổi hành vi: CÓ (B-13)**, có lợi.

### 4.6 SSH (jig-svc-ssh)
**AC-714 (S): ca gián điệp Keychain không xanh giả**
- **Tệp:** `man/ssh/tests/ssh_gitlab_login.py:1610-1615, 1689-1699, 1752-1753, 1868-1869, 1897`. Chạy hẹp: `python3 man/ssh/tests/ssh_gitlab_login.py AC-646`.
- **Việc:**
  1. gọi `keychain.forget()` **trước** khi gài gián điệp;
  2. gián điệp **mọi hàm gọi được** của module `keychain` thay cho danh sách cứng;
  3. thêm phép kiểm «`keychain` có `info` và `forget`», để thứ tự cùng đợt AC-502 không bị bỏ qua im lặng;
  4. mở rộng kiểm tĩnh `:1610` sang `nguon/ssh/*.py`;
  5. giữ `clean_env` của AC-644 cho mọi tiến trình con.
- **Thứ tự:** vào cùng đợt với AC-502.
- **Falsifier** (đột biến trong bản chép tạm):
  - ba đường vào Keychain trong bản chép: Đ1 hàm ngoài màn gọi `keychain.info` khi đệm ấm; Đ2 hàm mới chỉ đọc đệm; Đ3 đọc `_nho` thẳng rồi mới gọi (chi tiết plan/jig-svc-ssh.md §1.4);
  - (a) mã AC-714 đủ mà một trong Đ1, Đ2, Đ3 xanh;
  - (b1) ~~danh sách cứng cũ và bỏ `forget` phải xanh ở Đ1~~: bỏ, vì sau AC-502 `info` gọi `test_store()` (có trong danh sách cũ) trước khi đọc `_nho`, nên Đ1 đỏ cả khi không có AC-714; lỗ thật chỉ ở Đ2, Đ3 (đo ở `1234c6c`); (b2) danh sách đủ, bỏ `forget` phải xanh ở Đ3; (b3) danh sách cứng, giữ `forget` phải xanh ở Đ2 (chứng tỏ cả hai phần đều cần). (b2) hay (b3) đỏ thì đường thử không đủ mạnh;
  - (c) đổi tên `info` trong bản chép `keychain.py` mà ca không đỏ ở phép kiểm có `info`;
  - (d) gọi `forget()` sau vòng gài gián điệp mà ca không đỏ.
- **Đo:** không (chỉ test; miễn falsifier «cặp số» của AC-711).
- **Đổi hành vi:** không.

### 4.7 Kế thừa PRD 12-10 (D-128): chỉ phần sửa
- **AC-502 (M, jig-svc-setup):**
  - thêm `_argo_np_wait()` trong `midnight.py` dùng chung cho `units` và `waiting` (thay `login.argo_view()` ở `:223`); kết quả lạnh 5, ấm 0;
  - thêm E-K1..E-K5, E-K7, E-K8, E-K10 (E-K6, E-K9 thuộc AC-503);
  - đồng hồ chốt ngay: `keychain._now = time.time`, có chặn lùi (`luc > now` thì hết hạn), như `prod_access`;
  - API mới của `keychain.py`: `info(name, fresh)`, `forget(name)`, đệm `_nho` (tên theo E-K5), `_gen`, khoá `_khoa = threading.Lock()`. Chụp `g0` dưới khoá trước `security`; so và ghi dưới khoá sau đó; `forget` tăng `_gen` và pop dưới cùng khoá;
  - `put`/`delete` gọi `forget` **sau** khi lệnh `security` xong, đặt trong `finally` (cả nhánh `put` ném `KeychainError` ở bước đọc lại, `keychain.py:144-146`);
  - biến module mới của `keychain.py` có dòng `pham-vi.md` cùng commit;
  - `tests/fake_security.py` thêm `FAKE_SECURITY_CHAM` (giây) và `FAKE_SECURITY_DENY=khoa` (rc 36) để viết được falsifier E-K3, E-K5;
  - receipt `keychain_dem.py` ghép các ca «không cũ» với assert đếm (lạnh 5, ấm 0); 4 e2e kho thử (E-K8) chạy trên Mac; chạy lại AC-456;
  - B-9 mở rộng (Q1-3).
- **AC-718 = phần Argo của AC-502 (S, jig-svc-argo; mã đơn vị riêng từ v3.3):** `argo_token.status` dùng `keychain.info`.
- **AC-719 = phần Argo của AC-503 bước 1 (S, jig-svc-argo):** đọc `ARGO_PROD_TOKEN` trước khi mở pool; falsifier như AC-503.
- **AC-503 bước 1 (S):**
  - `_con` có khoá theo tên (E-K6). Việc «đọc `ARGO_PROD_TOKEN` trước khi mở pool» là của chủ tiến trình con (Argo, Jenkins);
  - falsifier thêm: một con đọc cùng một tên > 1 lần (log `security` theo `-a`);
  - falsifier: nonprod > 4, prod > 5 lần `security`.
- **AC-506 (M, jig-svc-jenkins):**
  - tệp `waiting_read.py:68-171`;
  - token PROD kiểm ở luồng chính trước pool;
  - lỗi một build giữ y cũ: tập build là tiền tố tới build lỗi đầu tiên theo thứ tự URL, kèm `loi`;
  - không song song `unresolved()`;
  - D-126 «mỗi cụm» trả lời Q-P1;
  - **không kiểm quyền submit trong `waiting_read`**: quyền đến từ `client.submit_overlays` (AC-603, Q-A: quyền null = BẬT kèm «Permission not checked»). D-112 của PRD 12-10 (kiểm quyền trong pool) hết hiệu lực. Khuôn build giữ khoá `cum`, `duoc`, không thêm `quyen`;
  - test: `man/jenkins/tests/waiting_song_song.py` (khai TESTS); chạy lại `waiting_cum.py`, `waiting_quyen.py`;
  - thêm E-JW1..E-JW5;
  - chạy lại `cho_duyet.py`.
- **AC-513 (M):** làm cùng commit với AC-706; số dòng mới `follow` `:734-760`, `runBatch` `:1036-1075`.
- **AC-514 (M):** hết phải chờ AC-380; thêm E-A17.
- **AC-516 (M):** thêm E-S20, E-S21.
- **AC-715 (S, jig-svc-setup; mới): xuất DevOps một khoá cho mọi đường**
  - **Tệp:** `cau/export.py:21-44`, `devops_xuat.py:132-161`.
  - **Việc:**
    - cờ «đang chạy» + «chạy thêm một lượt» trong `cau/export.run_export` dưới một `threading.Condition`;
    - **hai đường khác nhau:** lượt nền của Secrets (AC-703) chỉ đặt «chạy thêm» rồi trả. `setup_export` (bật hay tắt chia sẻ) cần kết quả đồng bộ (`cau/export.py:44-45` trả câu «Saved, but writing the shared file failed…»), nên nó **chờ** trên Condition tới khi lượt chạy thêm xong và trả đúng kết quả của lượt đó;
    - thân vòng bọc `try/finally`: luôn trả cờ «đang chạy» về False dưới khoá rồi `notify_all`, kể cả khi `read_settings` hay `devops_xuat` ném lỗi ngoài `OSError`/`SubprocessError` (`export.py:25-28`);
    - nhánh tắt chia sẻ của `setup_export` chờ lượt đang chạy xong rồi mới `delete_out` (`devops_xuat.py:132-141`);
    - `devops_xuat.py` dùng tên tệp tạm riêng mỗi tiến trình (`OUT.with_suffix(f".{pid}.tmp")`), và đọc lại `read_settings()["bat"]` ngay trước `tmp.replace(OUT)`.
  - **Falsifier:**
    - hai lượt xuất chồng nhau (Setup bật chia sẻ ∥ Fetch) mà trang LAN đọc JSON hỏng hay `setup_export` báo lỗi ghi oan;
    - Setup bật chia sẻ lúc lượt nền đang chạy, `devops_xuat` giả hỏng ở lượt chạy thêm, mà Setup báo ok;
    - `devops_xuat` giả ném lỗi ở lượt 1 mà lượt 2 không chạy (cờ kẹt);
    - tắt chia sẻ giữa lượt mà tệp hiện lại.
  - **Đổi hành vi:** không (lỗ có từ trước; sửa luôn vì AC-703 làm nó dễ xảy ra hơn).
- **AC-501 (S, jig-svc-loi; tuỳ Q1-9):** bỏ `PYTHONDONTWRITEBYTECODE=1` (`app/main.swift:1560`), đặt `PYTHONPYCACHEPREFIX` như định nghĩa 12-10: đường **tuyệt đối** `NSHomeDirectory() + "/Library/Caches/Jig/pyc"` (bản fork dùng tên riêng), **không** dùng `~`. Swift đặt biến nguyên văn (`app/main.swift:1559-1562`), Python không khai triển `~`, mà tiến trình con chạy với `cwd=config.ROOT` trong bundle (`runner.py:193`), nên `~` sẽ ghi `.pyc` vào trong gói app và làm hỏng chữ ký. Falsifier giữ của 12-10: «prefix có `~`», cộng «sau một lệnh, trong bundle có thư mục `~` hay tệp `.pyc`», «`codesign --verify --deep` hỏng». Giới hạn đã biết: tệp nguồn đổi mà trùng mtime và cỡ thì dùng `.pyc` cũ (khả năng thấp, `build-app.sh:50` giữ mtime); Plan cân nhắc thêm số bản vào prefix. Làm cùng đợt e2e Mac đầu tiên.

### 4.8 Đo
**AC-711 (lead + các chủ):**
- cặp số trước/sau của mọi AC ghi vào `do.md`;
- **cách khai test:**
  - test ở `man/<màn>/tests/` khai ở TESTS của màn là đủ;
  - test ở `tests/` cần **cả** đích `kt/tests/<tệp>.py:` cộng dòng `python3 tests/<tệp>.py` trong Makefile, **và** tên ở `tests/LOI` hay TESTS của màn chủ (không có thì `tests/ranh_gioi.py` mục 6 đỏ). Tệp `tests/x.py` chỉ khai ở TESTS của màn thì **không** chạy;
  - bỏ test khỏi check thì bỏ cả dòng ở `BAN_TUAN_TU` (`tests/check_song.py`);
  - lead soát tay mỗi AC: mọi tệp test nhắc AC-690..717 có đích trong `kiem-song`;
- **`pham-vi.md`** (`docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`, tệp của lead): mỗi AC thêm luồng, pool, `spawn` hay biến module (dict, `Lock`, `ContextVar`) ở `nguon/*`, `man/*/cau`, `cau/`, `doi_chieu_env.py` thì có dòng mới trong cùng commit. Lời giao việc cho chủ cho phép sửa đúng dòng đó. Không có thì `tests/pham_vi.py` đỏ;
- fd: ghi đỉnh fd của cầu, kèm trạng thái SSH (mở/tắt, số tab). Ngưỡng: đỉnh < 128 (nửa trần 256 của launchd). Vượt ngưỡng thì mở AC lõi S: `cau/main.py` nâng `RLIMIT_NOFILE` soft lên hard (≤ 4096), `classify` nhận `EMFILE` với câu riêng;
- đo đỉnh fd của cầu (`lsof -p`) khi bốn màn cùng chạy, đo sau AC-712;
- **đo trên Mac thật** (Authority chạy, chủ màn viết script), **chỉ ở nonprod hay TEST, không PROD** (Q-B ngày 2026-12-08). Ca PROD đo bằng dịch vụ giả: E-G1, E-G7 (complexity GraphQL), E-A3 (403 của Argo thật), E-S19 (RAM Compare), trần kết nối WebKit (E-0.13; kịch bản của jig-svc-ssh: 0/1/4 tab SSH, rồi đo trễ 8 `fetch` song song ở màn Argo).
- e2e thật chạy trên Mac do Authority; phiên LÀM chỉ chạy bản giả và test đơn vị.
- Plan có mục «việc Authority cần thử thật».

Falsifier:
- một AC không có cặp số đo;
- một test mới không chạy trong `make check`.

## 5. Phụ lục edge (một bảng duy nhất, đánh số một lần)
Cột «Đúng là» là kết quả bắt buộc. Edge có falsifier riêng thì ghi ở cột đó.

### 5.1 Chung, áp cho mọi AC
| Mã | Ca | Đúng là |
|---|---|---|
| E-0.1 | Luồng xong theo thứ tự bất kỳ | Kết quả, log, hàng theo thứ tự bản tuần tự. Test cho các luồng xong theo thứ tự ngược |
| E-0.2 | Một phần tử lỗi: 4xx, 5xx, timeout, JSON hỏng, `SystemExit` | Các phần tử khác vẫn có. Câu lỗi y bản cũ. `SystemExit` bắt trong luồng (D-130). Không dùng `pmap` trần ở chỗ cần kết quả từng phần tử |
| E-0.3 | Đổi Project giữa chừng | Lô của Project A không đọc cấu hình B. Luồng cầu theo D-129. Riêng pool trong tiến trình con thì không cần `copy_context` (Project đi qua `JIG_DU_AN`) |
| E-0.4 | Nhiều cụm | Luồng hay con của cụm này không mang token cụm kia. Kiểm PROD không bị bỏ qua |
| E-0.5 | Trạng thái dùng chung | An toàn khi nhiều luồng, hoặc ghi lại rồi phát theo thứ tự. Gồm `set_pause`, `wf._done`, đệm memo, `log`, `sys.stderr`, `_con` |
| E-0.6 | 429, Throttling, 401/403 | Không thử lại dồn; báo như lỗi cũ. Pool theo D-126. Sau 401/403 đầu tiên ở một cụm, phần tử chưa gửi không gửi; số lời gọi bị từ chối ≤ trần pool |
| E-0.7 | Một phần tử treo | Không kéo cả request quá timeout cũ (D-129). Ngoại lệ có ghi: AC-690 (B-11) |
| E-0.8 | Lệnh ghi | Theo D-125 |
| E-0.9 | Đổi màn, env, Project giữa chừng | Kết quả về muộn không vẽ lên màn mới |
| E-0.10 | Sau ghi | Mọi đường ghi bỏ đúng đệm liên quan. Đệm mới có điểm bỏ khi ghi và khi đổi Project. Lượt đọc đang chạy không ghi lại bản cũ: `runner` (AC-712), ngăn kéo Git (AC-716), `board.cache` của Waiting (E-W4), Keychain (E-K5), sts và `sm_ds` (E-S10) |
| E-0.11 | Đổi chuỗi request của trang | Thêm đáp giả vào `so_dom.cjs`, `trang_thai.cjs`; `make do-1-1` của màn xanh |
| E-0.12 | Hàm dùng chung đổi | Bên gọi chạy test lại. Danh sách ở §5.8 |
| E-0.13 | Trần kết nối WebKit (khoảng 6 mỗi host, SUY). SSE của SSH giữ 1 suất từ lần đầu mở màn SSH, kể cả khi đang ở màn khác (iframe được giữ, `sh.js:114`); mỗi tab terminal mở thêm 1 WebSocket cùng host (`sh-term.js:69`), chưa rõ WebKit có tính vào trần không | Ngưỡng thời gian phía trang (AC-701b, AC-706) không giả định có suất riêng. Đo trên Mac (AC-711) |
| E-0.14 | Deadlock | Theo D-129: không gọi `memo` lồng cùng khoá, không chờ pool khi giữ khoá |
| E-0.15 | Hết fd | Đo ở AC-711. EMFILE không được thành lỗi im |

### 5.2 Lõi (AC-712)
| Mã | Ca | Đúng là |
|---|---|---|
| E-L1 | `delete_buffer(every=True)` (đăng nhập Argo) | Tăng thế hệ cho mọi khoá bị bỏ, kể cả khoá chỉ có trong `_flights` |
| E-L2 | Lượt lỗi của thế hệ cũ về sau khi bỏ đệm | Không pop nhầm mục của thế hệ mới |
| E-L3 | Người chờ lượt cũ | Vẫn nhận kết quả lượt cũ, không treo, Cancel vẫn kiểm mỗi 0,1 s |
| E-L4 | Xoá theo tiền tố, `every`, `clear`, pop thẳng | Phủ cả khoá đang có lượt đọc mà chưa có mục đệm |
| E-L5 | Cửa sổ «kiểm xong → bỏ đệm → ghi» | Tăng thế hệ và pop dưới `du_an.guard` (phương thức của lớp con tự lấy khoá); `_settle` so thế hệ trong cùng khối với lúc ghi |
| E-L6 | Thế hệ bị dọn hay đánh số lại | Không xảy ra: bộ đếm toàn cục chỉ tăng, `_the_he` không bị dọn |

### 5.3 Jenkins
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-J1 | 690 | Phạm vi Project | `build_plan` gọi `owner.need_scope()`; ngoài phạm vi thì chặn như cũ |
| E-J2 | 690 | `param_swap` có | Bỏ đọc tham số như cũ |
| E-J3 | 690 | Job 404, thư mục env thiếu | Chỉ repo đó báo câu cũ (`[LỖI] HTTP 404 …` theo E-J5); repo khác vẫn có kế hoạch |
| E-J4 | 690 | Luật param của `cmd_trigger` | Chữ in là của skill (gọi lại hàm skill). Test: thiếu param, thừa param, param có mặc định |
| E-J5 | 690 | Log | Y từng byte bản cũ: gate, rồi mỗi repo `"\n"` + stdout rồi stderr (không xen) của trigger thử + `state`, `trim_guide` áp theo từng lệnh. Gồm cả câu `die()`; job 404; `state` không có build («QUEUED? …») |
| E-J6 | 690 | Cụm | `ke-hoach-doc` gọi `pin(to_chuc.cluster(env))`. Gate là tiến trình riêng, chốt cụm theo `GATE_SRC` (PROD đọc PREPROD). Không gộp hai cụm trong một tiến trình |
| E-J7 | 690 | Repo hỏng ở giữa | Ghép theo thứ tự, cắt ở mục hỏng đầu; `log`, `chan`, `ly_do` y cũ, gồm log các repo trước. Có GET đọc thừa ở repo sau (B-11) |
| E-J8 | 690 | Thiếu hay sai token PROD | Client dựng một lần trước pool; `chan`, `ly_do`, `log` y cũ («the job rejected these params» kèm hướng dẫn) |
| E-J9 | 690 | 401 hay 403 giữa gate; thiếu `GITLAB_PAT` hay token sai dạng | Thiếu hay sai token: hướng dẫn 1 lần, exit 2, không dòng ✅/❌. 401/403: in đúng các dòng ✅/❌ trước đó theo thứ tự spec, rồi lỗi của spec hỏng đầu, exit 4; spec chưa gửi không gửi. `run_batch` vẫn phân biệt «Could not recheck» với «Gate changed». `client.check_gate` (Waiting, 1 spec `nhóm/đường:ref`) ra y cũ |
| E-J10 | 690 | Hai spec cùng repo; PAUSE | Vẫn 2 dòng, 2 mục, đúng thứ tự. PAUSE tắt cho `ke-hoach-doc` |
| E-J20 | 690 | Rebuild: `build_plan(env, [spec], params, GATE_KEYS)` (`jenkins.py:497`), 1 repo, có `param_swap` | 2 GET; gated = GATE_KEYS, `is_value` giữ ở cầu; `jenkins_hang.py`, `jenkins_ghi_prod.py` xanh |
| E-J11 | 691 | Khuôn `wf._done` | Mục lấy từ bảng vào `_done` đúng khuôn (`so`, `dang`, `kq`, `tt`, `stages`, `nguyen_nhan`, `ngat`); `kq` BUILDING thành `kq: ""`, `dang: True`. Why failed?, Compare, Replay sau đó ra y cũ |
| E-J12 | 691 | wfapi 404 (build bị xoá, job freestyle) | GET `api/json` như cũ; giữ `doc_loi` |
| E-J13 | 691 | Bảng cũ hơn wfapi (≤ 8 s) | Hàng theo `kq` của bảng như nay; không đòi `log` |
| E-J14 | 691 | Ô bảng **thiếu** khoá `nguyen_nhan` (skill giả của `tests/pham_vi.py`, `tests/gop.py`, `e2e_gop_kho.py`; bản cũ) | GET `api/json` như cũ |
| E-J15 | 691 | Jenkins giả | `gia_jenkins.py` `last()` trả cause và `ngat` giống `api/json` của build; assert chuỗi tree có `_class` và `shortDescription` |
| E-J16 | 691 | Kích thước | Đo phản hồi bảng 20 repo và `status_table("")`; lượt poll không chậm hơn |
| E-J17 | 692 | Thứ tự lỗi | Chỉ gọi đọc cho các build đứng trước build đầu tiên trượt bước kiểm `det`; trả lỗi đầu tiên theo thứ tự build |
| E-J18 | 692 | Lệnh một URL | `replay-xem <url>` giữ khuôn (`jenkins_replay.py` gọi trực tiếp) |
| E-J19 | 692 | Trang replay không có script | Chấp nhận 2 GET thừa; trả `loi_script` như cũ; Helm (1 build) không đổi |

### 5.4 Git
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-G1 | 693 | `user_notes_count` trên GitLab thật | Đo trên Mac: mọi MR mở có count 0 thì discussions không có note `system == false`. Ghi phiên bản GitLab |
| E-G2 | 693 | Bỏ đọc | Mang `pre["discussions"]=[]`, nếu không `row` tự đọc tuần tự |
| E-G3 | 693 | MR đang tính merge (đọc chi tiết REST) | Quyết theo `user_notes_count` của **danh sách**. Đệm danh sách 20 s cũ hơn note mới: khoá Merge vẫn đúng nhờ `merge_one` đọc tươi |
| E-G4 | 694 | 404, ngoài Project, đã đóng, 5xx, 403 lúc PUT | 4 câu và 4 ca của `mr_dong.py` y cũ; khoá `mr` khi đã đóng giữ |
| E-G5 | 694 | `gl.mr_row` | Không đổi nghĩa (Close ở Waiting và cách giả `cho_duyet.py:538`) |
| E-G6 | 695 | `pl` khác head pipeline của chi tiết (push mới, danh sách cũ ≤ 5 phút); chi tiết không có head pipeline | Bỏ kết quả `pl` kể cả khi lỗi; đọc jobs đúng id ở vòng 2. Chi tiết không có pipeline mà có `pl`: không hiện job, `pipeline_url` rỗng. `pl` của project khác 404 không thành `loi_phan.chang`. `pl` ≤ 0 hay không phải số coi như thiếu |
| E-G7 | 695 | Complexity GraphQL tăng (giới hạn 250) | Đo trên GitLab thật; chia đôi vẫn đúng |
| E-G8 | 695 | id dạng `gid://gitlab/Ci::Pipeline/123` (GraphQL) và số (REST) | Tách đúng cả hai |
| E-G9 | 695 | `headPipeline` null; MR từ fork | Không lỗi, hiện như cũ (lỗi fork sẵn có giữ y vậy) |

### 5.5 Waiting
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-W1 | 697 | MR merged, closed, locked, 404 giữa lúc mở và lúc bấm | «This merge request is no longer open.» (ca 404 trước đây ra «could not read»: B-2b) |
| E-W2 | 697 | rc 124, `khong_ro` | Vẫn `drop_pages` và `board.forget` |
| E-W3 | 697 | Đệm Project khác | Không bị bỏ (`counter_lock`) |
| E-W4 | 697 | `_read_once` đang đọc thì Merge gọi `board.forget` | Lượt đó không ghi lại phần GitLab cũ (thế hệ theo Project, nguồn) |
| E-JW1 | 506 | Luồng A 401 đặt tạm ngừng, luồng B cùng cụm thành công | Tạm ngừng còn; ghi lại theo luồng rồi phát theo thứ tự, cắt ở lỗi đầu (như AC-453); build chưa gửi của cụm đó không gửi (E-0.6). `J.inputs` của skill và `stages` của `waiting_read` tự bắt lỗi HTTP, không ném: chỗ cắt lấy từ **bản ghi tạm ngừng** của luồng, không chỉ từ lỗi ném ra |
| E-JW2 | 506 | Thứ tự `loi` | Như bản tuần tự (golden so `sort_keys` cho dict, đúng thứ tự cho list) |
| E-JW3 | 506 | `cho_tu` bằng nhau; hai cụm song song | Gom theo thứ tự cụm đã sắp (nonprod trước prod, `waiting_read.py:72`) rồi thứ tự URL, mới append; hàng không đổi chỗ giữa các lượt poll |
| E-JW4 | 506 | Lỗi một build | Giữ y cũ: tiền tố tới build lỗi đầu trong cụm đó. Cụm nonprod ghi `loi.jenkins`; cụm prod ghi `cum_loi.prod` (`K.prod_state`, hợp đồng AC-359). Falsifier: build PROD 401 mà `loi.jenkins` có mục hay `cum_loi.prod` thiếu |
| E-JW5 | 506 | `SystemExit` trong luồng; luồng lồng; lỗi lạ (`ValueError`) ở nonprod | Đi qua `future.result()` tới `run_part`; một cụm không làm chết cụm kia (bản cũ: lỗi lạ ở nonprod làm prod không đọc; bản mới prod vẫn có, golden ghi ngoại lệ). Không thêm pool cho `unresolved` |

### 5.6 Secrets
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-S1 | 698 | `keys` sai dạng, > 1 key, không có trong tệp | «Invalid request.» |
| E-S2 | 698 | Key mất khỏi tệp giữa `/sm/luu` và `/sm/day-thu` (Fetch chen) | Báo lỗi, **không** báo «AWS already has this value» |
| E-S3 | 699 | Một secret hỏng (AccessDenied, chờ xoá, lỗi khác) | Golden: cả lệnh rc ≠ 0, câu `sm.py:378` «Could not compare with AWS…». Không đổi thành status từng secret |
| E-S4 | 699 | sha | Nạp `canon` của skill; NOT_FOUND là `sha256("null")` |
| E-S5 | 699 | Khuôn plan | Đủ `kind`, `created_at`, `profile`, `region`, `account`, `file`, `file_sha256`, `items[{secret_key,status,detail,current_sha256,binary}]`; `caller_identity` hỏng thì rc ≠ 0, cùng câu |
| E-S6 | 699 | Thiếu skill | `so` cũng hỏng (không có chuyện dry-run qua mà `--execute` không chạy) |
| E-S7 | 699 | Test giả | Giả cả `so` ở `tests/sm_prod.py:39-44`, `tests/pham_vi.py:262,565-569`, `tests/e2e_gop_cau.sh`, `tests/e2e_prod_cau.sh` (vá cả `sm_ds.BOTO_PY`), `tests/e2e_prod_wk.js:43` (ngoại lệ D-124), `tests/e2e_prod_kho.py`, `tests/e2e_gop_kho.py:89`, `boto_gia.py` của `e2e_secret_midnight_gia.py`. **Không** gồm `khung_huy.py`, `sm_dien.py` (không giả dry-run). Không e2e nào được chạy `sm_boto` thật. Client dựng một lần trước pool |
| E-S8 | 700 | Plan hỏng hoặc `khoa`; Refresh giữa lượt `quyen` | Luồng quyền vẫn chạy xong, ghi đệm; không ghi `chan` vào job không tồn tại. Sau `sm_ds.forget`, request mới không gộp vào lượt cũ |
| E-S9 | 701 | Thiếu `JIG.ws().ma` | Không gọi `/sm/ds` sớm |
| E-S10 | 701 | Single-flight sts | `fresh=True` không dùng chung lượt cũ; `forget()` giữa chừng thì lượt đang chạy không ghi đè đệm; request không fresh đến **sau** `forget()` không gộp vào lượt bắt đầu trước đó (Sign in → `prod_ready`; `forget_prod`) |
| E-S11 | 701 | Profile đã nhớ hết phiên SSO | Không vẽ danh sách như đang đăng nhập |
| E-S12 | 701 | Một profile treo 8 s | Không chặn profile khác |
| E-S13 | 702 | Vắng `LastChangedDate` | Dùng trường đang dùng (`CreatedDate`); vắng cả hai thì coi là chưa biết, đọc |
| E-S14 | 702 | Secret bị từ chối; quyền bị thu hồi, đổi role cùng ARN | Không đệm secret bị từ chối; không đệm `doc` (secret dùng đệm trả `doc: null`, trang chỉ xét `doc === false`, `sm.js:60`). Quyền **cấp thêm** hiện ở lượt list kế tiếp; quyền **thu hồi** chỉ hiện ở Fetch (rc 5) hay Refresh (sửa v3.3 theo Secrets Q-S-a) |
| E-S15 | 702 | Lượt nền AC-451 | Dùng đệm ARN như lượt thường |
| E-S16 | 703 | Chạy chồng (cả với Setup bật chia sẻ) | Khoá ở `cau/export.run_export` (AC-715); lượt nền mang Project của lượt gọi cuối |
| E-S17 | 703 | Đọc tệp lúc Fetch sau đang ghi; tắt chia sẻ giữa lượt | Tệp tạm riêng mỗi tiến trình rồi đổi tên; đọc lại `bat` trước khi đổi tên (AC-715) |
| E-S18 | 703 | Test vá `export.run_export` theo tên (`sm_repo_dung.py:106-113`, `tests/cai_dat.py:1222-1272`) | Gọi `export.run_export` lúc chạy, không giữ tham chiếu |
| E-S19 | 704 | RAM | 8 luồng giữ archive trong bộ nhớ; đo đỉnh, ghi `do.md` |
| E-S20 | 516 | `sso.remember` | Chỉ ghi khi rc=0; không đè lượt `fresh` mới hơn |
| E-S21 | 516 | e2e giả; tập env dò | `boto_gia.py` và `boto.py` của `e2e_prod_cau.sh` học `probe`; `e2e_secret_midnight_gia.py` xanh. Tập env của `probe` y như `_locate` hiện nay, không thêm hay bớt PROD |

### 5.7 Argo
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-A1 | 706 | Tên app | Chỉ dùng tên trang gửi khi `_member` khớp (repo, ENV); không khớp thì đường cũ |
| E-A2 | 706 | `argo-tv` thiếu tên (quá 600 s, cầu khởi động lại, đổi Project) | Đường lùi đọc cả danh sách; có test riêng |
| E-A3 | 706 | App bị xoá trên Argo thật trả 403 (SUY) | Lùi cả 403 và 404; Argo giả thêm chế độ 403; kiểm trên Mac |
| E-A4 | 706 | `load()` đang chạy về sau `readRow` | So `turn`; không đè dòng mới |
| E-A5 | 706 | Repo có nhiều app (`trung`) | Chỉ đọc đúng `app=`; app khác không đổi, không mất khỏi `D.rows` |
| E-A6 | 706 | Đổi env hay workspace giữa lúc đọc dòng | Giữ chặn `E !== JIG.env`; `keyOf` theo Project, không vẽ |
| E-A7 | 706 | Phân loại lỗi | Theo từng request, không cắt stderr chung |
| E-A8 | 707 | ES khác namespace với Deployment; ES đổi tên; Secret làm tay đứng trước | Giống bản cũ, hoặc «—» tới lần đọc bảng kế (B-8) |
| E-A9 | 707 | ES lỗi | Nuốt như `secret_rows`, ô «—» |
| E-A10 | 708 | stderr chung | Theo luồng; câu lỗi tree và events không lẫn |
| E-A11 | 708 | `SystemExit` | Bắt trong luồng; chỉ phần đó lỗi |
| E-A12 | 709 (ngoài đợt, Q1-4) | PREPROD đổi cụm | Khoá `argo-cum:<cụm>`, `envs` cất trong giá trị; lệch thì đọc lại (như `tim()`) |
| E-A13 | 709 (ngoài đợt, Q1-4) | Workspace nhiều Project | Không chia danh sách giữa Project |
| E-A14 | 709 (ngoài đợt, Q1-4) | Đăng nhập (4 điểm, gồm 2 của Setup) | Bỏ `argo-cum` (token khác có RBAC khác) |
| E-A15 | 710 | Thứ tự | Ghép `bang`, `trung`, `khong_doc`, `ly_do` theo thứ tự nhóm; `errs[0]` là lỗi nhóm đầu |
| E-A16 | 710 | Token | `own` tạo trong vòng, mỗi luồng riêng |
| E-A17 | 514 | Đệm Why? sau AC-707 | AC-514 trúng đệm ít hơn; hành vi không đổi |
| E-A18 | 706 | Sau AC-706, `argo-tv` của app khác không còn được làm mới | Mở kế hoạch app khác sau 600 s không Refresh rơi xuống `app-ds` (chậm như lần mở màn đầu). Chấp nhận, ghi B-7 |

### 5.8 Keychain và bên dùng chung
| Mã | AC | Ca | Đúng là |
|---|---|---|---|
| E-K1 | 502 | Con `argo_sso.py` ghi token rồi thoát 0 | `cai_dat.migrate_argo_file` (`login.py:96`) gọi `forget("ARGO_NONPROD_TOKEN")` vô điều kiện. Không sửa `login.py`. Falsifier: con giả `put` jwt mới, thoát 0, `/setup/m` ngay sau còn `exp` cũ |
| E-K2 | 502 | Con đã ghi rồi bị huỷ hay hết giờ | Đệm cũ ≤ 20 s (B-9) |
| E-K3 | 502 | Đọc lỗi; máy ngủ | Đọc lỗi không ghi đệm; quá TTL mà lỗi thì bỏ mục, trả «không có». Đồng hồ `time.time()` kèm chặn lùi. Falsifier: gán `keychain._now` đứng yên, mục quá 20 s đồng hồ tường mà vẫn trúng |
| E-K4 | 502 | `migrate_tokens` quyết định xoá dòng devops.env | Đọc thật, không qua đệm |
| E-K5 | 502 | Luồng đọc chen lúc luồng khác ghi | Thế hệ theo tên; `_nho` chỉ ghi khi thế hệ khớp. Falsifier: `security` giả chậm 0,3 s, luồng A `info` lạnh, giữa chừng B `put`; xong cả hai mà `info` trả exp cũ |
| E-K6 | 503 | `_con` khi con nhiều luồng | Khoá theo tên; chủ con đọc `ARGO_PROD_TOKEN` trước khi mở pool. Falsifier: con mở 6 luồng cùng `read_token("prod")`, log có > 1 dòng `-a ARGO_PROD_TOKEN` |
| E-K7 | 502 | Value không phải JWT | Argo np: `token: False`; Argo prod: `token: True, ok: False`, câu «Token expired. Sign in again.» như nay. Falsifier: `ARGO_*` = chuỗi không JWT, `/setup/m` khác bản cũ ở `conn.argo.np` hay `.prod` |
| E-K8 | 502 | Kho thử (`keychain-thu.json`) | Không đệm; 4 e2e ghi kho thử từ ngoài vẫn xanh |
| E-K9 | 503 | Tên có biến đặt sẵn (M-ST16); tên NO_EXPORT (D-18) | Không vào `_con`; `get` vẫn đọc Keychain. `ARGO_PROD_TOKEN` không vào `_con` từ `export_env`, không vào `os.environ` |
| E-K10 | 503 | FR-100 | `_con` chỉ bật sau `export_env`; trong tiến trình cầu `_con` luôn rỗng. Test: nạp `cau.main` (hoặc chạy `/setup/m`) rồi assert `_con` tắt. Falsifier: cầu nhập `jenkins_cfm` mà test xanh |

**Bên gọi phải chạy lại test (E-0.12):**
- `status_table`: Secrets `sm.py:662,675` (`sm_cmp_jenkins.py`); Git `mr.py:182` (`tag.py`).
- `argo_token.py app-bang`: Jenkins `nguon/argo/anh.py:62` (`jenkins_argo.test.cjs`, khối JK-ARGO, `tests/jk_argo_loi.py`).
- `argo.why`: `argo_xoa.py:55,342`, `argo_hoi.py:154`, `argo_log._why_pod`.
- `gl.mr_rows(check=True)` (hợp đồng với Waiting):
  - MR không mở, 404 hay ngoài Project thì không có hàng;
  - chi tiết lỗi thì hàng rút gọn `{pid, iid, repo: "", loi}`; approvals lỗi thì hàng đủ khoá, `repo` có tên, kèm `loi`;
  - GET chi tiết 401 làm cả lệnh lỗi; approvals 401 mà chi tiết 200 thì hàng `loi: 401`;
  - ít nhất 12 khoá: `pid, iid, loi, dich, sha, nhap, xung_dot, quyen_gop, gop, repo, nguon, url` (AC-695 thêm `pipeline_id`);
  - 2 GET song song.
- `gl.mr_row`: Waiting Close.
- `sso.*`: vo (`cau/connections.py:73,78`); Setup (`man/setup/cau/midnight.py:234,252`); `nguon/aws/prod.py:91,114-119` (`forget`, `profiles`, `sts`, `sts_peek`). Chạy lại test Setup và `tests/e2e_prod_*`.
- `runner` (AC-712): `man/argo/cau/argo.py:481` (`single_flight`), `argo.py:69-86`, `argo_log.py:56-72` (đọc, ghi `memory`), `man/secret/tests/sm_midnight.py:917`, `tests/tac_vu.py:225`.
- `keychain`:
  - Argo, Jenkins, Secrets (`doi_chieu_env`), SSH (AC-714, nhóm AC-648 dùng `fake_security`);
  - con nhập `jenkins_cfm` ở cấp module nên chạy `export_env`: `nguon/gitlab/gl_cmd.py:26` (Git), `nguon/jenkins/waiting_read.py:24` (Waiting), `nguon/jenkins/wf_cfm.py:29`, `quet_kha_nang.py:271`;
  - `tests/keychain.py:113` thêm `keychain.forget()` sau `KC.unlink()`, trừ khi E-K4 đã làm nó thừa;
  - `tests/to_chuc.py:169-173`.

### 5.9 Ánh xạ mã cũ trong `xet-prd/` → mã mới
Bảng dưới gộp theo nhóm, không ánh xạ 1:1 theo vị trí. Ánh xạ đúng **từng mã** do chủ ghi ở: `xet-v3/jig-svc-jenkins.md` (NHỎ 9), `xet-v3/jig-svc-secret.md` (S2), `xet-v3/jig-svc-git.md` (N4), `xet-v3/jig-svc-argo.md` (E-A9 của v2 → E-A7), `xet-v3/jig-svc-cho.md` (N-4: E-C7 → AC-697 Tệp `cho_duyet.py:526-535`). Khi lệch, bản của chủ đúng.

| `xet-prd/` | PRD v3 |
|---|---|
| jenkins E-J1..E-J6 (v1), E-J10..E-J17 | E-J1..E-J10 |
| jenkins E-J18..E-J22, E-J9 | E-J11..E-J16 |
| jenkins E-J23..E-J25 | E-J17..E-J19 |
| jenkins §4 E-C1, E-C3..E-C6 | E-JW5, E-JW1, E-JW2, E-JW3, E-JW5 |
| cho E-C1a..E-C1d | E-JW3, E-JW4, E-JW5, (không làm) |
| cho E-C2..E-C4 | E-W1..E-W3 |
| cho E-C5, E-C6 | §8 (ngoài phạm vi) |
| git E-G5..E-G14 | E-G2, E-G3, E-G6 (gồm ý «không có pipeline» của E-G7 v2), E-G8, Việc AC-695 (pool ≥ 5, E-G9 v2), E-G4, E-G5, E-G7, (bỏ cùng AC-696) |
| secret E-S1b, E-S2..E-S2d, E-S7b..E-S7d, E-S8b..E-S8d, E-S9..E-S15 | E-S2, E-S3..E-S7, E-S13..E-S15, E-S16..E-S18, E-S8, E-S9, E-S10, E-S19..E-S21 |
| argo E-A4b, E-A6..E-A16 | E-A8, E-A4..E-A7, E-A10, E-A11, (D-126), E-A13, E-A15, E-A16, E-A17 |
| setup E-K1, E-K1b, E-K3, E-K3b, E-K4..E-K8, E-K2 | E-K1, E-K2, E-K3, E-K3, E-K4..E-K8, E-K9 |
| xet-prd B-10 (jenkins) | B-11 |
| xet-prd B-10, B-11 (argo) | B-12, B-13 |
| D-123..D-130 (PRD v2) | D-124..D-131 |

## 6. Thay đổi hành vi (người dùng thấy được, hoặc đổi hợp đồng)
| Mã | AC | Trước | Sau | Ai quyết |
|---|---|---|---|---|
| B-2 | 697 | Merge ở Waiting xong, màn Git còn hiện MR đó: ngăn kéo tới 60 s, danh sách Open tới 20 s rồi bản cũ có dấu tới 300 s | Màn Git đọc lại ngay | Sửa lỗi |
| B-2b | 697 | Token 401 hay lỗi đọc danh sách nhóm: báo «no longer open» (sai). MR ngoài 100 MR mới nhất không merge được. MR vừa bị xoá (404 giữa danh sách và chi tiết): «could not read» | Câu lỗi đúng; MR đó merge được; MR vừa bị xoá: «no longer open» | Sửa lỗi |
| B-2c | 697 | MR WIP trên GitLab rất cũ: «GitLab cannot merge it yet. It is a draft.» | «This merge request is a draft, so nothing was merged.» | Ghi chú |
| B-2d | 697 | Cột repo ở Activity ghi tên service Jig, với repo có link ngoài nhóm | Ghi tên cuối đường GitLab, khi hai tên khác nhau | **Q1-5** |
| B-3 | 698 | Một secret **khác** bị AccessDenied làm hỏng dry-run của Save and push | Không còn chặn. «other fields differ» vẫn chỉ xét cùng secret, như cũ | Có lợi |
| B-5 | 702 | Mỗi lượt liệt kê đọc tên key mọi secret | Secret không đổi dùng tên key đã nhớ; không đệm secret bị từ chối và không đệm `doc`, nên quyền cấp thêm hiện ở lượt kế; quyền thu hồi chỉ hiện ở Fetch hay Refresh (E-S14, sửa 12-17 theo Secrets) | Ghi chú |
| B-6 | 703, 715 | Fetch, Add missing, Save chờ xuất xong (≤ 60 s); trong lúc đó Fetch hay Save thứ hai bị «already running»; lỗi xuất không báo ở đâu; xuất của Setup và Secrets có thể chạy chồng làm hỏng tệp chia sẻ | Trả ngay; không còn bị chặn vì xuất; lỗi xuất ghi nhật ký cầu, hiện thêm tuỳ Q1-2; không còn chạy chồng | **Q1-2** |
| B-7 | 706 | Sau Sync, Hard refresh hay Restart **một app**, cả bảng đọc lại | Chỉ dòng đó đọc lại. Dòng khác cập nhật khi Refresh, đổi env hay workspace, mở lại màn (đọc mới ngay vì đệm env đã bỏ). Nhãn «Read HH:MM», bộ lọc, thứ tự sắp, ghi chú `trung`/`khong` không cập nhật; ô tóm tắt có cập nhật. `/bang` Jenkins và `/argo/quyen` không gọi lại. Lô Sync, Hard refresh lô vẫn đọc cả bảng một lần; lô Restart từ N lần thành một lần. Mở kế hoạch app khác sau 10 phút không Refresh có thể chậm như lần mở màn đầu (E-A18) | **Q1-4** |
| B-8 | 707 | Mở rộng dòng chạy Why?, nên Why? và Log sau đó trúng đệm | Mở rộng nhanh hơn; Why? sau đó phải đọc (≈ 0,65 s); Log tốn thêm 1 `log-dich`; khoá AWS có thể «—» tới lần đọc bảng kế khi ES vừa đổi tên | Ghi chú |
| B-9 | 502 | Keychain đổi thì thấy ngay | Lệch tới 20 s đồng hồ tường khi: token xoá hay thêm ngoài Jig; Keychain vừa khoá (vẫn hiện «Connected»); đăng nhập Argo bị huỷ sau khi con đã ghi. Không đổi: Forget, Test and save, dán token, Sign in, Check everything đều thấy ngay | **Q1-3** (D-111 chỉ duyệt ca xoá) |
| B-10 | 699 | Khoá `log` của `/sm/day-thu` là bảng của skill | Bản tóm của `so`; trang không hiện | Ghi chú |
| B-11 | 690 | Hạn mỗi repo: `tham-so` 30 s, `trigger` 300 s, `state` 300 s; dừng đọc ở repo hỏng | Một hạn L cho cả lệnh, mỗi GET 60 s (`tham-so` giữ 30 s); GET đọc thừa ở repo sau repo hỏng, tối đa trần pool (kết quả y cũ) | **Q1-8** (số L) |
| B-12 | 709 (ngoài đợt, Q1-4; không xảy ra) | Mỗi env đọc danh sách app riêng | Env mới mở trong 20 s có sync, health, tag lấy từ lần đọc trước (pod, tree vẫn mới); không có nhãn | **Q1-4** |
| B-13 | 710 | Compare hai cụm chậm có thể quá giờ ở 90 s | Ít khi quá giờ; `find_app` lạnh nhanh hơn | Có lợi |
| B-14 | 712 | `memo(new=True)` gộp với lượt đang chạy (FR-226) | Không gộp với lượt thế hệ cũ; có thể 2 lượt cùng khoá chạy cùng lúc | Ghi chú (không thấy trên trang) |
| B-15 | 501 | Python người dùng chạy trong terminal Jig không ghi `.pyc` (biến `PYTHONDONTWRITEBYTECODE` lọt vào shell, `man/ssh/cau/pty.py:207`) | Ghi `.pyc` vào cache của Jig (`~/Library/Caches/<app>/pyc/<bản>`), không vào `__pycache__` của dự án | Ghi chú (lõi N-4); không sửa SSH. Muốn gỡ biến khỏi terminal thì một dòng của jig-svc-ssh |
| B-16 | 691 | Ô `bang` của `status_table` có các khoá hiện tại | Thêm hai khoá `nguyen_nhan`, `ngat`; khoá cũ giữ y từng byte | Đổi hợp đồng dữ liệu (chỉ thêm khoá), không thấy trên trang |

Mọi AC khác không đổi hành vi, chỉ nhanh hơn; kiểm bằng golden (D-124). B-1 và B-4 đã bỏ cùng AC-696 và phần khung xương. Cột «Trước» của từng B đã được chủ màn xác nhận ở `xet-v3/`.

## 7. Màn bị chạm
| Màn | Chủ | AC |
|---|---|---|
| Lõi | jig-svc-loi | 712, 713 (Q1-1), 501 (Q1-9) |
| Jenkins | jig-svc-jenkins | 690, 691, 692, 506 |
| Git | jig-svc-git | 693, 694, 695, 716, 717 |
| Waiting | jig-svc-cho | 697 |
| Secrets | jig-svc-secret | 698–705, 516 |
| Argo | jig-svc-argo | 706–708, 710 (709 để ngoài, Q1-4), 513, 514, phần Argo của 502/503 |
| Setup | jig-svc-setup | 502, 503, 715 (AC-709 để ngoài theo Q1-4, nên không chạm `setup.py:62`, `midnight.py:469`) |
| SSH | jig-svc-ssh | 714 |
| Khung | jig-svc-vo | không (Q1-2 = c) |

**Tệp test mồ côi phải sửa** (Q1-7):
- `tests/sm_prod.py`, `tests/e2e_secret_midnight_gia.py`, `tests/e2e_prod_cau.sh`, `tests/e2e_prod_wk.js`, `tests/e2e_prod_kho.py` → Secrets;
- `tests/gop.py`, `tests/e2e_gop_kho.py`, `tests/e2e_ma_nho.sh`/`.cjs`, `tests/e2e_gop_cau.sh`, `tests/e2e_gop_wk.js` → Jenkins (Secrets sửa phần dry-run của `e2e_gop_cau.sh`, `e2e_gop_kho.py:89` sau Jenkins, dặn `git add -p`);
- `tests/tac_vu.py` → Lõi;
- `tests/e2e_git_midnight_wk.sh`, `tests/e2e_git_midnight_wk.js` → Git;
- `tests/jk_argo_loi.py` → Argo;
- `tests/keychain.py`, `tests/fake_security.py` → Setup;
- `tests/e2e_git_midnight_gia.py` → Git;
- `tests/pham_vi.py`: hai chủ cùng sửa (Jenkins ở AC-690, Secrets ở AC-699), xếp tuần tự.
- `tests/cum_prod.py` (chủ Argo): Jenkins thêm ca `ke-hoach-doc` với sự đồng ý của Argo, hoặc Argo thêm.

**Tệp hai chủ cùng chạm** (xếp tuần tự hoặc `git add -p`): `nguon/gitlab/client.py` (Git AC-693/694/716; Waiting chỉ gọi), `argo.js` (AC-513 và 706, cùng chủ, cùng commit), `keychain.py` (Setup) với `argo_token.py` (Argo, phần Argo của AC-502), `cau/export.py` (Setup AC-715) với lời gọi của Secrets (AC-703), `tests/pham_vi.py`, `tests/e2e_gop_*`.

## 8. Ngoài phạm vi
- Hiện bản cũ, khung xương trong lúc chờ.
- AC-696 (Build tag list dùng đệm Jenkins). Lý do:
  - ref để trống thì có thể gắn tag vào commit cũ tới 8 s;
  - mất thử lại khi cụm Jenkins tạm ngừng;
  - mất việc làm tươi đệm `bang:SIT`;
  - lợi ít.
- `Filters` ở AC-702 (lợi gần 0, AWS giới hạn 10 giá trị).
- Phần Keychain của Secrets Compare (chờ `security -i`, §8.1).
- AC-507, AC-520 (Approve ở Waiting chỉ đọc build đã tick): định nghĩa viết trước AC-603 (quyền submit đệm ở cầu, `nguon/jenkins/client.py:7,199`), cần XÉT lại. AC-506 đã làm Approve nhanh hơn một phần. Q1-6.
- AC-518 (Approve/Reject lô gửi song song). Xin lật Q1-4a ngày 2026-12-10. Q1-6.
- Close ở Waiting đọc 3 lần nối nhau: đổi câu, tách AC sau.
- Ghi ở màn Git không báo Waiting, nên Waiting còn MR cũ tới 300 s. Cần móc ở `nguon/gitlab` hay lõi; tách sau.
- Cancel không dừng được con Argo gọi bằng `subprocess.run`: chỉ ghi lại; pool mới ở AC-709 (ngoài đợt) dùng `child_run`.
- Đề xuất Git ở XÉT đầu đã bỏ, kèm lý do:
  - AC-a: Refresh vẽ Open khi opened về. Dữ liệu vẫn tươi, chỉ vẽ sớm, nhưng không giảm thời gian gọi;
  - AC-d: `cu_toi_da` 1800 s. Đây là hiện bản cũ;
  - AC-e: làm mới nền sau ghi. Che chờ, không giảm gọi.
- Sửa mã cũ cho đúng D-129 (SSH, Setup, Waiting, Argo): chỉ làm khi có AC riêng của chủ đó.
- Đường dẫn `../shield/chu.py` trong khuôn sinh không tồn tại (bản chạy được: `../factory-agent/shield/chu.py`). Sửa khuôn ở việc đổi đội hình sau.

### 8.1 Cần đo trên Mac trước khi làm (trả lời câu Authority «cần đo gì, expected thế nào»)
| Việc | Đo gì | Cách đo | Làm khi |
|---|---|---|---|
| Giữ kết nối TLS (Argo, Jenkins) | ms mỗi lần bắt tay TLS qua VPN; số lần bắt tay trong một lượt bảng Jenkins (20 repo) và một lượt bảng Argo | Script gọi cùng một API 20 lần: mỗi lần kết nối mới, rồi giữ một kết nối. Ghi thời gian từng lần và tổng lượt bảng | Mở màn nhanh hơn ≥ 1 s, hoặc ≥ 30% |
| Giữ credential SSO (Secrets) | Thời gian một lời gọi AWS: tiến trình mới lấy lại credential, so với credential giữ lại; số lời gọi khi mở màn và khi Push | Script `sm_boto` hai chế độ, profile SSO thật | Mỗi lời gọi ≥ 0,5 s, và giữ được phép kiểm phiên của AC-665. Dưới 0,2 s thì bỏ |
| `security -i` gom Keychain (AC-503 bước 2) | ms mỗi lần `security`; định dạng đầu ra `-i` | Keychain tạm trên Mac | Mỗi lần ≥ 30 ms (4 lần ≥ 0,1 s mỗi con) |

## 9. Câu hỏi cho Authority (Q1)
Đề xuất của lead ghi trong ngoặc.
- **Q1-1:** thêm AC-712 (đệm lõi có thế hệ, phủ cả pop/clear thẳng), AC-716 (ngăn kéo Git dùng nó) và AC-713 (kiểm tĩnh luật luồng, chỉ cho mã mới, có danh sách miễn trừ)? (Có. AC-712 làm trước mọi AC khác.)
- **Q1-2 (B-6):** lỗi xuất DevOps hiện nay không báo ở đâu. Sau AC-703:
  - (a) thêm toast và dòng Activity: ngoài phần (b), cần làm mới một kênh đẩy báo từ luồng nền tới trang (hiện chưa có), việc của vo, mở AC riêng;
  - (b) thêm dòng Activity: luồng nền gọi `log_action` với một kiểu mới trong `STATUS_KIND`, cần một ngoại lệ có ghi cho luật luồng D-129, và chạm vo (trang Activity);
  - (c) chỉ ghi nhật ký cầu, như nay không hiện trên trang.

  (Bản v3.1 ghi (a)/(b) làm được bằng `activity.log_event`; sai, vì hàm đó chỉ ghi nhật ký cầu, nên (a)/(b) theo cách đó cho ra đúng (c). Sửa ở v3.2.)

  (Đề xuất (c): PRD này về tốc độ; muốn báo lỗi thì tách việc riêng. Chủ Secrets đồng ý (c).)

  Kèm theo: thêm AC-715 (Setup, S) đặt khoá xuất trong `cau/export.py` để Setup và Secrets không ghi chồng tệp chia sẻ, và tắt chia sẻ giữa lượt không làm tệp hiện lại? Khi lượt nền đang chạy, bật hay tắt chia sẻ ở Setup **chờ** lượt đó xong rồi báo đúng kết quả như hôm nay (có thể chậm thêm vài giây, không báo ok sai). (Có: lỗ có từ trước, AC-703 làm nó dễ xảy ra hơn.)
- **Q1-3 (B-9):** Keychain lệch tới 20 s ở ba ca mới, gồm «Keychain vừa khoá mà vẫn hiện Connected». Chấp nhận? (Chấp nhận. Lần đọc thật kế tiếp vẫn báo đúng.)
- **Q1-4 (B-7, B-12):** Argo:
  - (a) sau thao tác một app chỉ đọc lại dòng đó;
  - (b) đổi env trong 20 s dùng danh sách app đọc trước đó, không có nhãn.

  Chấp nhận cả hai? (Chấp nhận (a). (b) gần với «hiện bản cũ» mà Authority đã bác; nếu không chấp nhận thì bỏ AC-709, đồng thời bỏ phần chạm Setup.)
- **Q1-5 (B-2d):** Activity khi Merge từ Waiting: giữ tên service hay đổi sang tên GitLab? (Giữ tên service: tra ngược từ `du_an.gitlab()` theo `url`, vẫn S, không chạm Git.)
- **Q1-6:** AC-507, AC-520 và AC-518 để ngoài đợt này? (Để ngoài. Nếu muốn làm 507/520 thì lead gọi Jenkins và Waiting XÉT lại trước.)
- **Q1-7:** giao các tệp test mồ côi ở §7 cho chủ ghi kèm. `tests/pham_vi.py` giao Jenkins, Secrets sửa phần của AC-699 sau AC-690? (Đồng ý.)
- **Q1-8 (B-11):** hạn của lệnh kế hoạch Jenkins mới cho cả lô? Tệ nhất 20 repo cần ⌈20/6⌉ × 3 × 60 s = 720 s. Với 300 s, Jenkins chậm khoảng 25 s mỗi GET là đủ làm kế hoạch 20 repo ra câu chung «Not finished after 300 s» thay vì lỗi của repo hỏng. (720 s.)
- **Q1-9:** đưa AC-501 (cache bytecode Python, đã duyệt 12-10 nhưng chưa làm; mỗi lệnh từ 0,32 s còn 0,087 s) vào đợt này? (Có. Nó giảm thời gian mọi lời gọi ở bốn màn. Thư mục cache là đường tuyệt đối `~/Library/Caches/Jig/pyc` ghép từ thư mục nhà thật, như bản 12-10; bản v3.1 ghi `~` nguyên văn là sai, có thể làm hỏng chữ ký app.)
- **Q1-10 (phạm vi so với lúc gật):** ba việc trong `goi-chung-song-song.md` đã bỏ, gồm AC-696 Build tag list, `Filters` của Secrets, và Keychain của Compare (chờ đo `security -i` ở §8.1). Đồng ý? (Đồng ý; lý do ở §8.)

### 9.1 Trả lời của Authority (2026-12-17): «duyệt theo đề xuất»
- Q1-1: có AC-712, AC-716, AC-713; AC-712 làm trước.
- Q1-2: (c) chỉ ghi nhật ký cầu; có AC-715 (Setup chờ lượt xuất đang chạy rồi báo đúng kết quả). Không chạm vo.
- Q1-3: chấp nhận B-9 mở rộng (Keychain lệch tới 20 s).
- Q1-4: chấp nhận (a). (b) **không** chấp nhận theo đề xuất → AC-709 để ngoài đợt này, bỏ cả hai dòng chạm Setup của nó. (Lead đọc đề xuất theo nghĩa này; nếu Authority muốn (b) thì mở lại AC-709.)
- Q1-5: giữ tên service (chỉ repo ngoài nhóm, như bản cũ; F5, F5b).
- Q1-6: AC-507, AC-520, AC-518 để ngoài.
- Q1-7: giao tệp test mồ côi theo §7; `tests/pham_vi.py` giao Jenkins, Secrets sửa phần AC-699 sau AC-690; sửa `.shield/chu.toml` ở bước Plan.
- Q1-8: hạn `ke-hoach-doc` 720 s.
- Q1-9: AC-501 vào đợt này, prefix đường tuyệt đối.
- Q1-10: đồng ý bỏ ba việc ở §8.

## 10. Việc mở cho bước Plan
- Mục NHỎ của `xet-v3/<chủ>.md`: chủ áp khi LẬP PLAN, ghi tệp:dòng vào `plan/<chủ>.md`. Gồm: lệch số dòng, tên test đo (`waiting_song_song.py`), danh sách chạy lại, bẫy `make check -j` với thời gian phía trang, ca `khong_ro`, falsifier phụ của AC-503.
- Plan có mục «việc Authority cần thử thật» (Q-B): E-G1, E-A3, E-S19, E-0.13, các e2e Mac (AC-717, E-K8), đo fd.
- Lead bổ sung `pham-vi.md` theo từng AC khi giao LÀM (§4.8).
