# Thử màn Git

- 2026-12-02 [XÉT perf] Đo trên Mac: GET chỉ cần Host đúng; lấy ws/project từ `curl 127.0.0.1:8301/workspace` (khoá `dang.ma`, `dang.du_an`).
- 2026-12-02 [XÉT perf] Gửi kèm `X-Jig-Project`/`X-Jig-Workspace`; `&moi=1` ép đọc lạnh. Mẫu: đo 3 state ds + 2 lần /git/mr/xem.
- 2026-12-02 [AC-345] mac.py e2e rsync vào ~/cfm-devops-console chung với phiên khác: kiểm `ps` trên Mac, có e2e khác thì chờ (có trần) rồi chạy.
- 2026-12-02 [AC-347] GitLab giả có GL_TRE (giây/lời gọi) để đo đọc song song; test thời gian dùng 0,4 s, ngưỡng 4×.
- 2026-12-02 [AC-346] Không lấy được token GitLab qua ssh (Keychain khoá): chẩn đoán gl_cmd qua cầu (curl /git/mr/ds), đọc doc_gop.
- 2026-12-02 [AC-346] Sửa nóng một tệp: chép vào /Applications/Jig.app/Contents/Resources/cau/nguon/gitlab/; cầu chạy gl_cmd mỗi lượt, không cần mở lại app.
- 2026-12-02 [AC-346] osascript quit Jig qua ssh có thể AppleEvent timeout.
