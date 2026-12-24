# Quyết định Authority còn hiệu lực — màn Jenkins

## Duyệt và gate
- 2026-12-02 [FR-176] Duyệt build rời màn Jenkins có chủ ý (Q-M3, D-52); chỉ còn link «Review in Waiting» (`#cho/jenkins`). Route `/duyet*` ở `man/cho`. ⟨đọc jenkins.js, man/cho/cau/__init__.py⟩
- 2026-12-03 [M-J12, PR #5] `MANUAL_APPROVE` = UAT, PREPROD, PROD: trigger xong trả `cho_duyet`, không autoapprove, không watch; Rebuild cũng vậy. ⟨đọc jenkins.py::run_batch⟩
- 2026-12-03 [PR #5] `AUTO_APPROVE` vẫn chứa UAT, PROD để Waiting duyệt được, không phải để Jenkins tự duyệt. ⟨đọc du_an.py::MANUAL_APPROVE⟩

## Rebuild (FR-224)
- 2026-12-02 [AC-343] Cầu tự đọc lại param gốc, không tin trang; lọc `PARAM_SEQ`. Job còn param khác thì `giong`=False, hộp không ghi «same parameters». ⟨đọc jenkins.py::original_params⟩
- 2026-12-02 [AC-343] Gate Rebuild chỉ kiểm RC_TAG, IMAGE_TAG khác rỗng (`gated=GATE_KEYS`); Trigger để `gated=None`, mọi giá trị qua gate. ⟨đọc jenkins.py::build_plan⟩
- 2026-12-02 [AC-344] Trang chỉ gửi `params` khi có ô khác gốc; env có gate thì RC_TAG, IMAGE_TAG chỉ giữ gốc hay rỗng; cầu là chốt cuối. ⟨đọc jenkins.js::rebuildFields⟩

## PROD và quyền
- 2026-12-08 [D-77, D-78] Bỏ phiên PROD. Mở tab PROD thì kiểm token trước; chưa sẵn sàng thì tắt nút ghi kèm lý do; quyền Build, Replay xét theo job. ⟨đọc PRD bo-phien-prod §2⟩
- 2026-12-08 [D-77] Lệnh đọc quyền nằm ngoài tạm ngừng 15 phút (như `kiem`). ⟨đọc jenkins_cfm.py⟩
- 2026-12-08 [Q-B, AC-602] Đọc quyền hai đường: A Blue Ocean (`start`→build, `configure`→replay), B link thanh bên HTML; không nhận ra → null. ⟨đọc quyen_doc.py⟩
- 2026-12-08 [AC-374] Input có `submitter`: người trong đó hoặc admin duyệt được; không có `submitter` thì cần quyền Job/Build. ⟨đọc quyen_doc.py::quyen_submit⟩
- 2026-12-08 [D-80, AC-412] Tab PROD theo URL Jenkins PROD, không theo Project khai PROD hay không. ⟨đọc client.py::envs⟩

## Nhịp đọc và skill
- 2026-12-16 [AC-684, D-F1, D-F3] POLL 45 s, Argo 30 s (tối đa 30 phút), TABLE_TTL 8 s; build xong thấy trên bảng ≤ 60 s, cần sớm hơn thì bấm Refresh. ⟨đọc jenkins.js, client.py⟩
- [D-131] Không sửa skill đã ghim `bo-skill/jenkins`; cần đổi thì xin Authority. ⟨đọc PRD giam-goi⟩
