# ERR-1 — nuốt lỗi

**Mức**: vừa · **mode**: block · **ngôn ngữ**: Go

**Luật**: mọi lỗi phải đi một trong ba đường: return, log có ngữ cảnh, hoặc nhánh else xử tường minh. Ba khuôn bị chặn: `if x, err := f(); err == nil { ... }` không có else; `_ = c.Bind(&body)`; `_ = err`.

**Vì sao**: review thi công vòng 4 đếm 17 site `err == nil {}`; hậu quả đo được là cột "số sản phẩm" của mọi cửa hàng về 0 im lặng vì `client.Do` vứt lỗi gốc. `_ = c.Bind` cho body rỗng đi tiếp như hợp lệ, hai handler cạnh nhau hai luật ngược nhau.

**Mẫu sai** (`storefront-catalog/application/service.go:589`, `file-asset/adapter/http/handler.go:167`):
```go
if pp, err := r.PrivateProfiles().Get(ctx, storePageID); err == nil {
	d.Private = pp
}
_ = c.Bind(&body)
```

**Mẫu đúng**: thêm `else if !errors.Is(err, port.ErrNotFound) { return nil, err }`; `if err := c.Bind(&body); err != nil { return 400 }`.

**Cách sửa một câu**: xử nhánh lỗi tường minh, Bind lỗi thì trả 400.

**Bộ dò**: `\w*err == nil {` mà dòng đóng khối không có `else`; `_ = <x>.Bind(`; `_ = err`. Cơ học, hạ được xuống `errcheck.check-blank` khi có `.golangci.yml`.

**Sinh từ**: review-techlead §2.3, §2.5.
