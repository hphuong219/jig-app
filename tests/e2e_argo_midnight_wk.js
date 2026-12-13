// Kịch bản phía trang của tests/e2e_argo_midnight_wk.sh (màn Argo CD Jig Midnight, FR-192 đến FR-198, D-37), bộ lái tests/wk_ws.swift nạp ở atDocumentStart
// của khung chính. Màn Argo nằm trong iframe của shell (#ar-khung iframe), cùng origin: kịch bản đọc và bấm DOM của iframe như người dùng (click, gõ, phím,
// cuộn bánh xe). Mỗi hàm KB.* trả mảng dòng «ok   <mã> …» hay «HONG <mã> …». Đồ giả: Project «pay» (SIT, PT, UAT; order-svc, ledger: Backend; web: Web),
// Argo giả tests/e2e_argo_midnight_gia.py (ReplicaSet, log follow giữ mở), cầu thật, argo_token.py thật, skill argo thật.
(() => {
  let kq = [];
  const kiem = (ac, ten, dung, them) => { kq.push((dung ? 'ok   ' : 'HONG ') + ac + ' ' + ten + (dung ? '' : '  (' + (typeof them === 'string' ? them : JSON.stringify(them) || '').replace(/\s+/g, ' ').slice(0, 500) + ')')); };
  const DUNG = new Error('dung');
  const buoc = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { if (e !== DUNG) kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const ngu = (ms) => new Promise((r) => setTimeout(r, ms));
  const cho = async (f, giay = 15) => { for (let i = 0; i < giay * 10; i++) { try { const v = await f(); if (v) return v; } catch { /* chưa có */ } await ngu(100); } return null; };
  const F = () => document.querySelector('#ar-khung iframe'), D = () => F().contentDocument, Wn = () => F().contentWindow;
  const q = (s, n) => (n || D()).querySelector(s), qa = (s, n) => [...(n || D()).querySelectorAll(s)];
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const hien = (n) => !!n && !n.hidden && n.getClientRects().length > 0;
  const bam = (n, ten) => { if (!n) { kiem('E2E', 'không thấy ' + ten + ' để bấm', false, ten); throw DUNG; } n.click(); };
  const go = (n, v) => { n.focus(); n.value = v; n.dispatchEvent(new (Wn().Event)('input', { bubbles: true })); };
  const phim = (n, key, them = {}) => n.dispatchEvent(new (Wn().KeyboardEvent)('keydown', { key, bubbles: true, cancelable: true, ...them }));
  const BI_MAT = ['khong-duoc-lot', 'hunter2', 'AKIAABCDEFGHIJKLMNOP'];
  const lot = (t) => BI_MAT.filter((s) => t.includes(s));
  const row = (app) => q(`.ag-item[data-app$="|${app}"]`);
  const ten = () => qa('.ag-item').map((n) => n.getAttribute('data-app').split('|')[1]);
  const drawer = () => qa('.drawer-wrap').filter((x) => !x.classList.contains('out')).map((x) => q('.drawer', x)).pop() || null;
  const modal = () => qa('.backdrop').filter((x) => !x.classList.contains('out')).map((x) => q('.modal', x)).pop() || null;
  const dongDrawer = async () => { const d = drawer(); if (d) { bam(q('[data-close]', d), 'nút đóng drawer'); await cho(() => !drawer()); await ngu(250); } };
  // Toast sống 3,2 giây: ghi lại mọi toast từ lúc nạp màn để khẳng định sau
  const ghiToast = () => { const w = Wn(); if (w.__toasts) return; w.__toasts = []; new w.MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.classList && n.classList.contains('toast')) w.__toasts.push(chu(n)); }))).observe(D().body, { childList: true, subtree: true }); };
  const toast = (re) => (Wn().__toasts || []).some((t) => re.test(t));
  // Gõ env vào hộp xác nhận, bấm nút xác nhận; khẳng định chữ thường không mở nút (JIG.confirm phân biệt hoa thường, FR-171)
  const xacNhan = async (ac, nhan) => {
    const m = await cho(modal, 20); if (!m) { kiem(ac, 'không mở hộp xác nhận', false, ''); throw DUNG; }
    const nut = qa('.modal-foot .btn', m).pop(), g = q('[data-gate]', m);
    kiem(ac, `hộp có ô «Type SIT to confirm», nút «${nhan}» khoá tới khi gõ đúng`, !!g && chu(q('.field label', m)) === 'Type SIT to confirm' && chu(nut) === nhan && nut.disabled, [chu(q('.field label', m)), chu(nut), nut.disabled]);
    go(g, 'sit'); await ngu(100); const thuong = nut.disabled;
    go(g, 'SIT'); await ngu(100);
    kiem(ac, 'gõ «sit» không mở nút, «SIT» mở', thuong && !nut.disabled, [thuong, nut.disabled]);
    bam(nut, 'nút ' + nhan); await cho(() => !modal()); await ngu(200);
  };
  // Khung tiến độ của dòng: bước lúc bắt đầu, chờ tới Finished (khung giữ 2,2 giây sau khi xong)
  const theoDoi = async (app, giay = 90) => {
    const p0 = await cho(() => q('.ag-prog', row(app)), 15);
    const dau = p0 ? { tua: chu(q('b', p0)), buoc: qa('.ag-steps li', p0).map(chu), head: chu(q('.ag-prog-head', p0)) } : null;
    let cuoi = null;
    await cho(() => { const p = row(app) && q('.ag-prog', row(app)); if (p && /Finished/.test(chu(q('.ag-prog-head', p)))) { cuoi = { head: chu(q('.ag-prog-head', p)), buoc: qa('.ag-steps li', p).map(chu), loi: p.classList.contains('fail'), note: chu(q('.ag-prog-note', p)) }; return true; } return p && p.classList.contains('fail') ? (cuoi = { loi: true, note: chu(q('.ag-prog-note', p)), head: chu(q('.ag-prog-head', p)) }) : false; }, giay);
    return { dau, cuoi };
  };

  const KB = (window.KB = {});
  KB.san = async () => !!F() && !!D() && D().readyState === 'complete' && qa('.ag-item').length >= 3 && !q('[data-list].stagger');

  // ── FR-192 (AC-285): bảng service của một env ──
  KB.bang = buoc('AC-285', async () => {
    ghiToast();
    const h = q('.page-head');
    kiem('FR-192', 'page-head «Argo CD», dòng phụ «Apps of Pay Core. Jig never prunes; every write asks first.» (bỏ «on each environment», M-A6)', chu(q('h1', h)) === 'Argo CD' && chu(q('p', h)) === 'Apps of Pay Core. Jig never prunes; every write asks first.', [chu(q('h1', h)), chu(q('p', h))]);
    kiem('M-A7', 'chip token theo token thật của cụm: Signed in', chu(q('[data-token]')) === 'Signed in' && /Argo token for NON-PROD · expires in/.test(q('[data-token]').dataset.tip || ''), [chu(q('[data-token]')), q('[data-token]').dataset.tip]);
    const envs = qa('[data-env] button[data-env]').map((b) => [chu(b), b.getAttribute('aria-selected') === 'true']);
    // giờ đọc theo đúng biểu thức của prototype (screens/argo.js:227 toLocaleTimeString 2-digit): WebKit en_US cho «09:43 AM», máy 24 giờ cho «09:43»
    kiem('FR-192', 'thanh env SIT, PT, UAT; SIT đang chọn; «Read <giờ đọc>» bên phải như prototype', envs.map((x) => x[0]).join(',').startsWith('SIT,PT,UAT') && envs[0][1] && /^Read \d\d:\d\d( [AP]M)?$/.test(chu(q('[data-read]'))), [envs, chu(q('[data-read]'))]);
    const head = qa('[data-head] > span').map(chu);
    kiem('FR-192', 'bảng 8 cột: › · Service · Tag · Health · Sync · Pods · Last sync · Actions', JSON.stringify(head) === JSON.stringify(['', 'Service', 'Tag', 'Health', 'Sync', 'Pods', 'Last sync', 'Actions']), head);
    const cot = Wn().getComputedStyle(q('.ag-item .ag-row')).gridTemplateColumns.split(' ');
    kiem('FR-192', 'lưới ≤ 1320 px: 48px (ô chọn và ›, M-A12, AC-319) … 222px (8 rãnh)', cot.length === 8 && cot[0] === '48px' && cot[7] === '222px', cot);
    kiem('FR-192', 'ba app của SIT theo thứ tự repo, «3 apps»', JSON.stringify(ten()) === JSON.stringify(['sit-pay-order-svc', 'sit-pay-ledger', 'sit-pay-web']) && chu(q('[data-count]')) === '3 apps', [ten(), chu(q('[data-count]'))]);
    const o = row('sit-pay-order-svc'), l = row('sit-pay-ledger'), w = row('sit-pay-web');
    kiem('FR-192', 'order-svc: Degraded có Why?, OutOfSync (nút), Pods 1/2 với vạch on và bad, tag rc-1.2.0', /^Degraded/.test(chu(q('.ag-health', o))) && !!q('.ag-why', o) && chu(q('.ag-oos', o)) === 'OutOfSync' && chu(q('.ag-pods .mono', o)) === '1/2'
      && qa('.ag-pip i', o).map((i) => i.className).sort().join(',') === 'bad,on' && chu(q('.ag-tag', o)) === 'rc-1.2.0', [chu(q('.ag-health', o)), chu(q('.ag-pods', o)), qa('.ag-pip i', o).map((i) => i.className)]);
    kiem('FR-192', 'ledger: Healthy, Synced, Pods 1/1; web: icon Web (globe)', /^Healthy/.test(chu(q('.ag-health', l))) && chu(q('.badge.ok', l)) === 'Synced' && chu(q('.ag-pods .mono', l)) === '1/1' && q('.ag-kind', w).dataset.tip === 'Web experience', [chu(q('.ag-health', l)), chu(q('.ag-pods', l)), q('.ag-kind', w).dataset.tip]);
    kiem('FR-192', 'Actions của dòng OutOfSync: Sync, Reload secrets, Restart pods, Service links, Pod logs, ⋯', qa('.ag-acts [data-a]', o).map((b) => b.dataset.a).join(',') === 'sync,secret,restart,links,logs,more', qa('.ag-acts [data-a]', o).map((b) => b.dataset.a));
    const s = qa('[data-sum] .ag-stat').map((b) => chu(b));
    kiem('FR-192', 'ô tóm tắt: 2 Healthy, 0 Progressing, 1 Degraded, 1 OutOfSync, 3 All apps', JSON.stringify(s) === JSON.stringify(['2Healthy', '0Progressing', '1Degraded', '1OutOfSync', '3All apps']), s);
    kiem('FR-192', 'Last sync «N min ago» / «N h ago», chân bảng của prototype', /min ago$/.test(chu(q('.ag-ago', o))) && /h ago$/.test(chu(q('.ag-ago', l))) && chu(q('.ag-foot')) === 'Sync applies what is in Git to the cluster. Reload secrets and Restart write to the cluster and cannot be undone.', [chu(q('.ag-ago', o)), chu(q('.ag-ago', l)), chu(q('.ag-foot'))]);
    kiem('SM-JA5', 'không secret nào của Argo giả lọt ra bảng', !lot(D().body.textContent).length, lot(D().body.textContent));
  });

  // ── FR-192 (AC-285): ô tóm tắt lọc, tìm phím /, Backend | Web, rỗng có Clear filters ──
  KB.loc = buoc('AC-285', async () => {
    const stat = (k) => q(`[data-sum] [data-h="${k}"]`);
    bam(stat('Degraded'), 'ô Degraded'); await ngu(300);
    kiem('AC-285', 'bấm ô Degraded: chỉ app Degraded, ô sáng, «1 of 3 apps»', JSON.stringify(ten()) === '["sit-pay-order-svc"]' && stat('Degraded').getAttribute('aria-pressed') === 'true' && chu(q('[data-count]')) === '1 of 3 apps', [ten(), chu(q('[data-count]'))]);
    bam(stat('Degraded'), 'ô Degraded'); await ngu(300);
    kiem('AC-285', 'bấm lại: bỏ lọc, đủ 3 app', ten().length === 3 && stat('Degraded').getAttribute('aria-pressed') === 'false', ten());
    bam(stat('OutOfSync'), 'ô OutOfSync'); await ngu(300);
    kiem('AC-285', 'ô OutOfSync lọc theo Sync', JSON.stringify(ten()) === '["sit-pay-order-svc"]', ten()); bam(stat('OutOfSync'), 'ô OutOfSync'); await ngu(300);
    phim(D().body, '/'); await ngu(150);
    const qi = q('[data-q]');
    kiem('AC-285', 'phím / đưa focus vào ô tìm «Search service or tag…»', D().activeElement === qi && /^Search service or tag…/.test(qi.placeholder), [D().activeElement && D().activeElement.outerHTML.slice(0, 80)]);
    go(qi, 'ledg'); await ngu(300);
    kiem('AC-285', 'tìm «ledg»: một app, chữ trúng tô <mark>', JSON.stringify(ten()) === '["sit-pay-ledger"]' && chu(q('.ag-item mark')) === 'ledg' && chu(q('[data-count]')) === '1 of 3 apps', [ten(), chu(q('.ag-item mark'))]);
    go(qi, '1234abcd'); await ngu(300);
    kiem('AC-285', 'tìm theo tag (1234abcd) ra ledger', JSON.stringify(ten()) === '["sit-pay-ledger"]', ten());
    go(qi, ''); qi.blur(); await ngu(300);
    const seg = (g) => qa('[data-grp] button').find((b) => b.dataset.g === g);
    bam(seg('experiences'), 'seg Web'); await ngu(300);
    kiem('AC-285', 'seg Web: chỉ app Web', JSON.stringify(ten()) === '["sit-pay-web"]', ten());
    bam(seg('boundaries'), 'seg Backend'); await ngu(300);
    kiem('AC-285', 'seg Backend: order-svc, ledger', JSON.stringify(ten()) === '["sit-pay-order-svc","sit-pay-ledger"]', ten());
    go(qi, 'khong-co-app-nao'); await ngu(300);
    const e = q('[data-list] .empty');
    kiem('AC-285', 'lọc ra rỗng: «No app matches these filters.» và Clear filters', chu(e) === 'No app matches these filters.Clear filters' && !!q('[data-a=clear]', e), chu(e));
    bam(q('[data-a=clear]'), 'Clear filters'); await ngu(300);
    kiem('AC-285', 'Clear filters: đủ 3 app, ô tìm trống, seg All', ten().length === 3 && qi.value === '' && seg('').getAttribute('aria-pressed') === 'true', [ten(), qi.value]);
  });

  // ── FR-193 (AC-286): chi tiết dòng ──
  KB.chiTiet = buoc('AC-286', async () => {
    const o = row('sit-pay-order-svc');
    bam(q('.ag-exp', o), '› của order-svc');
    const d = await cho(() => q('.ag-detail', row('sit-pay-order-svc')));
    kiem('AC-286', 'bấm ›: mở chi tiết tại chỗ, aria-expanded', !!d && q('.ag-exp', row('sit-pay-order-svc')).getAttribute('aria-expanded') === 'true', !!d);
    if (!d) throw DUNG;
    { // AC-320 (kèm AC-319): chi tiết thẳng cột tên sau khi cột đầu rộng ra; lề trái 70px ở ≤1320px
      const lx = d.getBoundingClientRect().left + parseFloat(Wn().getComputedStyle(d).paddingLeft), nx = q('.ag-name', row('sit-pay-order-svc')).getBoundingClientRect().left;
      kiem('AC-320', '.ag-detail lề trái thẳng cột Service (lệch ≤ 1px)', Math.abs(lx - nx) <= 1, [lx, nx]);
    }
    kiem('AC-286', 'trái «Pods · ReplicaSet order-svc-7f9c» (RS có pod của resource-tree)', chu(q('.ag-d-pods h4', d)) === 'Pods · ReplicaSet order-svc-7f9c', chu(q('.ag-d-pods h4', d)));
    const pods = qa('.ag-pod', d).map((p) => [chu(q('.ag-ell', p)), chu(q('.ag-bad,.ag-wait,.muted', p)), chu(q('[data-tip=Restarts]', p)), qa('.btn', p).map(chu).join('|')]);
    kiem('AC-286', 'hàng pod: tên, status (CrashLoopBackOff, Running), số restart, Logs, Delete', JSON.stringify(pods) === JSON.stringify([['order-svc-7f9c-q8r2m', 'Running', '0', 'Logs|Delete'], ['order-svc-7f9c-xk2lp', 'CrashLoopBackOff', '14', 'Logs|Delete']]), pods);
    await cho(() => /sit\/pay\/order-svc/.test(chu(q('.ag-d-res', row('sit-pay-order-svc')))), 15);
    const r = q('.ag-d-res', row('sit-pay-order-svc'));
    const dl = Object.fromEntries(qa('dt', r).map((t) => [chu(t), chu(t.nextElementSibling)]));
    kiem('AC-286', 'Resources: Deployment, Secret, Made by ExternalSecret, AWS secret (đọc từ Why?), Revision 8 ký tự (M-A1), Synced by', dl.Deployment === 'order-svc' && dl.Secret === 'order-svc-env' && dl['Made by'] === 'order-svc'
      && dl['AWS secret'] === 'sit/pay/order-svc' && /^[0-9a-f]{8}$/.test(dl.Revision) && /^minh · \d+ min ago$/.test(dl['Synced by']), dl);
    bam(q('.ag-exp', row('sit-pay-order-svc')), '› lần hai'); await ngu(300);
    kiem('AC-286', 'bấm › lần hai: đóng chi tiết', !q('.ag-detail', row('sit-pay-order-svc')), '');
    bam(q('.ag-exp', row('sit-pay-order-svc')), '› lần ba'); await cho(() => q('.ag-detail', row('sit-pay-order-svc')));
  });

  // ── FR-196 (AC-289): Service links ──
  KB.links = buoc('AC-289', async () => {
    bam(q('[data-a=links]', row('sit-pay-web')), 'Service links của web');
    let p = await cho(() => q('.ag-links'), 15);
    const t = p && qa('.ag-lk', p).map(chu);
    kiem('AC-289', 'web: thẻ Service internal · ClusterIP với URL cluster.local, Copy, Copy port-forward; thẻ HTTPRoute external với URL route, Copy, Open', !!t && /^Service ?internal · ClusterIP ?http:\/\/web\.pay-sit\.svc\.cluster\.local:80/.test(t[0]) && /Copy ?Copy port-forward$/.test(t[0])
      && /^HTTPRoute ?external ?https?:\/\/pay-sit\.gia\.local\/web ?Copy ?Open$/.test(t[1]), t);
    phim(D().body, 'Escape'); D().body.click(); await ngu(300);
    bam(q('[data-a=links]', row('sit-pay-ledger')), 'Service links của ledger');
    p = await cho(() => q('.ag-links') && /No HTTPRoute|HTTPRoute/.test(chu(q('.ag-links'))) && /ledger/.test(chu(q('.ag-links'))) && q('.ag-links'), 15);
    kiem('AC-289', 'không có HTTPRoute: «No HTTPRoute. This service is reachable inside the cluster only.»', !!p && /No HTTPRoute\. This service is reachable inside the cluster only\./.test(chu(p)), p && chu(p));
    phim(D().body, 'Escape'); D().body.click(); await ngu(300);
  });

  // ── FR-197 (AC-290): Why? đủ phần; D-37: Delete pod… ở Unhealthy resources, Restart one by one ở Actions ──
  KB.why = buoc('AC-290', async () => {
    bam(q('.ag-why', row('sit-pay-order-svc')), 'Why? của order-svc');
    const d = await cho(() => { const x = drawer(); return x && q('.ag-why-d', x) && x; }, 25);
    if (!d) { kiem('AC-290', 'Why? không đọc xong', false, chu(drawer())); throw DUNG; }
    kiem('AC-290', 'drawer 640 «Why? · sit-pay-order-svc», dòng phụ của prototype', chu(q('h2', d)) === 'Why? · sit-pay-order-svc' && chu(q('.drawer-head .muted', d)) === 'pay-sit · read now. Nothing here changes the app.' && /--w:\s*640px/.test(d.getAttribute('style')), [chu(q('h2', d)), d.getAttribute('style')]);
    const h4 = qa('h4', d).map(chu);
    kiem('AC-290', 'các phần: Last sync, Unhealthy resources, Out of sync, The cause is in the pod, Warning events · last hour, Actions', JSON.stringify(h4) === JSON.stringify(['Last sync', 'Unhealthy resources', 'Out of sync', 'The cause is in the pod', 'Warning events · last hour', 'Actions']), h4);
    kiem('AC-290', 'ba ô Health Degraded, Sync OutOfSync, Pods 1/2', JSON.stringify(qa('.ag-why-sum > div', d).map(chu)) === JSON.stringify(['HealthDegraded', 'SyncOutOfSync', 'Pods1/2']), qa('.ag-why-sum > div', d).map(chu));
    await cho(() => !/Reading…/.test(chu(q('[data-last]', d))), 20);
    kiem('AC-290', 'nguyên nhân ở pod: CrashLoopBackOff (restarted 14 times), dòng log cuối của lần chạy trước', /Pod order-svc-7f9c-xk2lp is in CrashLoopBackOff \(restarted 14 times\)\. Last log line:/.test(chu(q('.callout.err', d))) && chu(q('[data-last]', d)) === 'panic: missing DB_URL', chu(q('.callout.err', d)));
    kiem('AC-290', 'Warning events: BackOff ×14', /BackOff ?Back-off restarting failed container app ×14/.test(chu(q('.ag-ev', d))), chu(q('.ag-ev', d)));
    kiem('AC-290', 'nút Ask Claude, Logs of xk2lp, Sync…, Open in Argo', qa('.ag-why-acts .btn', d).map(chu).join('|') === 'Ask Claude|Logs of xk2lp|Sync…|Open in Argo', qa('.ag-why-acts .btn', d).map(chu));
    const dp = qa('[data-w=delpod]', d);
    kiem('D-37', 'Unhealthy resources: hàng Pod xk2lp có «Delete pod…» bấm được', dp.length === 1 && dp[0].dataset.pod === 'order-svc-7f9c-xk2lp' && chu(dp[0]) === 'Delete pod…' && !dp[0].disabled, dp.map((b) => [b.dataset.pod, chu(b), b.disabled]));
    const r1 = q('[data-w=restart1]', d);
    kiem('D-37', 'Actions: hàng Pods «Restart pods one by one…» với nút «Restart one by one…» bấm được', !!r1 && chu(r1) === 'Restart one by one…' && !r1.disabled && /^Pods ?Restart pods one by one\./.test(chu(r1.closest('.ag-act'))), r1 && chu(r1.closest('.ag-act')));
    kiem('SM-JA5', 'không secret nào lọt ra Why?', !lot(d.textContent).length, lot(d.textContent));
    await dongDrawer();
  });

  // ── FR-198 (AC-291): Pod logs Live tail, giờ của Mac, tìm, lọc mức, Paused, Jump to latest ──
  KB.log = buoc('AC-291', async () => {
    if (!q('.ag-detail', row('sit-pay-order-svc'))) { bam(q('.ag-exp', row('sit-pay-order-svc')), '›'); await cho(() => q('.ag-detail', row('sit-pay-order-svc'))); }
    const pr = qa('.ag-pod', row('sit-pay-order-svc')).find((p) => /q8r2m/.test(chu(p)));
    bam(pr && q('[data-a=podlog]', pr), 'Logs của q8r2m');
    const d = await cho(() => { const x = drawer(); return x && qa('.ag-ln', x).length >= 200 && x; }, 25);
    if (!d) { kiem('AC-291', 'Pod logs không có 200 dòng', false, chu(drawer())); throw DUNG; }
    window.__logD = d;
    kiem('AC-291', 'drawer 980 «Pod logs · sit-pay-order-svc», dòng phụ che giá trị', chu(q('h2', d)) === 'Pod logs · sit-pay-order-svc' && /--w:\s*980px/.test(d.getAttribute('style')) && chu(q('.drawer-head .muted', d)) === 'pay-sit · values that look like passwords or tokens are replaced with [hidden by Jig]', [chu(q('h2', d)), chu(q('.drawer-head .muted', d))]);
    const live = q('[data-l=live]', d);
    kiem('AC-291', 'mặc định Live (pod khoẻ): nút Live bật, Previous run tắt, chọn đúng pod q8r2m, container app', chu(live) === 'Live' && live.getAttribute('aria-pressed') === 'true' && !q('[data-l=prev]', d).checked && q('[data-l=pod]', d).value === 'order-svc-7f9c-q8r2m' && q('[data-l=ctr]', d).value === 'app', [chu(live), q('[data-l=pod]', d).value, q('[data-l=ctr]', d).value]);
    const n0 = qa('.ag-ln', d).length; await ngu(2600); const n1 = qa('.ag-ln', d).length;
    const box = q('[data-log]', d);
    kiem('AC-291', 'Live tail: dòng mới tới khi Argo đẩy (cầu giữ luồng follow), khung tự xuống đáy', n1 > n0 && box.scrollHeight - box.scrollTop - box.clientHeight < 40, [n0, n1, box.scrollHeight - box.scrollTop - box.clientHeight]);
    const l201 = qa('.ag-ln', d).find((x) => /seq=0201 /.test(chu(x)));
    const p2 = (n, w = 2) => String(n).padStart(w, '0'), t = new Date(Date.UTC(2025, 10, 30, 3, 3, 21));
    const mong = `${p2(t.getHours())}:${p2(t.getMinutes())}:${p2(t.getSeconds())}.000`;
    kiem('M-A3', `giờ log là giờ của Mac (${mong}), không UTC (03:03:21)`, !!l201 && chu(q('.l-ts', l201)) === mong, [l201 && chu(q('.l-ts', l201)), mong, new Date().getTimezoneOffset()]);
    const err = qa('.ag-ln.lv-error', d), warn = qa('.ag-ln.lv-warn', d);
    kiem('AC-291', 'mức đoán từ chữ: dòng ERROR là lv-error, WARN là lv-warn; giá trị mật khẩu bị che từng dòng', err.length > 0 && warn.length > 0 && err.every((x) => chu(q('.ag-lvl', x)) === 'ERROR' && /\[hidden by Jig\]/.test(chu(x))) && !lot(box.textContent).length, [err.length, warn.length, lot(box.textContent)]);
    // tìm
    const qi = q('[data-l=q]', d);
    go(qi, 'seq=03'); await ngu(400);
    kiem('AC-291', 'tìm «seq=03»: «1 of 100 lines», chữ trúng tô, nút ↑↓ bật', chu(q('[data-hits]', d)) === '1 of 100 lines' && qa('mark', box).length >= 100 && !q('[data-l=up]', d).disabled && !q('[data-l=down]', d).disabled, [chu(q('[data-hits]', d)), qa('mark', box).length]);
    phim(qi, 'Enter'); await ngu(500); const e1 = chu(q('[data-hits]', d)), cur1 = chu(q('.ag-ln.cur', d));
    phim(qi, 'Enter', { shiftKey: true }); await ngu(500); const e2 = chu(q('[data-hits]', d));
    phim(qi, 'ArrowUp'); await ngu(500); const e3 = chu(q('[data-hits]', d));
    kiem('AC-291', 'Enter tới kết quả kế (2 of 100), Shift+Enter lùi (1 of 100), ↑ vòng về cuối (100 of 100); dòng hiện tại có .cur', e1 === '2 of 100 lines' && /seq=0301 /.test(cur1) && e2 === '1 of 100 lines' && e3 === '100 of 100 lines' && /seq=0399 /.test(chu(q('.ag-ln.cur', d))), [e1, cur1.slice(0, 60), e2, e3]);
    bam(q('[data-l=down]', d), 'nút ↓'); await ngu(600);
    const top0 = box.scrollTop; await ngu(1600);
    kiem('AC-291', 'nút ↓ (Next) vòng về 1 of 100; có chữ tìm thì không tự cuộn xuống đáy khi dòng mới tới', chu(q('[data-hits]', d)) === '1 of 100 lines' && box.scrollHeight - box.scrollTop - box.clientHeight > 100 && Math.abs(box.scrollTop - top0) < 5, [chu(q('[data-hits]', d)), top0, box.scrollTop, box.scrollHeight]);
    go(qi, 'khong-co-dong-nao'); await ngu(300);
    kiem('AC-291', 'không trúng: «No line matches», ↑↓ khoá', chu(q('[data-hits]', d)) === 'No line matches' && q('[data-l=up]', d).disabled, chu(q('[data-hits]', d)));
    go(qi, ''); await ngu(300);
    // lọc mức
    const lv = (k) => qa('[data-lv]', d).find((b) => b.dataset.lv === k);
    kiem('AC-291', 'seg mức All · Info+ · Warn+ · Error', qa('[data-lv]', d).map(chu).join('|') === 'All|Info+|Warn+|Error', qa('[data-lv]', d).map(chu));
    bam(lv('error'), 'Error'); await ngu(400);
    const sE = qa('.ag-ln', d);
    kiem('AC-291', 'Error: chỉ dòng lỗi, chân «<n> lines at error+ · order-svc-7f9c-q8r2m»', sE.length > 0 && sE.every((x) => x.classList.contains('lv-error')) && new RegExp(`^${sE.length} lines at error\\+ · order-svc-7f9c-q8r2m$`).test(chu(q('[data-stat]', d))), [sE.length, chu(q('[data-stat]', d))]);
    bam(lv('warn'), 'Warn+'); await ngu(400);
    const sW = qa('.ag-ln', d);
    kiem('AC-291', 'Warn+: chỉ warn và error, có cả hai', sW.every((x) => /lv-(warn|error)/.test(x.className)) && sW.some((x) => x.classList.contains('lv-warn')) && sW.some((x) => x.classList.contains('lv-error')), sW.length);
    bam(lv('all'), 'All'); await ngu(400);
    // cuộn lên khi Live → Paused, Jump to latest
    box.scrollTop = 0; box.dispatchEvent(new (Wn().WheelEvent)('wheel', { deltaY: -200, bubbles: true })); await ngu(300);
    const jump = q('[data-l=jump]', d), n2 = qa('.ag-ln', d).length; await ngu(1600); const n3 = qa('.ag-ln', d).length;
    kiem('AC-291', 'cuộn lên khi Live: Paused, hiện «Jump to latest», khung đứng yên', chu(live) === 'Paused' && live.getAttribute('aria-pressed') === 'false' && hien(jump) && chu(jump) === 'Jump to latest' && n3 === n2 && box.scrollTop < 50, [chu(live), hien(jump), n2, n3, box.scrollTop]);
    bam(jump, 'Jump to latest'); await ngu(1200);
    kiem('AC-291', 'Jump to latest: Live lại, nút ẩn, về đáy, có dòng mới (luồng vẫn giữ, không đọc lại)', chu(live) === 'Live' && jump.hidden && box.scrollHeight - box.scrollTop - box.clientHeight < 40 && qa('.ag-ln', d).length > n3, [chu(live), jump.hidden, qa('.ag-ln', d).length, n3]);
    kiem('FR-198', 'chân: «Showing the last 200 lines · Show full»', chu(q('[data-full]', d)) === 'Showing the last 200 lines · Show full', chu(q('[data-full]', d)));
    window.__dongLuc = Date.now();
    await dongDrawer();
    kiem('AC-291', 'đóng drawer Pod logs', !drawer(), '');
  });

  // M-A4: pod có restart mà chưa Ready → Previous run bật sẵn, không Live
  KB.logTruoc = buoc('M-A4', async () => {
    if (!q('.ag-detail', row('sit-pay-order-svc'))) { bam(q('.ag-exp', row('sit-pay-order-svc')), '›'); await cho(() => q('.ag-detail', row('sit-pay-order-svc'))); }
    const pr = qa('.ag-pod', row('sit-pay-order-svc')).find((p) => /xk2lp/.test(chu(p)));
    bam(pr && q('[data-a=podlog]', pr), 'Logs của xk2lp');
    const d = await cho(() => { const x = drawer(); return x && qa('.ag-ln', x).length >= 1 && x; }, 20);
    if (!d) { kiem('M-A4', 'Pod logs của pod crash không có dòng', false, chu(drawer())); throw DUNG; }
    const box = q('[data-log]', d);
    kiem('M-A4', 'pod crash: Previous run bật sẵn, Paused, đọc log lần chạy trước (panic: missing DB_URL), khoá AWS bị che', q('[data-l=prev]', d).checked && chu(q('[data-l=live]', d)) === 'Paused' && /panic: missing DB_URL/.test(chu(box)) && !lot(box.textContent).length, [q('[data-l=prev]', d).checked, chu(q('[data-l=live]', d)), chu(box).slice(0, 200)]);
    await dongDrawer();
  });

  // ── D-37: Delete pod… ở Why? › Unhealthy resources (hộp Delete pod? của prototype, gõ env) ──
  KB.xoaPod = buoc('AC-290', async () => {
    bam(q('.ag-why', row('sit-pay-order-svc')), 'Why? của order-svc');
    const d = await cho(() => { const x = drawer(); return x && q('[data-w=delpod]', x) && x; }, 25);
    bam(d && q('[data-w=delpod]', d), 'Delete pod… ở Unhealthy resources');
    const m = await cho(modal, 20);
    kiem('D-37', 'Delete pod… mở hộp «Delete pod?» của prototype cho đúng pod xk2lp, Why? đóng', !!m && chu(q('h2', m)) === 'Delete pod?' && /Jig deletes pod order-svc-7f9c-xk2lp\. Kubernetes makes a new pod in its place\./.test(chu(m)) && !drawer(), m && chu(m).slice(0, 200));
    await xacNhan('FR-197', 'Delete pod');
    const { dau, cuoi } = await theoDoi('sit-pay-order-svc');
    kiem('FR-197', 'khung tiến độ «Delete a pod»: Delete pod → Wait for new pod → Ready', !!dau && dau.tua === 'Delete a pod' && dau.buoc.join('|') === 'Delete pod|Wait for new pod|Ready', dau);
    kiem('FR-197', 'tới Finished 100%, toast «Delete a pod finished»', !!cuoi && !cuoi.loi && /Finished.*100%/.test(cuoi.head) && toast(/sit-pay-order-svc · Delete a pod finished\./), [cuoi, Wn().__toasts]);
    await cho(() => !qa('.ag-pod', row('sit-pay-order-svc')).some((p) => /xk2lp/.test(chu(p))) && /^Healthy/.test(chu(q('.ag-health', row('sit-pay-order-svc')))), 20);
    kiem('FR-197', 'bảng đọc lại: pod crash mất, pod mới Running, app Healthy 2/2', !qa('.ag-pod', row('sit-pay-order-svc')).some((p) => /xk2lp/.test(chu(p))) && chu(q('.ag-pods .mono', row('sit-pay-order-svc'))) === '2/2', qa('.ag-pod', row('sit-pay-order-svc')).map(chu));
  });

  // ── FR-195 (AC-288): Restart pods = xoá ReplicaSet (Q-G1), RS dựng lại cùng tên (M-A2) ──
  KB.restartRs = buoc('AC-288', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-order-svc')), 10);
    bam(q('[data-a=restart]', row('sit-pay-ledger')), 'Restart pods của ledger');
    const m = await cho(modal, 20);
    kiem('FR-195', 'hộp «Restart pods of sit-pay-ledger?»: xoá ReplicaSet ledger-5d8b, 1 pod dừng ngay, callout downtime', !!m && chu(q('h2', m)) === 'Restart pods of sit-pay-ledger?'
      && /Jig deletes ReplicaSet ledger-5d8b\. Its 1 pod stops at once; Deployment ledger makes a new ReplicaSet with the same tag 1234abcd and new pods\./.test(chu(m))
      && /The service is unavailable until the new pods are Ready \(usually 20–60 s\)\. To restart without downtime, open the row and delete pods one by one\./.test(chu(m)), m && chu(m).slice(0, 400));
    await xacNhan('FR-195', 'Delete ReplicaSet');
    const { dau, cuoi } = await theoDoi('sit-pay-ledger');
    kiem('FR-195', 'bước: Delete ReplicaSet → New ReplicaSet created → Pod 1/1 Ready', !!dau && dau.tua === 'Restart pods' && dau.buoc.join('|') === 'Delete ReplicaSet|New ReplicaSet created|Pod 1/1 Ready', dau);
    kiem('M-A2', 'Deployment dựng lại RS cùng tên: bước 2 là «ReplicaSet ledger-5d8b made again»; Finished, toast', !!cuoi && !cuoi.loi && cuoi.buoc[1] === 'ReplicaSet ledger-5d8b made again' && toast(/sit-pay-ledger · Restart pods finished\. 1\/1 pods Ready\./), [cuoi, Wn().__toasts]);
  });

  // ── D-37 (1.22 FR-166): Restart pods one by one từ Why? › Actions ──
  KB.motMot = buoc('D-37', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-ledger')), 10);
    bam(q('.ag-why', row('sit-pay-order-svc')) || q('[data-a=more]', row('sit-pay-order-svc')), 'Why? của order-svc');
    let d = await cho(() => { const x = drawer(); return x && x; }, 5);
    if (!d) { // app đã Healthy (không còn nút Why? ở ô Health): mở Why? từ menu ⋯
      const mm = await cho(() => q('.ag-menu'), 5); bam(mm && q('[data-act=why]', mm), 'Why? trong menu ⋯');
    }
    d = await cho(() => { const x = drawer(); return x && q('[data-w=restart1]', x) && x; }, 25);
    bam(d && q('[data-w=restart1]', d), 'Restart one by one…');
    const m = await cho(modal, 20);
    kiem('D-37', 'hộp «Restart pods of sit-pay-order-svc one by one?»: kế hoạch hai pod, mỗi pod chờ pod mới', !!m && chu(q('h2', m)) === 'Restart pods of sit-pay-order-svc one by one?' && qa('.ag-plan li', m).length === 2
      && qa('.ag-plan li', m).every((li) => /^Delete pod order-svc-7f9c-\S+, wait for its new pod$/.test(chu(li))), m && qa('.ag-plan li', m).map(chu));
    await xacNhan('D-37', 'Restart pods one by one');
    const { dau, cuoi } = await theoDoi('sit-pay-order-svc', 120);
    kiem('D-37', 'khung tiến độ «Restart pods one by one»: Restart pod 1/2 → Restart pod 2/2 → Ready', !!dau && dau.tua === 'Restart pods one by one' && dau.buoc.join('|') === 'Restart pod 1/2|Restart pod 2/2|Ready', dau);
    kiem('D-37', 'Finished, toast', !!cuoi && !cuoi.loi && toast(/sit-pay-order-svc · Restart pods one by one finished\. 2\/2 pods Ready\./), [cuoi, Wn().__toasts]);
  });

  // ── FR-194 (AC-287): Reload secrets: xoá Secret, chờ ExternalSecret, restart từng pod ──
  KB.nap = buoc('AC-287', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-order-svc')), 10);
    bam(q('[data-a=secret]', row('sit-pay-order-svc')), 'Reload secrets của order-svc');
    const m = await cho(modal, 20);
    const li = m ? qa('.ag-plan li', m).map(chu) : [];
    kiem('FR-194', 'hộp «Reload secrets of sit-pay-order-svc?»: ba bước với tên thật (Secret, ExternalSecret, khoá AWS, 2 pod)', !!m && chu(q('h2', m)) === 'Reload secrets of sit-pay-order-svc?' && /^Pods get the values that are on AWS now\. Jig will:/.test(chu(m.querySelector('.modal-body')))
      && JSON.stringify(li) === JSON.stringify(['Delete Secret order-svc-env (made by ExternalSecret order-svc)', 'Wait until ExternalSecret makes it again from sit/pay/order-svc', 'Restart 2 pods one at a time, waiting for each new pod to be Ready'])
      && /Jig cannot undo this\./.test(chu(m)) && !/This app has one pod/.test(chu(m)), li);
    await xacNhan('FR-194', 'Reload secrets & restart pods');
    const { dau, cuoi } = await theoDoi('sit-pay-order-svc', 120);
    kiem('FR-194', 'bước: Delete Secret → Wait for ExternalSecret → Restart pod 1/2 → Restart pod 2/2 → Ready', !!dau && dau.tua === 'Reload secrets' && dau.buoc.join('|') === 'Delete Secret|Wait for ExternalSecret|Restart pod 1/2|Restart pod 2/2|Ready', dau);
    kiem('FR-194', 'Finished, toast', !!cuoi && !cuoi.loi && toast(/sit-pay-order-svc · Reload secrets finished\. 2\/2 pods Ready\./), [cuoi, Wn().__toasts]);
    kiem('SM-JA5', 'không secret nào lọt ra trang sau các việc ghi', !lot(D().body.textContent).length, lot(D().body.textContent));
  });

  // ── FR-217 (AC-328): Hard refresh từ menu ⋯ (8 mục, sau Sync…): không hộp, không gõ env; script .sh đọc argo.jsonl (đúng GET ?refresh=hard, không lệnh ghi) ──
  KB.lamMoi = buoc('AC-328', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-order-svc')) && !q('.ag-prog', row('sit-pay-ledger')), 10);
    bam(q('[data-a=more]', row('sit-pay-ledger')), '⋯ của ledger');
    const mm = await cho(() => q('.ag-menu'), 5);
    const muc = mm ? qa('button', mm).map(chu) : [];
    kiem('M-A12', 'menu ⋯ có 8 mục, «Hard refresh» ngay sau «Sync…»', muc.length === 8 && /^Sync…/.test(muc[0]) && /^Hard refresh/.test(muc[1]), muc);
    bam(mm && q('[data-act=hard]', mm), 'Hard refresh trong menu ⋯');
    await ngu(150);
    kiem('AC-328', 'không mở hộp xác nhận (không gõ env)', !modal(), modal() && chu(modal()));
    const xong = await cho(() => toast(/Hard refresh of sit-pay-ledger finished\./), 60);
    kiem('AC-328', 'toast «Hard refresh of sit-pay-ledger finished.», dòng đọc lại', !!xong && !!row('sit-pay-ledger'), Wn().__toasts);
  });

  // ── FR-216 (AC-321): thanh chọn nhiều đếm app ĐỦ ĐIỀU KIỆN: ledger (Synced) + order-svc (OutOfSync) → «Sync 1»; chỉ ledger → Sync tắt kèm lời ──
  KB.lo321 = buoc('AC-321', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-order-svc')) && !q('.ag-prog', row('sit-pay-ledger')) && !q('.badge.run', row('sit-pay-ledger')), 15);
    const pk = (app) => q('[data-pick]', row(app));
    const bar = () => q('[data-selbar]'), nut = (k) => q(`[data-lo="${k}"]`, bar());
    bam(pk('sit-pay-ledger'), 'ô chọn ledger'); bam(pk('sit-pay-order-svc'), 'ô chọn order-svc');
    await cho(() => hien(bar()) && nut('sync'), 5);
    const ds = ['sync', 'rs', 'nap', 'hard'].map((k) => nut(k) && chu(nut(k)));
    kiem('AC-321', 'thanh «2 selected · Sync 1 · Restart pods 2 · … · Hard refresh 2 · Clear» (ledger Synced không đếm ở Sync)', hien(bar()) && /^2 selected/.test(chu(bar())) && ds[0] === 'Sync 1' && ds[1] === 'Restart pods 2' && ds[3] === 'Hard refresh 2' && /Clear$/.test(chu(bar())) && !nut('sync').disabled, [chu(bar()), ds]);
    bam(pk('sit-pay-order-svc'), 'bỏ chọn order-svc'); await ngu(150);
    const s = nut('sync');
    kiem('AC-321', 'chỉ ledger (Synced): «Sync 0» tắt, lời «Already Synced.» ở span bọc', !!s && s.disabled && chu(s) === 'Sync 0' && s.parentNode.getAttribute('data-tip') === 'Already Synced.', s && [chu(s), s.disabled, s.parentNode.getAttribute('data-tip')]);
    bam(pk('sit-pay-order-svc'), 'chọn lại order-svc'); await ngu(150);
  });

  // ── FR-217 (AC-322): ledger + order-svc đang chọn (KB.lo321) › Restart pods 2 › MỘT hộp liệt kê 2 app, gõ env một lần › Cancel: script .sh đếm DELETE
  // tới Argo giả (chuỗi xoá phải y như trước lô: Cancel không xoá gì) ──
  KB.lo322 = buoc('AC-322', async () => {
    const bar = () => q('[data-selbar]'), nut = (k) => q(`[data-lo="${k}"]`, bar());
    kiem('AC-322', 'thanh còn «Restart pods 2»', !!nut('rs') && chu(nut('rs')) === 'Restart pods 2' && !nut('rs').disabled, nut('rs') && chu(nut('rs')));
    bam(nut('rs'), 'Restart pods 2 trên thanh');
    const m = await cho(modal, 30);
    const li = m ? qa('ol.ag-lo-list > li', m).map(chu) : [];
    kiem('AC-322', 'một hộp «Restart pods of 2 apps on SIT?», hai dòng (ledger 1 pod có cảnh báo, order-svc 2 pods), không app bị loại', !!m && qa('.backdrop', D()).filter((x) => !x.classList.contains('out')).length === 1
      && chu(q('h2', m)) === 'Restart pods of 2 apps on SIT?' && li.length === 2 && li.some((x) => /^sit-pay-ledger · 1 pod 1 pod: down until Ready$/.test(x)) && li.some((x) => /^sit-pay-order-svc · 2 pods$/.test(x))
      && !/Not included/.test(chu(m)) && m.classList.contains('danger'), [m && chu(q('h2', m)), li]);
    const b = m ? qa('.modal-foot .btn', m) : [], g = m && q('[data-gate]', m);
    kiem('AC-322', 'một ô «Type SIT to confirm», nút chạy khoá', !!g && m && qa('[data-gate]', m).length === 1 && b[1] && b[1].disabled, b.map(chu));
    kiem('AC-322', 'hộp đang mở: màn bận (đổi env bị chặn)', !!(Wn().JIG && Wn().JIG.screens && Wn().JIG.screens.argo.busy()), '');
    if (g) { go(g, 'sit'); await ngu(100); }
    kiem('AC-322', 'gõ «sit» không mở nút', !!b[1] && b[1].disabled, '');
    bam(b[0], 'Cancel'); await cho(() => !modal(), 5); await ngu(300);
    kiem('AC-322', 'Cancel: hộp đóng, hết bận, không khung tiến độ nào', !modal() && !Wn().JIG.screens.argo.busy() && !q('.ag-prog'), '');
  });

  // ── FR-217 (AC-324): chọn lại order-svc rồi ledger › Restart pods 2 › gõ SIT › chạy. Pod mới của order-svc (app 1) không bao giờ Ready (cờ của Argo giả):
  // ledger chờ trong lô, đổi env bị chặn; order-svc dừng thì lô dừng, ledger «Not started», một toast tổng. Script .sh đọc argo.jsonl: không DELETE RS ledger
  // (và không lệnh ghi nào tới ledger sau Hard refresh, AC-328) ──
  KB.lo324 = buoc('AC-324', async () => {
    const bar = () => q('[data-selbar]'), nut = (k) => q(`[data-lo="${k}"]`, bar()), pk = (app) => q('[data-pick]', row(app));
    const xoa = q('[data-a=unpick]', bar()); if (xoa) { bam(xoa, 'Clear'); await ngu(150); }
    bam(pk('sit-pay-order-svc'), 'ô chọn order-svc'); bam(pk('sit-pay-ledger'), 'ô chọn ledger'); await ngu(150);
    bam(nut('rs'), 'Restart pods 2 trên thanh');
    await xacNhan('AC-324', 'Restart pods of 2 apps');
    const cho2 = await cho(() => /Waiting in batch/.test(chu(row('sit-pay-ledger'))) && q('.ag-prog', row('sit-pay-order-svc')), 15);
    kiem('AC-324', 'app 1 (order-svc) chạy, app 2 (ledger) «Waiting in batch», nút ghi của nó tắt', !!cho2 && q('[data-a=restart]', row('sit-pay-ledger')).disabled, chu(row('sit-pay-ledger')));
    bam(q('#env-chung [data-env="PT"]'), 'env PT'); await ngu(200);
    kiem('AC-324', 'lô đang chạy: đổi env bị chặn, toast «… still running»', Wn().JIG.env === 'SIT' && toast(/an Argo batch that is still running\. The environment stays SIT\./), [Wn().JIG.env, Wn().__toasts]);
    const xong = await cho(() => !Wn().JIG.screens.argo.busy(), 60);
    kiem('AC-324', 'order-svc dừng (pod mới crash) → lô dừng, hết bận', !!xong, '');
    kiem('AC-324', 'ledger «Not started», không khung tiến độ', /Not started/.test(chu(row('sit-pay-ledger'))) && !q('.ag-prog', row('sit-pay-ledger')), chu(row('sit-pay-ledger')));
    kiem('AC-324', 'một toast tổng «Restart pods of 2 apps on SIT: 0 ok, 1 failed, 0 skipped, 1 not started.» (AC-326), không toast từng app', toast(/Restart pods of 2 apps on SIT: 0 ok, 1 failed, 0 skipped, 1 not started\./)
      && !toast(/sit-pay-order-svc · Restart pods stopped/), Wn().__toasts);
  });

  // ── FR-217 (AC-326, AC-323): Refresh (web OutOfSync nhờ cờ lech-sit-pay-web) › chọn order-svc + web › Sync 2 › gõ SIT › hai app chạy song song.
  // MỘT toast tổng «Sync of 2 apps on SIT: 2 ok, 0 failed, 0 skipped, 0 not started.» giữ tới khi bấm, nút Details mở hộp 2 dòng; không toast từng app.
  // Script .sh đọc argo.jsonl: đúng 2 POST /sync, mỗi app một lần ──
  KB.lo326 = buoc('AC-326', async () => {
    const bar = () => q('[data-selbar]'), nut = (k) => q(`[data-lo="${k}"]`, bar()), pk = (app) => q('[data-pick]', row(app));
    bam(q('[data-a=refresh]'), 'Refresh');
    await cho(() => row('sit-pay-web') && /OutOfSync/.test(chu(row('sit-pay-web'))) && !Wn().JIG.screens.argo.busy(), 60);
    const xoa = bar() && q('[data-a=unpick]', bar()); if (xoa) { bam(xoa, 'Clear'); await ngu(150); }
    bam(pk('sit-pay-order-svc'), 'ô chọn order-svc'); bam(pk('sit-pay-web'), 'ô chọn web');
    await cho(() => nut('sync') && chu(nut('sync')) === 'Sync 2', 5);
    kiem('AC-326', 'thanh «Sync 2» (order-svc, web OutOfSync)', !!nut('sync') && chu(nut('sync')) === 'Sync 2' && !nut('sync').disabled, nut('sync') && chu(nut('sync')));
    const t0 = (Wn().__toasts || []).length;
    bam(nut('sync'), 'Sync 2 trên thanh');
    await xacNhan('AC-326', 'Sync 2 apps');
    const xong = await cho(() => !Wn().JIG.screens.argo.busy(), 90);
    await ngu(300);
    const moi = (Wn().__toasts || []).slice(t0);
    kiem('AC-326', 'lô Sync xong, hết bận; MỘT toast tổng «Sync of 2 apps on SIT: 2 ok, 0 failed, 0 skipped, 0 not started.», không toast từng app', !!xong
      && moi.filter((t) => /^Sync of 2 apps on SIT: /.test(t)).length === 1 && moi.some((t) => /^Sync of 2 apps on SIT: 2 ok, 0 failed, 0 skipped, 0 not started\./.test(t)) && !moi.some((t) => /Argo sync finished/.test(t)), moi);
    await ngu(3500); // quá TOAST_MS 3,2 giây
    const tt = qa('.toast').filter((n) => /^Sync of 2 apps/.test(chu(n))).pop();
    kiem('AC-326', 'toast tổng còn sau 3,2 giây (giữ tới khi bấm), có nút Details', !!tt && !!q('[data-toast-act]', tt) && chu(q('[data-toast-act]', tt)) === 'Details', tt && chu(tt));
    bam(tt && q('[data-toast-act]', tt), 'Details');
    const m = await cho(modal, 5);
    const li = m ? qa('[data-lo-kq] > li', m).map(chu) : [];
    kiem('AC-326', 'Details: hộp «Sync of 2 apps on SIT» hai dòng OK', !!m && chu(q('h2', m)) === 'Sync of 2 apps on SIT' && li.length === 2 && li.every((x) => /^sit-pay-(order-svc|web) OK$/.test(x)), li);
    if (m) { bam(qa('.modal-foot .btn', m).pop(), 'Close'); await cho(() => !modal(), 5); }
    kiem('AC-326', 'sau lô: order-svc, web đọc lại là Synced', await cho(() => /Synced/.test(chu(row('sit-pay-web'))) && !/OutOfSync/.test(chu(row('sit-pay-web'))), 15) && /Synced/.test(chu(row('sit-pay-order-svc'))) && !/OutOfSync/.test(chu(row('sit-pay-order-svc'))), [chu(row('sit-pay-web')), chu(row('sit-pay-order-svc'))]);
  });

  // ── FR-275 (AC-511): ánh xạ app -> (repo, env) ở cầu sống 10 phút. tv511moc: Service links của web (mốc cho .sh: GET …/sit-pay-web/managed-resources đầu tiên
  // sau lần POST /sync cuối); .sh chờ 21 s (đệm bảng 20 s hết); tv511: Why? rồi Logs của web. Script .sh đọc argo.jsonl: từ mốc tới hết không có GET /api/v1/applications ──
  KB.tv511moc = buoc('AC-511', async () => {
    await cho(() => !q('.ag-prog', row('sit-pay-order-svc')) && !q('.ag-prog', row('sit-pay-web')) && !modal(), 15);
    bam(q('[data-a=links]', row('sit-pay-web')), 'Service links của web (mốc)');
    const p = await cho(() => q('.ag-links') && qa('.ag-lk', q('.ag-links')).length > 0 && q('.ag-links'), 15);
    kiem('AC-511', 'mốc: Service links của web đọc được', !!p, p && chu(p));
    phim(D().body, 'Escape'); D().body.click(); await ngu(300);
  });
  KB.tv511 = buoc('AC-511', async () => {
    bam(q('.ag-why', row('sit-pay-web')), 'Why? của web');
    const d = await cho(() => { const x = drawer(); return x && q('.ag-why-d', x) && x; }, 25);
    kiem('AC-511', 'qua 21 s sau bảng: Why? của web đọc xong, không «not in the Argo list»', !!d && chu(q('h2', d)) === 'Why? · sit-pay-web' && !/not in the Argo list/.test(chu(d)),
      d ? chu(q('h2', d)) : chu(drawer()));
    await dongDrawer();
    if (!q('.ag-detail', row('sit-pay-web'))) { bam(q('.ag-exp', row('sit-pay-web')), '› của web'); await cho(() => q('.ag-detail', row('sit-pay-web'))); }
    const pr = qa('.ag-pod', row('sit-pay-web')).find((x) => /web-3c1d-aaaa1/.test(chu(x)));
    bam(pr && q('[data-a=podlog]', pr), 'Logs của web-3c1d-aaaa1');
    const l = await cho(() => { const x = drawer(); return x && qa('.ag-ln', x).length > 0 && x; }, 25);
    kiem('AC-511', 'Logs của web-3c1d-aaaa1 có dòng', !!l, chu(drawer()));
    await dongDrawer();
    await ngu(500);
  });

  // ── FR-275 (AC-512): Pod logs từ menu ⋯ của ledger, Why? của ledger nguội (.sh chờ 11 s trước khối này): cầu đọc container bằng log-dich (resource-tree + manifest pod),
  // trang gọi /argo/log/c, không /argo/vi-sao. Mốc cho .sh: GET …/sit-pay-ledger/managed-resources cuối (Service links của ledger). Script .sh đọc argo.jsonl:
  // từ mốc tới GET logs đầu tiên của ledger-5d8b-q9wzt có ≤ 2 request của ledger, không /events (Why?) ──
  KB.log512 = buoc('AC-512', async () => {
    bam(q('[data-a=links]', row('sit-pay-ledger')), 'Service links của ledger (mốc)');
    const p = await cho(() => q('.ag-links') && /ledger/.test(chu(q('.ag-links'))) && q('.ag-links'), 15);
    kiem('AC-512', 'mốc: Service links của ledger đọc được', !!p, p && chu(p));
    phim(D().body, 'Escape'); D().body.click(); await ngu(300);
    bam(q('[data-a=more]', row('sit-pay-ledger')), '⋯ của ledger');
    const mm = await cho(() => q('.ag-menu'), 5);
    bam(mm && q('[data-act=logs]', mm), 'Pod logs trong menu ⋯');
    const d = await cho(() => { const x = drawer(); return x && qa('.ag-ln', x).length > 0 && x; }, 25);
    kiem('AC-512', 'Pod logs của ledger từ menu ⋯: có dòng, pod ledger-5d8b-q9wzt, container app (cầu đọc qua /argo/log/c)', !!d && q('[data-l=pod]', d).value === 'ledger-5d8b-q9wzt'
      && qa('[data-l=ctr] option', d).map(chu).join(',') === 'app,istio-proxy', d ? [q('[data-l=pod]', d).value, qa('[data-l=ctr] option', d).map(chu)] : chu(drawer()));
    await dongDrawer();
    await ngu(500);
  });

  // ── FR-275 (AC-515, Q1-10 a): Show full của log 20 000 dòng (cờ log-dai-sit-pay-ledger của Argo giả, .sh đặt trước khối này) dựng một cửa sổ ≤ 2 000 dòng
  // trong WKWebView thật; gõ ô tìm vẫn ≤ 2 000 dòng, số khớp đúng; cuộn scrollTop = 0 thì thấy dòng 1; ↑ tới dòng khớp đầu ──
  KB.log515 = buoc('AC-515', async () => {
    bam(q('[data-a=more]', row('sit-pay-ledger')), '⋯ của ledger');
    const mm = await cho(() => q('.ag-menu'), 5);
    bam(mm && q('[data-act=logs]', mm), 'Pod logs trong menu ⋯');
    const d = await cho(() => { const x = drawer(); return x && qa('.ag-ln', x).length > 0 && x; }, 25);
    bam(d && q('[data-l=full]', d), 'Show full');
    const st = await cho(() => d && /^20000 lines/.test(chu(q('[data-stat]', d))) && q('[data-stat]', d), 30);
    const box = d && q('[data-log]', d), n0 = d ? qa('.ag-ln', d).length : -1, cuoi = d ? qa('.ag-ln .ag-msg', d).pop() : null;
    kiem('AC-515', 'Show full 20 000 dòng: dựng ≤ 2 000 .ag-ln, ở cuối log (seq=20000), chữ Showing the whole run · 20000 lines', !!st && n0 > 0 && n0 <= 2000 && /seq=20000\b/.test(chu(cuoi))
      && /Showing the whole run · 20000 lines/.test(chu(q('[data-full]', d))), [st && chu(st), n0, cuoi && chu(cuoi), d && chu(q('[data-full]', d))]);
    go(q('[data-l=q]', d), 'seq=0001 ');
    const h = await cho(() => /of 1 lines/.test(chu(q('[data-hits]', d))) && q('[data-hits]', d), 5);
    const n1 = qa('.ag-ln', d).length, cur = q('.ag-ln.cur .ag-msg', d);
    kiem('AC-515', 'gõ ô tìm: ≤ 2 000 .ag-ln, «1 of 1 lines», dòng seq=0001 mang .cur (ngoài cửa sổ cuối)', !!h && n1 <= 2000 && /seq=0001 /.test(chu(cur)), [h && chu(h), n1, cur && chu(cur)]);
    go(q('[data-l=q]', d), '');
    await ngu(400);
    box.scrollTop = box.scrollHeight; await ngu(400);
    box.scrollTop = 0;
    const dau = await cho(() => { const x = q('.ag-ln .ag-msg', d); return x && /seq=0001 /.test(chu(x)) && x; }, 5);
    kiem('AC-515', 'cuộn scrollTop = 0 thấy dòng 1 (seq=0001), vẫn ≤ 2 000 .ag-ln', !!dau && qa('.ag-ln', d).length <= 2000, [chu(q('.ag-ln .ag-msg', d)), qa('.ag-ln', d).length]);
    await dongDrawer();
    await ngu(500);
  });

  // ── FR-290 (AC-550): cầu GET /argo/tim gọi từ trang (JIG.get của iframe, đúng Project pay, như khối «Other apps» của AC-551 sẽ gọi). Gõ s, st, sto, stoc, stock:
  // hai chữ đầu dưới 3 ký tự trả rỗng (ngan); stock ra sit-kho-stock-svc (repo ngoài Project) với ảnh rút gọn, không ra uat-kho-stock-svc, không ra app của bảng;
  // q là đoạn cuối ảnh (proxyv2) ra theo ảnh; tag ảnh (v2.1) và host registry không ra. Số GET /api/v1/applications: khối .sh đếm qua cầu (sau WK) ──
  KB.tim550 = buoc('AC-550', async () => {
    const J = Wn().JIG, kq5 = [];
    for (const x of ['s', 'st', 'sto', 'stoc', 'stock']) kq5.push(await J.get('/argo/tim?env=SIT&q=' + encodeURIComponent(x)));
    const ten5 = (k) => (k.apps || []).map((a) => a.ten);
    kiem('AC-550', '«s», «st» (dưới 3 ký tự): apps rỗng, ngan', kq5[0].ngan && kq5[1].ngan && !kq5[0].apps.length && !kq5[1].apps.length, kq5.slice(0, 2));
    const s = (kq5[4].apps || []).find((a) => a.ten === 'sit-kho-stock-svc') || {};
    kiem('AC-550', '«sto», «stoc», «stock»: ra sit-kho-stock-svc (repo ngoài Project), khop ten, ảnh cfm/kho/stock-svc và istio/proxyv2 (không host, tag, digest)',
      [2, 3, 4].every((i) => ten5(kq5[i]).join() === 'sit-kho-stock-svc') && s.khop === 'ten' && JSON.stringify(s.anh) === '["cfm/kho/stock-svc","istio/proxyv2"]' && s.sync && s.health,
      kq5.slice(2).map(ten5).concat([s]));
    const anh = await J.get('/argo/tim?env=SIT&q=proxyv2'), tag = await J.get('/argo/tim?env=SIT&q=v2.1'), host = await J.get('/argo/tim?env=SIT&q=registry.example');
    const bang = await J.get('/argo/tim?env=SIT&q=order-svc'), uat = await J.get('/argo/tim?env=UAT&q=stock');
    kiem('AC-550', 'đoạn cuối ảnh (proxyv2) ra theo ảnh; tag ảnh, host registry không ra; app của bảng (sit-pay-order-svc) không ra; UAT chỉ ra uat-kho-stock-svc',
      ten5(anh).includes('sit-kho-stock-svc') && anh.apps.every((a) => a.khop === 'anh') && !ten5(anh).some((t) => /^sit-pay-/.test(t))
      && !ten5(tag).length && !ten5(host).length && !ten5(bang).length && ten5(uat).join() === 'uat-kho-stock-svc', [ten5(anh), ten5(tag), ten5(host), ten5(bang), ten5(uat)]);
  });

  // ── FR-291 (AC-551, M-A13): khối «Other apps» dưới bảng qua ô tìm thật. «st» không hiện khối; «stock» ra sit-kho-stock-svc (repo ngoài Project) không nút ghi,
  // không ô chọn; Why? chỉ đọc (không Actions, Sync…, Delete pod…, Delete Secret…) có Logs, Logs có dòng; đổi UAT ra uat-kho-stock-svc, không còn sit-…;
  // Compare ẩn khối. Không POST/DELETE nào tới kho-stock: khối .sh đếm ở argo.jsonl sau WK ──
  KB.tim551 = buoc('AC-551', async () => {
    const qi = q('[data-q]'), box = () => q('[data-oth]');
    go(qi, 'st'); await ngu(800);
    kiem('AC-551', 'gõ «st» (2 ký tự): khối Other apps ẩn', !hien(box()), chu(box()));
    go(qi, 'stock');
    const r = await cho(() => q('[data-oth] [data-oth-app="sit-kho-stock-svc"]'), 30);
    const ghi = qa('[data-a], .check, [data-pick], [data-app], .ag-item', box());
    kiem('AC-551', 'gõ «stock»: khối Other apps dưới bảng có sit-kho-stock-svc, có Why? và Open in Argo, không nút ghi, ô chọn, data-app',
      !!r && hien(box()) && !ghi.length && !!q('[data-o=why]', r) && /\/applications\/sit-kho-stock-svc$/.test((q('a[data-o=argo]', r) || { getAttribute: () => '' }).getAttribute('href') || '')
      && !q('[data-list] [data-oth-app]'), [chu(box()).slice(0, 300), ghi.length]);
    bam(r && q('[data-o=why]', r), 'Why? của sit-kho-stock-svc');
    const d = await cho(() => { const x = drawer(); return x && q('.ag-why-sum', x) && x; }, 30);
    kiem('AC-551', 'Why? của app tìm thấy: đọc được, «read only, outside this project», không Actions, Sync…, Delete pod…, Delete Secret…, Restart one by one; có Logs',
      !!d && /read only, outside this project/.test(chu(q('.drawer-head', d))) && !qa('h4', d).some((h) => chu(h) === 'Actions')
      && !q('[data-w=sync], [data-w=delpod], [data-w=secret], [data-w=restart1]', d) && !!q('[data-w=logs]', d), d ? chu(d).slice(0, 400) : 'không mở Why?');
    bam(d && q('[data-w=logs]', d), 'Logs trong Why?');
    const l = await cho(() => { const x = drawer(); return x && x.closest('.ag-log-drawer, .drawer-wrap') && qa('.ag-ln', x).length > 0 && x; }, 30);
    kiem('AC-551', 'Logs của app tìm thấy có dòng log', !!l, l ? chu(l).slice(0, 300) : 'không có dòng log');
    await dongDrawer();
    bam(q('#env-chung [data-env="UAT"]'), 'env UAT');
    const u = await cho(() => q('[data-oth] [data-oth-app="uat-kho-stock-svc"]'), 30);
    kiem('AC-551', 'đổi UAT: khối có uat-kho-stock-svc, không còn sit-kho-stock-svc', !!u && !q('[data-oth] [data-oth-app^="sit-"]'), chu(box()).slice(0, 300));
    bam(q('[data-mode] [data-m=cmp]'), 'Compare environments'); await ngu(600);
    kiem('AC-551', 'Compare environments: khối Other apps ẩn', !hien(box()), chu(box()).slice(0, 200));
    bam(q('[data-mode] [data-m=latest]'), 'Latest'); await ngu(300);
    bam(q('#env-chung [data-env="SIT"]'), 'env SIT');
    go(qi, ''); await cho(() => !hien(box()), 5); await cho(KB.san, 20);
  });

  // ── FR-291 (AC-556): nút «Add this repo to Project…» trên dòng Other apps. «stock» → nút có trên sit-kho-stock-svc (goi_y stock-svc, vao_bang); bấm mở hộp
  // JIG.addRepo của vo với ô tên stock-svc; Cancel → không đọc lại bảng hay tìm lại (0 request moi=1 từ trang), hộp đóng, không POST /du-an/*.
  // Luồng Find + Add đủ dựa vào Find giả của vo (tests/e2e_ws_kho.py) nên không ở đây ──
  KB.tim556 = buoc('AC-556', async () => {
    const qi = q('[data-q]'), W = Wn(), goc = W.fetch, ds = [];
    W.fetch = function (u, o) { ds.push([String((o && o.method) || 'GET'), String(u)]); return goc.apply(this, arguments); };
    try {
      go(qi, 'stock');
      const r = await cho(() => q('[data-oth] [data-oth-app="sit-kho-stock-svc"]'), 30);
      const b = r && q('[data-o=add]', r);
      kiem('AC-556', 'gõ «stock»: dòng sit-kho-stock-svc có nút «Add this repo to Project…» đang bật', !!b && chu(b) === 'Add this repo to Project…' && !b.disabled, r ? chu(r).slice(0, 300) : 'không có dòng');
      const n0 = ds.length;
      bam(b, 'Add this repo to Project…');
      const m = await cho(() => q('[data-ar-repo]'), 10);
      kiem('AC-556', 'bấm: hộp JIG.addRepo mở, ô tên repo là stock-svc', !!m && m.value === 'stock-svc', m ? m.value : 'không mở hộp');
      bam(q('[data-ar-huy]'), 'Cancel của hộp');
      const dong = await cho(() => !q('[data-ar-repo]'), 10); await ngu(1500);
      const sau = ds.slice(n0);
      kiem('AC-556', 'Cancel: hộp đóng, trang không đọc lại bảng hay tìm lại (0 request moi=1), không POST /du-an/*',
        !!dong && !sau.some(([, u]) => /moi=1/.test(u)) && !sau.some(([mm, u]) => mm !== 'GET' && /\/du-an\//.test(u)), sau);
    } finally { W.fetch = goc; }
    go(qi, ''); await cho(() => !hien(q('[data-oth]')), 5); await cho(KB.san, 20);
  });
})();
