# XÉT tech-debt — jig-svc-cho (Waiting on me)

Ngày 2026-12-22, nhánh `release/2.4.4`. Chỉ đọc mã, không chạy app hay test. Số dòng theo cây làm việc hiện tại.

## 1. C-P1: MR vừa merge hay đóng hiện lại ở Waiting tới 45 s
**Nguyên nhân** (khớp review phát hiện 1, đã đối chiếu lại):
- `man/cho/trang/cho.js:480-494` `glSend` lọc `DATA.mr` **một lần** (`:491`), không có tập «đã xong» cho MR như `DONE` của build (`:76`, `:439`).
- `apply(k)` (`cho.js:101-117`) thay nguyên `DATA` bằng lượt đọc mới; `:111` chỉ giữ `prev.mr` khi GitLab lỗi. Không lọc MR đã xong.
- Lượt `/cho/doc` bắt đầu trước `board.forget` (cầu cố ý trả `have` cũ, E-W4 chỉ chặn ghi đệm) về sau `glSend` → MR hiện lại tới lượt kế. Ba chỗ đọc đều gọi `apply`: poller `refreshJk` (`:250-252`, 45 s), đọc nền `?nen=1` (`:306-312`), Refresh/`show()`.
- Poller không dừng khi gửi MR: `paused: () => C.sending.size > 0` (`:302`) nhưng `glMerge`/`glClose` không thêm gì vào `C.sending`.
- Hậu quả chỉ hiển thị (và số trên rail/Dock qua `glNeed`, `:98`); bấm Merge lại thì cầu báo «no longer open».

**AC đề xuất (AC-C1):** MR merge hoặc đóng thành công từ Waiting không hiện lại ở danh sách, số tab GitLab, rail và Dock cho tới khi một lượt đọc không còn MR đó.
- Cách làm: tập `GL_DONE` theo `mrKey`; `glSend` thêm khoá **trước** `leave`; `apply` lọc `k.mr` theo `GL_DONE` (cả nhánh `gErr` `:111`); xoá khoá khi một lượt đọc không lỗi GitLab không còn MR đó (như `DONE` ở `:115`). Thêm khoá đang gửi vào `C.sending` để poller tạm dừng trong lúc gửi.
- **Falsifier** (cjs, giả cầu, trong `man/cho/tests/cho_midnight.test.cjs` — QC viết): `/cho/doc` trả chậm danh sách có `!3`, trả về **sau** khi `/cho/mr/gop` trả `{ok:true}` → hàng `!3` xuất hiện lại hoặc số rail tăng lại = đỏ. Phụ: lượt đọc kế không còn `!3` rồi lượt sau lại có `!3` (MR đóng được mở lại trên web) → phải hiện lại (không giấu vĩnh viễn).
- Ca biên giữ: GitLab lỗi (`gErr`) không xoá `GL_DONE`; Merge lỗi (bad) không vào tập; đổi Workspace/Project vẫn đúng vì khoá theo `repo !iid`.
- **Cỡ S.** Chỉ `man/cho/trang/cho.js`. Không chạm lõi, chủ khác hay stack.

## 2. Approve MR từ Waiting thiếu `gl.drop_pages()`
**Kết luận: không còn lỗ. Lead xoá mục này khỏi `docs/prds/tech-debt.md`.**
- Waiting không còn Approve MR từ 2.4.2: `man/cho/cau/__init__.py:26-39` không có `/cho/mr/duyet`, `mr.py` không có `approve` (đã có kiểm `CR-bo-approve`, `man/cho/tests/cho_duyet.py:524-525`).
- Hai lần ghi MR còn lại đều bỏ đệm Git: Close `mr.py:38`, Merge `mr.py:87` (mọi rc, trước mọi `return`), kèm `board.forget` (`:40`, `:88`).
- Approve **build** (`approve.py`) không đổi MR nên không cần `drop_pages` (đúng như review).
- Sót nhỏ của tôi: `man/cho/README.md:13,31` còn ghi `/cho/mr/duyet` và «Approve MR không mã». Sửa chữ, gộp vào AC-C3 hay AC-C2 (cỡ S, không cần QC).

