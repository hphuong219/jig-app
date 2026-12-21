# Review mã 2.4.4 — phần Argo (jig-svc-argo, 2026-12-21)

Phạm vi: `git diff origin/main...release/2.4.4` của `argo_token.py`, `man/argo/cau/{__init__,argo,argo_xoa}.py`, `man/argo/trang/argo.js`, `nguon/argo/login.py`.
Các AC có trong diff: 513, 514, 706, 707, 708, 710, 718, 719 (phía Argo), cùng một dòng AC-720 ở Setup (`man/setup/cau/setup.py:63`).
Cách làm: chỉ đọc mã. Không chạy test, không sửa mã.

## Kết luận
- **Không có phát hiện nào chặn phát hành 2.4.4.**
- Một lỗi vừa (P1): đệm can-i không có thế hệ. Đây đúng là điều Setup đã nêu ở AC-720.
- Một lỗi nhẹ (P2): đệm Why? 10 s mang câu can-i của token cũ sang token mới.
- P1 và P2 không mở thêm quyền, vì Argo vẫn chặn DELETE và Sync theo RBAC (403). Hậu quả là Jig chặn nhầm người có quyền trong 60 s, có ca tới 300 s, hoặc bỏ qua bước hỏi can-i của chính Jig.

## P1 — can-i đang bay lúc đổi token ghi câu cũ vào đệm mới (vừa, không chặn)
**Chỗ:**
- `man/argo/cau/argo.py:443-456`: `can_i_put` không so thế hệ.
- `_cani()` ở `:426-430` tạo dict mới ngay khi khoá vừa bị bỏ.
- Các chỗ gọi `can_i_put` sau một tiến trình con:
  - `argo.py:268-269`: `sync_run` nhận 403 thì ghi `hoc=True`;
  - `argo.py:486-496`: `quyen` qua `single_flight`;
  - `argo_xoa.py:88,91`: `open_plan`;
  - `argo_xoa.py:178,181`: `run`;
  - `argo_xoa.py:262,271`: `work.delete`.

**Kịch bản hỏng:**
1. Người A bấm Delete a pod trên SIT. Cầu đang chạy con `xoa-ke-hoach` bằng token A (1–3 s).
2. Trong lúc đó, người B dán token ở Setup. `setup.py:63` bỏ khoá `argo-cani` (AC-720). Đăng nhập Argo cũng vậy, ở `login.py:79,101`.
3. Con của A trả `co_xoa: false`. `argo_xoa.py:88` gọi `can_i_put(..., False)`. `_cani()` tạo dict mới, và câu của token A nằm trong đó.
4. Khoá nonprod có danh tính `""`, nên B bị từ chối «quyen» suốt 60 s (`WRITE_CANI`) dù token B có quyền.

**Biến thể:**
- *Sync 403 có `hoc=True`:* nút Sync và `sync_plan` (`argo.py:199`) bị chặn 300 s. Refresh không gỡ được, vì `can_i_forget(keep_hoc=True)` giữ mục này lại.
- *Con trả `co_xoa: true`:* lần sau đi `--biet` và bỏ qua can-i. Argo vẫn trả 403 khi DELETE, nên không xoá được gì. Mục học False chỉ được ghi đúng ở đường `work.delete` (`argo_xoa.py:262`).
- *PROD:* `argo_xoa` tính `ai` bằng `_who(env)` lúc ghi, không phải lúc bắt đầu. Nếu đăng nhập Argo PROD bằng người khác giữa chừng, câu của người cũ được ghi dưới danh tính người mới. `_keep_argo_prod` đã gọi `memory.clear()`, nên lỗi này chung gốc với P1.
- *`quyen()` (PROD):* khoá `single_flight` `argo-quyen:E:ai` không bị bỏ khi đăng nhập. Một request đến sau khi đăng nhập vẫn gộp vào lượt đang bay của token cũ, rồi ghi kết quả đó vào đệm mới.

**AC đề xuất (S, chỉ `man/argo/cau/argo.py` và `argo_xoa.py`, không chạm lõi, không thêm biến module):**
- `can_i_put(..., dem=None)` nhận dict đệm mà người gọi đã chụp bằng `_cani()` **trước** khi chạy con. Nó chỉ ghi khi `runner.memory.get(counter_lock("argo-cani"))` vẫn trỏ đúng dict đó (so `is`).
  - `delete_buffer`, `clear` và đổi Project đều thay dict, nên lượt cũ tự bỏ.
- Các chỗ gọi chụp `dem = argo._cani()`, và chụp cả `ai` (PROD), trước tiến trình con:
  - `open_plan`: trước `why`/`xoa-ke-hoach`;
  - `run`: trước `xoa-kiem`;
  - `work.delete`: trước `xoa`;
  - `sync_run`: trước `child("sync")`;
  - `quyen`: trước `single_flight`.
- `quyen` thêm `id(dem)` vào khoá `single_flight`, để request sau khi đăng nhập không gộp vào lượt cũ.

**Falsifier:**
- Giả `argo.child` chậm 0,5 s, trả `co_xoa: false`. Giữa lúc đó gọi `runner.delete_buffer("argo-cani", every=True)`. Sau đó `can_i_get(env, app, "delete")` phải là `None`; mã hiện tại trả `False`.
- Ca tương tự cho `sync_run` trả `quyen`: `can_i_get(..., "sync", 300)` phải là `None`.
- Ca PROD: `_who` đổi giữa lúc chạy con, thì không có mục nào dưới danh tính mới.
- Đột biến bỏ phép so `is` thì các ca trên phải đỏ.

