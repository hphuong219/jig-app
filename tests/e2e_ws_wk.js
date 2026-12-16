// Kịch bản phía trang của tests/e2e_ws_wk.sh, bộ lái tests/wk_ws.swift nạp ở atDocumentStart của khung chính. Mỗi hàm KB.* trả mảng dòng «ok   AC…» hay «HONG AC…».
// Chạy trên cả cây 1.17 (chỉ san, chupDom) nên không dựa vào hàm mới của Khung ở hai hàm đó.
(() => {
  // FR-132: theo dõi từ lúc trang bắt đầu nạp: có lúc nào Khung tô viền PROD, hay khung nào ở env PROD
  window.prodThay = [];
  const t0 = Date.now();
  const xem = () => {
    const la = (e) => /^prod/i.test(String(e || ''));
    if (document.body && document.body.classList.contains('prod')) window.prodThay.push('viền ' + (Date.now() - t0));
    document.querySelectorAll('iframe').forEach((f) => { try { const e = f.contentWindow.envDang && f.contentWindow.envDang(); if (la(e)) window.prodThay.push(f.title + ' ' + (Date.now() - t0)); } catch {} });
    if (window.prodThay.length > 50) window.prodThay.length = 50;
  };
  setInterval(xem, 25);

  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 400) + ')')); };
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 12) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch {} await ngu(100); } return null; };
  const $ = (q) => document.querySelector(q);
  const khung = (k) => $('#' + k + '-khung iframe'), cw = (k) => khung(k).contentWindow, cd = (k) => khung(k).contentDocument;
  const hien = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const bam = (n) => { if (!n) throw new Error('không có nút để bấm'); n.click(); };
  const man = () => document.body.dataset.man;
  const sangMan = async (m) => { bam($('aside a.muc[data-man=' + m + ']')); await cho(() => man() === m); await ngu(700); };
  const xong = (k) => cho(() => cd(k).readyState === 'complete' && khung(k).getAttribute('data-src') === null && cd(k).body && cd(k).body.childElementCount > 1, 20);
  const url = (k) => { const l = cw(k).location; return l.pathname + l.search; };
  const hop = (n) => { const r = n.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height, p: r.right, d: r.bottom }; };
  // innerWidth, innerHeight là số nguyên cắt đuôi; ở cỡ 110 % cửa sổ 1280 rộng 1163,64 px CSS. Lấy bề rộng thật của trang, bề cao cộng phần bị cắt (< 1 px)
  const trong = (n) => { const r = hop(n), W = Math.max(innerWidth, document.documentElement.getBoundingClientRect().width); return r.x >= -0.5 && r.y >= -0.5 && r.p <= Math.min(W, innerWidth + 1) + 0.5 && r.d <= innerHeight + 1; };
  const ws = (ten) => window.WS.ds.find((w) => w.ten === ten);
  const go = (n, v) => { n.value = v; n.dispatchEvent(new Event('input', { bubbles: true })); };
  const menu = () => $('#ws-menu'), muc = () => [...menu().querySelectorAll('button')];
  const moMenu = async () => { if (!menu()) bam($('#rail-ws')); await cho(menu); await ngu(150); };
  const dongMenu = async () => { if (menu()) bam($('#rail-ws')); await ngu(100); };
  const chonMenu = async (ma) => { await moMenu(); bam(muc().find((b) => b.dataset.ws === (ma || 'all'))); await cho(() => window.jigWs().ma === (ma || '')); await ngu(600); };
  // đánh dấu tài liệu đang sống của từng khung: nạp lại thì dấu mất
  const KHUNG = ['ct', 'jk', 'gt', 'ar', 'sm', 'ssh', 'ap', 'cd'];
  const danh = () => KHUNG.forEach((k) => { try { cw(k).dauE2E = 1; } catch {} });
  const conDau = () => KHUNG.filter((k) => { try { return cw(k).dauE2E === 1; } catch { return false; } });

  const KB = (window.KB = {});
  KB.san = async () => !!$('aside a.muc') && KHUNG.every((k) => !!khung(k)) && ['ct', 'jk', 'sm', 'ap', 'cd', 'ssh'].every((k) => khung(k).hasAttribute('data-src') || cd(k).readyState === 'complete') && (!('WS' in window) || window.WS !== null);

  // ── SM-WC1 ── (Jig Midnight, D-57: không còn so DOM với 1.17 hay đếm hàng tab Project 1.22; màn Midnight đổi DOM có chủ ý, đo 1:1 ở do-1-1)
  KB.chuaCo = buoc('SM-WC1', async () => {
    kiem('SM-WC1', 'chưa có workspace: không ô, không class, không khoá jig-ws, khung nạp địa chỉ trần', !$('#rail-ws') && !document.documentElement.classList.contains('co-ws') && ![...Object.keys(localStorage), ...Object.keys(sessionStorage)].some((k) => /^jig-ws/.test(k)) && !/[?&]ws=/.test(khung('jk').getAttribute('data-src') || url('jk')), [Object.keys(localStorage), url('jk')]);
  });

  // ── AC-199 ── (form tạo workspace là của Setup Midnight, thử ở man/setup/tests/setup_midnight.test.cjs FR-129; ở đây tạo qua cầu như Setup gửi)
  const TOOLS = ['cho', 'jenkins', 'git', 'argo', 'secret', 'ssh', 'api'];
  const luuWs = async (ten, mau, du_an) => (await fetch('/workspace/luu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ten, mau, du_an, cong_cu: TOOLS }) })).json();
  KB.taoQuaCau = buoc('AC-199', async () => {
    if (!window.__nenLog) { const goc = window.jigNen; window.__nenLog = []; window.jigNen = (bat, dong, w) => { window.__nenLog.push([bat ? 'bat' : 'tat', man(), (window.jigWs() || {}).ten, String(new Error().stack || '').split('\n').slice(1, 4).join(' | ').slice(0, 300)]); return goc(bat, dong, w); }; }
    await sangMan('cai-dat'); await xong('cd'); danh();
    const r = await luuWs('CFM', 1, ['classforme']); await window.jigWsLai(); await cho(() => window.WS && window.WS.ds.length === 1 && $('#rail-ws'));
    kiem('AC-199', 'tạo CFM: ô workspace hiện ngay, cửa sổ không nạp lại, đang ở All projects', !r.loi && !!$('#rail-ws') && $('#rail-ws').getAttribute('aria-label') === 'Workspace All projects' && cw('cd').dauE2E === 1 && cw('ssh').dauE2E === 1, [r, $('#rail-ws') && $('#rail-ws').getAttribute('aria-label'), conDau()]);
    await luuWs('CFM and Pay', 2, ['classforme', 'pay']); await luuWs('New team', 3, ['tool']); await window.jigWsLai(); await cho(() => window.WS.ds.length === 3);
    kiem('AC-199', 'tạo CFM and Pay hai Project, New team một Project', ws('CFM and Pay') && ws('CFM and Pay').du_an.join() === 'classforme,pay' && ws('New team') && ws('New team').du_an.join() === 'tool', window.WS.ds);
    // Setup Midnight đọc /setup/m khi mở (def.show → refresh); workspace vừa tạo qua cầu như từ cửa sổ khác nên rời Setup rồi mở lại như người dùng
    await sangMan('ssh'); await sangMan('cai-dat'); await xong('cd'); await ngu(600);
    cw('cd').JIG.setup.moWorkspaces(); const ok = await cho(() => ['CFM and Pay', 'New team', 'All projects'].every((t) => cd('cd').body.textContent.includes(t)), 15);
    kiem('AC-199', 'Setup › Workspaces (Midnight) liệt kê workspace vừa tạo cùng All projects', !!ok, cd('cd').body.textContent.replace(/\s+/g, ' ').slice(0, 300));
  });

  // ── AC-198: ô, menu ──
  KB.doO = buoc('AC-198', async (z, kieu) => {
    // Cỡ ghi vào jig-giao-dien.co như Setup › Appearance (Setup ghi kho rồi báo app đặt pageZoom; bộ lái đặt pageZoom trực tiếp): menu đọc cỡ ở đây (L-17).
    const [rail, ben] = kieu.split('-'); localStorage.setItem('jig-giao-dien', JSON.stringify({ ...JSON.parse(localStorage.getItem('jig-giao-dien') || '{}'), rail: rail === 'icon' ? 'icon' : 'chu', rail_ben: ben, co: Math.round(z * 100) })); gdRail(); await ngu(200); await dongMenu();
    const b = $('#rail-ws'), r = hop(b), that = [r.w * z, r.h * z].map((x) => Math.round(x * 10) / 10), ten = `${Math.round(z * 100)} % ${kieu}`;
    const giua = document.elementFromPoint((r.x + r.p) / 2, (r.y + r.d) / 2);
    // Midnight (PRD FR-168 «ô màu 44 px, một chữ cái», D-73): px CSS như prototype, 44 (ui.css), Icons only 40 (screens/setup.css); cỡ chữ (pageZoom) thu phóng cả khung nên 90 % là 39,6 điểm thật
    const px = rail === 'icon' ? 40 : 44;
    kiem('AC-198', `ô ${ten}: ${px} px CSS cả hai chiều như prototype (${that.join('×')} điểm thật), nằm trong cửa sổ, bấm trúng ô`, Math.abs(r.w - px) < 0.6 && Math.abs(r.h - px) < 0.6 && trong(b) && !!giua && b.contains(giua), [that, r, giua && giua.outerHTML.slice(0, 80)]);
    const mep = [[r.x + 8, r.y + 8], [r.p - 8, r.d - 8]].every(  // ô bo góc var(--r-4) như prototype: điểm sát góc 2 px nằm ngoài hình bo; 8 px vẫn là góc của ô
      ([x, y]) => b.contains(document.elementFromPoint(x, y)));
    kiem('AC-198', `ô ${ten}: bấm ở góc cũng trúng, thanh ở bên ${ben === 'phai' ? 'phải' : 'trái'}, tên đọc được`, mep && (ben === 'phai' ? r.x > innerWidth / 2 : r.p < innerWidth / 2) && /^Workspace \S/.test(b.getAttribute('aria-label')) && /^\S$/.test(b.firstChild && b.firstChild.nodeType === 3 ? b.firstChild.textContent : ''), [r, b.getAttribute('aria-label'), b.textContent]);
    // D-73: mục workspace ≥ 44 px CSS (bỏ bù 49 px ở 90 % của L-17 1.22); lệnh (Open in new window, New, Manage) sàn FR-61 28 điểm thật.
    await moMenu(); const m = hop(menu()), ds = muc(), l = ds.filter((x) => x.classList.contains('ws-muc')).map((x) => hop(x).h * z), ln = ds.filter((x) => !x.classList.contains('ws-muc')).map((x) => hop(x).h * z), lam = (v) => Math.round(Math.min(...v) * 10) / 10;
    kiem('AC-198', `menu ${ten}: nằm trong cửa sổ, đúng bên của ô, mục workspace ≥ 44 px CSS (thấp nhất ${lam(l)} điểm thật), lệnh ≥ 28 điểm thật (thấp nhất ${lam(ln)})`, trong(menu()) && l.length >= 2 && ln.length >= 2 && Math.min(...l) >= 44 * z - 0.5 && Math.min(...ln) >= 28 && (ben === 'phai' ? m.p <= r.x + 1 : m.x >= r.p - 1), [m, r, l, ln]);
    await dongMenu();
  });
  KB.menu = buoc('AC-198', async () => {
    await moMenu(); await cho(() => muc().slice(0, 4).every((b) => !/…$/.test(b.querySelector('.ws-so').textContent)), 20);
    const l = muc().map((b) => b.dataset.ws + '|' + (b.querySelector('.ws-ten') ? [b.querySelector('.ws-ten').textContent, b.querySelector('small').textContent, b.querySelector('.ws-so').textContent].join('|') : b.textContent));
    const mong = ['all|All projects|ClassForMe, Pay Core, Tooling|4 waiting', ws('CFM').ma + '|CFM|ClassForMe|2 waiting', ws('CFM and Pay').ma + '|CFM and Pay|ClassForMe, Pay Core|3 waiting', ws('New team').ma + '|New team|Tooling|1 waiting', 'moi|New workspace…', 'quan-ly|Manage workspaces…'];
    kiem('AC-198', 'menu đúng prototype: workspace, tên Project, N waiting, New, Manage; không có Open in new window khi app không có cuaSoWs', JSON.stringify(l) === JSON.stringify(mong), l);
    kiem('AC-198', 'menu: role=menu, mục role=menuitem, mục đang dùng có aria-current và giữ focus', menu().getAttribute('role') === 'menu' && muc().every((b) => b.getAttribute('role') === 'menuitem') && document.activeElement.getAttribute('aria-current') === 'true', document.activeElement.outerHTML.slice(0, 200));
    const s = getComputedStyle(muc()[0].querySelector('.j-ws')); kiem('AC-198', 'ô màu 28×28, chữ đọc được', s.width === '28px' && s.height === '28px' && getComputedStyle(muc()[1].querySelector('.j-ws')).backgroundColor !== s.backgroundColor, [s.width, s.height]);
  });
  KB.moMenu = buoc('AC-198', async () => { await moMenu(); kiem('AC-198', 'menu mở', !!menu() && $('#rail-ws').getAttribute('aria-expanded') === 'true'); });
  // Điểm bấm trong khung đang hiện mà không trúng nút, ô, liên kết của trang (bấm trúng nút thì mở hộp của trang, như Delete workspace ở Setup › Workspaces)
  KB.giuaKhung = async () => {
    const f = document.querySelector('section.man.dang iframe'), r = f.getBoundingClientRect(), d = f.contentDocument, b = Math.min(r.bottom, innerHeight);
    const tho = (x, y) => { const n = d && d.elementFromPoint(x - r.left, y - r.top); return !!n && !n.closest('button,a,input,select,textarea,label,summary,[role=button],[role=tab],[tabindex],[onclick]'); };
    for (const [x, y] of [[r.right - 60, b - 40], [r.right - 24, b - 12], [(r.left + r.right) / 2, b - 12], [r.right - 24, r.top + 160], [(r.left + r.right) / 2, (r.top + b) / 2]]) if (tho(x, y)) return [Math.round(x), Math.round(y)];
    return [Math.round(r.right - 24), Math.round(b - 12)];
  };
  KB.menuDong = buoc('AC-198', async () => { kiem('AC-198', 'bấm chuột thật vào một khung (iframe) thì menu đóng', !menu() && $('#rail-ws').getAttribute('aria-expanded') === 'false', document.activeElement && document.activeElement.outerHTML.slice(0, 120)); await dongMenu(); });
  KB.sauEsc = buoc('AC-198', async () => { kiem('AC-198', 'phím thật: ↓ rồi Esc thì menu đóng, focus về ô', !menu() && document.activeElement === $('#rail-ws'), document.activeElement && document.activeElement.outerHTML.slice(0, 120)); await dongMenu(); });
  KB.hai_muoi = buoc('AC-198', async () => {
    for (let i = window.WS.ds.length; i < 20; i++) await (await fetch('/workspace/luu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ten: 'Team with a long name ' + i, mau: (i % 7) + 1, du_an: ['pay'], cong_cu: TOOLS }) })).json();
    await window.jigWsLai(); await ngu(500); kiem('AC-198', 'đủ 20 workspace', window.WS.ds.length === 20, window.WS.ds.length);
  });
  KB.nho820 = buoc('AC-198', async (ten) => {
    await ngu(200); await moMenu(); const m = menu(), r = hop(m);
    kiem('AC-198', `20 workspace ở cửa sổ ${ten} (${innerWidth}×${innerHeight} px CSS): menu nằm trọn trong cửa sổ và cuộn được`, trong(m) && m.scrollHeight > m.clientHeight + 20 && m.scrollWidth <= m.clientWidth + 1, [r, m.scrollHeight, m.clientHeight]);
    const cuoi = muc().at(-1); document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true })); await ngu(250); const c = hop(cuoi);
    kiem('AC-198', `20 workspace ở cửa sổ ${ten}: End tới Manage workspaces… và thấy được nó`, document.activeElement === cuoi && c.y >= r.y - 1 && c.d <= r.d + 1, [document.activeElement.textContent, c, r]);
    const tt = document.documentElement; kiem('AC-198', `cửa sổ ${ten}: trang không cuộn ngang`, tt.scrollWidth <= tt.clientWidth + 1, [tt.scrollWidth, tt.clientWidth]); await dongMenu();
  });
  KB.toiFindSetup = buoc('AC-198', async () => {
    for (const [ten, q] of [['Find', '#rail-tim'], ['Setup', 'aside a.muc[data-man=cai-dat]'], ['ô workspace', '#rail-ws']]) {
      const n = $(q); n.scrollIntoView({ block: 'nearest' }); await ngu(150); const r = hop(n), g = document.elementFromPoint((r.x + r.p) / 2, (r.y + r.d) / 2);
      kiem('AC-198', `cửa sổ ${innerWidth}×${innerHeight}: cuộn tới được ${ten} và bấm trúng`, trong(n) && n.contains(g), [r, g && g.outerHTML.slice(0, 80), ...(g && g.classList.contains('jig-nen') ? [...document.querySelectorAll('iframe')].map((f) => { try { const d = f.contentDocument.querySelector('[role=dialog]'); return d ? f.closest('section') .id + ': ' + d.textContent.slice(0, 120) : ''; } catch { return ''; } }).filter(Boolean) : []), ...(g && g.classList.contains('jig-nen') ? [(window.__nenLog || []).slice(-4)] : [])]);
    }
  });

  // ── AC-205, SM-W1 ──
  KB.doi = buoc('AC-205', async () => {
    await sangMan('jenkins'); danh(); let bamSo = 0; const dem = () => { bamSo++; }; addEventListener('click', dem, true);
    const gitChua = khung('gt').hasAttribute('data-src'); await chonMenu(ws('CFM and Pay').ma); removeEventListener('click', dem, true); await xong('jk'); await ngu(800);
    const u = '?du_an=classforme&ws=' + ws('CFM and Pay').ma;
    kiem('SM-W1', 'từ All projects sang workspace: hai lần bấm', bamSo === 2, bamSo);
    kiem('AC-205', 'khung SSH không nạp lại; khung của Project, workspace nạp địa chỉ mới; Git chưa mở thì vẫn chưa nạp', conDau().includes('ssh') && url('jk') === '/jenkins' + u && url('ct') === '/cho' + u && (!gitChua || khung('gt').getAttribute('data-src') === '/git' + u), [conDau(), url('jk'), khung('gt').getAttribute('data-src')]);
    danh(); await window.jigDoiWs(ws('CFM and Pay').ma); await window.jigWsLai(); await ngu(900); kiem('SM-W1', 'không có gì lệch thì 0 khung nạp lại', conDau().length >= 6 && ['ct', 'jk', 'sm', 'ssh', 'ap', 'cd'].every((k) => conDau().includes(k)), conDau());
    await sangMan('jenkins'); danh(); const ok = await window.jigDoiDa('pay'); await xong('jk'); await ngu(900); const t = await (await fetch('/cai-dat/trang-thai')).json();
    kiem('AC-205', 'đổi Project trong workspace: khung sang Project mới, SSH đứng yên, cầu nhận, màn không đổi', ok && /du_an=pay&/.test(url('jk')) && conDau().includes('ssh') && t.du_an.ma === 'pay' && man() === 'jenkins', [ok, url('jk'), conDau(), t.du_an, man()]);
    kiem('AC-202', 'trang nạp trong phạm vi Project của cửa sổ: cầu chèn JIG_DU_AN, JIG_WS', cw('jk').JIG_DU_AN === 'pay' && cw('jk').JIG_WS === ws('CFM and Pay').ma, [cw('jk').JIG_DU_AN, cw('jk').JIG_WS]);
  });

  // ── AC-200 ── (Midnight: env chung của JIG.envTabs ở Jenkins; PROD không có trong Project thử nên phần PROD của AC-200 nằm ở tests/ws_khung.test.cjs)
  const envJk = () => { try { return cw('jk').JIG.env; } catch { return ''; } };
  const chonEnvJk = async (e) => { const b = await cho(() => cd('jk').querySelector('#env-chung [data-env="' + e + '"]'), 15); if (!b) return false; bam(b); await cho(() => envJk() === e, 5); return envJk() === e; };
  KB.nho = buoc('AC-200', async () => {
    await chonMenu(ws('CFM').ma); await sangMan('jenkins'); await xong('jk'); const da = await chonEnvJk('UAT'); await ngu(500);
    await chonMenu(ws('CFM and Pay').ma); await sangMan('git'); await ngu(600); await chonMenu(ws('CFM').ma); await xong('jk'); await cho(() => envJk() === 'UAT', 8); await ngu(600);
    kiem('AC-200', 'quay lại CFM: đúng Công cụ (Jenkins) và env đã chọn (UAT)', da && man() === 'jenkins' && envJk() === 'UAT', [da, man(), envJk()]);
    await chonMenu(ws('CFM and Pay').ma); await ngu(600); kiem('AC-200', 'CFM and Pay về Git, Công cụ của CFM không theo sang', man() === 'git', [man()]); await chonMenu(ws('CFM').ma);
  });

  // ── AC-196 ── (Waiting Midnight: dòng «N more in other workspaces», nút «Open in <workspace>»)
  const ngoai = () => cd('ct').querySelector('.ch-other');
  KB.cho = buoc('AC-196', async () => {
    await chonMenu(ws('CFM').ma); await sangMan('cho'); await xong('ct'); await cho(() => ngoai() && /more in other workspaces/.test(ngoai().textContent), 30);
    kiem('AC-196', 'Waiting của CFM: số trên thanh là số việc của ClassForMe (một build, một MR)', $('#n-cho').textContent === '2', [$('#n-cho').textContent, $('#n-cho').textContent === '2' ? '' : await cw('ct').JIG.get('/cho/doc').then((k) => k && k.loi, (e) => String(e))]);
    const b = ngoai().querySelector('[data-other]'); kiem('AC-196', 'cuối Waiting có «2 more in other workspaces», đóng sẵn', !!b && /2 more in other workspaces/.test(b.textContent) && b.getAttribute('aria-expanded') === 'false', b && b.textContent);
    bam(b); await cho(() => cd('ct').querySelector('#ch-other-ds')); const n = [...cd('ct').querySelectorAll('#ch-other-ds [data-wsgo]')].map((x) => x.textContent.trim());
    kiem('AC-196', 'mở ra: mỗi việc có Open in <workspace chứa nó>', n.includes('Open in CFM and Pay') && n.includes('Open in New team'), n);
  });
  KB.moNgoai = buoc('AC-196', async () => {
    bam([...cd('ct').querySelectorAll('#ch-other-ds [data-wsgo]')].find((x) => x.textContent.trim() === 'Open in CFM and Pay')); await cho(() => window.jigWs().ten === 'CFM and Pay', 15); await ngu(1500);
    kiem('AC-196', 'Open in: sang workspace của việc, vẫn ở Waiting', window.jigWs().ten === 'CFM and Pay' && man() === 'cho', [window.jigWs().ten, man()]);
  });
  KB.hongNgoai = buoc('AC-196', async () => {
    await chonMenu(ws('CFM').ma); await sangMan('cho'); await xong('ct'); await ngu(500);
    // Midnight: phần ngoài workspace đọc theo chu kỳ của /cho-toi (CAU_CHO_TOI_GIAY, ≥ 60 giây), Refresh của trang không ép đọc lại nó; thay cho chờ hết chu kỳ,
    // đọc /cho-toi?moi=1 một lần (đệm chung của waiting.py) rồi bấm Refresh thật của trang ([data-refresh])
    await fetch('/cho-toi?moi=1', { cache: 'no-store' }).catch(() => null);
    for (let i = 0; i < 6; i++) { const r = cd('ct').querySelector('[data-refresh],[data-reload],.live-chip button,[aria-label=Refresh]'); if (r) bam(r); await ngu(5000); if (ngoai() && /could not be read/.test(ngoai().textContent)) break; }
    kiem('AC-196', 'nguồn ở workspace khác đọc lỗi: ghi could not be read kèm tên Project, số của CFM vẫn đúng', !!ngoai() && /Tooling could not be read/.test(ngoai().textContent) && $('#n-cho').textContent === '2', [ngoai() && ngoai().textContent, $('#n-cho').textContent]);
    await moMenu(); await cho(() => muc()[3].querySelector('.ws-so').textContent === '?', 15); kiem('AC-198', 'menu: workspace chứa Project đọc lỗi hiện «?», CFM vẫn 2 waiting', muc()[3].querySelector('.ws-so').textContent === '?' && muc()[1].querySelector('.ws-so').textContent === '2 waiting', muc().map((b) => b.querySelector('.ws-so') && b.querySelector('.ws-so').textContent)); await dongMenu();
  });

  // ── AC-204 ──
  KB.batJob = buoc('AC-204', async () => {
    await chonMenu(ws('CFM').ma); await xong('sm'); const r = await (await cw('sm').fetch('/sm/doi-chieu', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"env":"sit","che_do":"main"}' })).json();
    kiem('AC-204', 'bật job giả ở ClassForMe', r.ok, r); await cho(() => $('#rail-ws .ws-chay'), 20); const b = $('#rail-ws'), c = b.querySelector('.ws-chay');
    kiem('AC-204', 'dấu running hiện ở ô, có chữ cho trình đọc màn hình', hien(c) && hop(c).w >= 8 && b.getAttribute('aria-label') === 'Workspace CFM, running: Compare with code in ClassForMe', b.getAttribute('aria-label'));
  });
  KB.sangKhiChay = buoc('AC-204', async () => {
    const ok = await window.jigDoiWs(ws('CFM and Pay').ma, { du_an: 'pay' }); await ngu(800); kiem('AC-204', 'job đang chạy vẫn sang workspace khác được, không có câu chặn', ok && window.jigDuAn() === 'pay' && ![...document.querySelectorAll('.bao-nho')].some((x) => /job is running/i.test(x.textContent)), [ok, window.jigDuAn(), [...document.querySelectorAll('.bao-nho')].map((x) => x.textContent)]);
    await moMenu(); await ngu(400); const l = muc().slice(0, 4).map((b) => b.querySelector('.ws-dang').textContent); kiem('AC-204', 'menu: running ở All projects và các workspace có ClassForMe, không ở workspace khác', l.join('|') === 'running|running|running|', l); await dongMenu();
    kiem('AC-204', 'dấu ở ô vẫn còn khi đã ở Project khác', hien($('#rail-ws .ws-chay')));
  });
  KB.hetJob = buoc('AC-204', async () => { const m = man(), w = window.jigWs().ma; const tat = await cho(() => !$('#rail-ws .ws-chay'), 25); await ngu(500); kiem('AC-204', 'job xong: dấu running tự tắt, người dùng ở nguyên chỗ', tat && man() === m && window.jigWs().ma === w, [tat, man(), window.jigWs().ten]); });

  // ── dọn ── (xoá qua cầu như Setup gửi; nút xoá của Setup Midnight thử ở man/setup/tests)
  KB.xoaHet = buoc('SM-WC1', async () => {
    await chonMenu(ws('CFM').ma); const ma = ws('CFM').ma;
    await fetch('/workspace/xoa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ma }) }); await window.jigWsLai(); await cho(() => window.jigWs().ma === '', 10); await ngu(800);
    kiem('AC-199', 'xoá workspace đang dùng: shell về All projects, workspace biến khỏi danh sách', window.jigWs().ma === '' && !window.WS.ds.some((w) => w.ma === ma), [window.jigWs(), window.WS.ds.map((w) => w.ten)]);
    for (const w of [...window.WS.ds]) await fetch('/workspace/xoa', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ma: w.ma }) }); await window.jigWsLai(); await ngu(1500);
    kiem('SM-WC1', 'xoá hết: ô, class, jig-ws-dang, jig-ws-cuoi biến mất', !$('#rail-ws') && !document.documentElement.classList.contains('co-ws') && !sessionStorage.getItem('jig-ws-dang') && !localStorage.getItem('jig-ws-cuoi'), [!!$('#rail-ws'), document.documentElement.className, sessionStorage.getItem('jig-ws-dang'), localStorage.getItem('jig-ws-cuoi')]);
  });
})();
