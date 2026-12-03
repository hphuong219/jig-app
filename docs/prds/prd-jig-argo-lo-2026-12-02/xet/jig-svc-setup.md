# XÉT PRD Argo theo lô — jig-svc-setup (2026-12-02)
Mã đọc ở worktree jig-2.0.1 (11f3c64). Không sửa mã.

## Kết luận
Không phải đổi gì ở phần của jig-svc-setup cho cách «lô chỉ ở trang» của PRD. Cỡ phần Setup: 0.
Không chạm lõi, không đổi stack. Có hai lưu ý cho chủ khác (jig-svc-argo, jig-svc-vo) ở cuối.

## 1. Cổng chịu được nhiều POST ghi liên tiếp, song song cùng một xac_nhan không
Chịu được. Không có gì giới hạn tần suất hay giữ trạng thái theo lần gõ:
- Gõ tên env là phép so chuỗi thuần, không trạng thái: `cau/confirm.py:59-66` (typed), `:69-74` (refusal). Không đếm sai, không khoá, không ghi nhớ.
  Server gọi ở `cau/server.py:119` cho mỗi POST, theo env của kế hoạch (`server.py:59-62` _plan_env qua `man/argo/cau/__init__.py:51-52` PLAN_ENV).
  Cùng một chữ `xac_nhan` gửi kèm 3 hay 5 POST đều qua, miễn env của từng kế hoạch khớp. Sync còn tự so lần nữa ở `man/argo/cau/argo.py:140`.
