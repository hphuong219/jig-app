# Kết quả đo 1:1 (PRD §8) trên Mac bằng WebKit

Mỗi tệp `<màn>.md` là kết quả của một lần `make do-1-1-mac MAN=<màn> TRANG_THAI=tat-ca`. Tệp do `tests/proto/bao_cao.py` sinh. Đo lại thì tệp bị ghi đè, nên đừng ghi tay vào đây.

## Đo lại một màn

Chạy từ .203, trong `cfm-devops-console/`:

```
make do-1-1-mac MAN=<màn> TRANG_THAI=tat-ca
```

- Lệnh rsync bản làm việc hiện tại sang `~/jig-midnight-1-1/src-<CONG>` trên Mac, kể cả thay đổi chưa commit. Mỗi cổng một bản chép, nên các agent đo song song không ghi đè mã của nhau.
- Trên Mac, lệnh chạy WebKit 27.2 bằng Playwright 1.65.1, dùng cầu thử và đồ giả trên loopback, ở cổng `CONG` (mặc định 8571).
- Mỗi màn một cổng riêng: cho 8611, jenkins 8621, git 8631, argo 8641, secret 8651, ssh 8661, api 8671, setup 8681, điều phối và khung 8571. Không bao giờ 8301 (cầu thật); 8481 của e2e. Vd `make do-1-1-mac MAN=argo TRANG_THAI=tat-ca CONG=8641`.
- Mỗi lúc chỉ một lần đo: các lần đo dùng chung khoá `lockf ~/jig-midnight-1-1/do.lock`.
- Màn đã đo đủ mọi trạng thái thì tệp `<màn>.md` ở đây được ghi lại.
- Thời gian:
  - mỗi trạng thái 6 đến 25 giây;
  - trạng thái có hook hỏng khoảng 70 đến 140 giây (chờ hết hạn 30 giây mỗi bên);
  - cả màn thường 1 đến 4 phút;
  - cả chín màn khoảng 40 phút.
- Muốn đo một trạng thái: `make do-1-1-mac MAN=<màn> TRANG_THAI=<tên>`. Lệnh in luôn bảng lệch của so.py và không ghi `<màn>.md`.
- `TRANG_THAI` để trống là trạng thái mặc định: mở màn rồi gọi hàm `_mac_dinh` của `man/<màn>/tests/trang_thai.cjs` nếu có (D-27). Hàm này cho bên app cùng dữ liệu mẫu của prototype như mọi trạng thái khác (đồ giả của phép đo: page.route trả dữ liệu dựng từ `data.js`, `screens/<màn>.js`). Màn chưa có `_mac_dinh` thì chỉ mở màn: bên app là dữ liệu của cầu thử.
- Trạng thái mới của màn: thêm hàm vào `trang_thai.cjs`, gọi cùng hàm dựng dữ liệu mẫu trước khi bấm. Tên bắt đầu bằng `_` không phải trạng thái (không đo ở `tat-ca`).
- Cầu thử của phép đo: Project `pay` (SIT, PT, UAT), Argo PROD Not set như prototype, không Keychain, không mạng ra ngoài.

## Đọc kết quả

- Bảng tóm tắt ghi số lệch ngoài §9 theo từng trạng thái, ở 1440×900 và 1180×760. Bảng chi tiết có một dòng cho mỗi lệch:
  - trạng thái;
  - cỡ;
  - nhóm: chỉ prototype, chỉ app, khác chữ hay khác số;
  - selector hay khoá;
  - giá trị ở hai bên.
- Mục «Lỗi» ghi hai thứ:
  - hàm trạng thái hỏng, kèm các frame đang có;
  - lỗi JS của trang.
- JSON thô nằm ở `cfm-devops-console/build/do-1-1/<màn>/` trên .203 và không commit. Trong đó:
  - `<màn>-<trạng thái>.json` là kết quả của `chay.cjs`;
  - `.so.json` là kết quả của `so.py --json`.
- Ảnh nằm trên Mac: `/Users/phuong/jig-midnight-1-1/anh/<màn>/proto-vs-app_jig_<màn>-<trạng thái>[-1180x760]-{proto,app}.png`.
- Miễn trừ §9 nằm ở `tests/proto/mien_tru.json`. Regex khớp dòng «nhóm | khoá | prototype | app». `so.py` từ chối mã không có trong §9.
- So nhãn: mỗi dãy số đổi thành `#` trước khi so.

## Tự kiểm công cụ

```
make do-1-1-mac TU_KIEM=1                    # mặc định của 9 màn
TU_KIEM=1 TU_KIEM_TAT_CA=1 bash tests/proto/do_1_1_mac.sh   # mọi trạng thái, khoảng 23 phút
```

- Prototype so với bản chép y nguyên của chính nó phải ra 0 lệch.
- Đổi một nhãn tĩnh trong bản chép thì lệch đó phải bị bắt.
