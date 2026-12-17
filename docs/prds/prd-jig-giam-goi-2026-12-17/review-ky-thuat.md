# Review độc lập `ky-thuat-q1.md` (jig-lead, 2026-12-17)

Phạm vi: đối chiếu từng mục Q1-1..Q1-10 với mã thật trên release/2.4.4 (PRD v3.1 95821e7), với `prd.md` và `xet-v3/`. Chỉ đọc mã, không sửa mã, không gọi chủ LÀM.
Mức: **CHẶN** = làm đúng chữ đề xuất thì hỏng (sai hành vi, vỡ bất biến PRD hay hỏng chữ ký app), hoặc Authority đang được giải thích sai. **NÊN SỬA** = thiếu một bước mà PRD đòi (edge, falsifier), dễ làm sai. **NHỎ** = tên, số dòng, ký hiệu.

## Q1-1 Đệm có thế hệ (AC-712, AC-716), kiểm luồng (AC-713)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-1a | `pop` của lớp con tự tăng thế hệ | `delete_buffer(lock)` (nhánh thường) pop `counter_lock(lock)` kể cả khi khoá vắng (`cau/runner.py:658-659`). Nếu `pop` chỉ tăng thế hệ khi khoá có mặt thì khoá lạnh đang có lượt đọc không bị tăng, trái E-L4. | NÊN SỬA | Ghi rõ: `pop`/`__delitem__` **luôn** tăng thế hệ, khoá vắng cũng tăng. |
| Q1-1b | Chỉ `delete_buffer(prefix, starts=True)` quét `_flights` | Nhánh `every=True` (`runner.py:658`, gọi từ `nguon/argo/login.py:78,99`, `man/setup/cau/setup.py:62`, `man/setup/cau/midnight.py:469`) chỉ duyệt `list(memory)`. Khoá `argo-app` lạnh đang đọc ở Project khác không bị tăng thế hệ, trái E-L1 và E-L4. | NÊN SỬA | `every=True` cũng quét `_flights` (khoá đuôi `"|"+lock`), giống nhánh tiền tố. Định nghĩa luôn tổ hợp `starts=True, every=True` (AC-709 cần cho `argo-cum:`). |
| Q1-1c | `_settle` thấy khác thế hệ thì «không ghi đệm» | Nhánh lỗi của `_settle` vẫn `memory.pop(k)` (`runner.py:642`), và `_refresh` cũng pop khi ngoại lệ (`runner.py:619-620`). Lượt lỗi của thế hệ cũ về muộn sẽ xoá mục của thế hệ mới, trái E-L2. | NÊN SỬA | Cả ba nhánh (ghi, pop khi lỗi ở `:642`, pop ở `_refresh :620`) cùng điều kiện «thế hệ còn khớp», so trong cùng khối `du_an.guard`. |
| Q1-1d | «Bảng `_the_he[k]` sửa dưới `du_an.guard`» | Sáu chỗ `runner.memory.clear()` của Setup và `drop_details` (`nguon/gitlab/client.py:102-103`) không giữ khoá nào. Muốn đóng cửa sổ E-L5 thì phương thức của lớp con phải **tự lấy** `du_an.guard`. Đề xuất chưa nói ai lấy khoá. | NÊN SỬA | `pop`/`__delitem__`/`clear`/`popitem` tự `with du_an.guard:`. `guard` là RLock (`du_an.py:75`), nên gọi lại từ `_settle` (đã giữ guard) không tự khoá. Ghi thứ tự khoá: `du_an.guard` rồi mới `_flights_lock`. Hiện không chỗ nào giữ `_flights_lock` rồi xin `guard` (`runner.py:551-578, 607-629`), nên không có deadlock; test AST của AC-713 nên giữ luật này. |
| Q1-1e | Thế hệ nằm trong khoá của `single_flight`, chữ ký giữ | `single_flight` tự đọc thế hệ, còn `memo` chụp `g0` riêng. Nếu thế hệ tăng giữa hai lần đọc đó thì request vào lượt mới mà `_settle` lại so với `g0` cũ, nên bỏ một lần ghi hợp lệ. Không sai dữ liệu, chỉ phí. `sm_midnight.py:917` đọc `f[0]` và `tests/memo_gop.py:127` đọc `_flights == {}`: cả hai vẫn chạy. | NHỎ | Hàm trong `_single_flight(k, version, g0, func)` nhận `g0` từ `memo`/`_refresh`. Hàm công khai `single_flight(k, version, func)` (Argo gọi ở `argo.py:481`) tự lấy thế hệ rồi gọi hàm trong. |
| Q1-1f | «Nhờ vậy `drop_details` tăng thế hệ mà không sửa ở đó» | `drop_details` chỉ pop khoá đang có trong `memory` (`client.py:102`). Khoá ngăn kéo lạnh đang đọc vẫn sót cho tới AC-716. Đề xuất viết như thể lớp con đã đủ. | NHỎ | Ghi: falsifier «khoá lạnh» của ngăn kéo chỉ xanh sau AC-716. |
| Q1-1g | Thế hệ theo từng khoá | `_the_he` lớn dần theo khoá (`mr-xem-<pid>-<iid>`, `argo-why:<app>`…). Nếu có ai dọn `_the_he` (ví dụ trong `drop_memory`) thì số về 0, và lượt có `g0 = 0` sẽ ghi bản cũ. | NHỎ | Mỗi lần tăng thì gán giá trị lấy từ một bộ đếm toàn cục chỉ tăng, không đánh số riêng từng khoá. Không dọn `_the_he`. Biến mới có dòng ở `pham-vi.md` (AC-712 Việc 5; đề xuất chưa nhắc). |
| Q1-1h | Phạm vi AC-713 | Đề xuất bỏ `doi_chieu_env.py`, nhưng PRD AC-713 có tệp này. Miễn trừ ghi theo số dòng (`argo.py:81,422,613`) sẽ gãy khi mã xê dịch. Mẫu `X.map(` bắt nhầm `.map` không phải pool. | NHỎ | Thêm `doi_chieu_env.py`. Miễn trừ theo (tệp, tên hàm). Dùng lại phép quét `thang` đã có ở `tests/pham_vi.py:228`. |

