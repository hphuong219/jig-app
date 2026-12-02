# Tra commit / tag GitLab (chỉ đọc)

Đọc file này khi cần chọn sha / rc-tag để điền request, kiểm tra HEAD `main` đã có tag chưa, hoặc viết note release.
Cần GitLab token `read_api` (xem Bước 0 trong SKILL.md). Không có lệnh nào ghi lên GitLab; tạo / sửa tag là việc của user.

`repo` là tên repo (vd `acn-iam`) hoặc full path `group/sub/repo`. Nếu báo **trùng tên**, hỏi user chọn full path.

```bash
python3 "$JK" glproj svc-a                          # repo -> path_with_namespace
python3 "$JK" commits svc-a -n 10                   # commit mới nhất của main (--ref <branch> để đổi)
python3 "$JK" tags svc-a --search ^v1.4 -n 20       # tag mới nhất: tên · sha · title
python3 "$JK" sha svc-a v1.4.0-rc-3                 # ref (tag/branch/sha) -> short sha
python3 "$JK" sha svc-a 909bd140 --tags             # kèm các tag trỏ vào commit đó
python3 "$JK" compare svc-a v1.4.0-rc-2 v1.4.0-rc-3 # commit mới trong rc-3
python3 "$JK" gl "projects/<id>/repository/branches?per_page=20"   # GET thô api/v4/<path>
```