## P2 — đệm Why? 10 s đưa can-i của token cũ vào đệm mới (nhẹ, không chặn)
**Chỗ:**
- `argo_xoa.py:77-80`: Reload và Delete Secret đọc `argo.why(app)` từ đệm, bản 2.4.4 bỏ `new=True` (AC-514). Khi `_known` là `None`, mã nạp `w["quyen_xoa"]` vào `argo-cani`.
- Đăng nhập và dán token (`login.py:78-79,100-101`; `setup.py:62-63`) không bỏ `argo-why:*`.

**Kịch bản hỏng:** người A mở Why? (đệm `quyen_xoa: false`), rồi người B đăng nhập Argo. Trong 10 s B bấm Reload secrets. `open_plan` ghi False từ Why? của A và từ chối «quyen» suốt 60 s. Drawer Why? cũng hiện câu «cannot delete» cũ tới 10 s.

**AC đề xuất (S):**
- `login.py:78,100` thêm `runner.delete_buffer("argo-why", every=True, starts=True)`. Mẫu này phủ cả `argo-why-ngoai`.
- `setup_argo` cần thêm đúng dòng đó, ở `man/setup/cau/setup.py:63`. **Phần này chạm chủ `jig-svc-setup`.**
- Cách khác, không chạm Setup: làm P1 trước, để `open_plan` chỉ nạp `w.quyen_xoa` khi `w` lấy từ lượt đọc mới (`why(app, True)`). Đổi lại, cách này mất phần tiết kiệm của AC-514 cho Reload.

**Falsifier:** đệm `argo-why:app` có `quyen_xoa: false`, gọi `setup_argo(token B)` hay `argo_app_report({"trang": "xong"})`, rồi `open_plan(app, "nap")`. Kết quả không được là `quyen`; con phải hỏi can-i và không có cờ `--biet`.

## Đã soát, không thấy lỗi
**AC-718, `argo_token.status` → `keychain.info`:**
- Thứ tự giữ như `read_token`: PROD đọc biến trước rồi tới Keychain; nonprod lùi về tệp khi `info.co` là False.
- `_exp` chặt hơn bản cũ: `exp` dạng chuỗi trước đây ném `TypeError` ra cầu, nay trả `co False`.
- Đăng nhập nonprod đi qua `migrate_argo_file`, hàm này gọi `keychain.forget` (`cai_dat.py:163`). App Mac gửi token qua `/cai-dat/argo`, nơi `put` cũng gọi `forget`. PROD dùng `put` ở cầu.
- Lệch tối đa 20 s chỉ còn ở các ca B-9 đã được chấp nhận (Q1-3).

**AC-719, `_held`:**
- Mỗi con đọc token đúng một lần, trước mọi pool. Mọi pool (`why_view`, `app_table`, `quyen`, cây `app_list`) đều mở sau `sync_client` hay `_held`.
- Skill đọc biến trước `devops.env` (`bo-skill/argo/scripts/argo.py:183`).
- `run()` không còn gọi `scope` lần hai.
- Ngưỡng dưới 1 phút tính là hết hạn, như bản cũ.

**AC-708, `_Loi` stderr theo luồng:**
- Buffer riêng của mỗi luồng được dọn ở `finally`.
- Pool lồng trong luồng (pod, Secret) ghi vào buffer chung và tự nuốt lỗi.
- `SystemExit` đi qua `Future` (BaseException), rồi ra `except` ngoài như bản tuần tự.

**AC-710:**
- Mỗi luồng tự dựng `own`. Tiến trình cha ở nhánh nhiều cụm không giữ token, vì cầu đã lọc biến token.
- `map` giữ thứ tự nhóm.

**AC-706, cầu:**
- `ten` chỉ vào argv khi `_member(app) == (only, E)`.
- `--ten` được tách trước danh sách repo theo vị trí.
- `drop_tables` dùng hai lời gọi, nên không khớp nhầm env trùng đầu chữ.

**AC-706, trang:**
- `readRow` chỉ chụp `turn`, không tăng.
- `FRESH` chỉ áp khi `f.t >= my`, nghĩa là `load` bắt đầu trước khi đọc dòng.
- Một `load` mới hơn thì bỏ kết quả đọc dòng.
- Đọc hỏng hay app mất thì đọc cả bảng.

**AC-707:**
- Tọa độ ES lấy từ đệm bảng của cầu, đã kiểm bằng `ES_PART`, không tin trang.
- `argo-aws:` bị bỏ ở `sync_run`, `hard_refresh` và `argo_xoa`.

**AC-513:**
- Lô Restart/Reload đọc bảng một lần, ở `argo.js:1081`.
- Lô Sync vẫn một lần (`:1061`), không đọc trùng.

**AC-514:**
- `--biet` chỉ do cầu thêm vào argv, và tên K8s không thể mở đầu bằng `-`.
- Argo RBAC vẫn là cổng cuối: 403 thì học False (`argo_xoa.py:262`).
- `run()` từ chối sớm thì vẫn bỏ `running` nhờ `finally`.

**Rò rỉ token:**
- Không đường mới nào in token, hay đưa stderr của con vào câu trả về trang.
- Câu Why?, AWS và bảng vẫn qua `clean` ở cầu.
- Các lỗi của `read_group` (AC-710) đều thành `{"loi": "argo"}`.

## Chỉ nghi, chưa đủ để thành AC
- `hard_refresh` và `sync_run` không bỏ `argo-why:<app>`. Bản cũ cũng vậy, không phải hồi quy 2.4.4.
- Sau Reload secrets, `AWS` Map phía trang giữ khoá cũ cho tới lần `load` kế (`argo.js:384`, `if (a.aws) return`). Trên cầu thì `argo-aws` đã bị bỏ. Cũng có từ trước, nhẹ.
