# Tech-debt Jig

Lead giữ. Cập nhật 24/12/2026: xoá việc đã xong, xếp lại theo bản đã hẹn. Trước khi đưa Authority một mục, tra mã AC và CHANGELOG xem đã ra chưa.
Repo này công khai: lỗi chưa vá có thể làm sai dữ liệu hay lộ thông tin **không ghi chi tiết ở đây**, chỉ ghi số trong sổ riêng của lead, ngoài repo.

## Hẹn 2.4.8
| Mục | Chủ | Cỡ |
|---|---|---|
| Sổ riêng: số 1, 3, 26, 27 và phần Setup của số 6 | cho, ssh, git, argo, setup | S mỗi mục |
| Compare: dán key lạ thì hỏi thay vì bỏ qua; nhận nốt các key còn sót (AC-770, AC-771). Không làm phần đoán env theo tên | secret | chờ XÉT |
| Test chập chờn `tests/ssh_giu.py`, `tests/argo_log.py`, `replay_song_song.py` (AC-692), `ssh_tac_vu` (AC-484); `tests/ranh_gioi_loi.py` đỏ sẵn 23/24 vì bản chép bỏ `docs/`. Không kịp thì 2.4.9 | qc | XS mỗi mục |
| Gỡ AC-391 và bộ lái e2e viết theo trang 1.22, gồm `tests/e2e_tach.sh`. Kịch bản nháp 9/9 ở lượt AC-765 vòng 2 là chỗ bắt đầu nếu viết lại | qc | S |
| Biên bản e2e trên Mac cho AC-717, AC-732 và AC-516, trước khi ký | qc | — |
| M-ST20: ba chỗ ghi miễn trừ không khớp nhau, kèm AC kế tiếp của Setup | setup, qc | S |

## Ngay sau khi commit 2.4.8, commit riêng
| Mục | Chủ | Cỡ |
|---|---|---|
| AC-782: đưa trí nhớ agent ra khỏi phần so của check. AC-783: làn hot-fix. Thử trên Mac trước khi dùng | qc, loi đọc lại | M |

