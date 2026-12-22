# Hợp đồng màn Git với chủ khác

- 2026-12-02 [AC-347] /git/mr/xem đệm 60 s qua runner.memo, khoá `mr-xem-<pid>-<iid>`; drop_pages (mọi lệnh ghi của man/git) và Refresh (moi=1) xoá cả đệm ngăn kéo (drop_details).
- 2026-12-02 [XÉT perf] Waiting (jig-svc-cho) dùng đệm "mr" riêng (mr-ds của jenkins_cfm), không chung đệm Git → GitLab bị đọc 2 lần; đổi đệm phải bàn với chủ cho.
- 2026-12-21 [AC-716] drop_details = runner.delete_buffer("mr-xem-", starts=True); Waiting gọi gl.drop_pages sau Close/Merge (man/cho/cau/mr.py) nên ngăn kéo Git cũng bỏ.
- 2026-12-22 [AC-748] man/git/cau/mr.py gọi man.cho.cau.board.forget(du_an.code(),"gitlab") (nạp lười) sau mọi ghi MR; chủ cho giữ API này ổn định. Đổi tên/khuôn forget phải báo git.
- 2026-12-22 [AC-748] nguon/gitlab/client.drop_gen(code)->int: tăng cuối drop_pages() (sau bỏ đệm), không reset. Waiting (board) so số này để đọc lại GitLab; đừng dời chỗ tăng lên trước bỏ đệm.
