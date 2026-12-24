# PRD: Jig 2.4.8, thao tác đúng đối tượng (2026-12-24)

Lời Authority 24/12/2026: «theo đề nghị hết»; «đồng ý hết»; «bạn cứ làm thôi không cần commit»; về pipeline ở màn Git: «vẫn cho merge nhưng ghi rõ tình trạng pipeline».
Tài liệu này ghi điều đúng từ 2.4.8. Bối cảnh từng việc ở sổ riêng của lead, ngoài repo. Falsifier đầy đủ ở `.shield/units.toml`.

## Mục tiêu và người dùng
P-OPS và người duyệt làm nhiều việc cùng lúc trên nhiều repo, Host và env. Khi họ bấm một nút không lùi được, Jig phải làm đúng trên thứ họ đang nhìn; chưa chắc thì hỏi hay nói ra, không tự đoán. Phần Secrets: `../prd-jig-secret-dan-key-la-2026-12-24/yeu-cau.md`.

## Quyết định
- **D-132** (cạnh D-36, PRD Midnight): GitLab cho merge mà pipeline chưa qua thì màn Git để mở và ghi rõ tình trạng; Waiting khoá.
- **Tên MR trên màn:** `repo !iid` như cũ. Chỉ khi hai MR trùng tên như vậy mới hiện cả đường repo. Không có đường repo thì hiện số Project.
- **Một MR thuộc hai Project:** Waiting một hàng; màn Git hai hàng, vì màn đó lọc theo Project (FR-135).
- **Không có kết quả chắc chắn thì không nói là chắc:** Secrets hỏi về key chưa thấy mã đọc thay vì bỏ; key chưa chắc có giá trị lùi thì ở Review.

## FR và AC

### FR-327 Thao tác luôn là của đúng thứ người dùng đang nhìn lúc bấm
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-773 | jig-svc-cho | Waiting: nút, ô tích, lô, hộp và câu báo của một hàng MR là của đúng MR đó |
| AC-774 | jig-svc-git | Màn Git: như trên, gồm phím tắt và ngăn kéo sau khi rời màn rồi quay lại |
| AC-775 | jig-svc-ssh | SSH: tệp tải lên vào Host đang hiện lúc thả hay lúc mở menu; câu báo nêu tên Host |
| AC-789 | jig-svc-ssh | SSH: mọi thao tác Explorer và lưu tệp là của Host nơi thao tác bắt đầu |
| AC-791 | jig-svc-ssh | SSH: đóng hay mất một tab chỉ tác động đúng tab đó; màn không tự đưa chữ đang gõ sang Host khác, và nói rõ khi đang ở Host khác |

### FR-328 Merge theo tình trạng mới nhất của MR
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-786 | jig-svc-cho | Waiting: Merge chỉ gửi khi pipeline đã qua, hay MR không có pipeline. Nút và cầu cùng một luật, cùng một câu. Cầu đọc lại MR ngay trước khi gửi |
| AC-787 | jig-svc-git | Màn Git: đọc lại từng MR ngay trước khi gửi; commit, nhánh đích khác cái hộp đã hiện, hay pipeline xấu đi thì không gửi và nói lý do |
| AC-790 | jig-svc-git | Hộp Merge ghi rõ tình trạng pipeline của từng MR khi chưa qua; không khoá thêm nút (D-132) |

- **Waiting khoá vì pipeline:** `failed`, `canceled` ghi `Pipeline failed`; đang chạy, đang chờ, chờ bấm tay ghi `Pipeline must pass (…)`. Mở khi `success`, `skipped` hay không có pipeline.
- **Khác D-36 một chỗ, có chủ ý:** D-36 xếp trạng thái lạ vào `none`. Cột vẫn hiện `none`, nhưng Waiting khoá và ghi `Pipeline status not recognized. Check it on GitLab.` Tài khoản không được xem pipeline cũng khoá: `Jig cannot read this pipeline. Merge on GitLab.`
- **GitLab đang tính lại MR:** cầu đọc lại tối đa khoảng 10 giây mỗi MR, hết hạn thì không gửi. Ở Waiting, MR sau vẫn đi; ở màn Git, lô dừng tại đó để giữ thứ tự.
- **Lô ở màn Git:** quá 40 giây thì không bắt đầu MR mới; MR chưa gửi còn tích. Mất kết nối giữa lô thì không gửi tiếp, và màn đọc lại GitLab trước khi cho gửi lần nữa.

Giới hạn: GitLab tính một MR lâu hơn khoảng một phút thì nút ở Waiting có thể mở trễ tới 5 phút; bấm Refresh thì đọc ngay. Có MR mà GitLab chưa tính xong thì Waiting gọi GitLab nhiều hơn 2.4.7: đo được 1,5 tới 1,9 lần trong một giờ, cao nhất 2,04 lần khi GitLab lỗi lặp lại.

### FR-329 Tải lên không đổi thứ đang có khi chưa chọn ghi đè
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-776 | jig-svc-ssh | Upload Files, Upload Folder: kiểm lại ngay lúc đặt tệp vào chỗ; Overwrite hỏng giữa chừng vẫn còn tệp cũ |

### FR-330 Secrets nói rõ điều chưa chắc, và nhận thêm cách đọc env
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-779 | jig-svc-secret | Paste JSON hỏi từng key chưa thấy mã đọc, kèm lần so đang dựa vào; ma trận phân biệt đã lưu, đã đẩy, còn thiếu |
| AC-780 | jig-svc-secret | Compare nhận thêm bốn kiểu đọc env ở Go và web, không đổi nhóm của key cũ |

Giới hạn: kiểu viết khác vẫn có thể không được nhận mà Compare không báo. Tính key theo cả gói dùng chung, nên một service có thể hiện vài key mà nó không đọc, ở nhóm Has default.

### FR-331 Nơi chia sẻ luôn khớp lựa chọn đã lưu
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-777 | jig-svc-setup | Setup › Sharing: bỏ tick Project hay tắt chia sẻ có hiệu lực ngay ở tệp chia sẻ; câu báo khớp với tệp còn trên đĩa |

### FR-332 Argo chỉ nạp công cụ từ chỗ đã khai
| AC | Chủ | Điều đúng |
|---|---|---|
| AC-778 | jig-svc-argo | Đăng nhập bằng cửa sổ riêng chỉ nạp playwright-core từ `CAU_PLAYWRIGHT` hay cạnh `argo_login.cjs`; đăng nhập thường không đổi |

## Plan, Stack
Mỗi AC một chủ, một phiên; QC lập phiếu trước, kiểm độc lập sau. Không đổi stack, không chạm lõi.
**Chưa kiểm:** app Mac, WebKit, GitLab, Jenkins, AWS và Host thật. Phải làm trước khi ký.

## Nối đơn vị cũ
AC-747 (SSH không mang biến môi trường của app, ra ở 2.4.5) chưa có PRD riêng; ghi ở đây để cổng phát hành tìm thấy.