## Q1-2 Xuất chạy nền (AC-703), khoá xuất (AC-715)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-2a | Đang chạy thì đặt `_them` rồi trả; `setup_export` đi qua cùng khoá | `setup_export` cần kết quả đồng bộ: nó trả câu lỗi «Saved, but writing the shared file failed…» khi `run_export()` hỏng (`cau/export.py:44-45`). Nếu lúc đó lượt nền của Secrets đang chạy, `run_export` đặt `_them` và trả `""`, nên Setup báo **ok** dù lượt chạy thêm có thể hỏng. Như vậy câu lỗi bị mất, trái bất biến §1 và «Đổi hành vi: không» của AC-715. | **CHẶN** | Tách hai đường. Lượt nền (AC-703) gộp bằng `_them`. `setup_export` chờ: đặt `_them`, rồi chờ trên `threading.Condition` tới khi lượt chạy thêm xong, và trả kết quả của lượt đó (hoặc tự chạy lượt kế dưới khoá). Thêm falsifier: «Setup bật chia sẻ lúc lượt nền đang chạy, `devops_xuat` giả hỏng ở lượt sau, mà Setup báo ok». |
| Q1-2b | Cờ `_dang`/`_them` | Nếu thân vòng ném ngoại lệ ngoài `OSError`/`SubprocessError` (`export.py:25-28` chỉ bắt hai loại này, `read_settings` có thể ném) thì `_dang` kẹt True. Mọi lần xuất sau đó im lặng bị bỏ cho tới khi khởi động lại cầu. | NÊN SỬA | Bọc bằng `try/finally`: luôn trả `_dang = False` dưới `_khoa`, rồi đánh thức người chờ. Test: `devops_xuat` giả ném lỗi ở lượt 1, lượt 2 vẫn chạy. |
| Q1-2c | `owner.spawn` sau khi nhả `sm_lock` | Ở `sm.py:589` và `sm.py:650`, `export.run_export()` hiện nằm **trong** `try` trước `finally: sm_lock.release()`. `midnight.py:411` cũng vậy. | NHỎ | Ghi rõ là phải dời: chỉ spawn ở đường thành công, sau khối `finally`. Nếu không, giữ `sm_lock` lúc spawn cũng không sai, nhưng không đúng chữ AC-703. |
| Q1-2d | (a)/(b) làm toast và Activity qua `activity.log_event` | `log_event` chỉ ghi nhật ký cầu (`cau/activity.py:34-38`). Trang Activity đọc `log_action` (`ACTIONS_FILE`, `activity.py:66-89, 134`) và chỉ nhận kiểu trong `STATUS_KIND` (`:44`). Vậy làm như đề xuất thì (a) và (b) cho ra đúng (c). Toast cho luồng nền cũng cần kênh đẩy tới trang mà hiện chưa có. D-129 lại cấm `log_action` ngoài luồng request. Authority đang được giải thích sai về giá của (a)/(b). | **CHẶN** (chỉ khi Authority nghiêng về (a) hay (b)) | Sửa câu cho Authority: (b) cần `log_action("export", "loi", …)` từ luồng nền, một kiểu mới trong `STATUS_KIND`, và một ngoại lệ D-129 có ghi (luồng nền không có `memory_mark`; `du_an.code()` đã ghim nhờ `owner.spawn`). (a) cần thêm kênh báo cho trang (vo). Nếu chọn (c) thì đề xuất hiện tại đúng. |
| Q1-2e | Tệp tạm theo pid; đọc lại `bat` trước `replace` | Từ lúc kiểm `bat` tới lúc `replace` vẫn còn một khe cỡ micro giây so với `delete_out()` của Setup (`devops_xuat.py:132-141`). Nhỏ, chấp nhận được. `OUT.with_suffix(f".{pid}.tmp")` hợp lệ (cho tên `devops.<pid>.tmp`). | NHỎ | Ghi khe còn lại là giới hạn đã biết, hoặc cho nhánh tắt chia sẻ của `setup_export` chờ lượt đang chạy (như Q1-2a) rồi mới `delete_out`. |

