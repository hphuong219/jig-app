# xterm.js vendor của terminal pty (ADR-1, FR-74)

Cầu phục vụ các tệp này ở `/ssh/vendor/` khi chạy với `CAU_TERM=pty`; `xterm.css` nhúng nội tuyến vào trang SSH vì CSP chỉ cho style nội tuyến. App chạy offline, không gọi mạng.

| Gói | Phiên bản | Giấy phép | sha256 tarball npm |
|---|---|---|---|
| `@xterm/xterm` | 6.0.0 | MIT, `LICENSE-xterm` | `908e66e04af6c8dc6b00dd3b54de088e2e81e5ed866284fd6c2fb3c2d1c7a3f6` |
| `@xterm/addon-fit` | 0.11.0 | MIT, `LICENSE-addon-fit` | `26003b4517a132b64e4ff228fd88a5fda3fff5e606c76093f6dcff772e9ecec0` |
| `@xterm/addon-unicode11` | 0.9.0 | MIT, `LICENSE-addon-unicode11` | `b665667792f916873fe946ba98cc98a1a742af08e163fb66e1c0809c120ca42e` |

Chép nguyên từ tarball (`npm pack`, 17/11/2026), không sửa byte nào: `lib/xterm.js`, `css/xterm.css`, `lib/addon-fit.js`, `lib/addon-unicode11.js`, `LICENSE`. Trùng byte với `spike/pty/vendor/`. sha256 từng tệp:

```
14903579ff54664cd72f8e8699e6961a6272c21863ec1c3b118cdc8af5d4a972  xterm.js
854a7c0fb70e8b1a083c16797ab827299fb18744f5ad34f227b48337e33293c6  xterm.css
ba3ea256ce0620a0992a197d6c9baea64823fc93d8da07a9e366ca9943c18527  addon-fit.js
72353b5178e1a7382716df1cfedf8ab070eea655d38995bb9f4f284fe56e2f2b  addon-unicode11.js
```

Đổi phiên bản là một commit riêng, ghi phiên bản và sha256 mới ở đây.
