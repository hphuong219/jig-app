// FR-137 (AC-208): workspace ở cửa sổ riêng, phần app. .203 không có Swift nên đọc mã app/main.swift theo từng hàm; hành vi thật đo trên Mac ở
// tests/e2e_cua_so_ws_mac.sh (đúng lớp App, cầu giả, trang giả). Mỗi phép thử canh một chỗ từng giả định app chỉ có một cửa sổ.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const doc = (t) => fs.readFileSync(path.join(__dirname, '..', t), 'utf8');
const SW = doc('app/main.swift');
const DOAN = SW.slice(SW.indexOf('// MARK: cua-so-ws'), SW.indexOf('// MARK: het-cua-so-ws'));
const APP = SW.slice(SW.indexOf('final class App:'));
// Thân hàm hay lớp: từ dòng chứa dấu tới dòng đóng ngoặc cùng mức thụt.
const than = (dau, s = APP) => {
  const i = s.indexOf(dau);
  assert.ok(i >= 0, 'có ' + dau);
  const d = s.lastIndexOf('\n', i) + 1, thut = /^ */.exec(s.slice(d))[0], dong = s.indexOf('\n', i);
  if (/\}\s*$/.test(s.slice(i, dong)) && !/\{\s*$/.test(s.slice(i, dong))) return s.slice(i, dong);
  const c = s.indexOf('\n' + thut + '}', i);
  return s.slice(i, c);
};
const co = (s, ...ds) => ds.forEach((x) => assert.ok(x instanceof RegExp ? x.test(s) : s.includes(x), 'thiếu ' + x));

