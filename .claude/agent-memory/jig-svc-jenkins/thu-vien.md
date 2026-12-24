# Thư viện — điều đã cất, không tự nạp

## Test DOM giả, đồng hồ giả
- 2026-12-16 [AC-684] mở khi test DOM giả ném TypeError bất đồng bộ: `argoTick` gọi `host.getClientRects()`, test phải vá `Phan.prototype.getClientRects`. ⟨đọc jenkins.js::argoTick⟩
- 2026-12-16 [AC-684] mở khi đổi `ARGO_MS`: `jenkins_argo.test.cjs` bắt hẹn giờ theo đúng 30000 ms, nhờ QC đổi theo. ⟨đọc tệp đó⟩
- 2026-12-16 [AC-684] mở khi cần đồng hồ giả: `t.mock.timers.enable` với setInterval, setTimeout, Date; không mock setImmediate. Mẫu: `jenkins_midnight.test.cjs`. ⟨đọc tệp đó⟩
- 2026-12-22 [AC-743] mở khi cần giả lỗi lạ của Jenkins: api/json `[]` không ném vì mã viết `x.result() or {}`; dùng `[1]` hay chuỗi. ⟨đọc wf_cfm.py::replay_one⟩

## Đo 1:1 với prototype
- 2026-12-02 [AC-344] mở khi `jenkins_1_1_dom` đỏ ở drawer Trigger: miễn trừ M-J13 ở `tests/proto/mien_tru.json` phủ hẹp («· on ENV», «Other ref…», `.jk-tgl`). ⟨đọc mien_tru.json⟩
- 2026-12-02 mở khi gặp mã M-J12, M-J13: M-J12 là «không tự approve», M-J13 là ô tag và hộp Rebuild. ⟨đọc PRD midnight-prototype §9⟩

## Thử trên Mac
- 2026-12-03 [?] mở khi chạy test trên Mac: rsync bản sao (trừ .git) vào `~/jig-check/sync-jenkins`, chạy `zsh -l < script`; Mac không có `timeout`.
- 2026-12-16 [?] mở khi test đỏ lạ trong phiên đã đăng nhập GitLab: chạy lại với `env -u` cho các biến `GITLAB_LOGIN_*`.
