# Cách chạy, xếp theo việc. Nháp và TMPDIR: `../../jig-nhap/qc/` tính từ gốc repo; không để gì của Jig ngoài thư mục chung đó

## Dựng bản trước AC và đột biến
- 2026-12-21 [thu] `git archive HEAD | tar -x -C ../../jig-nhap/qc/acNNN/x`, rồi `git show <sha> -- <tệp> | (cd x && patch -R -p1)`; chạy test từ trong x.
- 2026-12-21 [AC-734] Cây có mã AC khác chưa vào git: rsync cây (bỏ .git, .claude) sang nháp, chỉ thay tệp của AC bằng `git show <sha>:`. Thư mục MỚI, đừng rm -rf $BIEN.
- 2026-12-22 [AC-768] Các AC trước chưa vào git: giữ bản rsync của lần KIỂM trước làm mốc «trước AC».
- 2026-12-22 [thu] Đột biến song song: mỗi biến thể một cây (Mac: cp -Rc), 4 luồng, HOME và TMUX_TMPDIR tạm. diff -r cả cây rất chậm: so riêng tệp.

## Viết test rẻ
- 2026-12-21 [thu] Test cầu: vá hàm Python trong tiến trình rẻ hơn server giả; hai Project qua du_an.write + du_an.scope.
- 2026-12-21 [AC-734] «X xảy ra lúc con đang chạy»: cho con giả gọi X ngay bên trong; Event chỉ khi cần hai lượt song song.
- 2026-12-21 [thu] «Không gộp lượt đang bay»: giữ lượt A ở Event, chạy B, join(3); chỉ tốn giây khi đỏ.
- 2026-12-21 [AC-735] AC kế cùng cơ chế: thêm nhãn AC cho check() trong tệp test cũ; bien_lai đếm dòng ok mang đúng mã. Tệp không nhắc mã thì bien_lai từ chối.
- 2026-12-21 [tang] Test .py dưới man/ khai trong TESTS tự vào make check; test ở tests/ cần dòng trong tests/LOI. ⟨đọc Makefile::KT_MAN, ranh_gioi.py⟩
- 2026-12-22 [gia_ssh] Script Host: tests/gia_ssh.py chạy tại chỗ bằng sh, bash, dash, zsh, đếm lời gọi.
- 2026-12-23 [AC-770] Dữ liệu thật cho Compare: mã đã kéo ở ~/.cache/fa-cau/nguon; hỏi chủ màn đường dẫn, đừng dựng đồ giả theo lời tả.
- 2026-12-24 [AC-780] Thử bộ đọc mã JS: chạy mỗi mẫu hai bản, có và không có «;»; lượt đầu chỉ thử một bản nên xanh oan.
- 2026-12-24 [AC-780] Bộ đọc mã: cắt cụt mẫu ở mọi vị trí và biến đổi ngẫu nhiên (seed cố định) bắt văng và treo, dưới 1 phút.

- 2026-12-28 [ssh_cm] Nâng gói: dựng lại từ lockfile ở bản chép (npm ci --ignore-scripts, npm run dung) mất 1,5 s, so sha256. So Preview hai bản: chuỗi thẻ và chữ trên mọi .md của repo, không chỉ đếm tệp khác.
- 2026-12-28 [AC-792] Đột biến gói: sửa entry.js ở bản chép, esbuild ra ssh_cm.js của từng cây (cp -Rc), 4 luồng: 17 biến thể mất 95 s.
- 2026-12-28 [AC-792] wk_tab.swift có lệnh ime, chen, xoa; cần WK_KEY=1. Con trỏ đặt bằng getSelection trên .cm-line, gõ thêm «!» rồi so byte để biết vị trí.
- 2026-12-28 [AC-793] Thử hạn giờ không cần chờ thật: thay Date.now trong script nạp trước, chỉ cho nhảy khi hàm cần thử đang chạy. script giả bị bọc hàm nên phải gán lên window mới gọi được từ lệnh js.
- 2026-12-28 [ssh_cm] Đo giờ regex bằng JSC của máy (JavaScriptCore.framework, Helpers/jsc), không bằng node: V8 cho số khác. Mẫu làm chậm Preview không ghi vào repo.

