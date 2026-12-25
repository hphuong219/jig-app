# Review mã 2.4.4 — tổng hợp (jig-lead, 2026-12-21, bản 2 sau XÉT sâu)

Phạm vi: `git diff origin/main...release/2.4.4` trừ docs/tests/.claude/.shield (41 tệp). Vòng 1: 7 chủ review chỉ đọc (`review/<chủ>.md`). Vòng 2: 5 chủ XÉT sâu, tái hiện ngoài cây (phiên jig-app-3d): `xet/jig-svc-loi-L-R1.md`, `/tmp/jig-svc-jenkins-xet.md`, `/tmp/jig-svc-secret-xet.md`.

**Bản 1 kết luận «không gì chặn phát hành» — SAI. Rút lại.** Hai hồi quy của chính 2.4.4 (J-P1, S-1) và một lỗi làm sai AC đã giao (L-R1 → AC-716, AC-720) đã tái hiện. Không thấy token/value/account id mới lộ ra log hay câu lỗi (giữ nguyên).

## Đề xuất (chờ Authority duyệt)
| Mục | Chủ | Bản | Lý do | e2e chạy lại |
|---|---|---|---|---|
| L-R1 + R-2: `runner.py:630` gỡ `_flights` trước `_settle`; `delete_buffer` starts/every không tăng thế hệ. Tái hiện 200/200 | loi | **2.4.4**, đi trước | AC-716, AC-720 đang sai so với falsifier đã giao. Vá thế hệ theo tiền tố, cỡ S, chỉ runner.py; là nền cho `cau/dem.py` sau này. Lead sửa `prd-jig-workspace-2026-11-25/pham-vi.md:115` cùng commit | Chưa có e2e 2.4.4 nào chạy → chạy một lần sau vá: Git E-G1, Setup E-K8, Argo |
| J-P1: Refresh Waiting, 403 bị nuốt vẫn cắt build k+1…, cụm tạm ngừng 15 phút (`waiting_read.py:107-109,166-167`). Hồi quy AC-506 | jenkins | **2.4.4** | Hồi quy tái hiện; cỡ S một tệp | Waiting, Jenkins; `make loi-jenkins-argo` |
| S-1: probe ∥ `who` cùng CreateToken với một refreshToken → profile còn phiên báo «sso» tới 10 phút. Hồi quy AC-516 khi access token đã hết hạn | secret | **2.4.4** | Hồi quy; vá (refresh một lần mỗi sso-session dưới flock) vô hại dù điều kiện (b) đúng hay không → không cần chờ đo (b) | Secrets (PROD giả), Setup E-K8 |
| S-3: Refresh gộp vào lượt list cũ (`midnight.py:322-330`) | secret | **2.4.4** nếu chỉ trong man/secret; cần loi thì 2.4.5 | Lệch falsifier AC-702 | Secrets |
| A-P1: `can_i_put` ghi vào dict mới sau `delete_buffer("argo-cani", every=True)` (`argo.py:443-454`). Không phụ thuộc L-R1 | argo | **2.4.4** | Từ chối nhầm 60–300 s sau khi đổi token, chạm AC-720/514; cỡ S chỉ Argo | Argo |
| A-P2: đệm Why? 10 s mang can-i token cũ. Vá trong Argo (nạp can-i trong fetch của why(), `argo.py:528-541`), không chạm Setup | argo | **2.4.4** (cùng phiên A-P1) | Sinh từ AC-514; cỡ S | Argo |
| C-P1: MR vừa merge hiện lại tới 45 s (`cho.js:112`). Có từ 2.0.1, 2.4.4 còn giảm 300→45 s | cho | 2.4.5 | Không hồi quy | — |
| Jenkins lượt nền: một job 403 tạm ngừng cả cụm 15 phút (`jenkins_cfm.py:162-163`). Có sẵn | jenkins | 2.4.5 | Có sẵn; cần Authority chọn hành vi | — |
| S-2: `_sts_bay` không gỡ khi ngoại lệ | secret | 2.4.5 | Thật nhưng hiếm | — |
| AC-516 nhánh `probe` của `e2e_gop_cau.sh` | jenkins/qc | 2.4.5 | Đồ giả e2e không bắt được S-1 (cần botocore thật); test S-1 đặt ở test đơn vị Secrets với CreateToken giả đếm lần | — |
| PRD gom `cau/dem.py` | loi | sau 2.4.4 | Không thay vá L-R1; xây trên vá đó | — |

Thứ tự: L-R1 trước (lõi). Sau đó song song J-P1, S-1(+S-3), A-P1+A-P2 (không chung tệp). Mỗi AC: chủ LÀM → QC KIỂM. Rồi QC CHẠY CHECK, rồi Authority chạy e2e một lần.

## Mức nhẹ còn lại (2.4.5 hoặc bỏ)
- loi: R-3..5; R-6 biến pyc lan vào tmux (ssh); R-7 `.pyc` ngoài bundle không ký (Authority quyết); R-8 Makefile song song (QC).
- setup: P1 dọn tệp của lượt xuất DevOps (sổ riêng của lead, ngoài repo, số 6); P2 Save chờ lượt nền (nghi); P3 mã chết.
- secret: S-4..S-7.
- jenkins: P2 `J.tokens()` đua; P3 lỗi lạ replay-xem-nhieu; P4 vượt trần 6 khi tham-so quá hạn; P5 đệm `bang:` không bỏ sau hành động (có sẵn); G1 chữ AC-692 trong PRD lệch mã (lead sửa).
- git: P2 E-G1 có thể đỏ giả (user_notes_count không đếm bình luận commit, nghi); P3 GET jobs thừa.
- cho: P2 git.js không đọc lại khi ngăn kéo mở; P3 `GITLAB_URL` khác host → tên service sai; P4–P7 (git).

## Ảnh hưởng e2e Authority sắp chạy
- E-G1: có thể đỏ giả trên repo có bình luận commit — đo `thread`/`env` của MR count 0.
- Waiting 4 bước Merge: bước 1 đóng ngăn kéo Git trước khi sang Waiting hoặc Refresh ở Git; bước 2 kiểm `GITLAB_URL` cùng scheme/host.

## Ghi chú
- D-126 (prd.md:44): trần áp cho từng pool mới thêm → Compare giữ 8 riêng là đúng.
- Bản 1 sai vì lead nhận nguyên nhãn «nghi»/«không chặn» của review chỉ đọc mà không đối chiếu: hồi quy hay không (so origin/main) phải xét trước khi xếp mức.
