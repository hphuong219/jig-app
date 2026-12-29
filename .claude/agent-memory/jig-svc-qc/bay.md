# Bẫy, xếp theo tình huống. Hiếm gặp thì ở thu-vien.md

## Khi sắp ghi ĐẠT (cổng chung hay bị quên)
- 2026-12-23 [AC-703] Mỗi module cầu ≤ 800 dòng (bat_bien). Sát trần 23/12: setup midnight.py 794, sm.py 792, argo.py 781. ⟨đọc bat_bien.py::fr215_goi⟩
- 2026-12-22 [check] Biome format là bước đầu của make check, 0,02 s: chạy với mọi AC chạm js màn SSH. ⟨đọc Makefile::check-tinh⟩
- 2026-12-22 [ranh_gioi] Chạy trước, 0,7 s. Bắt: màn A nạp màn B (kể cả trong man/*/tests), const/let cột 0 ở tach.js, test chưa khai TESTS hay LOI. ⟨đọc ranh_gioi.py⟩
- 2026-12-22 [AC-741] Mã ghi runner.memory, tạo luồng hay pool: luong_cau L1–L6, miễn trừ đếm đúng số ở MIEN. ⟨đọc luong_cau.py::MIEN⟩
- 2026-12-22 [AC-742] Cache cấp module mới trong cầu hay jenkins_cfm: pham_vi AC-201 đòi có dòng trong pham-vi.md. ⟨đọc pham_vi.py::BANG⟩
- 2026-12-22 [AC-760] Chuỗi tiếng Việt mới trong Python của cầu, kể cả nhật ký, làm đỏ ssh_luu AC-32 (44 s) trừ khi nằm trong LOG_FILE. ⟨đọc ssh_luu.py::LOG_FILE⟩
- 2026-12-22 [check] Receipt phải trỏ tệp test hay có assert/kiem/test, và tệp đó phải nhắc mã AC (P-FIT-J-DO). ⟨đọc bo_do.py::do_phep_do⟩
- 2026-12-22 [skip] Script hồi quy phải in số ca skip; có 5 skip sẵn ở cong_cu_trang.test.cjs.

## Khi test đỏ mà chưa rõ do ai
- 2026-12-22 [song] Cây có diff chưa vào git của AC khác: chạy lại trên bản «trước AC này» và HEAD sạch rồi mới quy lỗi. Dựng bản nháp ngay lúc đó.
- 2026-12-22 [tech-debt] HEAD có thể đổi giữa phiên khi lead đóng gói AC khác: so diff --stat trước khi kết luận.
- 2026-12-22 [mac] Máy ngủ giữa check hay e2e làm sai mọi trần giờ (sm_midnight AC-355 «128..130 phút»): chạy dưới caffeinate -i. `pmset -g log` có thể treo.
- 2026-12-22 [ranh_gioi_loi] Đỏ sẵn 23/24 ở ca setup: bản chép thiếu docs của PRD bỏ phiên PROD, không phải do Argo. ⟨đọc ranh_gioi_loi.py, setup_proto.test.cjs⟩
- 2026-12-22 [argo_log] AC-259 đỏ khi hai lần Download rơi vào hai phút (tên theo %Y%m%d-%H%M). ⟨đọc argo_log.py::tên tệp⟩
- 2026-12-21 [AC-717] Xanh máy này, đỏ máy kia: test viết trên Linux giả định /srv và Project thật. Dùng HOME và thư mục tạm cho cả tiến trình cha.
- 2026-12-22 [mac] Receipt mac.py trỏ thẳng kịch bản *_wk.sh thì đỏ «T: unbound variable»: phải qua vỏ _mac.sh gọi e2e_thu.sh. ⟨đọc e2e_thu.sh⟩
- 2026-12-28 [hẹn giờ] Node gọi setTimeout sớm 1 ms so với Date.now (~9%), WebKit không: mã xét lại bằng Date.now thì đỏ lác đác. Đã chặn ở sh_nap.cjs; bộ nạp trang khác chưa.
- 2026-12-28 [hẹn giờ] Ép sớm: rút 600 còn 599 vẫn xanh (Node trễ bù lại); phải chờ tới đúng hạn trừ 1 ms rồi mới gọi, khi đó đỏ 10/10.
- 2026-12-24 [chập chờn] replay_song_song AC-692 đỏ khi máy tải nặng (mốc 0,2 s).
- 2026-12-22 [auto] Lệnh chạy loạt node --test bị chế độ auto chặn: không lách bằng bước nhỏ; ghi «chưa chạy» và xin Authority.

## Khi viết test hay đồ giả
- 2026-12-22 [AC-740] Đồ giả phải giống bản thật: skill giả ném SystemExit, còn die() thật in stderr rồi sys.exit(1). ⟨đọc jenkins.py::die⟩
- 2026-12-22 [AC-752] API trình duyệt giả phải đối chiếu WebKit thật: WebKit bỏ tệp ẩn và symlink khi chọn hay thả thư mục, test node vẫn xanh.
- 2026-12-21 [AC-703] Quét tệp thì dùng glob; mã hay bị tách tệp, danh sách cố định sẽ xanh vô nghĩa. ⟨đọc sm_xuat_nen.py⟩
- 2026-12-22 [AC-739] Vá ở ranh tiến trình con (gl.run), không vá theo tên hàm đọc: chủ đổi hàm là đỏ giả. ⟨đọc cho_duyet.py⟩
- 2026-12-22 [AC-745] Đừng đòi `is` với bản sao hợp lệ; đòi kiểu, args và nguyên nhân gốc.
- 2026-12-22 [AC-768] Chạm khoá nội bộ mới bằng k["x"] làm falsifier đỏ vì KeyError, không vì hành vi: dùng .get.
- 2026-12-23 [AC-772] DOM giả không biến `<img/onerror=1>` thành thẻ nên ca escape xanh oan: dùng `<i>X</i>`.
- 2026-12-23 [AC-456] fastTimers + until chỉ chờ được trạng thái CUỐI; trạng thái sống một nhịp thì dùng t.mock.timers. ⟨đọc setup_midnight.test.cjs::denKhi⟩
- 2026-12-22 [AC-742] Đặt lại cache giữa các ca theo dạng dict, không theo tên biến.
- 2026-12-22 [thu] Test ở man/*/tests nạp tests/gia_*.py bằng sys.path.append, không insert(0): tests/do_may.py che bản gốc.
- 2026-12-23 [AC-769] gia_ssh giữ HOME của cầu (co_lap): tệp của Host giả để ở os.environ["HOME"].

- 2026-12-24 [AC-787] Hàng mẫu có giờ cập nhật bằng nhau thì thứ tự bảng lật theo mili giây, test đỏ vài phần trăm: cho mỗi hàng cách nhau một phút.
- 2026-12-24 [AC-787] node --test có lỗi ngầm (unhandledRejection) thì chạy ca sau khi ca trước còn dở, số liệu lẫn nhau: soi thì mỗi cảnh một tiến trình.
- 2026-12-24 [AC-786] DOM giả không có MutationObserver nên keepFocus không chạy: báo mất focus oan. Đo lại trên Chromium. ⟨đọc ui/jig.js::keepFocus⟩
- 2026-12-24 [AC-787] Đồng hồ giả: thay `module.time`, đừng vá time.sleep toàn cục (vòng chờ tiến trình con cũng đẩy đồng hồ).

- 2026-12-28 [AC-792] Script giả nạp ở atDocumentStart có `const $` làm script chung của trang (cũng `$`) không chạy, test vẫn xanh: bọc script trong hàm.
- 2026-12-28 [AC-792] Đột biến bỏ ⌘S trong trình soạn vẫn xanh vì trang tự bắt ⌘S: tương đương với người dùng, không phải thiếu ca. ⟨đọc sh.js::saveFile(curTab())⟩

## Khi dựng ca đua
- 2026-12-21 [dua] Đua song song: điểm hẹn (Condition, Event) trong giả lập; mã cũ đỏ chắc chắn, mã vá chỉ tốn một trần. Không dùng sleep.
- 2026-12-21 [AC-730] Khe «xong func, chưa _settle»: gán runner._settle; kiểm _flights rỗng để chắc đúng khe. ⟨đọc runner.py::_settle⟩
- 2026-12-21 [AC-730] Luồng chính giữ du_an.guard thì luồng khác đừng gọi du_an.scope: treo. ⟨đọc du_an.py::scope⟩
- 2026-12-22 [AC-745] Người chờ single-flight đã vào hẳn: cho_toi(t, "wait"), không phải "_single_flight". ⟨đọc dem_the_he.py::cho_toi⟩
- 2026-12-22 [AC-744] Refresh sau ghi: giả runner.run theo tên lệnh, lượt thứ n chờ Event, join(2); mã cũ gộp lượt nên đỏ.
- 2026-12-22 [AC-750] Ghi chen giữa lượt đọc: hàm đọc giả đọc xong rồi mới gọi http() của cầu, sau đó mới trả.
- 2026-12-22 [AC-738] Trang JS lượt đọc chậm: route giả trả Promise giữ lại (q.giu, q.nha), không trễ thật. ⟨đọc cho_midnight.test.cjs⟩
- 2026-12-23 [AC-772] sm.start_compare chạy trong du_an.scope; chờ theo `luc` của kết quả, không chờ `dang`.

## Khi chạy đột biến
- 2026-12-22 [thu] Khôi phục tệp trong finally: đột biến sót trên đĩa bị lượt sau đọc nhầm làm gốc.
- 2026-12-21 [AC-732] Đột biến qua sys.modules[__name__] vỡ khi test nạp bằng spec_from_file_location: lỗi của đột biến, không phải của test.
- 2026-12-23 [AC-456] Đột biến «poll mãi» làm node --test treo: giới hạn số vòng.
- 2026-12-23 [AC-769] Đột biến lọt lượt đầu nghĩa là thiếu ca: thêm ca rồi chạy lại cả bộ. Trần giờ phải dưới số của đột biến chậm nhất.
- 2026-12-22 [memo] Bỏ new=True ở runner.memo là đột biến tốt: memo trả bản cũ còn hạn và không ghi. ⟨đọc runner.py::memo⟩

## Khi gõ lệnh
- 2026-12-23 [hook] Hook chỉ chặn lệnh Bash có «git» rồi «commit» trong cùng một đoạn lệnh, không phải mọi lệnh có chữ đó. ⟨đọc guard_commit.py::COMMIT_RE⟩
- 2026-12-22 [thu] zsh: glob không khớp làm hỏng cả lệnh (dùng find); không tách từ $T (dùng ${=T}).
- 2026-12-22 [thu] Heredoc có `${…}` bị chốt an toàn chặn nhầm: sửa tệp bằng Edit.
- 2026-12-22 [thu] tests/duong_ghi_cau.py là cầu chờ stdin, không phải test: chạy trần là treo. ⟨đọc duong_ghi_cau.py⟩
- 2026-12-28 [ssh_cm] Mã viết tay bắt chước trình duyệt: ngoài đọc mã, quét ngẫu nhiên trong WebKit thật và đo thời gian; quét ra ca mà đọc mã không thấy.
- 2026-12-28 [quet] Bộ sinh ngẫu nhiên kiểu nhân rồi & 0x7fffffff trong JS bị lặp chu kỳ, quét 100 s mà nghèo mẫu. Dùng Math.imul, và nhìn xem mẫu in ra có lặp không.
- 2026-12-28 [wk_tab] Lệnh chay đổi chữ có dấu sang dạng tách dấu: nội dung tệp tạo bằng chay thì dùng ASCII.
- 2026-12-28 [quet] Lượt quét hết giờ mà không in gì: xem CPU của WebContent trước. Gần 0 là script của tôi hỏng (node --check trước khi chạy), không phải mẫu làm treo.
- 2026-12-28 [quet] Trang báo tên mẫu về cầu thử bằng XHR đồng bộ TRƯỚC khi dựng thì biết đúng mẫu nào làm đứng. Tệp nháp khác nhau mỗi hoa thường sẽ ghi đè nhau trên ổ Mac.
