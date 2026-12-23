# Bẫy đã dính — màn Argo

## Cầu (Python)
- 2026-12-02 [lô] Cầu không có endpoint lô: mỗi ghi = một kế hoạch (mo → gửi), TTL 10 phút. Lô dài phải mở lại kế hoạch từng app, kẻo gửi mã hết hạn.
- 2026-12-02 runner.memo không gộp lời gọi đồng thời: mở nhiều kế hoạch song song lúc đệm argo-app lạnh = nhiều tiến trình app-ds (90 s).
- 2026-12-02 sync_run xoá đệm argo-app sau mỗi Sync — đừng giả định đệm còn sau Sync.
- 2026-12-02 [AC-328] hard_refresh phải find_app TRƯỚC khi xoá đệm argo-bang:<env> (find_app fallback đọc đệm đó cho app PROD).
- 2026-12-02 [AC-322] Biến cấp module mới (Lock, dict…) trong man/argo/cau/*.py phải có dòng ở pham-vi.md của prd-jig-workspace (lead sửa).
- 2026-12-02 [AC-322] Thiếu dòng đó thì tests/pham_vi.py (AC-201) đỏ và make check dừng ở đó.
- 2026-12-08 [AC-377] Restart pods = DELETE ReplicaSet, không phải action restart → quyền cần là can-i delete.
- 2026-12-08 [AC-377] Argo 3.x RBAC fine-grained: can-i thô không bảo đảm xoá được resource con.
- 2026-12-21 [AC-734] Ghi can-i sau tiến trình con: chụp dem=_cani() (rồi ai) TRƯỚC con, ghi can_i_put(dem=dem). Đường ghi mới thiếu dem là ghi vào đệm đã thay.
- 2026-12-21 [AC-734] Worktree lead tạo có thể ở main, không ở release ghi trong đề bài: kiểm git log -1, reset về gốc đề bài khi cây sạch.

- 2026-12-22 [AC-741] D-129 L3 (tests/luong_cau.py): cấm `runner.memory[…] = …` ngoài cau/runner.py; hàm mới cần ghi đệm thì qua runner.memo(new=True) (guard là RLock), không xin miễn trừ.

## Trang (JS)
- 2026-12-02 [AC-324] W.nhanEnv (ui/jig.js) gọi pick(k,false), bỏ qua busy() → JIG.env đổi được giữa lô.
- 2026-12-02 [AC-324] Vì vậy lô chụp env E lúc bấm, gửi xac_nhan:E, không đọc JIG.env giữa lô.
- 2026-12-02 [AC-325] Mở lại kế hoạch Sync giữa lô phải so cả `ban` với bản đã hiện trong hộp, không chỉ tên env.
- 2026-12-02 [AC-319] Phím bảng bỏ qua khi focus INPUT, trừ ô .check (bấm ô chọn xong focus nằm ở đó).
- 2026-12-02 [AC-328] Menu More có 8 mục; thêm mục phải sửa test «8 mục» ở argo_midnight.test.cjs.

## Test
- 2026-12-02 DOM giả: tìm (st.q) khớp cả tag «rc-1.x.0» → r, c, 1, 0 khớp mọi dòng; chọn chữ không có trong tag hay «prod-pay-».
- 2026-12-02 DOM giả: JOBS giả kind 'rs'/'nap' thiếu bước → progressHtml ném lỗi khi vẽ lại; dùng kind 'hard' hay 'sync'.
- 2026-12-02 [AC-324] Assert hỏng giữa lô để follow lặp mãi (JIG.sleep = setImmediate) → node --test treo.
- 2026-12-02 [AC-324] Chạy argo_lo kèm `--test-force-exit --test-timeout=30000` để không treo.
- 2026-12-02 [AC-325] Đồng hồ giả gio.toi(2000) tích luỹ qua các test sau; test mới dựa vào Date.now phải tự stamp _luc.
- 2026-12-02 [AC-327] Toast Sign in (ppToast) tới SAU toast tổng (setTimeout 0) → đừng dùng toastCuoi() cho ca đó.
- 2026-12-02 [AC-327] Toast đóng còn trong DOM 220 ms (class out), ppToast coi là đang hiện → chờ 260 ms trước lô sau.
- 2026-12-02 [AC-327] Bấm Details cũng đóng toast tổng.
- 2026-12-03 [AC-327] Đếm toast bằng `.length`/slice(truoc) giòn trên CI chậm (run 47023666252 đỏ, .203 xanh).
- 2026-12-03 [AC-327] Đếm bằng Set phần tử hoặc lọc `!out`. Thử máy chậm: chèn setTimeout 150 ms trước chỗ chụp truoc.
- 2026-12-03 [AC-327] Một test AC-327 đỏ kéo 2 test sau đỏ theo (Sign in còn, lô còn busy) — sửa cái đầu trước.
- 2026-12-02 tests/ssh_giu.py (AC-114) chập chờn trong make check trên .203; chạy lẻ thì xanh, chạy lại check.

## Scope
- 2026-12-02 [AC-328] tests/e2e_argo_midnight_wk.sh gọi KB.* nhưng không nằm trong scope units.toml → thêm khối e2e phải báo lead thêm vào scope.
- 2026-12-21 [review 2.4.4] argo-cani không có thế hệ: delete_buffer thay dict, nhưng con đang bay ghi câu token cũ vào dict mới (_cani tạo lại). Sửa: chụp dict trước con, so `is` lúc put (đã thử ở scratch: đạt). Không phụ thuộc L-R1 (dict thô, không qua memo).
- 2026-12-21 [AC-735] can-i từ Why? chỉ ghi trong why().fetch (dem chụp trước con); không nạp từ kết quả Why? đã đệm — đệm argo-why sống qua đổi token.
- 2026-12-21 quyen() PROD: khoá single_flight đã tách sau đăng nhập vì _keep_argo_prod gọi memory.clear() (thế hệ AC-712); không cần id(dem) trong khoá.
- 2026-12-22 [AC-741] Cần trạng thái module mới mà không muốn dòng pham-vi.md: để trong runner.memory (khoá counter_lock, giá trị (inf, …)) như argo-cani/argo-why-tem.
