# XÉT PRD v3 — jig-svc-setup (Setup / Keychain) — 2026-12-17

PRD: `../prd.md` v3 (caded02). Phần soát: §4.7 AC-502, AC-503, D-127, §5.8, B-9, Q1-3, AC-703 (`cau/export.py`), tệp mồ côi `tests/keychain.py`, `tests/fake_security.py`. XÉT v2: `../xet-prd/jig-svc-setup.md`.
Chỉ đọc. Từ 02c6c6e tới caded02 mã không đổi (chỉ docs, trí nhớ), nên số đo của v2 vẫn dùng được.

**Tổng: CHẶN 0 · NÊN SỬA 7 · NHỎ 9.**

## 1. Đối chiếu mã

### 1.1 Tệp:dòng trong PRD
| PRD ghi | Mã hiện tại | Kết luận |
|---|---|---|
| §4.7 `midnight.py:223` `login.argo_view()` | `man/setup/cau/midnight.py:223` | Đúng |
| `waiting()` dựng sẵn 5 khoá | `midnight.py:261-271` | Đúng |
| E-K1 `cai_dat.migrate_argo_file` (`login.py:96`) | `nguon/argo/login.py:96`; hàm ở `cai_dat.py:159-166` | Đúng |
| E-K4 `migrate_tokens` | `cai_dat.py:138-156`, quyết định xoá ở `:143` (`keychain.has`); gọi từ `cau/main.py:38` (luồng nền lúc mở cầu) | Đúng |
| §5.8 `tests/keychain.py:113` | `:113` `KC.unlink()`, `:119` `migrate_tokens`, `:121` assert devops.env giữ nguyên | Đúng |
| §5.8 `tests/to_chuc.py:169-173` | Đúng (AC-171, export_env) | Đúng |
| AC-703 `midnight.py:411`, `sm.py:589`, `sm.py:650` | `man/secret/cau/midnight.py:411`, `man/secret/cau/sm.py:589,650` | Đúng |
| AC-714 `man/ssh/tests/ssh_gitlab_login.py:1689-1699` | Như v2 | Đúng |
| v2 ghi `cau/connections.py:198` là `setup_check` (M-ST16) | `:197-200` là `try_token` (docstring M-ST16), gọi `_check(item, env)` `:203` | Lệch chữ của v2, PRD không dẫn dòng này. Không cần sửa |

### 1.2 Falsifier có đỏ trên mã hiện tại không
`keychain.py` (177 dòng) chưa có `TTL`, `info`, `forget`, `_con`.
| Falsifier | Số hiện tại | Đỏ? |
|---|---|---|
| AC-502 (12-10): `/setup/m` lạnh > 5 hoặc ấm > 0 | ấm 9 (đo ở v2) | Đỏ, đúng |
| AC-503 b1: Argo nonprod > 4, prod > 5 | 6, 6 | Đỏ, đúng |
| E-K1, E-K2, E-K5, E-K8 (đệm cũ sống quá lâu) | không có đệm nên không bao giờ cũ | **Xanh trên mã hiện tại.** Đây là falsifier chống thoái lui chứ không đánh dấu «AC chưa làm». Receipt phải ghép chúng với một assert đếm lần `security`, kẻo một bản «không đệm gì» cũng qua hết (NHỎ-1) |
| E-K4 (`migrate_tokens` xoá dòng theo cờ đệm) | hôm nay `has` đọc thật | Xanh. Sau AC-502 mà quên E-K4 thì `tests/keychain.py:121` tự đỏ, nên ca có sẵn đã đủ làm falsifier |

