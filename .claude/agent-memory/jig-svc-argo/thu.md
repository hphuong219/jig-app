# Thử — màn Argo

- 2026-12-02 e2e trên Mac qua mac.py, luôn đặt SAS_JIG_THU_MUC riêng để không đè ~/cfm-devops-console. (thay bản 02-12: rsync tay, mac-check.sh)
- 2026-12-02 [AC-326] Khuôn: `SAS_JIG_THU_MUC=jig-check/argo-<AC> CONG=86xx python3 .sas-jig/shield/mac.py e2e tests/e2e_argo_midnight_wk.sh`.
- 2026-12-02 Cổng đã dùng cho Argo: 8662, 8663 (đo 1:1), 8672, 8682 — chọn cổng 86xx khác khi chạy song song.
- 2026-12-02 make check dừng ở lỗi đầu (cả -k): xem phần còn lại bằng `make -n check` rồi chạy từng dòng trên Mac.
- 2026-12-02 [AC-319] Đo 1:1 chạy THẲNG từ .203: `MAN=argo TRANG_THAI=<tên> CONG=8663 bash tests/proto/do_1_1_mac.sh` (~15 s/trạng thái).
- 2026-12-02 [AC-319] KHÔNG dùng TRANG_THAI=tat-ca: nó ghi docs/.../do-1-1/argo.md (ngoài scope).
- 2026-12-02 [AC-324] Lệnh trên Mac qua ssh phải bọc `zsh -lc` (không thì không có node). Mac không có lệnh `timeout`.
- 2026-12-02 [AC-328] Thử SIT thật từ .203 không được: `osascript quit app "Jig"` qua ssh treo; argo_token trang-thai qua ssh trả co:false.
- 2026-12-02 [AC-328] Lý do: Keychain không đọc được ngoài phiên GUI. Thử SIT thật cần người dùng thoát/mở lại Jig và bấm tay.
