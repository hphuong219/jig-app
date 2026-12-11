# Plan — jig-svc-loi — PRD prod-theo-nguon (bỏ cờ PROD của Project)

PRD: `../prod-theo-nguon.md` (Q1-P5 2026-12-11, FR-245). Đọc mã nhánh `feat/bo-phien-prod-2026-12-08` (00a0a44). Chỉ đọc, chưa sửa mã.

## AC-420 — gỡ route `POST /du-an/prod` (FR-245)

**Chủ:** `cau/core.py` → `jig-svc-loi` (`chu.py ai`). `tests/pham_vi.py` → MỒ CÔI (có trong `tests/LOI`, đã dùng làm scope cho AC lõi trước).

### Sửa ở đâu
| tệp:dòng | đổi |
|---|---|
| `cau/core.py:77` | xoá dòng `("POST", "/du-an/prod"): lambda h, d: h._json(project.prod_set(...))` |
| `cau/core.py:88` | bỏ `"/du-an/prod",` khỏi tuple `mac_post` của SCOPE |
| `tests/pham_vi.py:453` | bỏ `"/du-an/prod"` khỏi danh sách được phép của check AC-202 (không bắt buộc cho xanh, nhưng để lại là chữ chết) |
| `tests/pham_vi.py` (sau khối AC-202, ~:455) | thêm check `AC-420` (xem falsifier) |

Không còn chỗ nào khác ở phần lõi: `rg "du-an/prod|prod_set"` ngoài core.py chỉ ra `man/setup/trang/setup.js:1056`, `man/setup/tests/setup_midnight.test.cjs` (AC-417, setup), `man/setup/tests/tim_du_an.py:141-147` và `cau/project.py:407` (AC-418, vo).

### Test receipt
Thêm vào `tests/pham_vi.py` (đã dựng cầu thật trong tiến trình, `http()` ở :424):
- `check("AC-420", "FR-245: không còn POST /du-an/prod", ("POST","/du-an/prod") not in routes.ROUTES and "/du-an/prod" not in routes.MAC_POST | routes.PROJECT_POST)`
- `check("AC-420", "FR-245: POST /du-an/prod ra 404, không ghi du-an.json", http("/du-an/prod", {"ds": [<mã Project có sẵn trong test>], "bat": True}, da=<mã đó>)[0] == 404 and <envs của Project không đổi>)`

Lệnh: `python3 tools/bien_lai.py AC-420 tests/pham_vi.py`

### Falsifier
POST `/du-an/prod` (Origin cầu, JSON, header Project hợp lệ) còn ra 200 hay thân `ok` thì sai; `routes.ROUTES` hay SCOPE còn khoá `/du-an/prod` thì sai. (Không header khi đã bắt buộc header thì 400 vì đường lạ rơi vào `bound()` → project_post, `cau/routes.py:138-140`: cũng không phải 200 — check dùng header hợp lệ để chắc là 404 thật.)

### Test lõi / bất biến bị chạm
- `tests/pham_vi.py` (sửa :453, thêm check) — chạy hai lần trong `tests/LOI` (có và không `--khong-bat-buoc`).
- `tests/ranh_gioi.py` (bảng đường chỉ ở core.py và man/*/cau): không đổi, vẫn xanh.
- `tests/bat_bien.py`, `tests/ranh_gioi_loi.py`: không nhắc /du-an/prod; không chạm.
- Đếm `len(POST) > 90` ở pham_vi.py:451: hiện 141, còn 140 — vẫn xanh.

### Scope units.toml (AC-420 chưa có trong `.shield/units.toml`, lead khai)
```
id = "AC-420"  chu = "jig-svc-loi"  fr = ["FR-245"]
scope = ["cau/core.py", "tests/pham_vi.py"]
receipt_cmd = "python3 tools/bien_lai.py AC-420 tests/pham_vi.py"
after = ["AC-417"]
```

### Cỡ: S. Không cần thứ ngoài `docs/stack.md`.

### Mất bằng chứng e2e?
Không. `cau/core.py` không thuộc `LOI` của `.sas-jig/shield/mac.py:34` (chỉ build-app.sh, app/main.swift, devops_cau.py, cau/server.py, cau/config.py). Chỉ biên bản e2e của đơn vị có scope chứa core.py/pham_vi.py bị xét lại. AC-420 không cần e2e Mac.

### Thứ tự và gộp với AC-418
- Bắt buộc sau **AC-417** (setup thôi gọi `/du-an/prod` ở `setup.js:1056`); nếu gỡ route trước, Save workspace có ô PROD sẽ báo «PROD did not change: Not found».
- Với **AC-418**: route ở core.py:77 là lambda nên xoá `project.prod_set` trước KHÔNG làm hỏng nạp cầu, nhưng giữa hai commit POST /du-an/prod ra 500 (AttributeError) thay vì 404. Đề nghị đảo: **417 → 420 → 418** (route đi trước, prod_set thành hàm mồ côi một lúc, vô hại), hoặc giữ 418 → 420 liền nhau.
- Gộp một commit với AC-418: làm được về kỹ thuật (message mang cả AC-418 và AC-420, scope hợp hai AC), nhưng là hai chủ (vo, loi) → mỗi chủ một commit theo luật chủ tệp. Khuyên tách; nếu lead muốn một commit thì một phiên làm cả hai với giấy phép lead, ghi rõ hai mã.