### 1.3 Edge của v2 có mất hay bị ánh xạ sai ở §5.9 không
Ánh xạ `setup E-K1, E-K1b, E-K3, E-K3b, E-K4..E-K8, E-K2 → E-K1, E-K2, E-K3, E-K3, E-K4..E-K8, E-K9` khớp từng mã. Bị mất:
- **Falsifier riêng của từng edge.** v2 có falsifier cho E-K1, E-K3b, E-K4, E-K5, E-K6, E-K7. Cột «Đúng là» ở §5.8 không mang cái nào. Mà PRD tự nhận là tự đủ, `xet-prd/` không phải phần của AC (NÊN SỬA-1).
- **E-K3 gộp hai nửa:** (a) trong TTL mà Keychain vừa khoá thì vẫn «có», đã vào B-9; (b) quá TTL mà lỗi thì bỏ mục. Gộp vậy được.
- **Nửa đầu của E-K2 v2** («mỗi con đọc mỗi token tối đa một lần», hợp đồng gốc của AC-503) không còn là edge. Phần M-ST16 thì sang E-K9. Ý đó vẫn nằm trong định nghĩa AC-503 12-10 nên không mất, nhưng falsifier AC-503 v3 chỉ đếm tổng (nonprod > 4, prod > 5) (NHỎ-2).
- **E-K1b → E-K2:** đúng. Tham chiếu dòng của E-K1 đã sửa như v2 đề nghị.

## 2. Trí nhớ so với PRD v3
Nguồn là `.claude/agent-memory/jig-svc-setup/`. FR-100, D-111, D-18, M-ST16 không có dòng riêng trong trí nhớ. Tôi đối chiếu chúng theo mã (`keychain.py:27-29`, `cau/connections.py:197`) và PRD 12-10 `:18`.