## Q1-3 Keychain 20 s (AC-502, AC-503)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-3a | `put`/`delete` gọi `forget(name)` | Đề xuất không nói gọi trước hay sau khi ghi. Nếu `forget` chạy trước lệnh `security` thì một luồng đọc bắt đầu sau `forget` mà trước khi ghi xong sẽ đệm bản cũ với thế hệ mới, và lệch thêm 20 s ngay sau Save token. Đó đúng là falsifier AC-502 «sau forget… chưa thấy trạng thái mới ngay». `put` còn có thể ném ở bước đọc lại (`keychain.py:144-146`). | NÊN SỬA | Gọi `forget` **sau** khi ghi xong, đặt trong `finally` (tốt nhất là cả trước lẫn sau). Như vậy cả nhánh ném `KeychainError` cũng tăng thế hệ. |
| Q1-3b | `_gen` so khớp lúc ghi | Đề xuất không có khoá. Bước «so `_gen` rồi ghi `_co`» không nguyên tử giữa các luồng của cầu. E-K5 đòi «chỉ ghi khi thế hệ khớp». | NÊN SỬA | Thêm `_khoa = threading.Lock()`. Chụp `g0` dưới khoá trước `security`; so và ghi dưới khoá sau đó. `forget` tăng `_gen` và pop dưới cùng khoá. Biến mới có dòng ở `pham-vi.md`. |
| Q1-3c | `info(name, fresh)`, `forget`, `_co` | Ba tên này chưa có trong `keychain.py` (mã hiện có `get`, `has`, `put`, `delete`, `export_env`). PRD E-K5 gọi đệm là `_nho`, còn đề xuất gọi `_co`. Bộ `(…, the_he)` trong mục đệm thừa, vì `_gen` đã giữ thế hệ. | NHỎ | Ghi rõ đây là API mới của AC-502 và thống nhất một tên đệm với E-K5. |
| Q1-3d | `0 <= now - luc < 20` | Đúng với đồng hồ lùi (âm thì trượt) và với máy ngủ (quá 20 s thì trượt). Đồng hồ ghim lúc nạp (`_now = time.time`) khớp E-K3. Kho thử không đệm khớp E-K8 (`test_store()`, `keychain.py:39-44`). | — | Không cần sửa. |
| Q1-3e | `_con` chỉ bật sau `export_env` | Đúng. Cầu không gọi `export_env`; chỉ tiến trình con gọi (`jenkins_cfm.py:21`, `doi_chieu_env.py:27`, `argo_token.py:926` dưới `__main__`). E-K10 kiểm được. | — | Không cần sửa. |

