# XÉT PRD tăng tốc Nhóm 2 — jig-svc-jenkins (2026-12-10)

Mã xét: worktree `jig-app-tang-toc-2` (origin/main 7f9388d), đối chiếu `origin/perf/tang-toc-2026-12-08` (Nhóm 1) và `origin/feat/bo-phien-prod-2026-12-08` (bỏ phiên PROD; nhánh này đã gộp Nhóm 1, AC-359/360/373/374/375 của tôi **chưa làm** trên nhánh nào — `git grep cum_loi` rỗng mọi nhánh).
Không sửa mã. Đo: `/tmp/claude-1005/s/774504533134/scratchpad/do506/do.py` (skill giả trễ 0,15 s mỗi lời gọi, đếm lời gọi bằng khoá).

## Tóm tắt
| AC | Ý kiến | Cỡ phần tôi |
|---|---|---|
| AC-506 | Đồng ý, sửa chữ: bỏ vế FR-231 (là AC-359), thêm cách cô lập lỗi từng cụm; đo lại «Trước» | M (S–M nếu làm sau AC-359/374) |
| AC-507 | **Phản đối dạng hiện tại**: `client.pending` không còn trên đường Approve nào của UI; falsifier qua sẵn mà không sửa gì | S nếu giữ; đề xuất thay bằng AC mới (dưới) |
| AC-508 | Sửa: đệm ở trang Jenkins làm UAT chọn sai tag sau khi vừa tạo RC tag ở màn Git. Đệm ở cầu (git) có xoá khi tạo tag; phần trang Jenkins = không làm | 0 (hay S nếu lead giữ) |
| AC-503 cách 2 | Cách 2 không đạt falsifier «> 1 lần security» cho `jenkins_cfm` (lệnh cần 2–3 token). Tôi chọn cách 1 | S nếu vẫn chọn cách 2 |

## AC-506 — `waiting_read` đọc song song

**Tệp:dòng hiện hành** (main 7f9388d, Nhóm 1 không chạm tệp này):
- `nguon/jenkins/waiting_read.py:62-94` `read_jenkins`: `:67` vòng hai cụm nối tiếp; `:72-73` `jenkins_of` + `/me`; `:76` `J.running`; `:80` `J.inputs` mỗi build đang chạy; `:83` `api/json`, `:84` `stages()` (`wfapi/describe`, `:44-59`) mỗi build chờ — tất cả tuần tự.
- `jenkins_cfm.py:81-95` `set_pause`, `:98-132` `Guarded`: mọi `get` đọc `PAUSE_FILE` và (khi trạng thái đổi) ghi `jenkins-tam-ngung.{pid}.tmp` — tên tệp tạm theo pid, **không theo luồng**: hai luồng cùng ghi thì đè/`replace` hỏng (bị nuốt `OSError`). AC-453 (Nhóm 1, `table()`) né bằng cách thay `globals()["set_pause"]` — cách đó dùng `threading.local` chưa khởi tạo, nên **không** được để luồng khác gọi `Guarded.get` cùng lúc trong cùng tiến trình. `waiting_read` không gọi `table()` nên không đụng nhau, nhưng AC-506 phải tự lo khoá: thêm `threading.Lock` + tên tạm theo `threading.get_ident()` trong `set_pause` (của tôi), không bắt chước cách thay globals.

**Đo (.203, 8 build chờ + 6 đang chạy không chờ, 2 cụm, trễ 0,15 s, gồm khởi động Python):**
- Bản cũ: 34 lời gọi, 5,26–5,27 s (PRD ghi 37 lời gọi / 5,69 s — khác skill giả; đề nghị lấy số của script trong repo).
- Nguyên mẫu (pool 2 cụm × pool 6 build, `/me` ∥ `running`, `api/json` ∥ `wfapi` trong một build): 34 lời gọi, 0,74–0,78 s. Ngưỡng 1,5 s hợp lý, có dư cho Mac.