test('AC-208 handler cuaSoWs: đăng ký một lần, kiểm origin trước khi đọc tin, chỉ nhận object', () => {
  assert.equal(SW.split('userContentController.add(self, name: "cuaSoWs")').length, 2);
  const h = than('if m.name == "cuaSoWs"');
  co(h, /guard tuGoc\(m, GOC\), let d = m\.body as\? \[String: Any\] else \{ return \}\s+return ws\.nhan\(d, tu: m\.webView\)/);
  co(than('func tuGoc', DOAN), 'm.frameInfo.securityOrigin.host == goc.host && m.frameInfo.securityOrigin.port == goc.port');
});
test('AC-208 mã từ trang so từng byte; tên cắt 40 ký tự, bỏ điều khiển và đảo chiều', () => {
  co(than('func maWs', DOAN), 's.utf8.count == 8', '(48...57).contains($0) || (97...102).contains($0)', 's.isEmpty ||');
  co(than('func congCuWs', DOAN), '(1...20).contains(s.utf8.count)', '(97...122).contains($0) || $0 == 45');
  co(than('func chuSachWs', DOAN), '.filter { !bo.contains($0.properties.generalCategory) }', '.control', '.format', '.lineSeparator', '.paragraphSeparator', '.prefix(dai * 4)', 'prefix(dai)');
  co(than('func tenWs', DOAN), 'chuSachWs(v, 40)');
});
test('AC-208 tin chỉ nhận từ cửa sổ chính hay cửa sổ workspace; {chinh} chỉ từ cửa sổ workspace; đã mở thì đưa ra trước rồi mới xét trần 4', () => {
  const n = than('func nhan(_ d: [String: Any], tu w: WKWebView?) {', DOAN);
  co(n, 'guard let w = w, cua(w) != nil || w === chinh() else { return }', 'guard let c = cua(w), let t = congCuWs(t) else { return }', 'guard let m = maWs(d["ma"]) else { return }');
  co(n, 'if let c = ds.first(where: { $0.ma == m }) { return raTruocWs(c.win) }');
  assert.ok(n.indexOf('ds.first(where: { $0.ma == m })') < n.indexOf('ds.count < TOI_DA_WS'));
  co(n, 'return noi("Jig keeps up to \\(TOI_DA_WS) workspace windows. Close one first.", w)');
  co(DOAN, 'let TOI_DA_WS = 4, DAI_HOI_WS = 20000\n');
  // chuỗi của trang không bao giờ ghép vào mã JS
  assert.ok(!/(denTu|baoNho)\(\\\(/.test(SW), 'ghép chuỗi vào JS');
  co(than('lazy var ws: QuanLyWs'), 'raTruocWs(self.win)', 'callAsyncJavaScript("window.denTu && window.denTu(t)", arguments: ["t": t]');
});
test('AC-208, FR-107 Ask Claude từ cửa sổ phụ: chỉ SSH, chuỗi không rỗng ≤ 20 000; sang cửa sổ chính bằng tham số, không nối chuỗi; lỗi báo ở cửa sổ đã hỏi; không log, không lưu', () => {
  const n = than('func nhan(_ d: [String: Any], tu w: WKWebView?) {', DOAN), w = than('lazy var ws: QuanLyWs');
  co(n, 'guard t == "ssh", let q = q as? String, !q.isEmpty else { return }', 'q.utf16.count <= DAI_HOI_WS', 'let id = c.id', 'guard let q = d["claude"] else { return vao(t) }', 'return hoiClaude(q) { [weak self] duoc in', 'if !duoc, let c = self?.cua(id: id) { self?.noi("Claude may not have your question. Check the main Jig window.", c.web) }');
  co(w, `callAsyncJavaScript("return window.hoiClaude ? String(await window.hoiClaude(t)) : 'loi'", arguments: ["t": t], in: nil, in: .page)`, '(v as? String) != "loi" { xong(true) } else { xong(false) }');
  co(w, /q\.hoiClaude = \{ \[weak self\] t, xong in\s+guard let self = self else \{ return \}\s+raTruocWs\(self\.win\)/);
  assert.equal(w.split('denTu').length, 3, 'denTu chỉ ở q.vao');
  assert.ok(!/NSLog|print\(|os_log|buocArgo|ghiKiem|UserDefaults|\.write\(|baoMac/.test(DOAN + w), 'câu hỏi không ra log hay đĩa');
});
test('AC-208 cửa sổ phụ: URL ?cua=phu&ws=, tên «Jig · <tên>», không nhớ để mở lại, không gộp tab', () => {
  const c = than('final class CuaSoWs:', DOAN);
  co(c, 'URLQueryItem(name: "cua", value: "phu"), URLQueryItem(name: "ws", value: ma)', 'win.title = "Jig · \\(t)"', 'win.isRestorable = false', 'win.tabbingMode = .disallowed', 'win.isReleasedWhenClosed = false');
  assert.ok(!/UserDefaults|FrameAutosave/.test(DOAN), 'không lưu gì qua lần mở app');
  co(than('lazy var ws: QuanLyWs'), 'c.processPool = self.web.configuration.processPool', 'c.websiteDataStore = self.web.configuration.websiteDataStore');
});
test('AC-208 cửa sổ phụ đổi workspace tại chỗ: mã theo web.url, tên theo web.title có «Jig · », đã lọc; thôi theo khi đóng', () => {
  const c = than('final class CuaSoWs:', DOAN);
  co(c, 'web.observe(\\.url, options: [.new]) { [weak self] w, _ in if let self = self, let m = w.url.flatMap({ maUrlWs($0, goc) }) { self.doi(m, self.ten) } }', 'web.observe(\\.title, options: [.new]) { [weak self] w, _ in', 't.hasPrefix("Jig · ")', 'chuSachWs(String(t.dropFirst(6)), 40)', 'if !s.isEmpty { self.doi(self.ma, s) }', 'private func doi(');
  co(than('func windowWillClose(_ n: Notification) {', DOAN), 'theo = []');
  assert.ok(!DOAN.includes('"dang"'), 'mã và tên chỉ theo web.url, web.title');
});
test('AC-208 đóng là bỏ hẳn: bỏ delegate, dừng trang, gỡ WKWebView khỏi cửa sổ, ra khỏi danh sách; không gỡ handler dùng chung', () => {
  const d = than('func windowWillClose(_ n: Notification) {', DOAN);
  co(d, 'web.uiDelegate = nil', 'web.navigationDelegate = nil', 'web.stopLoading()', 'web.loadHTMLString("", baseURL: nil)', 'win.contentView = nil', 'xong(self)');
  assert.ok(!/removeScriptMessageHandler|removeAll(ScriptMessageHandlers|UserScripts)/.test(SW));
  co(DOAN, '[weak self] c in self?.ds.removeAll { $0 === c }');
  // mọi closure trong CuaSoWs giữ self yếu
  const dong = [...than('final class CuaSoWs:', DOAN).matchAll(/(?:viecDoWs\(web\)|beginSheetModal\(for: self\.win\)|hoiRoi\("[^)]*\)) \{ ([^\n]*)/g)].map((m) => m[1]);
  assert.equal(dong.length, 4);
  dong.forEach((x) => co(x, '[weak self]'));
});
test('AC-208 việc dở: hỏi jigCuaSoDo, trang không trả lời trong 1 giây hay hàm lỗi thì coi là không biết và vẫn hỏi', () => {
  co(than('func viecDoWs', DOAN), "window.jigCuaSoDo ? String(jigCuaSoDo() || '') : ''", 'loi == nil ?', 'asyncAfter(deadline: .now() + 1) { tra(nil) }', 'chuSachWs($0, 300)');
  const c = than('final class CuaSoWs:', DOAN);
  co(c, 'if dangHoi || dangDong { return }', 'if v == "" {', 'This window is not responding.', 'beginSheetModal(for: self.win)', /addButton\(withTitle: "Stay"\)\s+a\.addButton\(withTitle: nut\)/, 'if k == .alertSecondButtonReturn { lam() }');
  co(than('func windowShouldClose', DOAN), 'hoiRoi("Close this window?", "Closing", "Close")', 'return false');
});
test('AC-208 ⌘W ở cửa sổ phụ đóng cửa sổ, chỉ ⌘ và chỉ lần bấm đầu; cửa sổ chính vẫn là NSWindow thường, menu Close vẫn không phím', () => {
  co(than('final class NSWindowWs: NSWindow {', DOAN), '.intersection([.command, .shift, .option, .control]) == .command', '== "w"', 'if !e.isARepeat { performClose(nil) }');
  co(APP, /win = NSWindow\(contentRect: NSRect\(x: 0, y: 0, width: 1360, height: 860\)/, '("Close", #selector(NSWindow.performClose(_:)), "")');
  co(than('private func mo(', DOAN), 'NSWindowWs(contentRect:');
});
test('AC-208 điều hướng: cửa sổ phụ xét trước mọi nhánh tải và mở ngoài, sau luật xem trước; khung chính chỉ ở /?cua=phu&ws=, khung con không /ssh', () => {
  const d = than('func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction');
  const i = [d.indexOf('if chanXemTruoc(a)'), d.indexOf('if ws.cua(w) != nil'), d.indexOf('if a.shouldPerformDownload'), d.indexOf('h(.allow)')];
  assert.ok(i.every((x, j) => x >= 0 && (!j || x > i[j - 1])), i.join());
  co(d, 'case .chan: return h(.cancel)', /case \.ngoai: .*return h\(\.cancel\)/, 'diWs(a.request.url, chinh: a.targetFrame?.isMainFrame, tai: a.shouldPerformDownload, goc: GOC)');
  const f = than('func diWs', DOAN);
  co(than('func maUrlWs', DOAN), 'cungGoc(u, goc), u.path == "/"', 'w.count == 1 ? maWs(w[0].value) : nil', '== ["phu"]');
  co(f, 'if maUrlWs(u, goc) != nil { return .tiep }', 'u.path != "/ssh" && !u.path.hasPrefix("/ssh/")', '["http", "https"].contains(u.scheme ?? "")', '? .ngoai : .chan');
  co(than('func cungGoc', DOAN), 'u.scheme == goc.scheme && u.host == goc.host && u.port == goc.port');
  co(than('createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction', APP), 'ws.cua(w) == nil || ["http", "https"].contains(u.scheme ?? "")');
});
test('AC-208 số Dock chỉ từ cửa sổ chính; báo Mac mang mã cửa sổ gửi, bấm vào về đúng cửa sổ, đóng rồi thì cửa sổ chính', () => {
  const d = than('if m.name == "soDock"');
  assert.ok(d.indexOf('if ws.cua(m.webView) != nil { return }') > 0 && d.indexOf('if ws.cua(m.webView) != nil { return }') < d.indexOf('badgeLabel ='));
  co(than('if m.name == "baoMac"'), 'tu: ws.cua(m.webView)?.id ?? ""');
  co(than('func baoMac('), 'if !tu.isEmpty { n.userInfo = ["cua": tu] }');
  co(than('didReceive r: UNNotificationResponse'), 'if let c = ws.cua(id: r.notification.request.content.userInfo["cua"] as? String) { raTruocWs(c.win) } else { win?.makeKeyAndOrderFront(nil) }');
  co(DOAN, 'let id = UUID().uuidString');
});
test('AC-208 Argo, đặt lại mã, tải tệp, chọn tệp trả kết quả ở cửa sổ gọi', () => {
  co(than('func baoKhungArgo('), '(khung == nil ? web : khung?.webView)?.evaluateJavaScript(');
  co(than('func moArgo('), 'argoCua = ws.cua(khung?.webView)?.id ?? ""');
  co(than('func xongArgo('), 'tu: argoCua)');
  co(than('if m.name == "datLaiMa"'), 'let goi = ws.cua(m.webView)?.id', 'if let c = self?.ws.cua(id: goi) { a.beginSheetModal(for: c.win) } else { a.runModal() }');
  co(than('func nhanTai('), 'd.delegate = self', 'taiCua[ObjectIdentifier(d)] = ws.cua(w)?.id');
  assert.equal(APP.split('{ nhanTai(d, w) }').length, 3, 'cả hai đường vào tải tệp');
  co(than('func downloadDidFinish('), 'taiCua.removeValue(forKey: ObjectIdentifier(d))', 'u.lastPathComponent, goi)');
  co(than('func download(_ d: WKDownload, didFailWithError'), 'taiCua.removeValue(forKey: ObjectIdentifier(d))');
  co(than('func baoTrang('), '(ws.cua(id: goi)?.web ?? web).callAsync');
  co(than('runOpenPanelWith p: WKOpenPanelParameters'), 'o.beginSheetModal(for: ws.cua(w)?.win ?? win)');
});
test('AC-208 phím menu, Reload, Appearance, xem trước, chép theo đúng cửa sổ', () => {
  co(than('@objc func phimMenu('), '(tach.cua(NSApp.keyWindow)?.web ?? c?.web ?? web).evaluateJavaScript(j)', 'if c != nil, NSApp.keyWindow?.sheetParent != nil { return }');
  co(than('@objc func taiLaiCuaSo('), 'if let c = ws.cua(NSApp.keyWindow) { return c.taiLai() }');
  co(than('func apGiaoDien('), 'for c in ws.ds { giaoDien.ap(c.web); c.win.minSize = win.minSize }');
  co(than('lazy var ws: QuanLyWs'), 'self.giaoDien.ap(c.web)', 'c.win.minSize = self.win.minSize');
  co(APP, 'if m.name == "xemFocus", ws.cua(m.webView) != nil { return }', 'guard m.name == "chep", m.frameInfo.isMainFrame, tuGoc(m, GOC), let t');
});
test('AC-208 thoát app: hỏi việc dở mọi cửa sổ kể cả khi cầu không phải con của app; chưa có cửa sổ phụ thì y như trước (SM-WC1)', () => {
  const t = than('func applicationShouldTerminate(');
  co(t, 'let con = cau?.isRunning == true, phu = !ws.ds.isEmpty', 'guard con || phu else { return .terminateNow }', 'if con, phien > 0', 'if con, cong > 0', 'if con, viec > 0', 'self.ws.viecDo { do_ in', 'm += do_', 'if chuaLuu > 0');
  assert.equal(t.split('reply(toApplicationShouldTerminate:').length, 3, 'mỗi nhánh trả lời đúng một lần');
  const v = than('func viecDo(_ xong: @escaping ([String]) -> Void) {', DOAN);
  co(v, 'if ds.isEmpty { return xong([]) }', 'chinh().map { [("The main window", $0)] }', 'ds.map { ($0.ten, $0.web) }', 'is not responding');
});
test('AC-208 cửa sổ chính, cửa sổ tách SSH không đổi đường: tin jigCuaSo vẫn theo web chính, SSH không nhận tin của cửa sổ workspace', () => {
  co(APP, 'return tach.nhan(d, tu: m.webView, tuChinh: m.webView === web)', 'win.setFrameAutosaveName("CFMDevOpsMain")', 'func windowShouldClose(_ s: NSWindow) -> Bool { s.orderOut(nil); return false }', 'e.window === self?.win', 'func applicationShouldHandleReopen(_ s: NSApplication, hasVisibleWindows v: Bool) -> Bool { win.makeKeyAndOrderFront(nil); return true }');
});
test('AC-208 e2e trên Mac không bao giờ chạm hộp thoại, Keychain, clipboard, thông báo, cửa sổ thật: thiếu chỗ thay là dừng', () => {
  const sh = doc('tests/e2e_cua_so_ws_mac.sh'), lai = doc('tests/wk_cua_so_ws.swift');
  for (const x of ['NSAlert', 'NSOpenPanel', 'NSWorkspace', 'LAContext', 'SecItemCopyMatching', 'NSPasteboard', 'NSApp', 'downloadsDirectory', 'Google/Chrome']) assert.ok(/grep -nE '([^']*)' "\$W\/main\.swift"; then echo "HONG/.exec(sh)[1].includes(x), x);
  co(lai, 'setActivationPolicy(.prohibited)', 'CONG == "8301"', 'alphaValue = 0');
});