## Q1-4 Argo (AC-706, AC-709)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-4a | Khoá `argo-bang:ENV:repo:app`, chỉ `hard_refresh` bỏ | `sync_run` chỉ bỏ `argo-app` và `argo-bang:ENV` (`argo.py:259-260`). `argo_xoa` cuối việc cũng chỉ bỏ `argo-bang:ENV` (`argo_xoa.py:329-332`). Không chỗ nào bỏ `:repo` hay `:repo:app`. Trái E-0.10 «mọi đường ghi bỏ đúng đệm liên quan». `readRow` có `moi=1` nên tự nó không đọc bản cũ, nhưng bên đọc khác thì có thể. | NÊN SỬA | Sau AC-712, mọi điểm ghi gọi `runner.delete_buffer("argo-bang:"+env, starts=True)`. Một dòng đó phủ cả `:repo` và `:repo:app`, nên `hard_refresh :231-233` cũng gọn lại. |
| Q1-4b | `readRow(app, {sauGhi:true})`, so `turn` | `readRow(a)` có thật (`argo.js:724`), điều kiện job ở `:727`. `turn` là biến đếm của `load` (`argo.js:477-494`). `fillCommits(v)` nhận mảng (`:649`). Cả ba khớp. Lưu ý: `readRow` **không** được tăng `turn`, chỉ chụp rồi so, kẻo huỷ `load` đang chạy. | NHỎ | Ghi luật «chụp, không tăng» vào Việc. |
| Q1-4c | `GET /argo/bang?repo=&app=` | Route thật mang `env=` và `moi=1` (`argo.js:725`). `table(env, new, only)` kiểm `only in du_an.USED` (`argo.py:556`); `app` phải được kiểm như vậy trước khi vào argv. | NHỎ | Viết đủ `?env=&repo=&app=&moi=1`. Cầu kiểm `app` bằng `_member` rồi mới truyền `--ten`. |
| Q1-4d | `_member(app) == (repo, ENV)` | `_member` trả `(repo, ENV)` đã viết hoa, hoặc `None` (`argo.py:84-92`). So bằng tuple là đúng. | — | Không cần sửa. |
| Q1-4e | `anh.py:62` không truyền `--ten` | Lời gọi thật ở `nguon/argo/anh.py:59`. `app-bang` nhận repo theo vị trí (`argo_token.py:947`), nên `--ten` phải tách ra trước phần repo. | NHỎ | Sửa số dòng; con tách `--ten` trước khi đọc danh sách repo. |
| Q1-4f | `argo.forget_lists()` ở 4 điểm đăng nhập | Hàm này chưa có. Bốn điểm gọi nằm ở màn Argo (`login.py:78,99`) và màn Setup (`setup.py:62`, `midnight.py:469`), nên chạm Setup (`xet-v3/jig-svc-argo.md:67`). | NHỎ | Ghi là hàm mới; Setup cần một AC hay dòng trong §7. Có thể thay bằng `delete_buffer("argo-cum:", starts=True, every=True)` (xem Q1-1b). |