- Khoá sai và Touch ID chỉ ở mã xác nhận (`cau/codes.py:78-127`, `:141-157`). Argo không hỏi mã (`confirm.py:19-24` CODE không có /argo/*; `needs_code` trả False),
  nên lô Argo không chạm khoá 5 lần sai, không có Touch ID hỏi lại từng app. `codes.request` là threading.local (`codes.py:47`), server là ThreadingHTTPServer (`cau/main.py:35`): POST song song không giẫm ngữ cảnh của nhau.
- Phiên PROD: `prod_session.active()` (`cau/prod_session.py:58-60`) chỉ giữ `_lock` trong một phép so giờ, không tuần tự hoá yêu cầu, không đếm lần dùng, không gia hạn theo hoạt động.
  `gate_cluster` (`:297-302`) đọc được bao nhiêu lần song song cũng được. Hết hạn được ghi Activity một lần (`:63-72`).
- Phiên PROD hết giữa lô: mỗi POST sau đó nhận `{"loi": ENDED, "can_phien_prod": true}` (`prod_session.py:75-80`) — đúng tín hiệu AC-327 cần.
  Lưu ý: chốt chỉ ở lúc bắt đầu một app (`argo.py:142`, `argo_xoa.py:129`). App đang Restart dở lúc phiên hết thì chạy tiếp tới xong; app SAU mới bị chặn. Đúng ý PRD («dừng lô, app còn lại not started»), nhưng AC-327 nên nói rõ để không ai đòi cắt giữa app.
- Hạn phiên PROD: theo role AWS, 1–12 giờ (`prod_session.py:28-29`, `:144-151`). Lô 5 app Restart tuần tự (mỗi app chờ Ready tới vài phút) hiếm khi vượt, nhưng có thể khi phiên còn ít phút (chip vàng ≤10 phút, `:30`). Đề xuất trang Argo: phiên PROD còn ≤ RENEW_WARN_MIN thì hộp xác nhận lô báo «PROD session ends at HH:MM» (đọc GET /phien-prod `con_phut`, `luc`) — tuỳ, không bắt buộc.

## 2. Route mới cho Hard refresh có phải khai ở confirm.py / prod_session.py không
Không bắt buộc, và KHÔNG nên khai, với điều kiện route không đăng ký kế hoạch:
- `confirm.refusal` chỉ kiểm khi biết env: env của kế hoạch (PLAN_ENV) hoặc trường ENV_FROM (`confirm.py:41-46`, `:69-74`). Route không có trong cả hai → None → không đòi gõ env.
- `prod_session.refuse_write` chỉ chặn đường trong PROD_WRITE (`prod_session.py:284-285`, `:305-312`) → route mới không có ở đó → không đòi phiên PROD.
- BẪY: nếu jig-svc-argo cho Hard refresh một kế hoạch và thêm vào `PLANS`/`PLAN_ENV` (`man/argo/cau/__init__.py:51-52`), thì ở PREPROD, PROD server SẼ đòi gõ env
  (`confirm.typed` đòi ở HIGH kể cả khi không có trong TYPE_ALWAYS, `confirm.py:62`) và đòi phiên PROD (`prod_session.refuse_write` → `gate`, `:312`) — trái Q-3.
  Cách đúng: route POST không kế hoạch, thân mang `app` (và env), màn tự tra app như sync_plan (`argo.py:108-111`); không gọi `gate_cluster`.
  Nếu sau này muốn route có kế hoạch mà vẫn miễn gõ env thì đó là việc của tôi: thêm tập miễn (vd `TYPE_NEVER`) ở `confirm.py:26` và nhánh ở `:62`, cỡ S, cộng test `tests/` của confirm. Hiện không cần.
- Dòng docstring `confirm.py:10` «Màn thêm đường ghi mới: khai ở CODE / TYPE_ALWAYS / ENV_FROM» không áp cho Hard refresh vì nó không ghi cụm; jig-svc-argo nên ghi chú cạnh route rằng cố ý không khai (FR-217, Q-3).
- Vẫn nên ghi Activity (log_action «argo-refresh») dù không ghi cụm — việc của jig-svc-argo.

## 3. Ý kiến về Q-2, Q-3
- **Q-2 (gõ một lần cho cả lô): đồng ý.** Cổng không có trạng thái nên trang gửi lại cùng chữ đã gõ cho từng POST là đủ; server vẫn so với env của TỪNG kế hoạch (`server.py:117-119`), nên kế hoạch lạc env (mở lại sau hết hạn, AC-325) vẫn bị chặn ở cầu chứ không chỉ ở trang. Gõ từng app chỉ thêm mỏi tay, không thêm an toàn.
  Đề nghị AC-323 thêm falsifier: «lô 2 app, kế hoạch app 2 thuộc env khác chữ đã gõ → cầu trả can_go_env (hay `Type X to confirm`), không có lệnh ghi».
- **Q-3 (Hard refresh không gõ env, không phiên PROD): đồng ý**, vì refresh=hard chỉ làm Argo đọc lại Git và cụm, không đổi tài nguyên cụm, và cũng không cần mã (đúng Q-M2).
  Điều kiện: lệnh tới Argo chỉ là refresh (không kèm sync, không prune); AC-328 đã có falsifier đó. Lưu ý cụm PROD: đọc Argo PROD ngoài phiên đi bằng token Keychain (docstring `prod_session.py:298-299`); nếu Argo PROD chỉ có token trong phiên (`argo_env`, `prod_session.py:121-125`) thì Hard refresh ở PROD sẽ báo chưa đăng nhập — đó là lỗi đọc thường, không phải cổng ghi; jig-svc-argo cần chọn câu báo.

## 4. AC thiếu hay mơ hồ ở phần chạm Setup
- **AC-327 mơ hồ «PROD».** Chốt thật là CỤM PROD (`gate_cluster`, `prod_session.py:297-302`): PREPROD cũng cần phiên PROD khi Setup › General chọn PREPROD uses PROD (D-18, `to_chuc.cluster`).
  Sửa: «Lô ở env có cụm PROD (PROD, hoặc PREPROD khi PREPROD uses PROD) cần phiên PROD». Falsifier thêm: PREPROD uses PROD, không phiên → mở kế hoạch app 1 trả can_phien_prod, 0 POST ghi. Hộp khung đỏ cũng nên theo cụm, không theo tên env.
- **AC-327 thêm:** «App đang chạy lúc phiên hết thì chạy xong; app sau báo not started» (để test không đòi cắt giữa app).
- **AC-322:** gõ sai env → nút tắt (trang) là đủ phía trang; phía cầu đã có ở AC-323 nếu thêm falsifier ở mục 3.

## 5. Xung đột với hành vi đang có — việc của chủ khác
- **jig-svc-vo (`ui/chung.js:225`):** bọc `fetch` toàn cục, mỗi POST trả `can_phien_prod` gọi `ppTuChoi`. Sync lô song song 3 lúc phiên hết → có thể gọi 3 lần liền. Cần kiểm ppTuChoi có gộp (một hộp Sign in) không; nếu không thì jig-svc-vo chống lặp, cỡ S.
- **jig-svc-vo (`ui/chung.js:230-231` ppKiemNghi):** khi bật «Return to the lowest env after 15 min idle on PROD», lô Restart tuần tự dài trên PROD mà người dùng không bấm gì có thể bị tự đổi env giữa lô → FR-216 «đổi env bỏ hết lựa chọn» làm lô mất dấu. Đề xuất: trang Argo đang chạy lô thì coi như có hoạt động (đặt lại ppNghi), hay ppKiemNghi bỏ qua khi màn báo đang chạy việc. Việc của jig-svc-vo (móc chung) và jig-svc-argo (gọi móc). Ô này tắt sẵn (`prod_session.py:91-94`), nên rủi ro thấp nhưng có.
- **jig-svc-argo:** lô xuyên Project (FR-216) — mỗi POST phải gửi trong phạm vi Project của kế hoạch đó, kẻo `_foreign_plan` (`server.py:64-67`, AD-W5) trả 409 trước mọi cổng. Không phải việc Setup, ghi để AC-323 có falsifier xuyên Project.

## Cỡ, lõi, stack
Phần Setup: không đổi (0). Tuỳ chọn TYPE_NEVER nếu Hard refresh có kế hoạch: S, `cau/confirm.py:26,62`. Không chạm lõi, không cần thứ ngoài docs/stack.md.
