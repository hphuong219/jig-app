#!/usr/bin/env python3
"""Chấm một đơn vị của nhóm Setup/Jenkins/GitLab/Argo từ log lượt đo C/cd.sh. In ok/HONG theo UNIT; thiếu dòng mong đợi là KHONG-DO."""
import re, sys
U, LOG = sys.argv[1], sys.argv[2]
CHUNG = [r"Không có lỗi JS"]
MAP = {
 "AC-70": [r"Lưu xong chuyển sang project mới", r"Trigger chỉ có repo của project", r"Repo đã có ghi in project", r"Nút cập nhật theo project đang chọn", r"Bỏ tick thì repo ra khỏi project", r"Trigger chỉ còn repo đã pick", r"Secret ẩn Compare with code", r"Đổi về ClassForMe có 12 repo", r"C:AC-70 "],
 "AC-71": [r"Jenkins chọn đúng project", r"Mỗi project một tab", r"Đang bận thì báo và giữ project cũ", r"Secret đổi xong hiện Compare with code", r"Thông báo bận đã hết", r"Jenkins theo project vừa đổi ở Secret", r"Jenkins đổi project tại chỗ", r"Setup theo project đổi ở Jenkins", r"Nút \+ mở Setup, project không đổi"],
 "AC-72": [r"Có đủ MR của cả nhóm", r"Repo không có job vẫn có MR", r"Ghi nhóm đang đọc", r"MR mới nhất lên đầu", r"Hiện branch, tác giả, pipeline, số duyệt", r"Hiện xung đột và pipeline lỗi", r"C:AC-72 "],
 "AC-73": [r"Sai mã không gửi GitLab", r"Sai mã giữ hộp xác nhận", r"Đúng mã thì GitLab nhận đúng một lệnh kèm sha", r"Duyệt xong ghi approved by you", r"Số duyệt cập nhật", r"Có commit mới thì không duyệt", r"Token thiếu quyền báo rõ", r"MR nháp không có Approve", r"GitLab không cho duyệt thì không có Approve", r"Approve được MR của repo ngoài project", r"C:AC-73 "],
 "AC-74": [r"Mỗi repo một hàng theo env của project", r"Hiện health và tag đang chạy", r"Hiện OutOfSync", r"Hiện Degraded", r"Không lẫn app của project khác", r"Tổng theo trạng thái", r"Tab Argo không có nút ghi", r"App mở đúng trang Argo", r"C:AC-74 "],
 "AC-75": [r"Có 2 build chờ", r"Nút đếm 2 build", r"Hộp xác nhận nêu từng build", r"Sai mã thì không build nào đi", r"Jenkins nhận đúng hai lệnh proceed", r"Không có Reject hàng loạt", r"MR nháp không có ô tick", r"Chưa tick thì không có nút duyệt nhiều", r"Nút đếm đúng số đã tick", r"Hộp xác nhận nêu từng MR", r"Sai mã thì không MR nào đi", r"Mỗi MR một lệnh kèm đúng sha", r"MR trượt chỉ riêng nó", r"Xong thì hết tick"],
 "AC-76": [r"AC-76 "], "AC-80": [r"AC-80 "], "AC-82": [r"AC-82 "],
 "AC-86": [r"C:AC-86 "],
 "AC-89": [r"AC-88 đọc lỗi thì thẻ chờ duyệt vẫn hiện và nói nguồn lỗi", r"C:AC-89 "],
 "AC-127": [r"C:AC-127 "],
 "AC-107": [r"C:AC-107 ", r"Gate đạt thì Approve mở", r"Gate không đạt thì Approve khoá"],
 "AC-99": [r"C:AC-99 "],
 "AC-92": [r"C:AC-92 ", r"Trigger chỉ có repo của project"],
}
if U not in MAP:
    print(f"KHONG-DO cd_cham không có bảng cho {U}"); sys.exit(3)
dong = open(LOG, encoding="utf-8", errors="replace").read().splitlines()
KQ = re.compile(r"^(OK  |SAI |ok   |HONG )(.*)$")
thieu, ra = [], []
for mau in MAP[U] + CHUNG:
    hit = [d for d in dong if KQ.match(d) and re.search(mau, KQ.match(d).group(2))]
    if not hit:
        thieu.append(mau); continue
    for d in hit:
        m = KQ.match(d); tot = m.group(1).strip() in ("OK", "ok")
        nhan = re.sub(r"^C:\S+ ", "", m.group(2))
        ra.append(f"{'ok  ' if tot else 'HONG'} {U} {nhan}")
for d in dict.fromkeys(ra): print(d)
if U == "AC-86" and any(d.startswith("SAI tao ~/cfm-bmv") for d in dong): print(f"HONG {U} máy mới tạo ~/cfm-bmv (dòng cuối của e2e)")
for d in dong:
    if d.startswith("KHONG-DO"): print(d)
    elif d.startswith(("SAI C:ngat", "SAI C:het-gio")): print("     (ghi) " + d)  # bước thêm dừng giữa chừng: chỉ làm thiếu dòng của đơn vị sau đó, đơn vị đó tự thành KHONG-DO
for t in thieu: print(f"KHONG-DO {U} thiếu dòng đo /{t}/ (luồng dừng trước bước này)")