## Hẹn 2.4.9
| Mục | Chủ | Cỡ |
|---|---|---|
| AC-784: check chạy song song trên Mac | loi, qc | M |
| Script e2e chỉ được tắt tmux và cầu của chính nó: sáu script `*_wk.sh` chốt cổng thử trong tệp, `e2e_hen.cjs` chặn thêm nhãn `jig` hay bỏ, thêm phép tĩnh giữ luật này cho mọi script | qc | S |
| Sổ riêng: số 28, 29, 30, 31 và phần còn lại của số 6 | nhiều chủ | — |
| AC-C2: gỡ route cũ của Waiting (`tech-debt/xet/jig-svc-cho.md`, sổ riêng số 4) | cho, chạm setup, jenkins, qc | M |
| Báo lý do khi macOS chặn mạng nội bộ: app (`build-app.sh:74-75`) và SSH (`man/ssh/cau/terminal.py:77`) | loi, ssh | S mỗi chỗ |
| Bộ hẹn giờ đóng Phiên: đọc mốc hỏng cả hai lần thì hẹn lại thay vì thoát (`man/ssh/cau/mac_tmux.py`) | ssh | S |
| Trang cũ `/ssh/cu` rút ngắn hạn Phiên không hỏi (AC-765). Không còn ai mở trang đó thì gỡ | ssh | S |
| Preview: link Markdown thường bấm không mở trình duyệt; mục lục `#…` không nhảy (AC-769) | ssh | S |
| Bộ đọc MR trả thêm đường đầy đủ của repo; Waiting dùng nó ở cả danh sách «workspace khác» | jenkins, cho | S |
| Waiting: một MR ở hai Project có hai bản cùng giờ sửa thì chọn bản theo giờ đọc | cho | S |
| Git: ô tìm theo đường repo; số 0 ở Merged, Closed để trống; dòng cũ về `/mr` trong README | git | S |
| Tiêu đề hộp, ngăn kéo và toast tự ngắt một khúc chữ dài (`ui.css`) | vo | S |
| Compare: bảng env ở Go bỏ qua khi trống rồi mới kiểm thiếu sau vòng lặp thì xếp đúng nhóm | secret | S |
| Bộ quét env chậm với tệp rất lớn có hàng trăm lời gọi hàm bọc (đo trên tệp dựng, 900 KB): dùng chung bộ nhớ đệm hàm đã có, Secrets nhận | secret | S |
| Compare tính key theo hàm thật sự gọi, không theo cả gói dùng chung, để hết key hiện thừa | secret | chờ XÉT |
| Ma trận: ô đã đẩy một key vẫn phải cho thấy key khác còn thiếu | secret | S |
| Hộp dán: câu «compared with…» ghi một lần ở đầu khối, không lặp ở từng key | secret | XS |
| Fill secrets: sau khi Save, giữ kết quả so với main thay vì quay về build | secret | S |
| Setup, chia sẻ DevOps: xoá Project khỏi Jig thì xuất lại ngay; Save báo lỗi thì trang hiện đúng cài đặt đang có | setup, chạm vo | S |
| Pipeline bị huỷ hay chờ bấm tay: gọi đúng tên ở cả màn Git và Waiting (sửa D-36); ngăn kéo MR ghi đúng khi không đọc được pipeline | git, cho | S |
| Waiting: khoá nút Merge, Close trong lúc đang gửi, để bấm hai lần không gửi hai lệnh | cho | S |
| Merge lô ở màn Git: lúc chờ ghi đang merge MR thứ mấy trên tổng số | git | S |
| Git: cầu chỉ nhận một lệnh Merge đang chạy cho mỗi MR (đã có bản thử, cần thêm một dòng ở phép soát phạm vi) | git, chạm jenkins | S |
| Git: mất câu trả lời của lệnh Close thì nói chưa rõ và đọc lại, như Merge | git | S |
| Git: hai lô chạy cùng lúc thì hàng của lô chưa xong vẫn giữ dấu đang gửi | git | XS |
| Git: hộp Merge vừa đọc ra pipeline khác thì hàng ngoài bảng đổi theo ngay | git | XS |
| Bản đồ test `docs/qc/ban-do-test.md`: thêm màn Argo, màn API, `bang_mot_vong`, `ssh_luu`, `argo_why` | qc | S |
| Phép dò so với prototype chỉ đi vào thẻ đầu trong các thẻ liền nhau: cho đi hết, rồi soát lại các miễn trừ chưa từng được dùng (có M-ST20) | qc | S |
| Biên lai của các AC cũ trỏ vào test trang 1.22 đã bỏ qua (10 tệp, 154 ca): đổi sang test Midnight, cho nghỉ, hoặc ghi là chưa có test | qc | M |
| Mở thẳng một MR từ Waiting sang màn Git: nối lại nút, hoặc bỏ mã | vo, chạm cho, git | chờ XÉT |
| SSH: Rename, New File, New Folder bị Host từ chối lúc màn đang ở Host khác thì câu báo nêu tên Host | ssh | S |
| SSH: câu báo tải lên đếm đúng số tệp khi rời màn giữa lô | ssh | S |
| SSH: nút Delete trong hộp xoá thỉnh thoảng kẹt mờ, mở lại hộp thì hết | ssh | S |
| Argo: gỡ hẳn nhánh đăng nhập cũ (sổ riêng số 27) | argo, chạm setup, loi, qc | S |
| Số MR ở menu workspace đếm một MR hai lần khi nó thuộc hai Project | vo | S |