## Test chập chờn
- 2026-12-23 [AC-456] Tái hiện: 32 bản song song + 24 tiến trình đốt CPU, đúng bản Node của CI; ra trong 1 phút trên Mac. Máy dùng chung thì KHÔNG đốt CPU.
- 2026-12-23 [retro] 5 lượt xanh chưa chứng gì: test đỏ 10% vẫn qua 5 lượt với xác suất 59%. Ghi số đỏ trên số lần chạy.

## Check dài
- 2026-12-22 [check] Mac: `caffeinate -i python3 .shield/core/shield.py check`, khoảng 13 phút; đừng nối lệnh sau, mã thoát sẽ là của lệnh cuối.
- 2026-12-24 [check] Máy Linux: bản chép HEAD, HOME giả, CHECK_J=4 mất 229 s. PATH thêm thư mục node thật; biome thì `ln -s` tới gói npm, chép tệp là hỏng. Script: `../../jig-nhap/qc/check-248/chay.sh`.
- 2026-12-24 [check] Lệnh quá 180 s bị chuyển xuống nền: chờ báo xong rồi mới chạy lệnh kế, kẻo hai lượt chồng nhau và cây đổi giữa check.
- 2026-12-24 [check] TMPDIR để đường ngắn: socket tmux và ssh quá khoảng 104 ký tự là hỏng. co_lap cố ý dùng /tmp, tự xoá lúc thoát.
- 2026-12-24 [thu] Trước khi xoá bản chép đủ cây cuối cùng: hỏi còn bản sao nào khác không. Cả cây từng mất chín phút sau khi tôi xoá một bản như vậy.
- 2026-12-22 [check] Chạy lẻ do.py (vài giây) và phép tĩnh trước: bắt lỗi units.toml và luật tĩnh sớm, đỡ một lượt.
- 2026-12-21 [check] make 3.x của Mac chạy tuần tự, dừng ở test đỏ đầu: test sau nó chưa chạy. ⟨đọc Makefile::SONG_CO⟩

