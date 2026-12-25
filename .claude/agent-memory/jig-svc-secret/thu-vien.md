# Thư viện của jig-svc-secret (không tự nạp)
Mỗi dòng: mở khi nào → điều cần biết.

## Test DOM giả (QC viết; tôi chỉ đọc khi nó đỏ)
- mở khi bộ chọn lỗi trong test → dom_gia ném lỗi với `:not()`; phần tử không có `el.type`, dùng getAttribute('type'). ⟨đọc tests/dom_gia.cjs::tachBoChon⟩
- mở khi so `disabled` sai → gán null thì giữ null (DOM thật ra false): kiểm `!disabled`. ⟨đọc dom_gia.cjs::Phan⟩
- mở khi textarea rỗng → dom_gia không lấy value từ nội dung thẻ. ⟨đọc dom_gia.cjs::phanTich⟩
- mở khi bấm ô ma trận không ăn → click() không nổi bọt, trang bắt ở rowsEl.onclick: test dùng bam(). ⟨đọc dom_gia.cjs::click⟩
- mở khi test chập chờn → setTimeout(…, 0) trong sm_do cần `await cho(30)`; vòng dò dừng trong t.after. ⟨đọc sm_do.test.cjs⟩
- mở khi bộ chọn env không lọc trong test → localStorage của sm_dung phải nhớ thật (Map). ⟨đọc sm_dung.test.cjs⟩
- mở khi lấy tên cột Matrix trong test → envDot cũng là <span> rỗng, lọc text rỗng. ⟨đọc sm_do.test.cjs::cols⟩
- mở khi `node --test` con báo 0 test → bỏ NODE_TEST_CONTEXT khỏi env của tiến trình con. ⟨đọc sm_so_golden.py::ENV⟩

## AWS giả
- mở khi giả phiên SSO trong sm_midnight.py → AWS_STS: het (mặc định), ok (ghi cache +60 phút), ok-giu (không ghi), treo. ⟨đọc sm_midnight.py::_STS⟩
- mở khi cần botocore thật mà không gọi AWS → sm_sso_mot_lan_that.py: AWS_ENDPOINT_URL về 127.0.0.1, JIG_BOTO_PY chọn python. ⟨đọc tệp đó⟩

## Mac, e2e, đo 1:1
- mở khi được giao e2e của màn → `CONG=8497 CHUP=<thư mục> /bin/bash man/secret/tests/e2e_sm_loc_wk.sh` trên Mac; KHO=1 chạy khô ở Linux. ⟨đọc đầu tệp⟩
- mở khi mac.py từ chối tệp e2e → nó chỉ nhận tests/e2e_*; e2e trong man/ cần vỏ ở tests/. ⟨đọc .sas-jig/shield/mac.py⟩
- mở khi đo 1:1 → `make do-1-1-mac MAN=secret TRANG_THAI=tat-ca CONG=8574` gọi từ Linux, tự ssh sang Mac; CONG từ 8571. ⟨đọc tests/proto/do_1_1_mac.sh⟩
- mở khi e2e tải lại iframe → contentWindow là cùng WindowProxy: nhận trang mới bằng dấu `__cu` đã mất. ⟨đọc e2e_sm_loc_wk.sh⟩
- mở khi sửa tests/e2e_gop_cau.sh (jenkins) → nó không có aws-config nên probe không mở tiến trình; `locate` của skill vẫn cần cho /sm/do. ⟨đọc sm.py::sm_measure⟩
- [?] mở khi cần biết account thật → 01/12: profile default giữ SIT/PT/UAT, aeh-preprod giữ PREPROD, aeh-prod-saas giữ PROD.

## Hook và worktree
- mở khi lệnh bash bị chặn vô cớ → guard_commit bắt mọi lệnh có `git … commit`, kể cả nằm trong chuỗi ssh. ⟨đọc .shield/hooks/guard_commit.py::COMMIT_RE⟩
- mở khi Edit bị chặn TWIN → guard_twin coi bản cùng tệp trong .claude/worktrees là song sinh: báo lead ghi dòng `twin`, không lách. ⟨đọc guard_twin.py::twins_local⟩
- mở khi được giao làm trong worktree → có lần tạo từ main dù đề bài nói release/x: so `git log -1` với SHA đề bài trước khi sửa.
