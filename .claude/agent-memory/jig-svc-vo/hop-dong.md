# Hợp đồng với chủ khác

- 2026-12-02 [AC-331] JIG.toast(msg,type,{action:{label,onClick},ms}): có action thì giữ tới khi bấm (ms số thắng); trả phần tử, t.dong(). ⟨đọc jig.js::toast⟩
- 2026-12-02 [AC-332] .selbar chép từng khai báo .ch-bar của Waiting; Waiting đổi .ch-bar thì test khung đỏ (cố ý). ⟨đọc khung_midnight.test⟩
- 2026-12-16 [AC-330] jigDangDo() = câu «màn đang bận»: def.busy cộng tác vụ đang chạy; ném lỗi coi như không bận. ⟨đọc jig.js⟩ (thay bản 02-12)
- 2026-12-15 [AC-666] jigNen(bat, dong, w): nền tối theo màn sở hữu; màn đang hiện có hộp mới hiện nền, body.co-nen. ⟨đọc shell.html::veNen⟩
- 2026-12-15 [D-S13] Theme phái sinh: GOC={storm:'frost'}; html data-theme="frost" + data-troi="storm"; JIG_THEME.goc(id). ⟨đọc theme-dau.js⟩
- 2026-12-15 [AC-670] Detail jig-theme có 10 khoá: theme, goc, snow, snow_dong, rain, lightning, set_min, set_max, motion, doi. ⟨đọc theme-dau.js::ap⟩ (thay bản 9 khoá)
- 2026-12-15 Người nghe jig-theme: argo, api, cho, secret, setup, jenkins, ssh, shell. Đổi khuôn là chạm cả tám. ⟨đọc: tìm jig-theme⟩
- 2026-12-15 Công tắc hiệu ứng (snow, snow_dong, rain, lightning) nằm ở Setup (jig-svc-setup); khung chỉ đọc khoá.
- 2026-12-08 [AC-371, AC-372] Setup cấp prod_access.peek(nguon, ws) (chỉ đọc đệm) và GET /setup/nghi → {ve_thap, nghi_phut, da_luu}. ⟨lời chủ route jig-svc-setup, 23-12⟩ (thay {bat, phut})
- 2026-12-16 [AC-683] Vết focus: khung gọi top.jigVetFocus(rec), shell giữ vòng 300, lệnh «Copy Focus Trace». ⟨đọc jig.js::vetFocus⟩
- 2026-12-16 [AC-683] Stack cắt sau tên hàm jigVetFocusBoc: đổi tên hàm bọc thì mất nguồn trong vết. ⟨đọc jig.js::vetNguon⟩
- 2026-12-16 [AC-681] Khung đang ẩn không được gọi focus(): dùng khungAn()/focusHien ở jig.js, khungAn ở chung.js. ⟨đọc jig.js⟩
- 2026-12-24 [AC-791] SSH gọi document.__jigKeepFocus.note(el): giữ tên, hoặc báo ssh trước khi đổi. ⟨đọc jig.js::keepFocus, lời ssh⟩
- 2026-12-24 [AC-791] note(el) đè dấu cũ; el còn trong trang thì check() không trả focus đi đâu cả. SSH dựa vào nghĩa này. ⟨đã đo Chromium⟩
- 2026-12-24 [AC-791] SSH vẫn gọi note khi con trỏ ở nút hay dòng cây, trừ khi đang trong .backdrop. Tôi đã đồng ý. ⟨lời ssh⟩
- 2026-12-23 Activity: nhiều màn ghi, khung lọc và đặt nhãn, Argo cũng đọc lại nhật ký. Thêm loại thao tác thì màn ghi phải báo khung. ⟨đọc activity.py⟩