## Mac, Swift, WebKit, e2e
- 2026-12-28 [pin] Máy Authority hay chạy pin: xem pmset -g batt trước; chạy tuần tự, taskpolicy -b cho lượt không đo giờ, đột biến chỉ chạy phần test liên quan (18 biến thể, 189 s, một luồng).
- 2026-12-28 [AC-793] Đổi lớp lọc: cắt hàm cũ và mới từ hai bản sh.js, chạy cùng mẫu trong WebKit, so tập thuộc tính. 30.000 mẫu mất dưới 1 phút.
- 2026-12-28 [cua so] wk_tab.swift nay nằm ngoài mọi màn hình; kiểm bằng CGWindowList 15 ms một lần, vì hoạt ảnh mở cửa sổ cũng lướt qua màn. WK_CHA=1: tự thoát khi test cha chết.
- 2026-12-28 [AC-793] Test đột biến ssh_cm: 27 biến thể, 4 luồng, 191 s. Script so hai bản dựng và 800.000 mẫu ngẫu nhiên chạy bằng jsc, dưới 1 phút.
- 2026-12-24 [tmux] TMUX_TMPDIR trỏ thư mục không có thì tmux lặng lẽ dùng socket thật ở /tmp. Tắt server thử theo đường `-S` như co_lap.py::_don.
- 2026-12-24 [thu] Thư mục nháp đặt tên theo mã AC: nhiều phiên QC chạy cùng lúc. `export TMPDIR=…` thành dòng riêng trong script, đừng đặt ở đầu lệnh.
- 2026-12-24 [an toàn] Dừng tiến trình theo PID mình đã mở, không lọc theo tên: lọc rộng giết cả việc khác. Phép đo dài thì ghi kết quả sau từng ca.
- 2026-12-24 [AC-786] Đo trang nối cầu thật chung một đồng hồ giả: bộ đo `../../jig-nhap/qc/qc-c/ca` (cau_dong_ho2.py, trang5.js, do6.py). Con số phụ thuộc pha thì đo nhiều pha.
- 2026-12-21 [mac] Mac không có timeout: bọc bằng python3 subprocess timeout=300; đo giây bằng time.time().
- 2026-12-22 [AC-737] mac.py chạy tại chỗ trên Mac trừ khi đặt SAS_JIG_SSH hay SAS_JIG_MAC; biên bản có `may`. ⟨đọc mac.py::tai_cho⟩
- 2026-12-22 [AC-762] Kiểm một vùng MARK của main.swift: tests/<x>.swift có `// GHEP: app/main.swift <khối>`, chạy qua bien_lai. ⟨đọc bien_lai.py::GHEP⟩
- 2026-12-22 [AC-752] wk_tab.swift có lệnh cho, chay; dựng -D CHON thì thêm chon, tha. Mẫu: tests/e2e_ssh_len_thu_muc_wk.sh. ⟨đọc wk_tab.swift⟩
- 2026-12-23 [AC-769] Trang SSH trên WebKit không cần sshd hay tmux: cầu trong tiến trình + wk_tab.swift, ~10 s. Mẫu man/ssh/tests/ssh_md_loc.py.
- 2026-12-22 [AC-764] Phiên hết hạn thật trong vài giây: đặt config.SSH_TIMEOUT hoặc CAU_SSH_HAN. Mẫu ssh_han_phien.py, e2e_ssh_han_tach_wk.sh. ⟨đọc config.py::SSH_TIMEOUT⟩
- 2026-12-22 [e2e] Mở bản thử của app: nạp tests/co_lap.sh trước, không thì xoá trắng nhật ký thật và chung tmux với Phiên đang mở.
- 2026-12-22 [e2e] e2e_thu.sh: THU_NHA=1 cho Host thử nhà riêng, cổng CONG riêng mỗi bài. Chrome headless riêng, --use-mock-keychain. ⟨đọc e2e_thu.sh⟩
- 2026-12-28 [e2e] Kiểm bộ lái wk_tab.swift: e2e_ssh_midnight_wk (CONG=8455, 100 s) cùng lúc với e2e_chon_wk (CONG=8471, 18 s, có phím thật). aws giả đứng đầu PATH, AWS_CONFIG_FILE=/dev/null, WK_CHA=1.

## Phát hành
- 2026-12-28 [phat-hanh] Số bản 2.4.10 không vướng: Sparkle so CFBundleVersion (giờ dựng), không so chữ 2.4.x; ghi chú lấy theo «## [2.4.10]» có ngoặc. ⟨đọc build-app.sh::JIG_SO⟩
- 2026-12-28 [check] shield check chính là make check rồi ghi CHECK.json: chạy một lượt là đủ cả hai. ⟨đọc shield.py::cmd_check⟩
- 2026-12-23 [phat-hanh] sj_dau.py phat-hanh luôn kèm `--tu <mốc bản trước>`: mốc mặc định đang là 2.4.3 vì tiêu đề các bản sau không khớp mẫu. ⟨đọc sj_dau.py::MOC_PH⟩
- 2026-12-22 [phat-hanh] --khong-chay ghi «xanh: bỏ qua» cho mọi AC, không phải lỗi: chạy receipt riêng. ⟨đọc sj_dau.py::buoc_xanh⟩
- 2026-12-21 [tang] Tầng phát hành không có mục Makefile: đi qua vỏ tests/e2e_*.sh nhắc mã AC, cổng đòi biên bản mac.py xanh.
- 2026-12-22 [e2e] capnhat, pyc_mac cần HOME thật; capnhat_mang không chạm Keychain: CA=402,403,404,406,633,634,636,638, khoảng 12 phút.
- 2026-12-22 [2.4.6] Kết quả từng bài e2e: phiếu qc/phat-hanh-2.4.6.md của PRD hạn Phiên SSH.
