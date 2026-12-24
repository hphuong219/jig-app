# Tự kiểm và thử tay — màn Jenkins

## Tự kiểm trước bàn giao (chạy, không viết, không sửa test)
- Luật: CLAUDE.md, «Cách làm từ bản sau 2.4.7», phần 2. Không e2e, không `shield.py check`, không Jenkins thật. Ghi cả kết quả lượt đầu.
- Test cũ đỏ vì AC cố ý đổi hành vi: báo nguyên kết quả cho QC phân xử, không bẻ mã cho xanh (AC-742).
- Luôn chạy: `make check-tinh`, rồi trong `tests/`: bat_bien, ranh_gioi, luong_cau; chạm cầu thì thêm pham_vi (khoảng 14 s). ⟨đọc Makefile, qc/AC-739.md⟩
- Nháp và bản chép để ở `../../jig-nhap/jenkins/` (tính từ gốc repo), không để chỗ khác; chạy test thì `TMPDIR` cũng trỏ vào đó.
- Xoá nháp bằng đường dẫn viết đủ, nhìn lại trước khi xoá; không `rm -rf` theo biến.
- Test màn ở `man/jenkins/tests/`. Bản đồ dưới đây tra từ `scope` trong units.toml ngày 23/12. ⟨đọc units.toml, TESTS⟩
- `jenkins_cfm.py` → jenkins_prod_tu_choi, jenkins_san_sang, jenkins_prod_nguon, jenkins_quyen, waiting_cum, waiting_song_song, bang_mot_vong, ke_hoach_song_song, tests/cum_prod
- `wf_cfm.py` → bang_mot_vong, replay_song_song, token_luong_chinh, jenkins_hang
- `wf.py` → ghi_bo_dem_bang, jenkins_hang, jenkins_replay, replay_song_song
- `waiting_read.py` → waiting_cum, waiting_song_song, waiting_quyen, token_luong_chinh, tests/cho_toi
- `client.py` → jenkins_san_sang, jenkins_quyen, waiting_quyen, jenkins_prod_nguon, waiting_cum, ghi_bo_dem_bang
- `man/jenkins/cau/jenkins.py` → khong_tu_duyet, jenkins_ghi_prod, jenkins_hang, jenkins_replay, ke_hoach_song_song, ghi_bo_dem_bang, tests/gop
- `jenkins.js`, `jenkins.css` → jenkins_midnight, jenkins_argo, jenkins_cot_pipeline, jenkins_frost_icon, jenkins_1_1_dom
- Cả màn khoảng 113 s (cộng giờ ở qc/AC-743.md, 22/12); lâu nhất là waiting_song_song 33 s và ke_hoach_song_song 18 s.

## Thử tay
- 2026-12-21 [AC-731] `waiting_read` không cần Jenkins: giả jig_cfg, to_chuc, du_an ở `sys.modules` trước import; `K.PAUSE_FILE` về thư mục nháp; gọi `read_cum(which, envs, K.Guarded(Fake(), …))`.
- 2026-12-02 GET `/tags?repo=<svc>` cần đúng Project hiện hành, không thì «This repo is not in the current project.» ⟨đọc man/git/cau/mr.py⟩

## Chưa đo thật
- 2026-12-02 [AC-342] Drawer Trigger chưa đo 1:1 trên WebKit thật (lead bỏ việc đo, 24/12); có thể lệch ở option thêm và `[data-tgl]`.
- 2026-12-08 [Q-B] Đọc quyền Jenkins PROD chưa chạy trên Jenkins thật. 24/12 Authority gật chụp màn một lần (tab PROD, và build PROD chờ duyệt ở Waiting).
