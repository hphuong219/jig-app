# Mock server: chạy và bấm thử toàn bộ giao diện Jig trên Linux

Không cần Mac, mạng, token. Trang, CSS, JS là bản thật của repo; chỉ dữ liệu là giả.

```bash
python3 tests/mock/cau_gia.py                 # http://127.0.0.1:8399, mã xác nhận: 1234
python3 tests/mock/cau_gia.py --port 8405     # mỗi người, mỗi agent một cổng: trạng thái không lẫn nhau
```

- Sửa `ui/`, `man/`, `cau/`, `shell.html` thì server tự nạp lại trong khoảng 2 giây; tải lại trang là thấy. Lúc nạp trình duyệt chỉ chờ, không bị từ chối.
- Ctrl+C để tắt; thư mục tạm `/tmp/jig-mock-*` tự xoá. Quên tắt thì tự tắt sau 120 phút không ai dùng (`--nghi <phút>`, 0 là không tự tắt).
- `--khong-theo-doi`: không tự nạp lại. `--chua`: in các đường chưa mô phỏng rồi thoát.

## Chụp ảnh

```bash
node tests/mock/chup.cjs --url http://127.0.0.1:8399 --theme lunar --ra /tmp/anh                    # cả 8 màn, khoảng 5 giây
node tests/mock/chup.cjs --theme lunar --man jenkins,git --calm --w 1440 --h 900 --ra /tmp/anh
node tests/mock/chup.cjs --theme lunar --man argo --bam 'argo=.ag-item:has(.h-Degraded) .ag-exp' --ten mo --ra /tmp/anh
node tests/mock/chup.cjs --theme lunar --gd '{"tet":{"hoa":false}}' --ra /tmp/anh
```

Tên tệp: `<màn>-<theme>[-calm][-<ten>].png`. Script in lỗi console, lỗi mạng và câu `{"loi": …}` của từng màn; thoát 1 khi có màn không vẽ được dữ liệu.
Màn: `cho jenkins git argo secret ssh api setup`. Dùng playwright-core có sẵn trong `~/.npm-global`; đổi bằng `PLAYWRIGHT_CORE`, `CHROMIUM`.

## Có gì

| Màn | Dữ liệu | Bấm được |
|---|---|---|
| Waiting | 11 MR, build chờ ở UAT, PREPROD, PROD; 6 việc ở workspace CFM | Approve, Reject, Merge, Close, log |
| Jenkins | SIT 9 build như mẫu (chạy, hỏng Sonar, đủ kiểu cột Argo), Compare, History | Trigger, Replay, Retrigger Helm, Rebuild, Why failed?, log |
| GitLab | 15 MR mở, 20 merged, 8 closed, Tags | Merge (một, nhiều), Close, ngăn kéo, tạo tag |
| Argo CD | 18 app: Healthy, Progressing, Degraded, OutOfSync, Missing, Suspended, Unknown | Sync, Restart, Reload secrets, Delete pod, Why?, Pod logs Live, links |
| Secrets | profile đã đăng nhập (`eduai-preprod` thì chưa, để thử Sign in), tệp đã fetch | Keys, Fetch, Compare envs, Config matrix, Push, Files, Fill, Save |
| SSH | 20 host, một Phiên mở sẵn hai terminal | Explorer, sửa và lưu tệp, upload, tìm, tab, cổng, Add host; terminal là shell đồ chơi (`help`) |
| API | collection EduAI workshop, 8 request | Gửi thật tới `/gia-api/` của chính server; UAT «Active sessions» trả 401 |
| Setup | đủ 7 tab, All connected | Save, Test, thay và quên token, Check everything, workspace |

Build vừa trigger hay vừa duyệt chạy theo đồng hồ (khoảng 40 giây). Trang Jenkins đọc lại mỗi 45 giây như app thật; bấm Refresh để thấy sớm hơn.

## Không có gì

- Find repos và thêm Project mới, cài AWS tools, thêm profile AWS, Ask Claude và Download log ở Argo, Copy từ terminal, Show in Finder: trả `Mock server: this action is not simulated`.
- Phần chỉ app Mac có: cửa sổ riêng, thông báo, Touch ID, tự cập nhật.
- Không lưu gì sau khi tắt server. Tự nạp lại vì sửa giao diện thì giữ nguyên trạng thái (build, MR, app, Phiên SSH, Setup); sửa mã trong `tests/mock/` thì về dữ liệu ban đầu.
- Chữ hiện bằng font của Linux, không phải SF: đừng so font từng pixel với Mac.

## An toàn

Server chỉ nghe `127.0.0.1`, đặt HOME sang thư mục tạm trước khi nạp mã cầu, bỏ hết biến môi trường của người chạy, chặn tiến trình con và mọi kết nối trừ tới chính nó.
Terminal và Explorer không chạm shell hay tệp của máy, vì mọi account trên máy dùng chung đều nối được vào cổng loopback.

## Tệp

`cau_gia.py` khởi động, chặn, tự nạp lại, bảng đường thật được giữ (`GIU`) · `mam.py` tệp trạng thái ban đầu · `cong_cu_gia.py` Waiting, Jenkins, GitLab, Argo · `secret_gia.py` · `setup_gia.py` · `ssh_gia.py` · `api_gia.py` · `chup.cjs`.
Thêm đường mới vào cầu thì mặc định là «not simulated»: thêm vào `DUONG` của tệp tương ứng, hay vào `GIU` nếu hàm thật chỉ đọc tệp.