**Sửa chữ AC đề xuất:**
> AC-506: `waiting_read doc` đọc hai cụm song song; trong mỗi cụm `/me` và danh sách build chạy song song, mỗi build (inputs → api/json ∥ wfapi) chạy trong pool 6. Mỗi cụm gom kết quả riêng, luồng chính ghép theo thứ tự cụm cũ (`sorted`), `loi.jenkins` lấy lỗi đầu tiên theo thứ tự đó; lỗi một cụm (kể cả `SystemExit` của skill, `NotSet`) không làm mất cụm kia. `set_pause` an toàn đa luồng.
> Falsifier (script `man/jenkins/tests/waiting_song_song.py`, skill giả trễ 0,15 s, 8 chờ + 6 chạy, 2 cụm): > 1,5 s; số lời gọi khác bản cũ (34 với dữ liệu này); thứ tự `build` khác bản cũ; cụm PROD ném `SystemExit` mà `build` nonprod rỗng; `cho_duyet.py` đỏ.

Vế «cụm PROD lỗi token không làm mất nonprod (FR-231)» **là AC-359** (PRD waiting-token-prod / bỏ phiên PROD, plan `prd-jig-bo-phien-prod-2026-12-08/plan/jig-svc-jenkins.md` §2). Đừng ghi FR-231 làm mục tiêu của AC-506; AC-506 chỉ hứa không làm hỏng hành vi đó (falsifier `SystemExit` ở trên giữ được cả khi AC-359 chưa vào).

**Chồng việc:** AC-359, AC-360, AC-374 (bỏ phiên PROD) cùng sửa `read_jenkins` `:62-94`. Đề nghị thứ tự: AC-359 → AC-360 → AC-506 → AC-374, và AC-506 tách hàm làm một build (`one_build`) để AC-374 gắn `quyen` vào đó, không thêm vòng tuần tự mới.

**D-112 mâu thuẫn với plan AC-374 đã duyệt.** Plan bỏ phiên PROD §5.2 đặt `chon_duong` + `ai_toi` (2–3 GET mỗi cụm), `quyen_job_A` (mỗi env PROD), `quyen_submit` (mỗi build PROD) **trong** `waiting_read.read_jenkins`, tức trong lượt đọc của Waiting (đệm `board` Jenkins 25 s, `man/cho/cau/board.py:22`). D-112 câu 1 nói «không chạy trong lượt poll», câu 2 nói «nếu cần thì đặt trong pool của AC-506» — pool đó chính là lượt poll. Thêm: `waiting_read` là tiến trình con mới mỗi lượt nên **không đệm trong bộ nhớ được**; đệm phải ở cầu (`runner.memo`) hay tệp (trạng thái toàn cục mới, phải khai pham-vi). Và «đệm theo user token» trái D-111/FR-100: khoá phải là id Jenkins của user (`danh_tinh` C-PROD-1), không phải token hay hash token.
Đề xuất (cần lead/Authority chốt, xem câu hỏi Q-J1): `waiting_read` không đọc quyền; Waiting gọi `client.submit_rights(urls)` ở cầu, chỉ khi có build PROD và C-PROD-1 `san_sang`, `runner.memo` theo (địa chỉ PROD, id user, url build + id input) 10 phút; POST vẫn kiểm lại (`quyen-duyet`, AC-377). Như vậy poll không thêm lời gọi khi quyền đã đệm.

**Cỡ:** M (cô lập lỗi cụm, khoá `set_pause`, script đo, ghép thứ tự). Không chạm lõi, không stack mới. Test của tôi: `man/jenkins/tests/waiting_song_song.py` (mới, thêm vào `nguon/jenkins/TESTS` để `make test-man MAN=cho` chạy); `man/cho/tests/cho_duyet.py` (của cho) chạy làm hồi quy, không sửa.
**pham-vi.md:** thêm dòng `waiting_read.read_jenkins()` (pool cụm + pool build trong tiến trình con, Project = JIG_DU_AN, như `jenkins_cfm.table()` AC-453) và ghi `jenkins_cfm.set_pause` có khoá trong tiến trình con.

## AC-507 — `client.pending` gate song song, `only=url`

**Hiện trạng:** `nguon/jenkins/client.py:100-119` `pending`: `:116` `check_gate` tuần tự mỗi build chờ, `new=True` thì bỏ đệm gate 60 s (`:79`). Người gọi: `man/cho/cau/approve.py:18` (`changes`), `:77` (`approved`), `:95` (`rejected`), `:109` (`approved_many`) — đều là đường 1.22: `/duyet`, `/duyet/tu-choi`, `/duyet/nhieu` **không có** `hanh_dong`, `/cho-duyet`, `/thay-doi` (`man/cho/cau/__init__.py:19-23,34-38`).
- Không trang nào còn gọi các đường này: `rg` trong `man/*/trang`, `ui/`, `shell.html` rỗng; `jenkins_midnight.test.cjs:214` còn khẳng định màn Jenkins **không** gọi `/duyet|/cho-duyet`. Trang Jenkins 1.22 đã bỏ (FR-176, D-52).
- Approve/Reject thật của Waiting đi `answer_waiting` (`approve.py:126-163`): **không chạy gate** (Q-M3), đọc lại bằng `waiting_src.read(du_an.code(), "jenkins")` `:144` — một lượt `waiting_read doc jenkins` đầy đủ (cả hai cụm, mọi build) cho mỗi POST.

