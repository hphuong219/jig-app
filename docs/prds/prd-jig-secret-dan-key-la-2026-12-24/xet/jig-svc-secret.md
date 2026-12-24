# XÉT: hộp dán hỏi về key lạ (AC-779) và nhận tám key còn sót (AC-780)
jig-svc-secret, 24/12/2026. Chưa sửa mã trong repo. Mọi số đo trên bản chép của mã 2.4.7 đang có trong cây làm việc. Tên key và diff nháp: ngoài repo, lead giữ đường dẫn.

**Kết luận:** làm được cả hai trong 2.4.8, mỗi phần cỡ S, không cần AC-781. Bản nháp nhận 8/8 key, không mất key nào. Còn một chỗ nhận nhầm theo service cần lead quyết (mục 2).

## 1. AC-779, hộp dán. Cỡ S (`sm.js` thêm khoảng 18 dòng, ba câu chữ ở ba tệp khác)
**AC:** dán một cụm key vào Fill secrets thì mọi key có value mà Jig không thấy mã đọc đều được hỏi.
- Mỗi key lạ một dòng, ở khối riêng **trên** bảng kết quả, chưa tick, không có tick tất cả. Overwrite không kéo theo. Bấm Preview lại hay dán lần sau thì về chưa tick.
- Dòng hỏi ghi lần so đang dựa vào (`main` hay build đang chạy ở env, và giờ so); service chưa có kết quả so thì ghi `not compared with code yet`.
- Có key lạ thì con trỏ đứng ở ô tick đầu tiên, không ở nút Fill: gõ Enter theo thói quen không đi qua câu hỏi.
- Tick thì điền; lưu xong thấy ngay trong danh sách, kể cả ở bộ lọc mặc định.
- Tick rồi so lại, và lần này Jig thấy mã đọc key đó: value giữ nguyên, Save vẫn bấm được.
- Bốn chỗ ghi chắc «not read by code» đổi thành «Jig does not see the code reading it». Mã `ENV-THUA` giữ nguyên.

**Falsifier:** key lạ có value mà không có dòng hỏi; key lạ vào bản nháp khi chưa tick, kể cả lúc bật Overwrite; dòng hỏi ghi sai chế độ hay giờ so; tick, lưu mà không thấy ở bộ lọc mặc định; tick, so lại mà hiện «This field already exists» và khoá Save; dán lại key đã tick mà ra hai dòng.

**Cách ngắn nhất:** dùng lại «Add field» có sẵn (`dr.added`), cầu không đổi đường nào.
- `sm.js:744` trả `ask` thay cho `skipped`; `:751` xếp lên đầu; `:1005-1010` vẽ khối hỏi; chỗ điền (`ok.forEach`) đưa key đã tick vào `dr.added`, đã có thì thay value.
- `list()` thêm key vừa lưu vào bộ lọc mặc định; `readFill()` chuyển key vừa được mã nhận sang bản nháp thường.
- Lần so đã có sẵn trong `/sm/truong` (`doi_chieu`: chế độ, giờ). Câu chữ: `sm.py:44` (thay tại chỗ, vẫn 792 dòng), `sm.js:1155`, `kiem_env.py:759`, `jig_check.py:74`.

**Điều mới thấy, QC nên lấy làm ca:** Fetch, Save và Add missing tự chạy một lượt so với **build** (`midnight.py:476`, `sm.py:598`, `:659`), và Fill secrets lấy lượt mới nhất trong hai chế độ (`sm.py:717`). Nên so với main, điền một key, Save, rồi dán key mới thứ hai chỉ có trên main: Jig quay về dựa vào build và coi key đó là lạ. 2.4.7 bỏ nó. Bản nháp thì hỏi, ghi rõ «build», và gợi ý so lại với main.

## 2. AC-780, tám key. Cỡ S (`kiem_env.py` khoảng 45 dòng, `doc_env_node.py` khoảng 20 dòng)
**AC:** Compare hiện đủ tám key trong danh sách, ở nhóm «Has default», không làm ô ma trận đổi màu khi chưa đặt; key đang hiện thì giữ nguyên nhóm, mặc định và kiểu.
**Falsifier:** thiếu một trong tám; một key cũ mất hay đổi; key có value lùi trong mã mà hiện «code has no default»; các ca ngược của AC-770, AC-771 bị nhận là env.

