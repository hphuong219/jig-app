# make check: chạy được trên .203, không cần trình duyệt hay Mac.
PY := devops_cau.py $(wildcard cau/*.py man/*/cau/*.py nguon/*.py nguon/*/*.py) devops_xuat.py jenkins_cfm.py doi_chieu_env.py kiem_env.py argo_sso.py argo_token.py jig_cfg.py jig_move.py do_may.py to_chuc.py du_an.py cai_dat.py
PY += jig_check.py jig_mr.py tests/jig_check.py  # FR-97, FR-99: jig check ngoài app
PY += keychain.py tests/keychain.py tests/fake_security.py  # FR-100: token trong Keychain
PY += quet_kha_nang.py doc_env_node.py khuon_env.py tests/quet_kha_nang.py tests/doc_env_node.py tests/cmp_khuon.py tests/cmp_loi.py  # FR-141 đến FR-146: Compare with code cho Project khác

# Biome định dạng JS màn SSH (FR-72, ADR-5). Bản ghim tải bằng `sh tools/cong-cu.sh`; thiếu thì make check DỪNG và nói cách cài.
BIOME := $(word 1,$(shell sh tools/cong-cu.sh in))
CO_BIOME = @test -x "$(BIOME)" || { echo "make: thiếu $(BIOME). Chạy: sh tools/cong-cu.sh" >&2; exit 1; }

