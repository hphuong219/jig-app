#!/bin/bash
# AC-363, AC-390 (FR-232, FR-241, D-78): vỏ cho `python3 .sas-jig/shield/mac.py e2e tests/e2e_bo_phien_kho.sh`. Chạy khô phần cầu của tests/e2e_prod_wk.sh
# (tests/e2e_prod_kho.py): Fetch PROD không cần đăng nhập riêng, Setup › PROD access thấy AWS sẵn sàng theo token của nguồn, gõ sai env bị từ chối. Cổng CONG (mặc định 8475).
D=$(cd "$(dirname "$0")/.." && pwd)
KHO=1 exec /bin/bash "$D/tests/e2e_prod_wk.sh"
