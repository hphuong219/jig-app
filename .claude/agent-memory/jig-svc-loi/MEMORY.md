# Trí nhớ jig-svc-loi (Lõi cầu và app Mac)

## Phát hành
- 2026-12-01 Quy ước: PR GitHub `jig-<x> → main` (như #26) + gộp tay `--no-ff` vào v2 ("Gộp jig-… vào v2"); không dùng tag; không có CHANGELOG, ghi chú nằm ở message commit phát hành và báo cáo PRD.
- 2026-12-01 Cổng `sj_dau.py phat-hanh` lấy mốc commit có chữ `: phát hành Jig X.Y.Z`; commit 2.0.0 (5ed67fd) THIẾU chữ này → phát hành 2.0.x phải `--tu 1b8ac09`. Commit bump bản sau phải ghi đúng chữ mốc.
- 2026-12-01 Cổng chỉ chấm id có trong units.toml (chỉ AC-*); commit chỉ mang FR/D thì cổng không thấy. Khai AC trước khi phát hành.
- 2026-12-01 Bản cài `.sas-jig/` trong dự án có thể cũ (không có lệnh phat-hanh): `python3 sas-jig/cai.py kiem cfm-devops-console` trước, lệch thì `cai.py dung`.
- 2026-12-01 VERSION không vào `ma_nguon` của mac.py (chỉ các dòng cp của build-app.sh): bump không xoá biên bản e2e/giao.
- 2026-12-01 Trên Mac: khoá ký ở ~/.config/jig/capnhat-ed25519.{key,pub}; gói ra ~/Downloads/Jig-X.Y.Z.{jigupdate,dmg}; lùi bản = DMG cũ (Sparkle không hạ bản); lệ giữ bản lùi `Jig-backup-X.dmg`.
- 2026-12-01 deploy.sh, phat-hanh.sh, mac.py e2e cùng rsync vào ~/cfm-devops-console trên Mac → các phiên chạy song song giẫm nhau; đóng băng rồi quét tuần tự.
- 2026-12-01 Plan 2.0.1 (XÉT): /tmp/claude-1005/-home-lab-cfm-projects-phuonglh-factory-agent-cfm-devops-console/a13b476b-c812-468d-81fd-59bb72570ff9/scratchpad/plan-release-2.0.1.md (scratchpad, có thể mất).
- 2026-12-01 Mốc cổng cho 2.0.2: commit 400ba20 (có chữ `: phát hành Jig 2.0.1`) → `sj_dau.py phat-hanh` tự lấy mốc này, không cần `--tu`.
- 2026-12-01 `phat-hanh` của sj_dau không có `--khong-chay` thì chạy lại MỌI receipt_cmd của các AC trong khoảng — lâu, và đụng Mac; muốn chỉ chấm thì thêm `--khong-chay`.
- 2026-12-01 Commit cài/cập nhật SAS-Jig (`cai.py dung`): đừng nhắc mã P-* trong message (shield hiểu nhầm là mã đơn vị).
- 2026-12-01 scope trong units.toml cho thư mục màn (vd `man/setup/`) phải viết glob `man/setup/**`, không thì không khớp tệp con.
- 2026-12-01 `~/cfm-devops-console` trên Mac có tệp test rác của các phiên trước → chạy `shield.py check` trong bản sao sạch (rsync --delete vào thư mục tạm), đừng tin check ở thư mục chung.
- 2026-12-01 Authority (người dùng) quyết phát hành 2.0.1 KHÔNG chờ ký và không đủ check/e2e («oke phát hành đi»); AC-170 lỗi test đã biết; ô đếm Argo chưa xác nhận dữ liệu thật. 2.0.2 phải đóng các nợ này.
- 2026-12-01 Hook guard_commit đòi mã đơn vị cả ở commit trí nhớ → ghi mã AC của đợt.
- 2026-12-01 `gh` trên .203 chưa đăng nhập (không có ~/.config/gh) → `gh pr create` hỏng; người dùng phải `gh auth login` hoặc tạo PR trên web. git push qua libsecret vẫn chạy.