| # | Nguồn | Điều đã ghi | PRD v3 nói gì | Đã xử lý? | Đề nghị | Loại |
|---|---|---|---|---|---|---|
| 1 | PRD 12-10 `:18` D-111; bất biến §1 | Cầu không giữ value. Chỉ đệm cờ, exp, TTL 20 s, không đệm lỗi | Bất biến FR-100; kế thừa định nghĩa qua D-128 | Có | — | — |
| 2 | plan 12-10 `jig-svc-setup.md:130,168`; `keychain.py:165` | `_con` (value token) chỉ hợp lệ vì **cầu không bao giờ gọi `export_env`**. Hôm nay đúng: cầu không nhập `jenkins_cfm`, `gl_cmd`, `waiting_read`, `wf_cfm` (đã quét) | §5.8 không có edge nào giữ điều này. Không có test chặn việc cầu nhập một module có `export_env` ở cấp module (`jenkins_cfm.py:21`) | **Chưa** | Thêm E-K10: «`_con` bật chỉ sau `export_env`; trong tiến trình cầu `_con` luôn rỗng. Test: nạp `cau.main` (hoặc chạy `/setup/m`) rồi assert `keychain._con_bat is False`.» Falsifier: cầu nhập `jenkins_cfm` mà test xanh | NÊN SỬA-2 |
| 3 | `keychain.py:27-29` D-18 | `ARGO_PROD_TOKEN` ∈ `NO_EXPORT`: không vào `os.environ` của con qua `export_env` | E-K9 chỉ nói tên có biến đặt sẵn. Không nói NO_EXPORT không vào `_con` qua `export_env` | Ngầm định: `tests/keychain.py:90-92` (assert `'ARGO_PROD_TOKEN' in os.environ` là False) phải chạy lại theo E-0.12 | Ghi một dòng vào E-K9: «tên NO_EXPORT (D-18) không vào `_con` từ `export_env`, không vào `os.environ`» | NHỎ-3 |
| 4 | M-ST16 (`cau/connections.py:197`, `man/setup/tests/setup_cau.py:155-156`) | Thử token chưa lưu bằng biến đặt sẵn. Biến thắng Keychain | E-K9: tên có biến đặt sẵn không vào `_con`, `get` vẫn đọc Keychain | Có | — | — |
| 5 | `bay.md:15` | `ThreadPoolExecutor` không mang contextvars | D-129 (`runner.submit/pmap`) | Có | — | — |
| 6 | `bay.md:15` + mã `midnight.py:332-333` (`check_all`, `ex.map` trần + `copy_context` tay), `midnight.py:547` (`_versions_bg`, `ex.map` trần trong `owner.spawn`) | Hai pool của Setup đang chạy đúng (AC-365 ca `setup_cau.py:424`) | AC-713 quét `man/*/cau/` tìm `ThreadPoolExecutor(` và `.map(` trần. Hai chỗ này sẽ làm test AC-713 đỏ. §7 không ghi Setup bị AC-713 chạm, danh sách miễn trừ chưa có tên | **Chưa** | AC-713 ghi rõ một trong hai cách. (a) Miễn trừ `midnight.py:332` (đã chép ngữ cảnh) và `:547` (việc của cả Mac, không đọc Project), kèm lý do. (b) Setup đổi sang `runner.pmap`, cỡ S; `check` không ném nên `pmap` an toàn. Ngoài phạm vi quét nhưng cùng loại: `cai_dat.py:242,332`, `to_chuc.py:395` (`threading.Thread` trần, ở gốc repo) | NÊN SỬA-3 |
| 7 | `bay.md:8` | `tests/**`, `docs/**` không thuộc ai. Tên module-level mới làm đỏ `tests/pham_vi.py` → báo lead | `tests/pham_vi.py:186-226` (AC-201) bắt mọi bộ nhớ module-level của `keychain.py` có dòng ở `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`. AC-502 thêm `_co`, `_lock`, `_gen`; AC-503 thêm `_con`, `_con_bat`, khoá theo tên. PRD v3 không nhắc `pham-vi.md`. §7 ghi `pham_vi.py` có hai chủ (Jenkins, Secrets) | **Chưa** | §7 (Q1-7): giao Setup thêm dòng `pham-vi.md` cho `keychain.py`, như bảng ở plan 12-10 `:114,168`. Không có thì `shield check` đỏ, commit AC-502 bị chặn | NÊN SỬA-4 |
| 8 | `bay.md:5`, MEMORY Phản xạ | Test Setup không được nhập `man.secret.cau` (ranh giới AC-313) | AC-703: khoá chống chạy chồng đặt phía Secrets, `cau/export.py` không đổi | Xác nhận `cau/export.py` **có thể** để nguyên, nhưng còn hai lỗ, xem §3 | §3 | NÊN SỬA-5 |
| 9 | `bay.md:14` | Mọi luật «mã bắt buộc» phải nhận mã nhớ của Touch ID | D-129: kiểm mã, `log_action` chỉ ở luồng request | Có, không trái | — | — |
| 10 | `bay.md:16`, `hop-dong.md:3-5` | Khuôn `prod_access` (`register/one/put/forget/view`). Chặn chạy trùng ở hai chỗ, có `_gen` riêng | AC-712 chỉ sửa `runner`. Không đụng `prod_access` | Có | — | — |
| 11 | `quyet-dinh.md:4` D-80 | PROD theo nguồn | E-K7 Argo prod khớp nhánh `_pa_row` (`midnight.py:243-245`): `exp None` → `left 0` → `ok False`, `err` là câu hết hạn | Có | — | — |
| 12 | `quyet-dinh.md:2`, `thu.md:3` | Test chạy trên Mac | D-124 đo thời gian trên .203 bằng dịch vụ giả. Đếm Keychain dùng `security` giả, chạy được ở .203. Riêng E-K8 (4 e2e `*_wk.sh`) chỉ đỏ trên Mac | Một phần | Receipt AC-502 ghi rõ: chạy 4 e2e kho thử trên Mac (`e2e_argo_midnight_wk.sh`, `e2e_chuyen_wk.sh`, `e2e_cai_dat.sh`, `e2e_capnhat_mang.sh`) | NHỎ-4 |
| 13 | `thu.md:16` | AC-456 (`setup_midnight`, chờ Argo tick) chập chờn khi .203 tải nặng | `_argo_np_wait` đổi đúng đường dữ liệu mà AC-456 kiểm (`waiting()` và `units().argo.np`) | Không nói | Vòng sửa AC-502 chạy lại AC-456. Đỏ thì chạy lại trước khi kết luận | NHỎ-5 |
| 14 | `nhat-ky.md:5-8` | `argo_view` đọc thật; E-K4; số đo; `_con` không giúp `doi_chieu_env` | §4.7, E-K4, D-127 | Có | — | — |
| 15 | `cau/prod_access.py:45-46` (`_now = time.time`, `thu.md:15`) | Sổ PROD của Setup dùng đồng hồ tường, test thay `_now` | E-K3: «`monotonic` có thể đứng khi ngủ: kiểm trên Mac; nếu đúng thì dùng `time.time()`». SUY: CPython trên macOS lấy `monotonic` từ `mach_absolute_time`, không chạy lúc ngủ | Treo chờ đo | Chốt ngay: `keychain._now = time.time`, chặn lùi (`luc > now` thì hết hạn), giống `prod_access`. Đo trên Mac (AC-711) chỉ còn để xác nhận. Khi đó B-9 bỏ được câu «máy ngủ có thể kéo dài» | NHỎ-6 |

