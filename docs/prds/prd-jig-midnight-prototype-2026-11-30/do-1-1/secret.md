# Đo 1:1 màn `secret`

- Đo lúc: 2026-12-02 16:18 +07 trên Mac, webkit 27.2 (Playwright 1.65.1), cầu thử và đồ giả trên loopback (tests/proto/do_1_1.sh).
- Mã đo: c673f6a7 + thay đổi chưa commit.
- Lệnh đo lại (từ .203): `make do-1-1-mac MAN=secret TRANG_THAI=tat-ca`, mất 314 giây.
- Trạng thái đo: 21 (mặc định, cmp-bar, cmp, expired, fetch, files, flat, hold, keys-miss, keys-none, keys-ok, matrix-cell, matrix, menu, none, ok, push-lock, push, search, signin-open, signin-wait).
- JSON thô trên .203: `cfm-devops-console/build/do-1-1/secret/` (không commit). Ảnh trên Mac: `/Users/phuong/jig-midnight-1-1/anh/secret/proto-vs-app_jig_secret-<trạng thái>[-1180x760]-{proto,app}.png`.
- Prototype: mã băm khớp Phụ lục A của PRD.

## Tóm tắt: số lệch ngoài §9

| Trạng thái | 1440×900 | 1180×760 | Miễn trừ §9 đã trừ | Ghi chú |
|---|---|---|---|---|
| mặc định | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| cmp-bar | 0 | 0 | M-K1 ×6 | — |
| cmp | 0 | 0 | M-K1 ×6 | — |
| expired | 0 | 0 | M-K1 ×6, M-SM6 ×2 | — |
| fetch | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| files | 0 | 0 | M-K1 ×6, M-SM12 ×10 | — |
| flat | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| hold | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| keys-miss | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| keys-none | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| keys-ok | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| matrix-cell | 0 | 0 | M-K1 ×6, M-SM12 ×10 | — |
| matrix | 0 | 0 | M-K1 ×6, M-SM12 ×10 | — |
| menu | 0 | 0 | M-K1 ×6, M-SM12 ×10 | — |
| none | 0 | 0 | M-K1 ×6, M-SM6 ×2 | — |
| ok | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| push-lock | 0 | 0 | M-K1 ×6 | — |
| push | 0 | 0 | M-K1 ×6 | — |
| search | 0 | 0 | M-K1 ×6, M-SM12 ×14 | — |
| signin-open | 0 | 0 | M-K1 ×6 | — |
| signin-wait | 0 | 0 | M-K1 ×6 | — |
| **Tổng** | **0** | **0** | M-K1 ×126, M-SM12 ×166, M-SM6 ×4 | |

## Chi tiết lệch ngoài §9

Không có lệch ngoài §9.

<details><summary>Mã băm prototype đã đo (16 ký tự đầu sha256)</summary>

- `CONTRACT.md 14a34b48b2d0e875`
- `app.js 668237b285d79815`
- `data.js 27e282e074b06ce6`
- `icons-brand.js 5ffea08a4a479094`
- `index.html 6019bbb071de1f64`
- `screens/api.css a6e7acc39d0bb9dd`
- `screens/api.js bb0e16a6056dc6b9`
- `screens/argo.css 64a021a65cff7a35`
- `screens/argo.js 9f0ed04af63baf30`
- `screens/cho.css 7ca2688b082aacb4`
- `screens/cho.js 6572b5120ca47410`
- `screens/git.css ab0fd1d33397c072`
- `screens/git.js 67796ed4f8d4007a`
- `screens/jenkins.css b06797501a1f7941`
- `screens/jenkins.js 69fae0aa671d41b3`
- `screens/secret.css 466a244749b47473`
- `screens/secret.js e603522f30fe2c54`
- `screens/setup.css e8743bd4c88fa5f9`
- `screens/setup.js 2fcb2d2415366c25`
- `screens/ssh.css 3e3b144b10e3ca28`
- `screens/ssh.js 931667dfaca30180`
- `theme/midnight.css 1466dea18ee067f2`
- `ui.css 6af200919dffa28f`

</details>

