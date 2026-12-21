# REVIEW mã 2.4.4 — jig-svc-jenkins (2026-12-21)

Phạm vi: `git diff origin/main...release/2.4.4` của `jenkins_cfm.py`, `nguon/jenkins/{waiting_read,wf,wf_cfm}.py`, `man/jenkins/cau/{jenkins,bang}.py`
(commit 16b0957 AC-690, dfe69fb AC-691, 5509496 AC-692, fe109eb AC-506). Chỉ đọc mã, không chạy test.
Viết tắt: K = `jenkins_cfm.py`, C = `man/jenkins/cau/jenkins.py`, WR = `nguon/jenkins/waiting_read.py`, WC = `nguon/jenkins/wf_cfm.py`, S = skill `bo-skill/jenkins/scripts/jenkins.py`.

## Kết luận
**Không có phát hiện nào chặn phát hành 2.4.4.** Phần song song khớp plan và AC: client dựng một lần ở luồng chính, cắt theo chỉ số nhỏ nhất dưới khoá,
`_Bo` là BaseException nên skill không nuốt, kết quả ghép theo thứ tự tuần tự. Ke-hoach-doc có hai lớp chặn ghi: `_thu_trigger` ép `yes=False`, và `_Chan.post` ném lỗi.
Không thấy đường nào để token vào log hay câu lỗi. Có 5 phát hiện nhẹ hoặc vừa (2 điều ở mức nghi), 1 ghi chú tài liệu và 1 điều cần QC kiểm.

## Đã soát và thấy đúng (không cần làm gì)
- **Thread-safety của AC-690.** `_ArgvTL`, `_DongTL` và `_Luong` theo luồng (K:306-360). Chỉ cài trong lúc chạy pool, và in JSON sau khi gỡ (K:463).
  `J.main` gọi lại `reconfigure` thì không làm gì nếu luồng có bộ đệm. argparse đọc `sys.argv[1:]` và `[0]` qua `_ArgvTL`.
  `set_defaults(fn=cmd_trigger)` tra tên lúc chạy (S:941-945), nên `J.cmd_trigger = _thu_trigger` và `J.cmd_gate = gate_par` có hiệu lực.
- **PROD (E-J6).** `pin(to_chuc.cluster(env))` chạy trong `plan_read` (K:426), trước mọi client. Gate vẫn `pin(cluster_of_args)` theo `GATE_SRC` (K:1343).
- **E-J9.** `gate_par` dựng client một lần ở luồng chính (`specs=[]`), nên `need()` in hướng dẫn một lần.
  Lỗi spec i đặt điểm cắt, in các spec trước i rồi `raise` lại ở luồng chính, nên «[LỖI] HTTP …» và exit 4 y cũ.
  `run_batch` vẫn phân biệt được «Could not recheck» với «Gate changed» nhờ regex `^[✅❌] ` (C:236).
- **build_plan (C:166-202).** `is_value` tính trước và chỉ gửi các repo đứng trước repo hỏng; thứ tự return giống bản cũ (trigger hỏng ở j < k thắng `is_value` ở k).
  Khi hết giờ (rc 124), câu lấy `out.split(":")[0]`, nên đối số JSON không lên trang. JSON in với `ensure_ascii`, nên `GUIDE_MARK` không ra thô và `trim_guide` áp theo từng lệnh.
- **AC-691.** Đường `bang` chỉ dùng khi ô có đủ `nguyen_nhan` và `ngat`, và wfapi không 404.
  Ô `BUILDING` cho ra `dang=True`, nên không vào `_done`. Bảng cũ (≤ 8 s) không thể làm `_done` chứa bản cũ vĩnh viễn: số build bất biến, và `make_row` vốn đã lấy `kq` từ bảng (bang.py:101).
  Neo C1 của `tests/jk_argo_loi.py` có đúng 1 lần trong K (đã kiểm bằng `grep -c`).
- **AC-692.** `replay_one` nêu lỗi theo thứ tự cũ: trang replay, rồi job, rồi build. Trang không có script thì trả `loi_script`. `_replay_items` đọc tới build đầu tiên trượt `kiem`, rồi trả lỗi đầu tiên theo thứ tự build.
- **AC-506.** Token PROD được kiểm, và `jenkins_of` chạy ở luồng chính, trước pool (WR:183-187). `/me` lỗi thì nêu trước `running`.
  Phần build lấy là tiền tố tới chỗ cắt. Log tạm ngừng phát theo thứ tự cụm, rồi theo thứ tự build. Hợp đồng `cum_loi.prod` giữ nguyên.
- **Rò rỉ token.** Câu lỗi mới chỉ là `error_kind`, hoặc traceback không kèm biến cục bộ (`_bat`, K:398). Header `Authorization` không nằm trong ngoại lệ nào.

