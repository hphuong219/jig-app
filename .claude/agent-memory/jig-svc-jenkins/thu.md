# Thử tay và test — màn Jenkins
- 2026-12-02 Mac: GET 127.0.0.1:8301/tags?repo=<svc> cần đúng Project hiện hành (không thì "This repo is not in the current project."); /mr trả repo của Project đang mở.
- 2026-12-02 [AC-344] jenkins_1_1_dom: so_dom không đáp /tags → callout .jk-tgl; miễn trừ M-J13 trong tests/proto/mien_tru.json phủ hẹp (« · on ENV», Other ref…, .jk-tgl).
- 2026-12-02 [AC-344] M-J13 đổi từ M-J12 khi sync jig-app; M-J12 nay là «không tự approve» của PR #5 — đừng nhầm.
- 2026-12-02 [AC-344] jenkins_1_1_dom đỏ thì exit 1 sau 500ms (trước treo); chạy ~30s.
- 2026-12-03 Test trên Mac: rsync bản sao (loại .git) vào ~/jig-check/sync-jenkins, chạy `zsh -l < script` (Mac không có `timeout`; `==` trong zsh -lc bị hiểu là lệnh).
- 2026-12-03 Bản sao có xung đột merge ngoài màn (cau/runner.py) thì gỡ dấu xung đột ở bản sao mới import được.
- 2026-12-21 [J-P1] Thử waiting_read không cần Jenkins thật: stub sys.modules jig_cfg/to_chuc(export_env,url,cluster,cluster_url)/du_an trước import, K.PAUSE_FILE về scratchpad, gọi read_cum(which, envs, K.Guarded(Fake(),…)).
