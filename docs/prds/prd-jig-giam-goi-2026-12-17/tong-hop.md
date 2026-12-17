# Tổng hợp XÉT «vẫn chậm» — Git, Secrets (AWS), Argo, Jenkins — 2026-12-17

Nguồn: `xet/jig-svc-git.md`, `xet/jig-svc-secret.md`, `xet/jig-svc-argo.md`, `xet/jig-svc-jenkins.md`.
Số đo trên .203 với dịch vụ giả (trễ 0,15 s mỗi lời gọi). Chưa đo trên Mac, mạng thật, Keychain thật, TLS thật: số thật là SUY.

## Nguyên nhân chung (lặp ở nhiều màn)

| # | Nguyên nhân | Màn | Ghi chú |
|---|---|---|---|
| C1 | Hết đệm thì để trắng (skeleton), không hiện bản cũ trong lúc đọc lại | Git (5 phút), Argo (20 s), Jenkins (8 s) | Secrets đã có bản cũ 10 phút. Cần Authority chốt một quy ước chung |
| C2 | Gọi tuần tự từng phần tử (N+1) | Git (discussions từng MR), Secrets (dry-run từng secret), Argo (Why? 5 vòng), Jenkins (2 GET mỗi build, gate 3 tiến trình con mỗi repo) | Mỗi màn tự sửa |
| C3 | Sau thao tác ghi thì đọc lại cả bảng hoặc xoá đệm | Git, Argo | |
| C4 | Keychain đọc nhiều lần mỗi tiến trình con | Argo (6), Jenkins (4) | AC-502/503 (PRD 12-10) chưa vào mã; phần Keychain là của jig-svc-setup |
| C5 | Mỗi request bắt tay TLS mới | Argo, Jenkins | Git đã có `nguon/gitlab/phien.giu`; cần chốt dùng chung hay hợp đồng |
| C6 | Mỗi lời gọi mở một tiến trình Python + lấy lại credential | Git, Secrets | Bỏ thì đổi lõi (L) hoặc đụng AC-665 (S7). Chưa đề xuất làm |

## Việc đợt 12-08 / PRD 12-10 còn dở
AC-513, AC-514 (Argo Restart), AC-502/503 (Keychain, TLS), AC-506 (Waiting đọc song song), AC-516 (Secrets).

## AC theo màn (cỡ; đề xuất thứ tự)

**Đợt 1 — cỡ S, chỉ một chủ, không chạm lõi:**
- Git: AC-a vẽ Open ngay khi về (S); AC-c Close kiểm song song (S); AC-b bỏ discussions khi 0 note (S).
- Secrets: S1 Save and push chỉ dry-run đúng secret (S); S3 PROD kiểm quyền ghi song song (S); S6 xuất DevOps chạy nền (S).
- Argo: A5 Why? song song (S); A8 Compare hai cụm song song (S).
- Jenkins: AC-J5 Refresh gửi moi=1 (S).

**Đợt 2 — cỡ S–M, phụ thuộc quyết định C1:**
- Git AC-d, Argo A1, Jenkins AC-J3: hiện bản cũ kèm giờ đọc, làm mới nền.
- Secrets S4: vẽ khung trước, đọc profile và danh sách song song.

**Đợt 3 — cỡ M:**
- Jenkins AC-J1 gate + plan gộp một tiến trình con, song song ≤ 6 (nặng nhất: 10 repo ≈ 11 s → ≤ 2 s).
- Jenkins AC-J2 bỏ GET từng build (53 → ≤ 30 lời gọi).
- Argo A2 + AC-513/514 chỉ đọc lại dòng vừa thao tác; A4 mở dòng chỉ đọc ExternalSecret.
- Git AC-e làm mới nền sau ghi; AC-f ngăn kéo một vòng.
- Secrets S2 dry-run song song (cần bỏ ghim sha skill aws-sm); S5 nhớ tên key theo LastChangedDate.

**Chạm chủ khác:**
- jig-svc-setup: AC-502/503 Keychain một lần (C4); tham số `names` cho `to_chuc.export_env` (Secrets S8).
- jig-svc-git: `phien.giu` cho Argo A3 / Jenkins AC-J4 (C5).
- jig-svc-cho: Merge từ Waiting đọc lạnh cả nhóm (`man/cho/cau/mr.py:51`), lệnh ghi không gọi `drop_pages`; AC-506.

**Cần đo trên Mac trước khi quyết:** C5 (TLS), S7 (giữ credential SSO, đụng AC-665/FR-228).

## Câu hỏi cho Authority
- Q1 (C1): hiện bản cũ kèm giờ đọc trong lúc đọc lại? Thời hạn chung bao nhiêu?
- Q2: phạm vi đợt này.
- Q3: S7 / TLS: có đo trên Mac trước không?
- Q4: bỏ ghim sha skill aws-sm (S2)?
