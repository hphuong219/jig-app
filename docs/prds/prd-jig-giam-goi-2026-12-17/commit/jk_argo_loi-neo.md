# tests/jk_argo_loi.py — dời neo đột biến (phiếu của jig-svc-argo)

Tệp chung: `tests/jk_argo_loi.py` có hunk của nhiều AC. Diff cây so với HEAD = bốn hunk.
Đã thử: HEAD + phần jk_argo_loi trong `AC-706.patch` + `jk_argo_loi-AC-691.patch` = đúng cây hiện tại (y từng byte).

## Hunk → AC
| Hunk (dòng HEAD) | Nội dung | Đi cùng commit |
|---|---|---|
| @@ -19,7 (C1) | neo C1 dời sang tree mới của bảng Jenkins | **AC-691** — patch `jk_argo_loi-AC-691.patch` |
| @@ -59,7 (T12) | T12 neo dòng gộp `x.cay` | AC-706 (đã có trong `AC-706.patch`, không đổi) |
| @@ -71,6 (T17, T18, C30, C31) | 4 đột biến mới | AC-706 (đã có trong `AC-706.patch`) |
| @@ -78,7 (TESTS) | thêm argo_dong.py, argo_lo.test.cjs | AC-706 (đã có trong `AC-706.patch`) |

Hai patch không chồng dòng, áp theo thứ tự nào cũng được. Lead commit AC-706 bằng `git add tests/jk_argo_loi.py` cả tệp thì hunk C1 sẽ lẫn vào: dùng patch, hoặc commit AC-691 trước.

## Vì sao C1 mất neo
AC-691 (jenkins_cfm.py, tree bảng) đổi
`actions[parameters[name,value],causes[_class,userId,userName]]]]`
thành `actions[_class,parameters[name,value],causes[_class,shortDescription,userId,userName]]]]` (thêm `_class` của action, `shortDescription` của cause cho causes_of).
AC-692 và AC-506 không đụng chuỗi neo nào của tệp này.

Neo mới: đoạn đúng = chuỗi tree mới (đúng 1 lần trong jenkins_cfm.py), đoạn lỗi = `actions[_class,parameters[name,value]]]]`.
Hành vi định bắt vẫn vậy: bảng bỏ causes khỏi cùng lời gọi → By/nguyên nhân rỗng. Bị bắt bởi jenkins_bang.py «HONG AC-246 tree có … causes[userId,userName] trong cùng lời gọi».

## Kết quả chạy (cây hiện tại, .203)
- Lượt 1 `timeout 1500 python3 tests/jk_argo_loi.py`: C0 xanh, C1 → C28 44/44 bị bắt, bị cắt ở 1500 s sau C28 (rc 124).
- Lượt 2 `tests/jk_argo_loi.py C29 T17 T18 C30 C31`: C0 xanh, 5/5 bị bắt (360 s).
- Tổng 49/49 đột biến bị bắt, 0 mất neo ngoài C1. Không ca nào mất neo vì Argo AC-707/706/513/514/718 hay AC-719 (tại lúc chụp mốc).
- Lưu ý: T12 chỉ bị bắt bằng «quá giờ» (argo_midnight treo tới trần 300 s), làm cả bộ dài > 1500 s trên .203. C17 bị bắt bằng test sập (du_an.ProjectError), không bằng assert. Hai điều này có từ trước, không thuộc việc dời neo.