## Q1-5 Merge từ Waiting (AC-697)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-5a | `du_an.ten_tu_gitlab(…)` | Hàm này không có. Chỉ có `du_an.gitlab(repo)` (`du_an.py:507-508`), trả đường dạng `nhóm/…/repo`. | NÊN SỬA | Viết hàm tra ngược mới (chủ vo, vì `du_an.py` thuộc vo; không thì để trong `man/cho/cau/mr.py`): tách đường từ `m["url"]` (phần trước `/-/merge_requests/`, bỏ gốc GitLab), so với `du_an.gitlab(r)` cho mọi `r` trong `config.SERVICES`. `url` rỗng (`gl_cmd.py:43,95` lọc qua `under()`) hoặc không khớp thì dùng `m["repo"]`. Thêm falsifier của `xet-v3/jig-svc-cho.md:66`. |
| Q1-5b | `board.forget(pid, "gitlab")` | `board.forget(code, source)` nhận **mã Project**, không phải pid GitLab (`man/cho/cau/board.py:47-50`). Mã hiện tại gọi đúng `board.forget(du_an.code(), "gitlab")` (`mr.py:40,75`). Làm theo chữ thì đệm Waiting không bị bỏ, và falsifier F2 đỏ. | NÊN SỬA | `board.forget(du_an.code(), "gitlab")`. |
| Q1-5c | Thế hệ trong `board` | `_read_once` chụp state và ghi dưới `du_an.guard, board_lock` (`board.py:85-104`). `forget` chỉ giữ `board_lock`. So thế hệ trong cùng khối ghi là đủ. Lượt đến sau chờ khoá `flight` theo Project (`:79-82`), nên nó đọc lại sau khi lượt cũ bị bỏ ghi. | — | Không cần sửa. Nhớ bỏ ghi **theo từng nguồn**: phần Jenkins của cùng lượt vẫn ghi. |

## Q1-6, Q1-7, Q1-10

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-7 | Sửa `.shield/chu.toml`, `chu.py sinh/kiem` | Trí nhớ lead (Đang dở, 15-12) còn LỆCH AGENT loi/vo/setup và tệp mồ côi. Chạy `sinh` sẽ đổi luôn các tệp agent đang lệch. | NHỎ | Hỏi Authority cùng lúc ở Q1-7; chạy `chu.py kiem` trước và sau. |
| Q1-10 | «Keychain Compare chờ đo `security -i` (≥ 30 ms mỗi lần)» | Con số 30 ms chưa có nguồn đo trong thư mục PRD. | NHỎ | Ghi «ước, đo ở §8.1» hoặc bỏ số. |