⇒ Falsifier «5 build chờ, Approve 1 build mà đếm > 1 tiến trình gate» đã qua sẵn trên đường UI (0 gate) mà không sửa gì; tối ưu `pending` chỉ có lợi cho đường POST cũ không ai dùng.

**Đề xuất:** bỏ AC-507, hoặc thay bằng:
> AC-507′ (jenkins S + cho S): `waiting_read.py doc-url <url>…` đọc lại chỉ các build đã tick (owner_of tại chỗ; mỗi build `inputs` + `api/json`, song song); `answer_waiting` dùng lệnh này thay `waiting_src.read(..., "jenkins")`.
> Falsifier: 14 build đang chạy (8 chờ), Approve 1 build mà lượt kiểm trước gửi > 2 lời gọi Jenkins hoặc gọi `computer/api/json`/`/me`; build đã rời hàng chờ vẫn báo «no longer waiting»; `cho_duyet.py` đỏ.
Chỗ này cũng là nơi tự nhiên cho kiểm `submit` lúc POST (AC-377) nên nên chờ AC-374.

Nếu lead vẫn giữ AC-507 như viết: pool ở cầu phải chạy mỗi việc trong `contextvars.copy_context().run` (như `man/cho/cau/waiting.py:120`), không thì `runner.run("gate")` mất phạm vi Project; `pending(new, only=url)` không được ghi vào đệm `cho-duyet` một danh sách mà build khác thiếu `gate`. Falsifier phải đo trên đường `/duyet` POST thẳng, không trên UI. Khai pham-vi: `client.pending()` pool trong cầu, Project theo yêu cầu.

## AC-508 — đệm tag (phần trang Jenkins)

**Hiện trạng:** `man/jenkins/trang/jenkins.js:667-677` `readTags`: mỗi lần mở drawer gọi `/tags?repo=` cho mọi service, 4 song song; `:662` `srcTag`: ở **UAT, tag mặc định = tag GitLab mới nhất**. `/tags` → `man/git/cau/mr.py:189-193` `suggest_tag` (của git), không đệm, mỗi lần một tiến trình con `jenkins_cfm tags` (skill `cmd_tags`).

**Rủi ro của đệm ở trang:** luồng hằng ngày là tạo RC tag ở màn Git (`/tag/chay`, khung khác) rồi sang Jenkins Trigger UAT ngay. Đệm 60 s ở trang Jenkins không biết tag vừa tạo ⇒ ô UAT điền sẵn tag **cũ** ⇒ người bấm Trigger build nhầm tag. Muốn trang biết phải có tín hiệu xuyên khung (chạm jig-svc-vo/shell).
**Đề xuất:** đệm chỉ ở cầu: `suggest_tag` qua `runner.memo(f"tags:{repo}", 60, …)` (đã theo Project), `run_tag` thành công thì `runner.delete_buffer` các repo vừa tạo tag; lỗi không đệm — hiện `suggest_tag` bỏ qua `rc` và trả `{"tag": []}` khi lỗi, nên memo sẽ đệm cả lỗi; git phải trả `loi` khi `rc != 0` trước. Phần trang Jenkins: không làm.
**Sửa chữ:**
> AC-508 (git S): `/tags` đệm 60 s theo (Project, repo) ở cầu, bỏ đệm khi tạo tag thành công, không đệm lỗi.
> Falsifier: mở drawer Trigger lần hai trong 60 s mà đếm > 0 tiến trình con `tags` (đếm `runner.run`, không đếm HTTP `/tags`); tạo tag `rc-X` qua `/tag/chay` rồi mở drawer UAT trong 60 s mà mặc định không phải `rc-X`; GitLab lỗi lần 1 thì lần 2 vẫn không gọi lại.

