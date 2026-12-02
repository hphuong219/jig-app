"""Màn của Jig (FR-215): mỗi màn một thư mục man/<màn>/ với trang/, cau/, tests/, README.md.
Màn không nạp mã của màn khác; phần dùng chung ở ui/, nguon/<nguồn>/ và cau/ lõi. Máy kiểm: `make ranh-gioi`."""

SCREENS = ("cho", "jenkins", "git", "argo", "secret", "ssh", "api", "setup")  # thứ tự trên rail