## 3. Route chết sau Midnight
**Người gọi trong mã chạy thật** (grep `*.js *.py *.html *.swift *.sh`, trừ tests/docs/.shield):
| Route | Người gọi thật | Kết luận |
|---|---|---|
| `GET /thay-doi` (+`/cho/thay-doi`) | không có | chết |
| `GET /cho-duyet` (+`/cho/cho-duyet`) | không có | chết |
| `POST /duyet` (+`/cho/duyet`) | không có | chết |
| `POST /duyet/tu-choi` (+alias) | không có | chết |
| `POST /duyet/nhieu` **không** `hanh_dong` (`approved_many`) | không có | nhánh chết |
| `POST /duyet/nhieu` kèm `hanh_dong` (qua `/cho/duyet/nhieu`, `cho.js:431`) | Waiting | **GIỮ** |
| `GET /cho-toi` | `shell.html:868` (số theo workspace ở menu) | **GIỮ** |

**Q-F còn cần không:** Q-F (`approve.py:55-56`, `OLD_ROUTE_PROD`) chỉ tồn tại để chặn các route trên. Gỡ route thì Q-F hết đối tượng; Authority cần chốt thu hồi Q-F. Thêm lý do nên gỡ: chặn đang so `env == 'PROD'`, còn Waiting coi «PROD» là `cum == 'prod'` (gồm PREPROD uses=prod, AC-376). Nếu `jk.pending()` (`nguon/jenkins/client.py:444`) trả được build PREPROD cụm prod thì `/duyet` duyệt nó mà không gõ env — **nghi, chưa xác minh** (tùy `cho-duyet` của jenkins_cfm đọc cụm nào).

**AC đề xuất (AC-C2):** Cầu không còn `GET /thay-doi`, `GET /cho-duyet`, `POST /duyet`, `POST /duyet/tu-choi` và bí danh `/cho/*` của chúng; `POST /duyet/nhieu` (và `/cho/duyet/nhieu`) thiếu `hanh_dong` trả lỗi, không gọi Jenkins. `/cho-toi`, `/cho/doc`, `/cho/duyet/nhieu` kèm `hanh_dong`, `/cho/mr/*` như cũ.
- **Falsifier:** POST `/duyet` hoặc `/cho/duyet` với mã đúng và build UAT hợp lệ mà cầu chạy `answer` (Jenkins giả nhận POST input) = đỏ; GET `/thay-doi` trả 200 có `commit` = đỏ; Waiting Approve theo lô qua `/cho/duyet/nhieu` không còn POST tới Jenkins = đỏ (hồi quy); menu workspace của shell mất số = đỏ.
- Phần của tôi: `man/cho/cau/__init__.py:19-23,34-38,41,43,45`; `man/cho/cau/approve.py:16-36` (`changes`), `:40`, `:48-69` (`answer_build`), `:71-74`, `:76-124` (`approved`, `rejected`, `approved_many`), docstring `:1-3`; `README.md`.
- **Chạm chủ khác (vì vậy KHÔNG phải làn nhanh):**
  - Lõi `jig-svc-loi`: `cau/confirm.py:23` bỏ `/duyet`, `/duyet/tu-choi` khỏi `CODE` (giữ `/duyet/nhieu`). `.shield/pack/1/do/trinh-duyet/_B_cai.cjs:60,133,186-203` — bằng chứng e2e trình duyệt dùng `/duyet` và `/cho-duyet`; phải viết lại sang `/cho/doc` + `/cho/duyet/nhieu` kèm `hanh_dong`, không thì mất bằng chứng.
  - QC `jig-svc-qc`: test đang khẳng định route cũ — `tests/thay_doi.py:114`, `tests/tu_choi.py:49,…`, `tests/ma_nho.py:140-303` (dùng `/duyet` để thử mã nhớ → đổi sang `/duyet/nhieu` kèm `hanh_dong`), `tests/xac_nhan.py:44,81`, `tests/cai_dat.py:457-465`, `tests/gop_jenkins.test.cjs:92-95,209,238,319-349` (giả `/duyet`, `/cho-duyet` cho trang Jenkins 1.22 — `man/jenkins/trang/jenkins.js` không còn gọi các route này, nên các ca này có thể đã chết sẵn), `tests/wk_cho_gia.js:17`, `tests/duong_ghi.test.cjs:220`, `man/setup/tests/confirm_muc.py:82`, `man/cho/tests/cho_duyet.py:361,401-403`.
  - Jenkins `jig-svc-jenkins`: lệnh `thay-doi` của `jenkins_cfm.py` (chỉ `approve.changes` gọi) thành mồ côi; `jk.pending`/lệnh `cho-duyet` còn dùng trong `approve.py:19,83,101,115` — sau gỡ thì kiểm xem còn ai gọi.
