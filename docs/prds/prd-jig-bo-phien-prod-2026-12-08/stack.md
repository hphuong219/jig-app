# Stack: bỏ phiên PROD (2026-12-08)

**Không đổi stack.** Dẫn `docs/stack.md`.

8/8 chủ xác nhận trong `plan/<chủ>.md`, mục «Stack»: không thêm thư viện, không đổi phiên bản, không đổi công cụ dựng.

Các mục dưới đây đều dùng đồ đã có:
- **Cầu:**
  - Python stdlib: `threading`, `concurrent.futures`, `contextvars` qua `owner.spawn`, `urllib`, `re`.
  - Tệp mới `cau/prod_access.py`, `nguon/aws/prod.py`, `nguon/jenkins/quyen_doc.py`, `man/api/cau/kc_prod.py` cũng chỉ dùng stdlib.
- **Trang:** JS ES module và CSS sẵn có. Thành phần nút dùng chung nằm trong `ui/jig.js`.
- **CLI ngoài, đã có:**
  - `aws` (`sts get-caller-identity`, `iam simulate-principal-policy`);
  - `argocd account can-i`;
  - Jenkins REST qua skill. Đường B đọc HTML bằng `re`, không thêm thư viện parse.
- **Test:** `node --test`, các test Python, đồ giả sẵn có. `build-app.sh` chỉ bỏ biến `CAU_PHIEN_PROD_TEP` (AC-363).