## Chưa hẹn: lead đưa chọn trước khi mở 2.4.9
| Mục | Chủ | Cỡ |
|---|---|---|
| Gom single-flight và thế hệ đệm về `cau/dem.py`, từ 6 bản ở các màn; gồm cả R-4, R-5 | loi | L |
| Upload Folder tải cả tệp ẩn. BA hỏi người dùng có vướng không rồi mới chọn | loi, ssh | M |
| Nợ test Midnight: AC-197, 200, 202, 207, FR-107, FR-110 | qc, vo | M |
| AC-128, AC-129: hai test tách tệp đỏ vì mốc commit cũ không còn trong repo; cần Authority cho nghỉ | qc | — |
| `man/api/cau/goi_api.py` 1.112 dòng, trần 800: ghi miễn trừ, tách khi có AC chạm nó | api | M |
| Setup: Save chờ lượt xuất nền (P2, nghi); mã chết `_argo_left` (P3) | setup | S |
| Git: một lượt GET jobs thừa (P3 của review 2.4.4) | git | S |
| `cai-dat.sh` vẫn cài ttyd dù mặc định là pty; boto3 cài không ghim phiên bản (`tech-debt/xet/cve-2026-12-22.md`) | loi, setup | S, M |
| `sj_dau.py`: tệp thủ tục (`*.md`, `Makefile`…) vẫn kéo đơn vị vào cổng phát hành (AC-736) | qc | XS |
| `bo_do.py`: không bắt đường test đứng sau `=`, dấu nháy hay `./` | qc | XS |
| `mac.py`: không thấy `man/` và `nguon/` đã đổi, vì hai thư mục này chép bằng rsync. `phat-hanh` phải dùng `--tu <commit squash bản trước trên main>` | qc | S |
| `tests/e2e_cua_so_ws_mac.sh` không dịch, thiếu hai thuộc tính ở `SPUUpdater` giả; chú thích cũ ở `main.swift:1734` | qc, loi | S |
| `tests/cum_prod.py:233`: câu «trigger chạy thử» nói quá điều test kiểm | qc | XS |
| Chữ của AC-692 trong PRD lệch với mã (G1) | lead | XS |

## Đã quyết: không làm, chỉ mở lại khi có lý do mới
- AC-482 (màn API): bỏ; có người nói còn dùng màn này và cần nó thì mở lại (24/12).
- Skill Jenkins tự tạo `devops.env` mẫu khi chưa có tệp: để nguyên, sửa khi phải mở skill vì việc khác (24/12).
- Log chạy thử Push giữ account và email của chính người dùng, S-6 (24/12). S-5: bỏ. Phép đo (b) của AC-732: bỏ.
- Thử riêng tuyết đọng và chổi quét trên app Mac: bỏ. Đã ra từ 2.4.3, chưa ai báo hỏng; có người báo thì mở lại (24/12).
- Nhánh `probe` giả ở `tests/e2e_gop_cau.sh`: không bắt được lỗi nào đang có, đóng.
- Jenkins P4 (`tham-so` vượt trần khi quá hạn) và Waiting P3, P7: chờ có người báo thật.
- `.pyc` ngoài bundle không ký: chấp nhận, ghi ở `SECURITY.md` (AC-746).

## Đã xong từ lần cập nhật trước
- **2.4.5:** AC-737 tới AC-748 và AC-750. Gồm MR vừa merge hiện lại (AC-738), một job 403 ngừng cả cụm Jenkins (AC-742), Why? giữ kết quả của token cũ (AC-741), S-2, S-4, S-7 (AC-740), Jenkins P2, P3, P5 (AC-743, 744, 739), Git đọc lại ngăn kéo và báo Waiting (AC-748, 750), biến môi trường lan vào terminal (AC-747), R-3 (AC-745).
- Ba công cụ cổng mồ côi đã giao QC (22/12). AC-667 đã tan trong vòng 2 của PRD `ssh-gitlab-login`.
- Kiểm tay còn thiếu của 2.4.4: Authority bỏ qua khi phát hành; phần còn cần nằm ở dòng e2e trên Mac của 2.4.8.
