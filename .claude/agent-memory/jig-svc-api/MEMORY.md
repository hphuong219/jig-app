# jig-svc-api — bộ não màn API

## Phản xạ
- Keycloak: một bộ/Project, chỉ realm theo env; PROD phụ thuộc Fetch PROD → quyet-dinh.md
- Kiểm Keycloak không tự thử lại khi sai xác thực (khoá tài khoản) → bay.md
- /api/cai ghi đè goc+bien+kc một lượt; không làm form thứ hai → bay.md
- Đổi nút ghi PROD hay hash 'api/keycloak' là phá lời hứa với vo/setup → hop-dong.md

## Chỉ mục
- quyet-dinh.md — quyết định Authority còn hiệu lực (Keycloak, PROD); mở trước khi đề xuất AC.
- bay.md — bẫy đã dính và cách tránh; mở mọi phiên LÀM.
- hop-dong.md — hứa với jig-svc-vo, jig-svc-setup; mở khi sửa nút ghi hay route hash.
- thu.md — cách bien_lai.py chọn test theo mã AC; mở trước khi chạy test.
- nhat-ky.md — ghi thô chưa xếp; không cần đọc.

## Đang dở