| Kiểu đọc | Key | Cách làm |
|---|---|---|
| Go: bảng tên ghi ngay ở đầu vòng lặp | 3 | Hàm mới ở `kiem_env.py`, dùng lại `_go_reader` của AC-770 |
| Web: hàm bọc `f(ten, macDinh)` | 2 | `doc_env_node.py` đã đọc được, `web()` chỉ việc hỏi nó |
| Web: tham số `env = process.env` | 1 | như trên |
| Web: tên chọn bằng `? :` | 2 | thêm một hàm nhỏ ở `doc_env_node.py` |

**Đo trước và sau** (mã thật 12 service, commit `3154c4a8b`): 335 lên 343 tên khác nhau, đúng tám key; mất 0; mặc định, kiểu, nhóm của key cũ đổi 0. Quét 12 service, cộng thời gian từng service: 2.4.7 là 16,0 giây, nháp đầu 21,7, nháp thứ hai **10,4** với kết quả từng key không đổi. Nháp thứ hai chỉ gọi bộ đọc Node khi web có đọc gián tiếp, và `_body` (`kiem_env.py:298`) thôi chép đuôi tệp ở mỗi lần gọi.
**Nhận nhầm, đếm theo tên thì không thấy:** một service Go nhập gói có bảng đó nhưng không gọi hàm đọc, nên hiện thừa 3 key ở «Has default». Bộ quét vốn tính theo cả gói, hai key khác cùng gói đã thừa như vậy từ trước. Lead chấp nhận 24/12 với ba điều kiện: chỉ ở «Has default», không đổi màu ô, chỉ ở service có nhập gói. Nháp đầu **không** giữ được khi value sai kiểu (thành «Must fix»); nháp thứ hai bỏ phần gán kiểu nên giữ được, đo với value vắng, trống, đúng và sai. Đổi lại, hai service đọc thật cũng không được báo khi value sai kiểu, y như 2.4.7.
**Bản nháp đầu của tôi sai:** lấy trọn kết quả của `doc_env_node.py` thì `sm_env_boc.py` đỏ 2 ca AC-771. Đã thu còn đúng ba kiểu đọc trong bảng.
**Cố ý phá, còn hỏng hai ca, mã thật không có ca nào:** hai bảng lồng nhau dùng chung tên biến; hàm bọc một đối tượng tên `config` không phải env.

## 3. Vẫn không thấy sau khi sửa
- Go: bảng khai thành biến rồi mới lặp, `range []string{…}`, lặp theo chỉ số, bảng đi qua hàm bọc hay biến trung gian.
- Web: `process.env[c ? 'A' : 'B']` viết thẳng, tên lấy từ object, `const { A } = process.env`; tên ráp lúc chạy ở cả hai bên.
- Các kiểu trên bị sót mà **không báo**. Trên commit đã đo, đếm từ cửa đọc env không ra tên nào sót ngoài các tên bỏ có chủ ý. Commit khác thì chưa biết.
- Hộp dán chỉ giúp người đã biết tên key. Key lạ có value trống vẫn ghi `skipped: empty value`, không hỏi.

## Giả định
- **Đã đo:** các số ở mục 2; bốn tình huống của `yeu-cau.md` trên DOM giả, 4/4; test có sẵn của bộ quét xanh (`sm_env_boc`, `cmp_khuon`, `doc_env_node`, `ma_tran`, `jig_check`, `quet_kha_nang`). Test trang chỉ thêm một ca đỏ, là ca ghim câu cũ; `sm_trang` không chạy được trên bản chép vì thiếu tài liệu prototype.
- **Đã đọc:** đường Save và cách chọn lần so. **Chưa làm:** định dạng biome, e2e, app Mac, PROD, secret thật.
- **Đoán, AC không dựa vào:** Project không phải ClassForMe cũng nhận thêm tên chọn bằng `? :`, chưa có mã để đo.

## Cần vai khác
- Hỏi jig-svc-qc: sửa giúp test ghim câu cũ ở `sm_dien.test.cjs:128`, `:135` và `tests/cai_dat.py:1038`; phiếu có ca «so main, Save, dán tiếp» và ca trên mã thật.
- jig-svc-ba đã trả lời 24/12: đúng ý, với điều kiện key đã lưu mà chưa đẩy thì mở lại Jig vẫn nằm trong phần sẽ đẩy. **Hiện nay đúng như vậy**, đo với AWS giả qua hai tiến trình: Push to AWS so lại tệp với AWS mỗi lần mở, nên key tự thêm bằng «Add field» và key tick ở hộp dán (cùng đường lưu) đều còn và được tick sẵn. Hai điểm liên quan ở ma trận và Fetch đã gửi lead riêng, chờ quyết trước khi viết mã.
