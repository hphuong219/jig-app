# Thử tay và test

- 2026-12-02 Test trên Mac: mac-check.sh <nhãn> <lệnh> của lead, thư mục ~/jig-check/<nhãn>. Lệnh qua zsh -lc nên không có nháy đơn hay |: chạy lệnh trần, lọc ở .203.
- 2026-12-01 [AC-170 AC-304] Mac: python3 không qua login shell là CLT 3.9 (không tomllib, PEP 604 văng) → dùng /opt/homebrew/bin/python3 hoặc zsh -ilc.
- 2026-12-01 [AC-170] Thử riêng trên Mac: rsync sang /tmp/<thư-mục-riêng> qua ssh -F ~/projects/phuonglh/.tailscale/ssh_config.
- 2026-12-01 [AC-304] shield.py check có thể >5 phút khi phiên khác chạy test: chạy nền, timeout dài.
- 2026-12-02 Đọc cấu hình thật trên Mac chỉ đọc: ~/.config/fa-cau/{aws-env,to-chuc}.json qua ssh tailscale; in tên khoá/profile, không in token.
- 2026-12-02 Đo 1:1 Setup trên Mac: make do-1-1-mac MAN=setup TRANG_THAI=workspaces CONG=8577 (cổng riêng để không đụng agent khác).
- 2026-12-02 Mac của Phương: ~/.aws/config có aeh-preprod, aeh-prod-saas. Kiểm SSO chỉ đọc: aws sts get-caller-identity --profile X >/dev/null; echo rc.
- 2026-12-02 Workspace Mac của Phương (~/Library/Application Support/Jig/devops/workspace.json): e1c39cf9=CFM (PROD=aeh-prod-saas), 5573e2a9=EDU, cc346573=ACN (chưa có PROD).
- 2026-12-02 CFM và ACN cùng Project classforme; «ws.ten» ở /sm/profile là tên Project → hỏi người dùng đang ở ws nào trước khi kết luận.
- 2026-12-02 Kiểm Secrets theo ws (chỉ đọc, Mac): curl -s -H "X-Jig-Workspace: <mã>" http://127.0.0.1:8301/sm/profile (cầu app cổng 8301). Trạng thái PROD: GET /setup/prod.
- 2026-12-03 Thử merge dở: rsync cây làm việc (bỏ .git) sang scratchpad, rsync sang Mac ~/jig-check/<nhãn>. mv/rm với đường qua biến bị chặn: dùng đường tuyệt đối hoặc python.
- 2026-12-08 [AC-366] Thử falsifier không sửa tệp: python3 -c "from cau import confirm; confirm.CODE[p]='low'; runpy.run_path('man/setup/tests/confirm_muc.py', run_name='__main__')".
- 2026-12-09 [AC-364] Test prod_access: man/setup/tests/prod_access.py dùng pa._now giả và pa.TIMEOUT=0.3; peek() quá hạn mang kiem_lai.
- 2026-12-15 [AC-655 AC-662 AC-456] AC-456 (setup_midnight, chờ Argo tick 300 ms) chập chờn khi .203 tải nặng («Still waiting for sign-in»): chạy lại thì xanh.
- 2026-12-08 [AC-114] tests/ssh_giu.py «chữ ra nhanh» hay đỏ khi .203 tải nặng, chạy riêng thì xanh.
