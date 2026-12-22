# Nhật ký thô jig-svc-ssh
- 2026-12-22 XÉT R-6: cầu có PYTHONPYCACHEPREFIX, JIG_SO (main.swift), DEVOPS_TOOL_HOME/JIG_SKILLS (jig_cfg); token KHÔNG ở env cầu. Pane Mac chạy sh -c ssh, shell người dùng ở Host. Xét tại docs/prds/tech-debt/xet/jig-svc-ssh.md
- 2026-12-22 [upload-folder] Bẫy khi làm: readEntries trả lô 100, phải lặp; /ssh/len theo link thư mục trên Host (chỉ [ -d ] [ -w ]) nên gộp vào thư mục có sẵn phải chặn symlink; reread sau mỗi tệp (sh.js:1430) làm số lệnh ssh gấp đôi.
- 2026-12-22 [FR-319] ssh_midnight.test.cjs:384,387 khẳng định nguyên danh sách menu chuột phải: thêm mục ctxSpec là test đỏ, báo QC.
- 2026-12-22 [FR-319] pumpRun dừng khi hàng tìm được còn st 'up' sau tmRun: hàng thư mục Cancel phải đổi st ('cancel') kẻo chặn cả hàng đợi.
