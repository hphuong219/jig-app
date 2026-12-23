# Plan — Upload Folder ở màn SSH (2026-12-22)

Q1 duyệt 2026-12-22 («oke», 7 câu theo đề xuất). Nguồn: xet/jig-svc-ssh.md, xet/jig-svc-loi.md. Phiếu test: qc/phieu.md.

| Đợt | AC | Chủ | Phụ thuộc | Tệp chính |
|---|---|---|---|---|
| 1 | AC-762 (lõi phần AC-751): `canChooseDirectories = p.allowsDirectories`, `canChooseFiles = !p.allowsDirectories` | jig-svc-loi | — | app/main.swift:1732-1736 |
| 1 | AC-755, AC-759, AC-760, AC-754 (phía cầu): route `POST /ssh/len-thu-muc` (buoc kiem/tao, typed_write, chặn tên hỏng + symlink, `pwd -P`, nhật ký một dòng mỗi lô) | jig-svc-ssh | — | man/ssh/cau/__init__.py, files.py (~213-270) |
| 2 | AC-751 (trang), AC-752, AC-753, AC-754 (hộp), AC-756, AC-757, AC-758, AC-761: menu Upload Folder…, input webkitdirectory, kéo thả Entries API (lặp readEntries), lọc rác + trần 2000 tệp/4 GB, hàng đợi một hàng/thư mục + Cancel, reread gom | jig-svc-ssh | đợt 1 (route) | man/ssh/trang/sh.js (~710, 830, 1430), sh-lib.js:120 |

Đường găng: AC-762 ∥ cầu ssh → trang ssh → QC → thử tay trên Mac (bảng chọn, kéo thả Finder).
Lõi đổi Swift → dựng lại app; e2e mọi màn mất bằng chứng.
Mỗi đợt: chủ LÀM (không test) → QC KIỂM theo qc/phieu.md → lead commit.

## Chốt của lead sau phiếu QC (2026-12-22)
- AC-762: loi bọc cấu hình bảng chọn trong `// MARK: bang-chon` để QC kiểm máy (tests/bang_chon_mac.sh); thử tay vẫn cần.
- AC-756: cầu cũng chặn >2000 tệp / >4 GB ở route `/ssh/len-thu-muc` (phòng trang gửi thẳng).
- 2.4.5 đã phát hành; tính năng này vào bản sau (2.4.6). e2e Mac chạy lại khi phát hành.