## Phát hiện

### P1 — AC-506: Refresh của Waiting cắt build sau một 401/403 bị nuốt, khác bản cũ — vừa, **nghi** về tần suất; không chặn
- **Chỗ:** `WR:98-110` (`_Tay.get` đặt điểm cắt khi luồng ghi 401/403) và `WR:166-168` (`if _held(lg): break`). Liên quan `K:Guarded` (`hold = PAUSE and not os.environ.get("JIG_KIEM_LAI")`).
- **Kịch bản:** người dùng bấm Refresh ở Waiting, nên `waiting_src.py:29` đặt `JIG_KIEM_LAI=1`. Build k (theo thứ tự URL) trả 403 ở `wfapi/pendingInputActions`; `J.inputs` nuốt lỗi này. Build k+1… đọc được 200.
  - *Bản tuần tự cũ:* với `JIG_KIEM_LAI`, tệp tạm ngừng không chặn. Các build sau vẫn được gửi và đọc được. Lần 200 sau đó gọi `set_pause(base, 0)` và xoá tạm ngừng. Chỉ build k mất.
  - *Bản mới:* điểm cắt nằm ở k. Build k+1… bị bỏ mà không có `loi`, và PAUSE_FILE giữ 403 thêm 15 phút. Sau Refresh, danh sách thiếu build mà không có câu nào giải thích.
  - Ở lượt nền (không `JIG_KIEM_LAI`), bản cũ cũng dừng như vậy, nên phần đó khớp.
- **Nghi:** Jenkins thường ẩn `currentExecutable` của job mà user không có quyền đọc; 401 thì hỏng cả token nên kết quả như nhau. Ca thật chỉ là 403 riêng một job.
- **AC đề xuất:** khi `JIG_KIEM_LAI` có giá trị, 401/403 bị `inputs`/`stages` nuốt **không** đặt điểm cắt; chỉ lỗi ném ra mới cắt (khớp bản tuần tự ở chế độ kiểm lại).
- **Falsifier:** trong `waiting_song_song.py`, đặt `JIG_KIEM_LAI=1`, build 2 trả 403 ở `pendingInputActions`, build 3..5 trả 200. Hỏng nếu `build` không chứa 3..5, hoặc PAUSE_FILE còn mục của cụm sau lệnh.
- **Cỡ:** S. Chủ: jig-svc-jenkins. QC thêm ca.

### P2 — `tokens()` của skill bị đua khi token chỉ có trong devops.env — nhẹ, **nghi**; không chặn
- **Chỗ:**
  - `S:177-200`: `_TOKENS = {}` được gán **trước** khi đọc xong tệp.
  - `WR:282-284`: `read_jenkins` (gọi `jenkins_of`, `need`) chạy song song với `read_gitlab` (`J.GitLab()`, `need("GITLAB_PAT")`).
  - `WC:_replay_try → client(b)`: 6 luồng cùng gọi `jenkins_of`.
- **Kịch bản:** Keychain không có token, nên `export_env` không đặt biến, và token chỉ nằm trong devops.env. Luồng A đang nạp `_TOKENS`; luồng B thấy dict rỗng hay mới nạp một phần.
  Khi đó `need()` in hướng dẫn và `SystemExit(2)`. Waiting ghi sai `loi.gitlab = DEAD`, hoặc Replay plan báo token thiếu dù token có.
- **Không xảy ra ở** ke-hoach-doc và gate: client dựng ở luồng chính trước pool.
- **AC đề xuất:** gọi `J.tokens()` (nếu có) một lần ở luồng chính trước mỗi pool, ở `WR.read` và `WC.cmd_replay_nhieu`. Không sửa skill (D-131).
- **Falsifier:** đặt token chỉ trong devops.env, bỏ biến môi trường, rồi chạy `waiting_read doc all` 50 lần với `tokens` bị vá cho chậm 10 ms mỗi dòng. Hỏng nếu có lần nào ra `loi.gitlab` hay `loi.jenkins`.
- **Cỡ:** S. Chủ: jig-svc-jenkins (không chạm skill).

### P3 — `replay-xem-nhieu`: lỗi lạ ở một build làm hỏng cả lệnh và bị gán cho build đầu — nhẹ; không chặn
- **Chỗ:** `WC:_replay_try` chỉ bắt `(J.HttpError, OSError, K.WrongCluster)`. Ngoại lệ khác (ValueError khi JSON hỏng, AttributeError khi `job` không phải dict) đi qua `tp.map` và giết tiến trình.
  Khi đó `wf.replay_views` (wf.py:127-139) gán **cùng một lỗi** cho mọi URL, và `_replay_items` báo `"{repo build 1}: …"`.
  Bản cũ là một tiến trình mỗi build, nên lỗi rơi đúng build k (E-J17: «lỗi đầu tiên theo thứ tự build»).
