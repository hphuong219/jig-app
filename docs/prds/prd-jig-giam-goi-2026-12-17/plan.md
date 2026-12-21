# Plan: giảm thời gian gọi bằng gom và song song (PRD v3.3)

Gộp từ `plan/<chủ>.md` (8 chủ, 2026-12-17). Chi tiết tệp:dòng, bước, test và dòng `pham-vi.md` của từng AC nằm trong plan của chủ đó; lời giao LÀM chép từ đó.
Q1 đã duyệt theo đề xuất (§9.1 PRD). AC-709 để ngoài (Q1-4).

## 1. Bảng AC

| Đợt | AC | Chủ | Cỡ | Phụ thuộc | Test receipt (mới hay mở rộng) | e2e / thử thật (Mac nonprod, Authority) |
|---|---|---|---|---|---|---|
| 1 | AC-712 | loi | S | — (đi trước mọi AC) | `tests/dem_the_he.py` | Đợt e2e Mac 1 (cùng 501): mọi màn chạy lại e2e |
| 1 | AC-501 | loi | S | — (song song 712, khác tệp) | `tests/pyc_cache.py` | `tests/e2e_pyc_mac.sh`; `codesign --verify --deep`; lệnh lạnh/ấm 0,32 → 0,087 s |
| 2 | AC-713 | loi | S | 712 | `tests/luong_cau.py` (6 luật, miễn trừ theo tệp + hàm) | — |
| 2 | AC-715 | setup | S | — | `man/setup/tests/xuat_khoa.py` (8 ca) | — |
| 2 | AC-502 | setup | M | 715 (cùng chủ, nối tiếp) | `man/setup/tests/keychain_dem.py` (11 ca) | 4 e2e kho thử E-K8 + `e2e_setup_prod_mac.sh`; thử tay mở Setup 2 lần trong 20 s |
| 3 | AC-503 | setup | S | 502 | `man/setup/tests/keychain_con.py` | — |
| 3 | AC-714 | ssh | S | 502 | `ssh_gitlab_login.py AC-714` | — |
| 2 | AC-690 | jenkins | M (sát L) | — (xếp sau 712) | `man/jenkins/tests/ke_hoach_song_song.py` | e2e gộp (`e2e_gop_*`), đo `do.md` |
| 3 | AC-691 | jenkins | M | 690 | `bang_mot_vong.py` | — |
| 4 | AC-692 | jenkins | S–M | 691 | `replay_song_song.py` | — |
| 5 | AC-506 | jenkins | M | 690, 691 | `waiting_song_song.py` | — |
| 2 | AC-717 | git | S | — | e2e `tests/e2e_git_midnight_wk.sh` (needs machine) | e2e Git |
| 3 | AC-694 | git | S | 717 | `mr_dong.py`, `gl_lenh.py` | — |
| 4 | AC-693 | git | S | 694 | `gl_lenh.py` (≤ 13 lời gọi, golden) | E-G1 (chặn phát hành), E-G7 |
| 5 | AC-695 | git | M | 717, 693 | `gl_lenh.py`, `git_midnight.test.cjs`, chạy lại `cho_duyet.py` | e2e Git lần 2 |
| 2 | AC-716 | git | S | 712 | `mr_nhan.py` | — |
| 2 | AC-697 | cho | S | (nên sau 712) | `man/cho/tests/cho_duyet.py` | 4 bước thử tay Merge ở Waiting |
| 2 | AC-704, AC-705 | secret | S, S | — | `doi_chieu_song_song.py`; `sm_midnight.py` | — |
| 3 | AC-698 | secret | S | — | `sm_day_thu.py` | — |
| 4 | AC-699 | secret | M | 698, **690** (`tests/pham_vi.py`, `e2e_gop_*`) | `sm_so_golden.py` + `sm_prod.py`, `pham_vi.py` | e2e PROD giả |
| 4 | AC-700 | secret | S | 698 | `sm_quyen_song_song.py` | — |
| 5 | AC-702 | secret | M | 700 | `sm_ds_nho.py` | — |
| 5 | AC-701 | secret | M | 705 | `sm_mo_man.py` | — |
| 6 | AC-516 | secret | M | 701 | `sm_midnight.py`, `sm_boto_song_song.py` | — |
| 3 | AC-703 | secret | S | **715** (`cau/export.py`) | `sm_xuat_nen.py`; chạy lại `tests/cai_dat.py` | — |
| 2 | AC-708 | argo | S | — | `argo_why_song.py` | — |
| 3 | AC-710 | argo | S | 708 | `argo_cmp_song.py` | — |
| 4 | AC-707 | argo | S–M | 710, 712 | `argo_aws.py` | — |
| 5 | AC-706 + AC-513 | argo | M + M | 707, 712 | `argo_dong.py`, `argo_lo.test.cjs`, `argo_midnight.test.cjs` | e2e Argo |
| 6 | AC-514 | argo | M | 513 | `tests/argo_xoa.py` | — |
| 7 | AC-718 | argo | S | 514, **502** | `argo_token_dem.py` | — |
| 8 | AC-719 | argo | S | AC-718, **503** | `argo_token_dem.py`, `tests/argo_sync.py` | Con Argo np ≤ 4, prod ≤ 5 lần `security` |