Nếu lead vẫn muốn đệm ở trang: cỡ S cho tôi + cần vo một sự kiện «tag đã tạo» tới khung Jenkins; falsifier phải có ca tạo tag ở Git rồi mở drawer UAT.

## AC-503 cách 2 — `export_env(names=…)` ở `jenkins_cfm`

**Hiện trạng:** `jenkins_cfm.py:20` gọi `to_chuc.export_env()` lúc import (trước khi biết lệnh; `waiting_read.py:21` cũng nạp qua đây) → `keychain.export_env` (`keychain.py:163-178`) đọc 4 tên (`NAMES` `:27` trừ `ARGO_PROD_TOKEN`).
Token lệnh cần: `bang <env>` 1 (cụm của env); `bang` cả, `toi`, `cho-duyet`, `waiting_read doc jenkins` 2 (hai cụm Jenkins); `doc all` 3; `gate` 2 (Jenkins cụm env + GitLab); `mr-*`, `tag-*`, `tags` 1 (GitLab); `trigger`, `answer`, `log` 1. Không lệnh nào cần `ARGO_NONPROD_TOKEN`.
⇒ Cách 2 bỏ được 1–3 lần `security` tuỳ lệnh, nhưng `gate`, `toi`, `doc` vẫn ≥ 2 ⇒ **không đạt** falsifier «> 1 lần `security`». Cách 2 làm được bằng bảng lệnh→tên ngay sau khi đọc `sys.argv` (dời lời gọi khỏi lúc import), giữ «biến đặt sẵn thắng» (`connections` M-ST16 thử token chưa lưu qua biến).
- Bẫy: `tests/to_chuc.py:172` kiểm chuỗi `"to_chuc.export_env()"` có trong `jenkins_cfm.py` → đổi chữ ký là đỏ; tệp test đó không của tôi.
- Nếu chọn cách 2: falsifier của phần tôi = «số lần `security` > số token trong bảng lệnh của lệnh đó». Cỡ S.

**Q1-2 — ý tôi:** cách 1 (`security -i`, chỉ `keychain.py`, 1 lần cho mọi tiến trình con, không chạm 3 chủ), với điều kiện đo định dạng trên Mac trước. Cách 1 hỏng thì mới cách 2 với falsifier theo bảng.

## Ý kiến Q1 khác
- **Q1-4 (Approve/Reject song song):** phía Jenkins không cản: mỗi `answer` là một tiến trình con, một build, không đụng `PAUSE`. Đề nghị pool ≤ 4, kết quả trả theo thứ tự tick, `activity.log_event`/`log_action` ghi ở luồng chính sau mỗi mục (không biết hai hàm này an toàn đa luồng — của vo/lõi), Reject giữ cùng luật. Phần sửa là `approve.py` (cho).
- **Q1-6 (xoay vòng `fa-cau-jenkins.log`):** tệp của `cau/activity.py:18`, không của tôi; Jenkins chỉ ghi qua `activity.log_event`. Ý tôi: không xoay vòng (giữ lịch sử trước 1.7.5 nguyên chỗ), Activity đọc đuôi tệp (seek N MB cuối) — sau AC-460 đã đọc mỗi tệp một lần. Nếu xoay vòng thì Activity phải đọc cả tệp `.1`.

## Cần lead sửa trong PRD
1. AC-506: thay chữ và falsifier như trên; bỏ «(FR-231)» làm mục tiêu; số «Trước» lấy từ script trong repo; thứ tự sau AC-359/360, trước AC-374.
2. D-112: chọn một (poll có/không đọc quyền); khoá đệm là id user Jenkins, không phải token; nói rõ đệm ở cầu.
3. AC-507: bỏ, hoặc đổi thành AC-507′ (`doc-url` cho `answer_waiting`).
4. AC-508: chuyển thành đệm ở cầu có xoá khi tạo tag; bỏ «trang Jenkins đệm»; falsifier đếm tiến trình con và có ca tạo tag.
5. AC-503: nếu cách 2, falsifier theo bảng token mỗi lệnh; ghi bẫy `tests/to_chuc.py:172`.
6. §5 «Màn bị chạm»: Jenkins (506), Waiting (507′); bỏ Jenkins khỏi 508.

## Câu hỏi mới
- Q-J1 (Authority): quyền `submit` PROD ở Waiting đọc trong lượt đọc 25 s (plan AC-374 đã duyệt) hay tách ra đệm ở cầu 10 phút, chỉ kiểm lại lúc POST (D-112 câu 1)?