- **AC đề xuất:** `_replay_try` bắt thêm `Exception` và trả `{"loi": "JIG_LOI loi 0"}` (ODD) cho riêng build đó.
- **Falsifier:** Jenkins giả trả `api/json` của build 3 là `[]` (list). Hỏng nếu lỗi trả về mang tên repo của build 1, hay build 1..2 không có kế hoạch.
- **Cỡ:** S.

### P4 — Hết hạn `tham-so` để lại luồng GET chạy tiếp, vượt trần 6 lời gọi song song — nhẹ; không chặn
- **Chỗ:** `K:433,449-452`. `phu.submit(...).result(timeout=30)`: hết giờ thì luồng `ten_job` vẫn giữ GET (tới 60 s), trong khi `mot` sang `trigger` và `state`.
- **Kịch bản:** Jenkins chậm cả 6 repo. Lúc đó có 6 GET `tham-so` còn treo cộng 6 GET trigger hay state, tức 12 lời gọi tới một cụm, vượt D-126 «≤ 6 mỗi cụm».
  Các lần `submit` sau phải xếp hàng sau luồng treo và tiêu luôn hạn 30 s. Khi đó `names = None` và params không được lọc, nên trigger có thể báo «job KHÔNG có param», tức «rejected» giả.
- **AC đề xuất:** ghi nhận như B-11 (chấp nhận), hoặc tính hạn 30 s từ lúc luồng `phu` bắt đầu chạy chứ không từ lúc `submit`.
- **Falsifier:** Jenkins giả chậm 35 s ở `parameterDefinitions` cho mọi repo, 12 repo. Hỏng nếu có lúc > 6 GET đang mở, hoặc repo 7..12 không qua bước lọc mà bản tuần tự thì qua.
- **Cỡ:** S (chỉ ghi nhận) đến M (đổi cách tính hạn).

### P5 — Sau một thao tác ghi, Refresh có thể gộp vào lượt đọc bảng đã bắt đầu từ trước khi ghi — nhẹ, **nghi**; có sẵn từ trước, không do 2.4.4; không chặn
- **Chỗ:** `nguon/jenkins/client.py:72` (`runner.memo("bang:{env}", 8, …, new)`). `run_batch` (C:225+), `replay_begin`, `answer` không bỏ đệm `bang:`.
  `runner.memo(new=True)` vẫn gộp với lượt đang chạy (`cau/runner.py:637`, FR-226).
- **Kịch bản:** lượt poll nền mở `bang` lúc t0. Người dùng Trigger, POST xong ở t0+0,5 s, rồi trang Refresh (`new=True`), và lượt này gộp vào lượt t0. Bảng không có build mới cho tới lượt poll sau (tối đa 45 s).
  E-0.10 đòi «mọi đường ghi bỏ đúng đệm liên quan».
- **AC đề xuất:** sau mỗi POST thành công của trigger, replay, restart và answer, gọi `runner.delete_buffer("bang:", starts=True)`.
  Cần xác nhận với jig-svc-loi rằng lượt `new=True` sau khi thế hệ tăng (AC-712) **không** gộp vào lượt của thế hệ cũ.
- **Falsifier:** lượt `bang` treo 2 s, POST trigger trong lúc đó, rồi `status_table(new=True, env)`. Hỏng nếu kết quả là bản đọc trước POST.
- **Cỡ:** S ở Jenkins. Phần «gộp theo thế hệ» thuộc jig-svc-loi.

### G1 — Tài liệu: chữ của AC-692 trong PRD lệch với mã — nhẹ; không chặn
- PRD §AC-692 ghi «3 GET (wfapi, api/json, consoleText)». Mã (đúng theo plan) là `replay/`, `job api/json`, `build api/json` (WC:`replay_one`). Đề nghị lead sửa chữ PRD cho khớp.

### Q1 — Cho QC (`jig-svc-qc`): xác nhận mutant C1 có test bắt
- Mutant C1 (`tests/jk_argo_loi.py:22`) bỏ cả `causes` lẫn `_class`/`shortDescription`. Test bắt chắc chắn là `bang_mot_vong.py` (E-J15, :122).
  QC kiểm xem tập test mà `jk_argo_loi.py` chạy trên bản chép có gồm `bang_mot_vong.py`, hoặc một test hỏng khi `ai` hay `nguyen_nhan` rỗng, hay chưa. Nếu không, C1 thành HONG.

## Chạm chủ khác
- P5: jig-svc-loi (ngữ nghĩa gộp `memo(new=True)` theo thế hệ). Phần bỏ đệm sau ghi do Jenkins làm.
- Q1: jig-svc-qc.
- G1: jig-lead (PRD).
- Không cần đổi stack.