Đợt là thứ tự sớm nhất. Trong một chủ, AC đi nối tiếp (một phiên mới mỗi AC). Giữa các chủ, AC cùng đợt chạy song song khi không chung tệp.

## 2. Đường găng
AC-712 → Argo 708 → 710 → 707 → 706+513 → 514 → 718 → 719 (8 bước, gồm 3 AC cỡ M). Nhánh Setup 715 → 502 → 503 chạy song song và phải xong trước 718.
Nhánh kế dài nhất: Secrets (698 → 700 → 702; 705 → 701 → 516), rồi Jenkins (690 → 691 → 692 → 506).

## 3. Tệp hai chủ, thứ tự bắt buộc
- `tests/pham_vi.py`, `tests/e2e_gop_cau.sh`, `tests/e2e_gop_kho.py:89`: Jenkins AC-690 trước, Secrets AC-699 sau (`git add -p`).
- `cau/export.py`: Setup AC-715 trước, Secrets AC-703 gọi sau.
- `keychain.py` (Setup 502/503) trước `argo_token.py` (Argo AC-718/AC-719).
- `nguon/gitlab/client.py`: chỉ Git sửa; Waiting chỉ gọi. Docstring `client.py:2` sửa ở AC vào sau trong 693 và 697.
- `tests/cum_prod.py` (Argo): Jenkins thêm ca `ke-hoach-doc` trong AC-690, chỉ thêm khoá vào `lan` và check mới, không đổi check cũ (Argo đồng ý).
- `docs/prds/prd-jig-workspace-2026-11-25/pham-vi.md`: chủ thêm đúng dòng lead chép sẵn trong lời giao việc, cùng commit với AC, `git add -p`. Git AC-695 sửa dòng 42 (pool 4 → 5) và dọn dòng 40, 41, 53 (Approve đã gỡ).

## 4. Lead đã chốt thay (kỹ thuật, không đổi hành vi)
- Jenkins Q-1: tách lệnh theo luồng bằng `sys.argv` theo `threading.local` thay cho vá `parse_args` (skill giả của `cum_prod.py` đọc thẳng `sys.argv`).
- Jenkins Q-2: AC-691 khoá cũ của ô `bang` giữ y từng byte, thêm `nguyen_nhan`, `ngat` (ghi B-16).
- Argo: D-126 sửa «4 + 8 + 1»; phần Argo của 502/503 là đơn vị riêng (mã mới) `AC-718`, `AC-719`; 513 và 706 được hai commit liền nhau nếu `make check` xanh sau mỗi commit.
- AC-713: `doi_chieu_env.py` ra khỏi phạm vi quét (tiến trình con, Secrets S7); nhận luật cấm `owner.spawn`/`du_an.pin` trong `man/ssh/cau/` (SSH); miễn trừ `sso.start`.
- Secrets Q-S-a: sửa chữ E-S14. Q-S-b: AC-516 giữ `Filters` theo tên env (giống `locate` của skill); §8 chỉ bỏ `Filters` ở AC-702.
- AC-714: falsifier ba đường (plan SSH §1.4).
- AC-501: thư mục cache theo `CFBundleName` và số bản; dọn thư mục của bản khác lúc khởi động. B-15 ghi chú, không sửa SSH.
- Receipt AC-717 đi qua `.sas-jig/shield/mac.py e2e` với `needs = ["machine"]`.
- Không làm thêm AC SSH «luồng nền không ghim Project» ở đợt này.

## 5. Đợt e2e trên Mac (Authority chạy, nonprod, Q-B)
1. **Sau AC-712 + AC-501:** cài bản dựng; mọi màn chạy lại e2e (lõi đổi làm mất bằng chứng cũ); `codesign --verify --deep` sau vài thao tác và sau Check for Updates.
2. **Theo màn khi xong chuỗi:** Git (AC-717, rồi AC-695; E-G1, E-G7), Setup (4 e2e kho thử E-K8, `e2e_setup_prod_mac.sh`, thử tay 20 s), Argo (sau 706+513), Jenkins (e2e gộp), Secrets (e2e PROD giả), Waiting (4 bước Merge).
3. **Đo** trước/sau ghi `do.md` (§8.1 PRD): E-0.13 trần kết nối WebKit (kịch bản `man/ssh/tests/do_tran_ws.js`, plan SSH §3), fd < 128, `security -i`.

## 6. Đơn vị
Đã thêm vào `.shield/units.toml` (mỗi đơn vị có `chu`). `.shield/chu.toml` đã giao tệp test mồ côi theo §7 PRD (Q1-7); chưa chạy `chu.py sinh` vì mọi tệp agent đang LỆCH (có từ trước, xem trí nhớ lead).