## Q1-8 `ke-hoach-doc` (AC-690)

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-8a | Dựng `jenkins_of(cụm)` một lần trước pool, rồi gọi `J.cmd_trigger` trong luồng | `cmd_trigger` tự dựng client qua `jk_for` → `J.Jenkins(...)` (skill `jenkins.py:449-450, 586-588`). Khi chưa `pin`, `J.Jenkins` là lớp gốc của skill: mỗi luồng gọi `need()` và client không qua `Guarded`/`WrongCluster` (`jenkins_cfm.py:151-160`). Nếu `ke-hoach-doc` rẽ nhánh trước `pin(...)` ở `jenkins_cfm.py:1044` thì là vậy. Còn khi đã `pin`, lambda (`:267`) dựng mới mỗi lần gọi. Client dựng trước pool chưa được nối vào đường mà `cmd_trigger` dùng. | NÊN SỬA | Trước pool: `jk = jenkins_of(cụm)` rồi `J.Jenkins = lambda *a, **k: jk` (cùng mẫu với `pin`), `gl = J.GitLab()` rồi `J.GitLab = lambda: gl`. Thiếu token thì dừng ở luồng chính. Falsifier: đếm `need()`/`jenkins_creds` = 1 mỗi cụm. |
| Q1-8b | out/err riêng từng lệnh bằng `threading.local` cho `J.out` | `die()` và `guide_fill()` in **thẳng** ra `sys.stderr` (skill `:40-42, :215-224`), không qua `out`. `cmd_trigger` gọi `die` khi không thấy job (`:590-591`), `one_proj` cũng gọi `die`. D-130 cấm `redirect_stderr` chung. | NÊN SỬA | Gán lại cả `J.die` (ghi vào bộ đệm của luồng rồi `raise SystemExit`) và `J.guide_fill`. Hoặc thay `sys.stderr` bằng một proxy định tuyến theo `threading.local` trong lúc chạy pool. Bắt `SystemExit` trong luồng. |
| Q1-8c | `J.cmd_trigger(Namespace(yes=False))` | Không POST khi `yes=False` là đúng (`jenkins.py:602-604`). Nhưng `cmd_trigger` còn đọc `a.env`, `a.repo`, `a.params`, `a.prod` (`:587-596`, `jk_for :450`). Một `Namespace` chỉ có `yes` sẽ ném `AttributeError`. | NHỎ | `Namespace(env=…, repo=…, params=[…], prod=False, yes=False)`. Falsifier giữ «mọi POST hay GET `/build`, `/buildWithParameters` là đỏ». |
| Q1-8d | Cầu `runner.run([...], limit=L)` | `runner.run(*params_of, limit=…)` nhận đối số rời (`cau/runner.py:186`). Truyền list thì `params_of[0] in WRITES` ném `TypeError`. Tham số `limit` có thật và đi tới `child_run` (`:193-195`). | NHỎ | `runner.run("ke-hoach-doc", env, *specs, …, limit=720)`. Không đặt tên lệnh trùng `WRITES` (`:31`). Cân nhắc có cho vào `READS` không (`jenkins_cfm.py:985`), vì `READS` đổi cách in lỗi và có thể làm lệch golden log. |
| Q1-8e | Ngưỡng «gate ≤ 2·⌈n/6⌉ vòng» | Mỗi repo, gate của skill nối nhau: tìm project GitLab (`glproj`, khi spec không có `/`), commit hay tag, `findjobs` (mỗi product line một GET), `builds` (`jenkins.py:542-583, 357-388`). Như vậy một repo đã quá 2 GET nối nhau, trừ khi «vòng» đo theo cách khác. Cần chủ Jenkins xác nhận cách đếm trước khi dùng làm falsifier. | NHỎ | Hỏi jig-svc-jenkins định nghĩa «vòng» trên Jenkins giả, ghi vào AC-690. |
| Q1-8f | 720 s | Trang không có hạn phía client: `busyCall` chỉ huỷ khi bấm Cancel (`ui/jig.js:687, 1042`). Vì vậy `limit` của cầu quyết định một mình. | — | Không cần sửa. |

## Q1-9 AC-501

