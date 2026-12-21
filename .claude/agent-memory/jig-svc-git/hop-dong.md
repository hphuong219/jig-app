# Hợp đồng màn Git với chủ khác

- 2026-12-02 [AC-347] /git/mr/xem đệm 60 s qua runner.memo, khoá `mr-xem-<pid>-<iid>`; drop_pages (mọi lệnh ghi của man/git) và Refresh (moi=1) xoá cả đệm ngăn kéo (drop_details).
- 2026-12-02 [XÉT perf] Waiting (jig-svc-cho) dùng đệm "mr" riêng (mr-ds của jenkins_cfm), không chung đệm Git → GitLab bị đọc 2 lần; đổi đệm phải bàn với chủ cho.
- 2026-12-21 [AC-716] drop_details = runner.delete_buffer("mr-xem-", starts=True); Waiting gọi gl.drop_pages sau Close/Merge (man/cho/cau/mr.py) nên ngăn kéo Git cũng bỏ.
