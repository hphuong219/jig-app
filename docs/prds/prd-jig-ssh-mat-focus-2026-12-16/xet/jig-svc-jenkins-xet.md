# XÉT jig-svc-jenkins — «giảm xuống 45s» (mọi màn tự làm mới 45 s), đối chiếu origin/main dafe8d2

## 1. POLL 10 -> 45 chạm gì
Mã (man/jenkins/trang/jenkins.js):
- :13 `const POLL = 10` (chú thích FR-180) -> 45.
- :164 tip chip `Jig reads build status from Jenkins every 10 s` -> `every 45 s` (nên dựng từ POLL).
- :739 chú thích «Đọc lại 10 giây (FR-180)»; :767 JIG.poller(host, POLL, …) tự theo hằng, «next in Ns» do ui/jig.js:636-647 vẽ từ period -> không phải sửa lõi.
- nguon/jenkins/client.py:26 TABLE_TTL = 8: giữ (đệm < chu kỳ), chỉ sửa chú thích «đọc mỗi 10 giây». SM-M3 (≤6 lời gọi/phút) càng dễ đạt.
- man/jenkins/README.md:9 «Đọc lại 10 giây».
Test ghim 10 s:
- man/jenkins/tests/jenkins_midnight.test.cjs:118 (tip), :119 (`POLL === 10`), tên test :565 «chip đọc 10 giây». :569/:573 dùng regex `next in \d+s` -> không gãy.
- tests/khung_midnight.test.cjs:352-361, tests/khung_tac_vu.test.cjs:209 truyền 10 vào JIG.poller trực tiếp -> thử khung chung, KHÔNG gãy, không cần sửa.
- tests/e2e_jk_argo_wk.js:107-113 SM-JA2: ĐỎ chắc chắn. Kiểm `ms <= 20000` (Jenkins xong -> hàng Deployed); với 45 s ca xấu ≈ 45 + đệm 8 ≈ 53 s. Chờ 75 s (`cho(…,75)`) vẫn đủ. Phải đổi ngưỡng SM-JA2 và chú thích «đọc lại 10 giây».
PRD/quyết định:
- docs/prds/prd-jig-midnight-prototype-2026-11-30/prd.md:31, :61 (hằng số), :262 (chữ tip), :275-279 FR-180 «đọc lại mỗi 10 giây (góp ý §2)», :536 AC-273 «đọc 10 giây».
- docs/prds/prd-jig-jenkins-argo-mot-env-2026-11-27/prd.md:193, :257 SM-JA2 ≤ 20 s. 45 s mâu thuẫn trực tiếp với SM này -> Authority phải đổi SM-JA2 (đề xuất ≤ 60 s) hoặc nhận vi phạm.
- Hệ quả người dùng: build xong/chuyển trạng thái hiện chậm tới ~53 s; toast «deployed to» trễ tương ứng; Refresh vẫn tức thì.

## 2. Các nhịp khác
- Đồng hồ 1 s (:1004) và «x min ago» 30 s (:1002, AGO_MS): GIỮ. Chỉ đổi textContent ô có sẵn, không đọc mạng, không vẽ lại hàng.
- Lô đang chạy 3 s / lỗi 5 s (:849, :854): GIỮ. Theo dõi có hạn (chỉ khi lô dang_chay sau khi chính người dùng bấm Trigger), tắt khi xong.
- LOG_MS 2 s (drawer log) và PA_MS 1,5 s (C-PROD-1 dang_kiem): GIỮ, cùng lý do (chỉ khi người dùng mở/đang chờ).
- ARGO_MS 15 s (:18, :1003): đề xuất GIỮ 15 s. Nó cũng là theo dõi có hạn: chỉ đọc hàng vừa success đang chờ Argo, tự dừng ≤ 30 phút (ARGO_MAX_MS :19, :208, :222), và không đọc gì khi không có hàng 'watch'. Nhưng nếu POLL thành 45 s thì 15 s ở đây vô ích một nửa: hàng chỉ vào 'watch' sau khi poll thấy success.
  Phương án thay: đưa ARGO_MS lên 45 s cho đúng chữ «mọi màn 45 s» — người dùng chờ thêm tới 30 s mới thấy Live. Tôi nghiêng giữ 15 s; Authority chọn.
- Lỗ hổng phát hiện (liên quan lỗi focus, không phải nguyên nhân chính): argoTick :219 chỉ chặn `D().hidden`, không chặn màn Jenkins đang ẩn (poller thì chặn bằng `!host.getClientRects().length`, ui/jig.js:636). Đang ở màn SSH mà có hàng 'watch' thì cứ 15 s vẫn gọi /jenkins/argo và vẽ ô Argo. Đề xuất thêm `|| !host.getClientRects().length` vào :219 (S, trong phần mình). Đồng hồ 1 s và ago 30 s cũng chạy khi màn ẩn; chỉ đổi textContent, không lấy focus, có thể chặn tương tự cho sạch.

## 3. AC đề xuất
AC-a (Jenkins đọc lại 45 s): POLL = 45; tip chip «Jig reads build status from Jenkins every 45 s» dựng từ POLL; chú thích/README/TABLE_TTL ghi 45; test :118-119 đổi theo; e2e SM-JA2 ngưỡng theo quyết định mới.
  Falsifier: JIG.jenkins.POLL ≠ 45; chip ghi «10 s»; với mock timers, sau 44 s không có lời gọi /jenkins/hang thứ hai mà ở 45-46 s có (đọc sớm hơn 45 s hay không đọc ở 46 s thì sai); hộp mở vẫn paused như cũ.
AC-b (ARGO không đọc khi màn ẩn; tuỳ chọn): argoTick bỏ qua khi host không hiển thị.
  Falsifier: chuyển sang màn SSH với 1 hàng 'watch', đợi 30 s: có lời gọi /jenkins/argo thì sai; quay lại Jenkins: trong ≤ 15 s có lời gọi, thiếu thì sai.
Cỡ: S (AC-a + AC-b chung một commit cũng S).
Chạm: không lõi (ui/jig.js poller tự theo period), không stack. Chủ khác: chỉ tài liệu PRD (FR-180, SM-JA2) — cần Authority sửa/duyệt; tests/e2e_jk_argo_wk.js MỒ CÔI theo chu.py (../factory-agent-bo-nao/shield/chu.py ai) -> lead giao ai đổi ngưỡng SM-JA2. Waiting (cho.js POLL_S 30) và Explorer SSH 10 s là của jig-svc-cho / jig-svc-ssh.
