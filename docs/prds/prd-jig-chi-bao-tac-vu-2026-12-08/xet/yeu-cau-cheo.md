# Yêu cầu chéo từ 8 chủ màn gửi Khung (vo) và Lõi (loi) — lead gom 2026-12-10

Nguồn: xet/jig-svc-{cho,jenkins,git,argo,secret,api,setup,ssh}.md. Mỗi mục ghi chủ nêu.

## Gửi vo
- V1 (cho, api, jenkins): `jigTaskHuy` đang abort fetch trước rồi mới gọi `/tac-vu/huy`, nên lô chạy ở cầu mất kết quả `{kq, xong, tong}`. Đề nghị: gọi huỷ ở cầu trước, đợi POST trả; quá ~3 s mới abort. Mặc định hay cờ `choKetQua`?
- V2 (cho, jenkins, argo, git): `t.fetch`/`t.post`/`t.get` phải giữ header `X-Jig-Project` của màn và nhận `du_an` (Git gọi qua `guiDa`/`layDa` ở `ui/chung.js:251`, fetch thô không mang `X-Jig-Task`). Abort thì trả `{huy:true}`, không ném lỗi thành «mang».
- V3 (cho, git, jenkins, secret): `cau/activity.py:59-60` `write_res` phải ghi rc 131 thành `khong_ro`, không thành `loi`; thêm trạng thái `huy` (argo đề xuất tạm `dung` + «cancelled»). Cancel tới muộn mà cầu đã xong thật thì không toast «Cancelled».
- V4 (setup): `connections._check` gặp kết quả bị huỷ thì đang báo «Token is missing or was rejected» và đánh đỏ. `project.rescan`, `sm_done` phải hỏi `cancelled()` trước khi ghi.
- V5 (ssh, setup) về Q-V2: chỉ cộng tác vụ của khung trong `khungDs()` (shell.html:460-463) — SSH không nạp lại khi đổi Project. Setup xin cờ `{chan:false}` cho tác vụ không gắn Project (chờ trình duyệt đăng nhập SSO).
- V6 (ssh): rail có báo warn khi quá `han`+15 s không? SSH không có dải.
- V7 (jenkins): định dạng `id` lệch — vo `[a-z-]+-…`, loi `^[a-z0-9]{8,40}$` trả 400.
- V8 (api): FR-265 thêm «hộp xác nhận (mã, Touch ID) không tính vào tác vụ».
- V9 (cả 8): test DOM của màn không có rail; falsifier «rail có nhãn» đổi thành `jigTasks()` có nhãn và header `X-Jig-Task`. vo cần cấp `jigTasks()` cho test màn?

## Gửi loi
- L1 (jenkins, setup, secret): API công khai để luồng nền rời tác vụ (`runner.task("")`), để Cancel muộn không giết autoapprove, đệm dùng chung (`prod_access`, `_versions_bg`), việc nền thừa hưởng qua `owner.spawn` (dò profile, Compare tự chạy).
- L2 (setup): `ThreadPoolExecutor` không mang ContextVar (thử trên Python 3.14: rỗng) — `check_all` (midnight.py:266) sẽ không bị huỷ. Cần helper submit có mang context.
- L3 (git, secret): `child_run` nhận `env=`, và khi bị huỷ có trả phần stdout đã đọc không (Push Secrets cần đếm `[OK]`; secret đề xuất `PYTHONUNBUFFERED=1`).
- L4 (api): hợp đồng §5.1 và falsifier AC-475 thêm ca huỷ urllib: EOF, thân cụt trả như thành công, `IncompleteRead`, `URLError`; sau mỗi lời gọi phải hỏi `cancelled()`. API cần `runner.open_url`.
- L5 (argo): `argo_sso.fetch_json` gọi urllib trong cầu, chưa có trong danh sách của loi.
- L6 (secret): `kill_group` dùng được từ màn không.
- L7 (jenkins): kiểu id (xem V7) — chốt một định dạng.
- L8 (cho, git, secret, setup, jenkins): danh sách `subprocess.run` cần đổi sang `child_run`: `nguon/jenkins/waiting_src.py:25`, `nguon/jenkins/wf.py:41`, `nguon/gitlab/client.py:50`, `nguon/aws/client.py:29`, `sso.sts` của PR #17. SSH không đổi.
