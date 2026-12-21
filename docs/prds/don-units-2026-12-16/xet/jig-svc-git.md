# XÉT jig-svc-git — đơn vị Git đỏ shield (P-FIT-J-DO), worktree jig-app-units @ dafe8d2 (2.4.2)

Gốc: dafe8d2 «Git / Waiting: Merge, Close thay Approve; gỡ hẳn approve MR» — tính năng approve MR bị BỎ, không gộp sang tệp khác.
- mr_duyet.py (approve/bỏ approve qua cầu) xoá; TESTS bỏ dòng.
- gl_lenh.py: xoá khối AC-519 (mr-duyet song song), thay check mr-bo-duyet AC-280 bằng "CR-bo-approve" (mr-duyet/mr-bo-duyet bị từ chối).
- git_midnight.test.cjs: xoá 4 test FR-187 (AC-280); thêm test «FR-187 bỏ Approve» (không mã AC).

AC-504 → (a). receipt_cmd = "python3 tools/bien_lai.py AC-504 man/git/tests/mr_gop.py man/git/tests/gl_lenh.py"
  Đã chạy thử: mr_gop.py 5 ok AC-504, gl_lenh.py 9 ok AC-504, cả hai thoát 0. Không cần sửa test.
  units.toml: title/falsifier bỏ phần Approve («Merge, Merge nhiều chỉ kiểm và đọc lại đúng các MR đã tick»; falsifier bỏ vế approve 1/approve 20 và «mr_duyet.py»).
AC-519 → (a) hẹp. receipt_cmd = "python3 tools/bien_lai.py AC-519 man/git/tests/mr_gop.py"
  Đã chạy: 2 ok AC-519 (Merge nhiều 3 PUT nối tiếp, không chồng — Q1-4b), thoát 0.
  units.toml: title → «Merge nhiều gửi lần lượt, không hai PUT …/merge chồng nhau (Q1-4b); phần Approve song song đã gỡ ở 2.4.2»; falsifier giữ vế cuối.
  Nếu Authority muốn đơn vị chỉ mang nghĩa gốc (approve song song) thì (b) retired.
AC-280 → (b) retired = true  # 2.4.2 (dafe8d2, PR #35) gỡ hẳn approve MR; duyệt MR làm trên GitLab
  2 check AC-280 còn lại trong gl_lenh.py:313,316 là mr-mot đọc lại (không phải approve) — không đổi được nghĩa AC-280.
Lỗ: việc gỡ approve (CR-bo-approve ở gl_lenh.py:376-378, test «FR-187 bỏ Approve» ở git_midnight) chưa có đơn vị. Lead có thể khai đơn vị mới; khi đó jig-svc-git đổi mã "CR-bo-approve" và thêm mã vào tên test (S).
