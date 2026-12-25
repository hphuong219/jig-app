---
name: thu-vien
description: Điều hiếm dùng đã cất; mỗi dòng ghi «mở khi …». Không tự nạp.
metadata:
  type: project
---
## Bản cũ, chuyển máy
- mở khi người dùng còn ở ≤ 2.1.1: khoá Sparkle đổi ở 2.1.2 [AC-37], bản cũ không nhận .jigupdate mới, phải cài dmg một lần.
- mở khi hỏi bản ad-hoc có lên bản ký chứng chỉ được không [AC-362]: được, EdDSA đúng thì Sparkle 2.10.1 không so DR.
- mở khi dữ liệu còn ở Documents (FR-140): TCC chặn thì jig_move dùng NEW rỗng, lần sau dời NEW sang devops-truoc-chuyen-<giờ>. ⟨đọc jig_move.py::run⟩
- mở khi macOS hỏi lại Chrome Safe Storage sau cập nhật [AC-365]: nghi do partition cdhash, TCC thì giữ. ⟨đoán⟩
- mở khi dọn rác fork cũ [AC-464]: ~/Library/{WebKit,Caches,HTTPStorages}/vn.classforme.jig.fork, Preferences plist, mục Keychain cũ.
- mở khi có hai bản fork cùng bundle id: 22-12 thấy ở ~/Applications và /Applications. [?]
## Chạy từ .203 (22-12 QC ghi «.203 không còn»; 23-12 repo lại nằm ở đó)
- mở khi deploy từ .203: deploy.sh, phat-hanh.sh, mac.py e2e cùng rsync vào ~/cfm-devops-console trên Mac → chạy tuần tự. ⟨đọc deploy.sh, phat-hanh.sh⟩
- mở khi check trên Mac lạ kết quả: ~/cfm-devops-console có rác phiên trước → dùng bản sao sạch (rsync --delete vào thư mục tạm). [?]
- mở khi ký từ .203 [AC-627]: cần tty để nhập mật khẩu keychain, phat-hanh.sh đã dùng ssh -t. ⟨đọc phat-hanh.sh⟩
## Cổng, test ít gặp
- mở khi commit do cài SAS-Jig: message đừng nhắc mã P-*, shield hiểu là mã đơn vị. `.sas-jig/` có thể cũ, kiểm bằng `cai.py kiem`. [?]
- mở khi cổng báo «FR không có mục trong PRD» [AC-626]: PRD cần tiêu đề mục cho FR, dòng gạch đầu không tính. ⟨đọc sj_dau.py⟩
- mở khi thử bo_do nhanh: thư mục nháp có `.shield/units.toml` + tệp test, gọi `bo_do.do_phep_do(Path(goc))`. ⟨đọc bo_do.py::do_phep_do⟩
- mở khi QC viết phép trong bat_bien [AC-636]: ham_chua(s, i) cần i nằm SAU `func <tên>`, không thì trả rỗng. ⟨đọc bat_bien.py::ham_chua⟩
- mở khi test kêu lệch số bản [AC-342]: chuỗi 2.0.x trong tests/ là dữ liệu giả tag.
- mở khi viết shell đổi hoa thường [AC-627]: `tr A-F a-f` chỉ hạ A–F (CHUA_CO thành cHUa_cO).
## Việc của chủ khác
- mở khi Jenkins chậm: bo-skill jenkins.py mở kết nối TLS mới mỗi lời gọi (~0,4 s); việc của jig-svc-jenkins. ⟨đọc jenkins.py::_OPENER⟩
