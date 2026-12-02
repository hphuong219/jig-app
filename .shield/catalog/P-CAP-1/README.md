# CAP-1 — đếm trên danh sách đã bị `limit` cắt, trình bày như tổng

**Luật.** Con số hiển thị cho người dùng phải đếm trên TỔNG, không đếm trên trang. `useQuery(Q, { variables: { limit: 500 } })` trả tối đa 500 dòng; lấy `items.filter(...).length` làm số hiển thị là đúng tới đúng dòng thứ 501 rồi sai vĩnh viễn — và sai **không báo**: không lỗi, không ô trống, chỉ một con số nhỏ hơn sự thật. Truy vấn hầu như luôn trả sẵn `total`; chỗ hỏng là không ai so `items.length` với nó.

**Mức.** nặng · mode `warn` (ứng viên, thăng lên `block` khi bắt được BÁC thật hai vòng).

**Sinh từ.** `admin-console-web/src/pages/ServiceListPage.tsx:124,134` — truy vấn `limit: 500`, comment ngay trên đầu ghi «Ba thẻ đếm đếm TOÀN danh mục», và `all.services.total` có trong kiểu trả về nhưng không nơi nào đọc.

**Không cắn.** Phép kiểm rỗng (`xs.length === 0`, `> 0`): hỏi «có dòng nào không» thì danh sách cắt hay không cắt cũng cùng câu trả lời.

**Sửa.** Đếm bằng `total` truy vấn trả về; hoặc so `items.length` với `total` rồi hiện «≥ N» khi bị cắt. Đừng để con số im lặng nhỏ đi.
