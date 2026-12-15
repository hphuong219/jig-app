# Yêu cầu — 2026-12-14

Authority (qua phiên gọi): «oke giao việc cho lead đi».

Việc: đổi cách ký app Jig từ ad-hoc sang **chứng chỉ tự ký dùng chung, cố định**, để quyền macOS
(Full Disk Access, Documents, Downloads, Keychain «Always Allow» cho Chrome Safe Storage) không mất
sau mỗi lần cập nhật.

Bối cảnh phiên gọi đã chốt:
- build-app.sh ký `codesign -s -` (ad-hoc); designated requirement = cdhash → TCC/Keychain ACL mất sau mỗi bản.
  Jig 2.2.0 phát hành 2026-12-14 (tag v2.2.0 = 98e0da8); máy «midu» bị `chrome-bi-chan` vì mất Full Disk Access sau khi lên 2.2.0.
- Muốn: bản kế tiếp ký bằng chứng chỉ mới vẫn cập nhật được qua **Jig > Check for Updates** từ 2.2.0 (không cài dmg lại).
  Lập luận Sparkle 2 cho đổi chứng chỉ Apple nếu khoá EdDSA giữ nguyên — CHƯA kiểm trên mã Jig (lớp .jigupdate / kiểm chữ ký riêng trong app/main.swift).
  Phải xác nhận và có phép thử trên jig-fork (A ad-hoc → B chứng chỉ qua appcast thử; B → B2 cùng chứng chỉ, quyền còn), không đụng Jig thật hay Release thật.
- Lưu ý: sau bản chuyển tiếp mọi máy cấp lại quyền một lần cuối; Gatekeeper vẫn cảnh báo khi cài dmg lần đầu (không notarize);
  khoá riêng chứng chỉ giữ như khoá Sparkle (chỉ trên Mac phát hành, có sao lưu); hạn ~20 năm; fork (`--fork`, vn.jig.fork) chứng chỉ riêng hay ad-hoc;
  cập nhật phat-hanh.sh, phép kiểm, docs/stack.md, CONTRIBUTING (Phát hành), CHANGELOG lưu ý cài đặt.
- 2.2.1 (nhánh v2.2.1) vẫn ký ad-hoc; việc này cho bản sau (2.2.2 hay 2.3.0). Không đụng nhánh v2.2.1, tag, Release.
- Không tạo chứng chỉ, không đụng Keychain, không phát hành, không push/merge khi chưa được Authority gật.