# AC-687: make check = phần tĩnh tuần tự (check-tinh), rồi mọi test chạy song song (check-song): mỗi test một đích kt/…,
# make con -j$(CHECK_J) -O (log mỗi test liền một khối; test đỏ → make báo «*** [Makefile:N: kt/<test>] Error» và thoát ≠ 0).
# CHECK_J mặc định nproc/2, tối đa 8 (.203 dùng chung); đặt tay: make check CHECK_J=1 (tuần tự), make check CHECK_J=4. Thêm -k để chạy hết rồi mới báo.
# GNU make 3.x (make của macOS) không có -O: tự chạy tuần tự. Test mới: thêm đích «kt/tests/<tệp>.py:» + dòng «<tab>python3 tests/<tệp>.py» (tests/ranh_gioi.py đọc dòng đó),
# hoặc khai ở man/<màn>/tests/TESTS (đích kt/man/… tự sinh). Mọi đích kt/… tự vào check-song (đọc từ chính Makefile này).
CHECK_J ?= $(shell n=$$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2); n=$$((n / 2)); [ $$n -lt 1 ] && n=1; [ $$n -gt 8 ] && n=8; echo $$n)
KT_MAN := $(addprefix kt/,$(shell sed 's/\#.*//' man/*/tests/TESTS | grep -o '^man/[^ ]*\.py'))
KT_GOC := $(shell sed -n 's/^\(kt\/[^ :]*\):.*/\1/p' $(lastword $(MAKEFILE_LIST)))
KT_DAI := kt/man/ssh/tests/ssh_gitlab_login.py kt/tests/ssh_luu.py kt/man/secret/tests/sm_midnight.py kt/node-man  # chạy lâu nhất (đo .203): khởi trước cho ngắn đường găng
KT := $(filter $(KT_DAI),$(KT_MAN) $(KT_GOC)) $(filter-out $(KT_DAI),$(KT_MAN) $(KT_GOC))
SONG_CO := $(if $(filter 3.%,$(MAKE_VERSION)),-j1,-j$(CHECK_J) -O)

check: check-tinh check-song

check-song:  # AC-687: mọi test, song song
	@echo "check-song: $(words $(KT)) test, $(SONG_CO)"
	@$(MAKE) --no-print-directory $(addprefix -f ,$(MAKEFILE_LIST)) $(SONG_CO) kiem-song

kiem-song: $(KT)

$(KT_MAN): kt/%:  # FR-215: test Python của từng màn (khai ở man/<màn>/tests/TESTS)
	python3 $*

check-tinh:  # AC-687: phần tĩnh, tuần tự (định dạng, cú pháp)
	$(CO_BIOME)
	"$(BIOME)" format
	python3 -c "import ast,sys; [ast.parse(open(f,encoding='utf8').read(),f) for f in sys.argv[1:]]" $(PY) tests/bat_bien.py tests/dem_the_he.py tests/luong_cau.py tests/capnhat_appcast.py tests/phien_ban.py tests/pyc_cache.py tests/ssh_luu.py tests/ssh_cay.py tests/ssh_giu.py tests/ssh_su_kien.py tests/pty_cau.py tests/pty_mac_dinh.py tests/ui_kiem.py tests/cai_dat.py tests/cong_cu_moi.py tests/do_may.py tests/to_chuc.py tests/tach_cau.py tests/tach_fe.py tests/nguon_cau.py tests/sm_dien.py tests/sm_prod.py tests/bo_skill.py tests/goi_du.py tests/ket_noi.py tests/ma_tran.py tests/bo_vai.py tests/xac_nhan.py tests/hoi_claude.py tests/cho_toi.py tests/workspace.py tests/pham_vi.py tests/gop.py tests/git_quen_waiting.py tests/thay_doi.py tests/cum_prod.py tests/jenkins_bang.py tests/argo_commit.py tests/argo_why.py tests/argo_log.py tests/argo_xoa.py tests/argo_hoi.py tests/jk_argo_loi.py tests/e2e_jk_argo_kho.py tests/touch_id.py tests/skill_replay.py tests/chuyen_thu_muc.py tests/chuyen_thu_muc_loi.py tests/ranh_gioi.py tests/ranh_gioi_loi.py tests/chay_test.py tests/kiem_mau.py tests/kiem_icon.py tests/proto/so.py tests/check_song.py
	node --check app/terminal_ime.js
	node --check app/phim.js
	for f in man/ssh/trang/js/*.js; do node --check $$f || exit 1; done
	node --check man/ssh/trang/tach/tach.js
	for f in ui/*.js man/*/trang/*.js tests/proto/*.js tests/proto/*.cjs; do node --check $$f || exit 1; done  # ui/jig.js, ui/brand.js là module ES (FR-169): node tự nhận
	node --check argo_login.cjs

kt/tests/ranh_gioi.py:
	python3 tests/ranh_gioi.py  # FR-215, AC-313: ranh giới giữa các màn
kt/tests/kiem_icon.py:
	python3 tests/kiem_icon.py  # FR-168, FR-169: chỉ bộ icon của prototype (JIG.icon, JIG.brand), không SVG tay, không emoji trong man/*/trang
kt/tests/kiem_mau.py:
	python3 tests/kiem_mau.py  # FR-167, AC-260: 0 mã màu thô ngoài ui/theme/ và ui/brand.js
kt/tests/bat_bien.py:
	python3 tests/bat_bien.py
kt/tests/luong_cau.py:
	python3 tests/luong_cau.py  # D-129, AC-713: luật luồng của cầu
kt/tests/capnhat_appcast.py:
	python3 tests/capnhat_appcast.py  # FR-253, AC-404: hai appcast một zip, phat-hanh.sh --appcast (bash thuần)
kt/tests/phien_ban.py:
	python3 tests/phien_ban.py  # FR-251, AC-406: /phien-ban báo so (JIG_SO) để app nhận ra cầu mồ côi khác bản
kt/tests/pyc_cache.py:
	python3 tests/pyc_cache.py  # FR-270, AC-501: PYTHONPYCACHEPREFIX tuyệt đối, ngoài bundle
kt/tests/ssh_luu.py:
	python3 tests/ssh_luu.py
kt/tests/ssh_giu.py:
	python3 tests/ssh_giu.py
kt/tests/ssh_cay.py:
	python3 tests/ssh_cay.py
kt/tests/ssh_su_kien.py:
	python3 tests/ssh_su_kien.py
kt/tests/ui_kiem.py:
	python3 tests/ui_kiem.py
kt/tests/cai_dat.py:
	python3 tests/cai_dat.py
kt/tests/cong_cu_moi.py:
	python3 tests/cong_cu_moi.py
kt/tests/do_may.py:
	python3 tests/do_may.py
kt/tests/to_chuc.py:
	python3 tests/to_chuc.py  # AC-171: địa chỉ của tổ chức, HTTPS giả trên loopback (cần openssl)
kt/tests/pty_cau.py:
	python3 tests/pty_cau.py  # AC-131: WebSocket RFC 6455, chặn Host/Origin/cookie, tmux thật (cần tmux)
kt/tests/sm_prod.py:
	python3 tests/sm_prod.py  # FR-139, AC-210: PROD có tệp làm việc, bản dựng tay được giữ, chốt PROD còn nguyên (skill AWS giả)
kt/tests/bo_skill.py:
	python3 tests/bo_skill.py  # 1.21: skill đóng vào app lấy từ bo-skill/ của repo, sha256 ghim, mã nguồn không có skills/
kt/tests/goi_du.py:
	python3 tests/goi_du.py  # 1.21: gói app có đủ module gốc mà mã trong gói import hay gọi theo tên tệp (build-app.sh chép theo danh sách tay)
kt/tests/sm_dien.py:
	python3 tests/sm_dien.py  # AC-190: Fill báo field không mặc định, kết quả Compare tách theo chế độ
kt/tests/ket_noi.py:
	python3 tests/ket_noi.py  # FR-104: trạng thái kết nối dùng chung, skill giả
kt/tests/ma_tran.py:
	python3 tests/ma_tran.py  # FR-103: ma trận kiểm env từ kết quả Compare with code
kt/tests/bo_vai.py:
	python3 tests/bo_vai.py  # FR-173, AC-266: bỏ vai và hai khoá theo vai; ghi PROD cần phiên PROD (thay tests/vai.py)
kt/tests/xac_nhan.py:
	python3 tests/xac_nhan.py  # FR-171, AC-264: luật xác nhận ở cầu, gửi thẳng (mã chỉ Jenkins, Waiting, API env thấp; gõ env)
kt/tests/hoi_claude.py:
	python3 tests/hoi_claude.py  # FR-107, FR-111: Ask Claude about a failure ở cầu
kt/tests/cho_toi.py:
	python3 tests/cho_toi.py  # FR-50: Waiting on me gom mọi Project ở cầu
kt/tests/workspace.py:
	python3 tests/workspace.py  # FR-129 đến FR-131: workspace ở cầu, Waiting theo workspace
kt/tests/pham_vi.py--khong-bat-buoc:
	python3 tests/pham_vi.py --khong-bat-buoc  # FR-133: trang chưa gửi header
kt/tests/pham_vi.py:
	python3 tests/pham_vi.py  # FR-133, FR-134: phạm vi Project ở cầu, 1 000 yêu cầu đồng thời (SM-W3), skill giả trên loopback
kt/tests/gop.py:
	python3 tests/gop.py  # FR-135 đến FR-137: trang và cửa sổ biết Project, workspace; đọc gộp, ghi tách ở cầu
kt/tests/git_quen_waiting.py:
	python3 tests/git_quen_waiting.py  # AC-748 (P4), AC-750: ghi MR ở Git làm Waiting đọc lại GitLab của Project, không chờ 300 s
kt/tests/thay_doi.py:
	python3 tests/thay_doi.py  # FR-53: thay đổi sắp duyệt (skill giả, runner giả)
kt/tests/cum_prod.py:
	python3 tests/cum_prod.py  # FR-122: Jenkins, Argo PROD ở địa chỉ riêng, token PROD, chốt chặn cụm
kt/tests/jenkins_bang.py:
	python3 tests/jenkins_bang.py  # FR-160, FR-161: duration, causes trong cùng lời gọi; /toi
kt/tests/argo_commit.py:
	python3 tests/argo_commit.py  # FR-164, AC-250: commit từ image tag (GitLab giả), đệm theo tag và revision ở cầu
kt/tests/argo_why.py:
	python3 tests/argo_why.py  # FR-163, FR-165, AC-251 đến AC-253: câu health, Why? ba phần đầu, che secret (Argo giả trên loopback)
kt/tests/argo_log.py:
	python3 tests/argo_log.py  # FR-165 phần 4, AC-251 đến AC-253, AC-259: Pod logs, Show full, Download đã che (skill argo thật, Argo giả, HOME tạm)
kt/tests/argo_xoa.py:
	python3 tests/argo_xoa.py  # FR-166, AC-256 đến AC-258: Actions xoá Secret, pod; can-i, 403, mã 5, quá trần (skill argo thật, Argo giả)
kt/tests/argo_hoi.py:
	python3 tests/argo_hoi.py  # FR-165 Ask Claude: câu hỏi dựng ở cầu đã che, clipboard, Terminal chạy claude (osascript, claude giả; skill argo thật, Argo giả)
kt/tests/argo_sync.py:
	python3 tests/argo_sync.py  # FR-127: Sync một app Argo, Argo giả trên loopback, skill giả, không Keychain thật
kt/tests/chuyen_thu_muc.py:
	python3 tests/chuyen_thu_muc.py  # FR-140, AC-211: chuyển thư mục dữ liệu một lần, HOME giả, đủ ca biên
kt/tests/quet_kha_nang.py:
	python3 tests/quet_kha_nang.py  # FR-141, AC-212: bộ quét khả năng Compare with code của một repo, repo mẫu tự dựng
kt/tests/doc_env_node.py:
	python3 tests/doc_env_node.py  # FR-142: bộ đọc env Node/TS từ mã, không chạy node
kt/tests/cmp_khuon.py:
	python3 tests/cmp_khuon.py  # FR-141 đến FR-146: khuôn theo Project, Compare và Fill cho Project khác, ClassForMe không đổi (GitLab giả, skill giả)
kt/tests/keychain.py:
	python3 tests/keychain.py  # FR-100: token trong Keychain, security giả (không chạm Keychain thật)
kt/tests/jig_check.py:
	python3 tests/jig_check.py  # FR-97, FR-99: jig check ngoài app (Compare with code thật, GitLab giả trên loopback, cần git)
kt/tests/touch_id.py:
	python3 tests/touch_id.py  # FR-102: Touch ID thay mã ở cầu, phần app đọc bằng chữ
kt/tests/skill_replay.py:
	python3 tests/skill_replay.py  # D-24: lệnh replay của skill jenkins đi kèm Jig, Jenkins giả trên loopback
kt/tests/pty_mac_dinh.py:
	python3 tests/pty_mac_dinh.py  # AC-185: pty là mặc định, CAU_TERM=ttyd lui về; thiếu ttyd không chặn ở pty
kt/tests/memo_gop.py:
	python3 tests/memo_gop.py  # FR-226, AC-348, AC-349: memo gộp lượt đọc trùng khoá; bản cũ + làm mới nền cho khoá khai cu_toi_da
kt/tests/dem_the_he.py:
	python3 tests/dem_the_he.py  # FR-318, AC-712: đệm có thế hệ theo khoá
kt/tests/hang_cho.py:
	python3 tests/hang_cho.py  # FR-270, AC-500: cầu đặt hàng chờ kết nối 128, GET /phien-ban < 500 ms khi dồn
kt/tests/tac_vu.py:
	python3 tests/tac_vu.py  # D-102, AC-474: sổ tác vụ X-Jig-Task, POST /tac-vu/huy, child_run
kt/tests/tac_vu_http.py:
	python3 tests/tac_vu_http.py  # D-102, AC-475: runner.open_url ngắt được theo id tác vụ
kt/tests/ma_nho.py:
	python3 tests/ma_nho.py  # FR-88, AC-184, AC-616: nhớ mã xác nhận trong phiên (cầu thật, đồng hồ giả)
kt/tests/du_an_prod.py:
	python3 tests/du_an_prod.py  # AC-411, AC-418, AC-422
kt/tests/du_an_tim_ten.py:
	python3 tests/du_an_tim_ten.py  # FR-291, AC-554: /du-an/tim tên repo trần
kt/tests/khung_huy.py:
	python3 tests/khung_huy.py  # AC-486
kt/tests/nhat_ky_prod.py:
	python3 tests/nhat_ky_prod.py  # AC-371, AC-389
kt/tests/ssh_go_lai.py:
	python3 tests/ssh_go_lai.py  # AC-193 (FR-95): đang cuộn tmux thì gõ tới shell, không mất (khai ở man/ssh/tests/TESTS; vòng TESTS chỉ nhận man/…)
kt/tests/check_song.py:
	python3 tests/check_song.py  # AC-687: check song song giữ đủ tập test, test đỏ làm check đỏ
kt/tests/sj_dau_phat_hanh.py:
	python3 tests/sj_dau_phat_hanh.py  # AC-736: cổng phat-hanh đòi e2e khi nguồn trong scope đổi sau mốc
kt/tests/mac_tai_cho.py:
	python3 tests/mac_tai_cho.py  # AC-737: mac.py e2e/giao chạy tại chỗ trên Mac khi không đặt SAS_JIG_SSH/SAS_JIG_MAC
kt/node-tests:
	node --test tests/*.test.cjs
kt/node-man:
	node --test man/*/tests/*.test.cjs  # FR-215: test node của từng màn (khai ở man/<màn>/tests/TESTS)
kt/sas-jig-do:
	python3 .sas-jig/shield/do.py .  # sas-jig

test: check  # FR-215: make test là make check (có ranh-gioi)

ranh-gioi:  # FR-215, AC-313: màn không nạp chéo, nguon/ và ui/ không nạp man/, đường khai đúng màn và có phạm vi, CSS có tiền tố, JS chỉ JIG.<màn> (nợ 1.22 ở man/<màn>/tests/ranh_gioi_no.json), mọi test có chủ; bộ icon của prototype (tests/kiem_icon.py)
	python3 tests/ranh_gioi.py
	python3 tests/kiem_icon.py

kiem-mau:  # FR-167, AC-260, SM-M2: 0 mã màu thô ngoài ui/theme/*.css và ui/brand.js (9 màu hãng)
	python3 tests/kiem_mau.py

do-1-1:  # PRD Midnight §8: đo 1:1 prototype ‖ Jig cho một màn ở 1440×900 và 1180×760 (P1, P2, P4; Chrome headless, cầu thử, đồ giả). Vd make do-1-1 MAN=khung TRANG_THAI=palette
	MAN=$(MAN) TRANG_THAI=$(TRANG_THAI) bash tests/proto/do_1_1.sh

do-1-1-mac:  # PRD Midnight §8 trên Mac bằng WebKit (từ .203: rsync bản làm việc, ssh tailscale, khoá lockf, kéo JSON về build/do-1-1/). Vd make do-1-1-mac MAN=argo TRANG_THAI=tat-ca; MAN=tat-ca đo cả chín; TU_KIEM=1 tự kiểm công cụ
	MAN=$(MAN) TRANG_THAI=$(TRANG_THAI) TU_KIEM=$(TU_KIEM) bash tests/proto/do_1_1_mac.sh

test-man:  # FR-215: test của một màn (man/<màn>/tests/TESTS) và test hợp đồng của nguon/ mà màn đó nạp. Vd make test-man MAN=jenkins
	@test -n "$(MAN)" || { echo "make test-man MAN=<cho|jenkins|git|argo|secret|ssh|api|setup>" >&2; exit 2; }
	python3 tests/ranh_gioi.py
	python3 tests/chay_test.py --man $(MAN)

test-doi:  # FR-215: suy màn bị chạm từ git diff so với HEAD; chạm ui/, nguon/, cau/ lõi thì chạy test của mọi màn và tests/LOI
	python3 tests/ranh_gioi.py
	python3 tests/chay_test.py --doi

loi-ranh-gioi:  # FR-215, AC-313: cài lỗi cố ý vào bản chép (nạp chéo, CSS không tiền tố, đường trong server.py, hai màn cùng đường, throw khi dựng màn Argo…); ranh-gioi phải bắt hết
	python3 tests/ranh_gioi_loi.py

loi-cmp:  # FR-141 đến FR-146, AC-222: cài lỗi cố ý vào bản chép của mã, tests/cmp_khuon.py và tests/cmp_trang.test.cjs phải bắt hết
	python3 tests/cmp_loi.py

loi-jenkins-argo:  # FR-159 đến FR-166, AC-255: cài ~30 lỗi cố ý vào bản chép của cầu (jenkins_cfm, argo_token, cau/argo*.py) và trang (jenkins.js, argo.js, chung.js); test Jenkins/Argo phải bắt hết
	python3 tests/jk_argo_loi.py

loi-chuyen:  # FR-140, AC-211: cài lỗi cố ý vào bản chép của mã, tests/chuyen_thu_muc.py phải bắt hết (chạy được trên .203)
	python3 tests/chuyen_thu_muc_loi.py

fmt:
	$(CO_BIOME)
	"$(BIOME)" format --write

.PHONY: check check-tinh check-song kiem-song $(KT) test kiem-mau do-1-1 do-1-1-mac ranh-gioi test-man test-doi loi-ranh-gioi fmt loi-chuyen loi-cmp loi-jenkins-argo