- **Cỡ M** (một màn nhưng 4 chủ, có bằng chứng e2e lõi). Đi đường PRD → Plan. Không cần thêm stack.

## 4. Mức nhẹ P2..P7 (review `prd-jig-giam-goi-2026-12-17/review/jig-svc-cho.md`)
| Mục | Chủ | Đáng làm? | Ghi chú |
|---|---|---|---|
| P2 Git không đọc lại khi ngăn kéo còn mở (`man/git/trang/git.js:194`) | git | **Có**, S | Làm đỏ bước 1 e2e «Waiting 4 bước Merge» đang nợ. Falsifier ở review. Giao jig-svc-git. |
| P3 `_service` sai tên khi `GITLAB_URL` khác scheme/host (`mr.py:52`, `gl_cmd.py:44-46,96`) | cho + git | Để sau | Chỉ nhãn Activity; cần git trả thêm đường project. Làm khi có báo thật. |
| P4 Merge/Close ở màn Git không gọi `board.forget(…,"gitlab")` → Waiting cũ tới 300 s (`waiting.py:19`) | git (hoặc lõi móc chung) | **Có**, S | Lỗi nhìn thấy dài hơn C-P1 nhiều. Đơn giản nhất: `man/git/cau` gọi `man.cho.cau.board.forget(du_an.code(),"gitlab")` sau ghi MR — đây là hợp đồng mới với tôi (board.forget là API công khai, tôi giữ ổn định). Falsifier ở review. |
| P5 Close ở Waiting dùng `gl.mr_row` đầy đủ (3 GET) thay `gl.mr_close_row` (1 GET); `runner.delete_buffer("mr")` thừa (`mr.py:29,39`) | cho | **Có**, S | Hợp đích «giảm gọi». AC-C3: Close đọc lại bằng `mr_close_row`; giữ kiểm `trang_thai=='opened'` và lỗi đọc. Falsifier: Close gọi `mr-mot` không `--dong`, hay có GET `/approvals`/`/discussions`. Cần xác nhận `mr_close_row` trả đủ `repo, sha, url, nguon, trang_thai` dùng ở `mr.py:33-37` (nguon/gitlab của git — chỉ đọc). Gộp sửa README (mục 2). |
| P6 Docstring cũ `nguon/gitlab/client.py:3` | git | Có, XS | Sửa kèm bất kỳ việc git nào (P2/P4). |
| P7 Approvals 403/404 chặn Merge (`gl_cmd.py:101-105`) | git | Chưa | «Nghi», có thể giống trước; cần Authority/báo thật mới nới. |

## Thứ tự đề nghị
1. AC-C1 (S, chỉ cho) — làn nhanh được.
2. AC-C3 = P5 + README (S, chỉ cho) — làn nhanh được.
3. P2, P4, P6 giao jig-svc-git (S mỗi cái).
4. AC-C2 gỡ route cũ — đường đầy đủ (M, lõi + QC + jenkins), kèm Authority thu hồi Q-F.