## 3. AC-703 và `cau/export.py`
**Xác nhận:** AC-703 làm được mà không sửa `cau/export.py`. `run_export` (`cau/export.py:21-29`) không giữ trạng thái và đọc cài đặt mỗi lần. Secrets gọi `export.run_export` lúc chạy (E-S18) thì các test vá theo tên vẫn chạy.

**Hai lỗ chưa ghi** (NÊN SỬA-5; đã có từ trước, AC-703 không làm nặng thêm nhiều):
1. **Khoá chỉ phía Secrets thì không phủ đường ghi của Setup.** `setup_export` (`cau/export.py:44`) chạy `run_export` đồng bộ khi bật chia sẻ (`POST /cai-dat/xuat`, `man/setup/cau/midnight.py:711`). Lúc đó vẫn chạy chồng được với lượt nền của Secrets. Hai tiến trình `devops_xuat.py` cùng ghi một tệp tạm `OUT.with_suffix(".tmp")` (`devops_xuat.py:153-156`). Một bên có thể `replace` phần đang ghi dở của bên kia, nên trang LAN đọc JSON hỏng. Bên còn lại gặp `FileNotFoundError`, và `setup_export` báo «writing the shared file failed». Vậy falsifier «hai lượt xuất chạy chồng» của AC-703 qua được mà bất biến vẫn vỡ. E-S17 «an toàn (ghi tạm rồi đổi tên)» chỉ đúng khi có một bên ghi.
2. **Tắt chia sẻ giữa lượt xuất.** `devops_xuat.py:161` chỉ đọc `bat` lúc bắt đầu. Người dùng tắt, `delete_out()` chạy (`cau/export.py:42-43`), lượt nền đang chạy ghi lại tệp. Tên secret lại nằm trên trang LAN sau khi đã tắt, trái mục đích của `delete_out` (`devops_xuat.py:132-133`).

Đề nghị, chọn một:
- (a) Đặt cờ «đang chạy + chạy thêm» trong `cau/export.run_export` (Setup, S). Secrets chỉ `owner.spawn`. Cả hai đường đi qua một khoá, và test Setup không phải nhập `man.secret` (`bay.md:5`). Cách này đổi `cau/export.py`, trái câu «không đổi» của AC-703.
- (b) Giữ khoá phía Secrets, nhưng ghi giới hạn vào §6 hoặc §8: chạy chồng với Setup, và tắt giữa lượt.

Riêng lỗ 2 sửa được trong `devops_xuat.py` (Setup, S): đọc lại `read_settings()["bat"]` ngay trước `tmp.replace(OUT)`, và dùng tên tệp tạm riêng cho mỗi tiến trình. Đề nghị thêm vào AC-703 với chủ là jig-svc-setup, hoặc tách AC nhỏ.

