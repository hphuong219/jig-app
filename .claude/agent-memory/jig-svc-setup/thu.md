# Tự kiểm và thử tay

## Tự kiểm trước bàn giao (chạy, không sửa test)
- Luôn chạy: make check-tinh; tests/bat_bien.py; tests/ranh_gioi.py; tests/luong_cau.py. Chạm cầu thì thêm tests/pham_vi.py. ⟨đọc CLAUDE.md⟩
- Sửa trang thì chạy thêm `python3 .sas-jig/shield/do.py .` (QC nói chạy nhanh; AC-777 từng sót). Lead đang xét đưa vào danh sách chung.
- Không chạy: e2e, shield.py check, app, hệ thật.
- Nháp và TMPDIR: `../../jig-nhap/setup/` tính từ gốc repo, không để ở nơi khác. Dọn thì viết đường dẫn đầy đủ trong lệnh xoá, không dùng biến.
- Đỏ một lần rồi xanh vẫn là đỏ: ghi cả hai, báo QC.

| Sửa tệp | Chạy thêm (s = man/setup/tests) ⟨đọc .shield/units.toml 23-12⟩ |
|---|---|
| man/setup/trang/** | s/setup_midnight.test.cjs, s/setup_proto.test.cjs |
| man/setup/cau/** | s/setup_cau.py, s/setup_cho.py; chạm token Argo thì s/argo_cani.py |
| cau/prod_access.py | s/prod_access.py, s/setup_cau.py |
| cau/confirm.py, cau/codes.py | s/confirm_muc.py, tests/xac_nhan.py, tests/ma_nho.py |
| cau/export.py, devops_xuat.py | s/xuat_khoa.py, s/xuat_chia_se.py, s/setup_cau.py, tests/cai_dat.py, man/secret/tests/sm_xuat_nen.py |
| keychain.py | tests/keychain.py, s/keychain_dem.py, s/keychain_con.py |
| cai_dat.py | tests/cai_dat.py |
| do_may.py; to_chuc.py | tests/do_may.py; tests/to_chuc.py, tests/cum_prod.py |

## Thử tay
- Cầu của app nghe cổng 8301; phép đo 1:1 dùng cổng từ 8571. ⟨đọc cau/config.py, tests/proto/do_1_1_mac.sh⟩
- Xem trạng thái PROD: GET /setup/prod. Xem profile theo workspace: GET /sm/profile kèm header X-Jig-Workspace.
- [?] CFM và ACN cùng Project classforme; «ws.ten» ở /sm/profile là tên Project, không phải tên workspace.