| Q | đề xuất | vấn đề (tệp:dòng) | mức | sửa thế nào |
|---|---|---|---|---|
| Q1-9a | `PYTHONPYCACHEPREFIX=~/Library/Caches/<app>/pyc` | Swift đặt biến môi trường nguyên văn (`app/main.swift:1559-1562`), và Python **không** khai triển `~`. Python ghép đường tương đối vào thư mục hiện hành: cầu chạy từ `/` (không ghi được, mất lợi ích), còn tiến trình con chạy với `cwd=config.ROOT`, tức bên trong bundle (`runner.py:193`), nên sẽ tạo `…/Resources/~/Library/…` **trong bundle** và làm hỏng chữ ký app. Định nghĩa đã duyệt ngày 12-10 ghi rõ `NSHomeDirectory() + "/Library/Caches/Jig/pyc"` và có falsifier «prefix có `~`» (`prd-jig-tang-toc-2026-12-10/prd.md:38-40`). | **CHẶN** | Dùng đường tuyệt đối: `NSHomeDirectory() + "/Library/Caches/Jig/pyc"` (bản fork dùng tên riêng). Biến truyền xuống tiến trình con qua `owner.child_env` (`os.environ`), không cần sửa Python. |
| Q1-9b | «Sparkle không lệch vì `.pyc` cũ» | `.pyc` được kiểm bằng mtime và cỡ của tệp nguồn. Bundle mới ở cùng đường, nên một tệp đổi mà trùng mtime và cỡ sẽ dùng `.pyc` cũ. Khả năng thấp, vì `rsync -a` giữ mtime của bản checkout (`build-app.sh:50`). | NHỎ | Thêm số bản vào prefix (`…/pyc/<JIG_SO>`) và dọn thư mục của bản cũ, hoặc chấp nhận và ghi lại. |

## Tóm tắt

Số mục: **CHẶN 3** (Q1-2a, Q1-2d khi Authority nghiêng về (a)/(b), Q1-9a) · **NÊN SỬA 12** (Q1-1a, 1b, 1c, 1d; Q1-2b; Q1-3a, 3b; Q1-4a; Q1-5a, 5b; Q1-8a, 8b) · **NHỎ 17**. Mục «—» là đã đối chiếu và đúng.

Không thấy đề xuất nào trái FR-100 hay C-PROD-1: đệm Keychain không giữ value, `_con` chỉ có trong tiến trình con, đường PROD không đổi. Lõi AC-712 không có nguy cơ deadlock nếu giữ thứ tự `du_an.guard` rồi `_flights_lock`.

Các mục CHẶN, bằng lời thường cho Authority:
1. **Khoá xuất (Q1-2, AC-715):** theo đề xuất, khi Secrets đang xuất nền mà anh bật chia sẻ ở Setup, Setup sẽ báo «đã lưu» ngay, kể cả khi lần ghi tệp sau đó hỏng. Hôm nay Setup báo lỗi trong ca này. Sửa: Setup chờ lượt xuất đang chạy xong rồi báo đúng kết quả. Cỡ vẫn S.
2. **Báo lỗi xuất (Q1-2 (a)/(b)):** đề xuất nói (a)/(b) làm được bằng cách ghi nhật ký cầu, nhưng nhật ký cầu không hiện ở trang Activity hay thành toast. Nếu anh chọn (b) thì phải thêm một loại dòng Activity mới và một ngoại lệ cho luật luồng. Nếu chọn (a) thì còn phải có đường báo tới trang (việc của chủ Khung app). Nếu anh chọn (c) như lead đề xuất thì không ảnh hưởng.
3. **Cache bytecode (Q1-9, AC-501):** đề xuất ghi đường có dấu `~`. macOS không hiểu `~` ở chỗ này, nên Python có thể ghi tệp cache vào trong gói app và làm hỏng chữ ký, khiến app không mở được hoặc không cập nhật được. Sửa bằng đường đầy đủ như bản đã duyệt ngày 12-10. Đây là sửa một dòng.

Tệp tham chiếu: `ky-thuat-q1.md`, `prd.md` §1, §2, §4.0, §4.7, §5.2, §5.8; `xet-v3/jig-svc-loi.md` (C-1, NS-1, NS-2), `xet-v3/jig-svc-setup.md:64`, `xet-v3/jig-svc-cho.md:65-66`, `xet-v3/jig-svc-argo.md:57-68`, `xet-v3/jig-svc-jenkins.md:36-38`.