## 4. Các mục khác
- **NÊN SỬA-1 (falsifier của edge):** chép falsifier v2 vào cột «Đúng là» của §5.8:
  - E-K1: con giả `put` jwt mới, thoát 0, `/setup/m` ngay sau còn `exp` cũ.
  - E-K3: gán `keychain._now` đứng yên; mục quá 20 s đồng hồ tường mà vẫn trúng.
  - E-K5: `security` giả chậm 0,3 s, luồng A `info` lạnh, giữa chừng B `put`; xong cả hai mà `info` trả exp cũ.
  - E-K6: con mở 6 luồng cùng `read_token("prod")`, log có > 1 dòng `-a ARGO_PROD_TOKEN`.
  - E-K7: `ARGO_*` = chuỗi không JWT, `/setup/m` khác bản cũ ở `conn.argo.np` hoặc `.prod`.
- **NÊN SỬA-6 (danh sách bên gọi ở §5.8 thiếu):** `export_env` còn chạy ở con qua `import jenkins_cfm` ở cấp module. Gồm `nguon/gitlab/gl_cmd.py:26` (Git; AC-695 thêm pool), `nguon/jenkins/waiting_read.py:24` (AC-506 thêm pool), `nguon/jenkins/wf_cfm.py:29` (Jenkins), và `quet_kha_nang.py:271`. Họ hưởng `_con` của AC-503 và phải chạy lại test. Phải thêm Git và Waiting vào dòng `keychain` của E-0.12.
- **NÊN SỬA-7 (`tests/fake_security.py`, tệp mồ côi giao Setup):** muốn có falsifier E-K5 thì `security` giả phải chậm được. Muốn có E-K3 thì phải giả được «Keychain khoá» (rc 36, đi đường `_reason` «locked»). Hôm nay chỉ có `FAKE_SECURITY_DENY=add|all` (`tests/fake_security.py:11,53`). §7 nên ghi việc cụ thể: thêm `FAKE_SECURITY_CHAM` (giây) và `FAKE_SECURITY_DENY=khoa`. Để tránh ghi chồng, gom vào tệp đếm sẵn có thay cho DB riêng.
- **NHỎ-1:** receipt AC-502 ghép các ca «không cũ» (E-K1, E-K5, E-K8) với assert đếm (lạnh 5, ấm 0) trong cùng tệp `keychain_dem.py`, để bản không đệm không qua được.
- **NHỎ-2:** falsifier AC-503 thêm «một con đọc cùng một tên > 1 lần» (log `security` theo `-a`), ngoài con số tổng.
- **NHỎ-7:** §4.7 AC-502 ghi «thêm E-K1..E-K9», nhưng E-K6 và E-K9 thuộc AC-503 (bảng §5.8). Sửa thành «E-K1..E-K5, E-K7, E-K8». Ở E-K6, «hoặc đọc `ARGO_PROD_TOKEN` trước khi mở pool» là việc của chủ con (Argo, Jenkins) chứ không phải lựa chọn của Setup: ghi rõ chủ.
- **NHỎ-8:** `GET /cai-dat/trang-thai` (`man/setup/cau/__init__.py:46` → `setup.py:21`, Jenkins gọi ở `man/jenkins/trang/jenkins.js:1006`) vẫn gọi `login.argo_view()`, đọc Keychain thật cho tới phần Argo của AC-502. Không thuộc ngưỡng `/setup/m`. Ghi vào cặp số đo (AC-711) để khỏi tưởng là thoái lui.
- **NHỎ-9:** AC-713 trùng một phần với quét AC-201 có sẵn trong `tests/pham_vi.py:186-225`, vốn đã bắt mọi chỗ mở luồng hay tiến trình con phải có dòng ở `pham-vi.md`. Nên mở rộng quét đó thay cho viết test thứ hai.

## 5. Q1-3, B-9
B-9 v3 đã gồm đủ 4 ý của v2 §4 (thêm, xoá, Keychain khoá, đăng nhập Argo bị huỷ) cùng danh sách «không đổi». Q1-3 nêu đúng là D-111 chỉ duyệt ca xoá. Không cần sửa. Nếu nhận NHỎ-6 thì bỏ được câu «Máy ngủ có thể kéo dài».

## 6. Lõi, stack
- Lõi: không. `cau/main.py:38` chỉ gọi `migrate_tokens`.
- Stack: không đổi (stdlib `threading`, `time`, `base64`).
