  // ── Jig Midnight: Jenkins FR-179 đến FR-185, Argo FR-192 đến FR-198 (thay FR-159 đến FR-166 của 1.22) ── Kịch bản phía trang của tests/e2e_jk_argo_wk.sh,
  // ghép SAU phần hàm chung của tests/e2e_ws_wk.js (kiem, buoc, cho, ngu, $, khung, cw, cd, hien, bam, sangMan, xong).
  // Đồ giả: Project «pay» (SIT, PT, UAT; repo order-svc, ledger, web), Jenkins và GitLab trong skill giả (tests/e2e_jk_argo_cau.sh, cộng phần wfapi, api/json
  // của build, consoleText mà e2e_jk_argo_wk.sh nối vào skill giả cho màn Midnight), Argo giả trên loopback.
  // Viết lại theo DOM Midnight, giữ ý kiểm của bản 1.22. Khẳng định bỏ có chủ ý (ghi tại chỗ): dòng gợi ý phím dưới bảng (D-45), link #41 của nhãn
  // not the latest build (M-A8: nhãn, không link), tên pod trong hộp Reload secrets (prototype ghi số pod; thứ tự xoá đo ở Argo giả).
  const JMA = 'ma-thu-e2e-jka', JAPP = 'sit-pay-order-svc';
  // Phần tử phải bấm mà không có: ghi một dòng HONG nêu rõ phần tử, dừng bước đó (không thêm dòng «kịch bản dừng giữa chừng»)
  const DUNG = new Error('dung');
  let BAM = 0; // số lần bấm của kịch bản, để đếm các thước đo «số lần bấm» (SM-JA1, SM-JA4, SM-JA-C1)
  const bamX = (n, ten) => { if (!n) { kiem('E2E', 'không thấy ' + (ten || 'phần tử') + ' để bấm', false, ten || ''); throw DUNG; } BAM++; n.click(); };
  const buocX = (ac, f) => async (...a) => { kq = []; try { await f(...a); } catch (e) { if (e !== DUNG) kiem(ac, 'kịch bản dừng giữa chừng', false, String((e && e.stack) || e)); } return kq; };
  const BI_MAT = ['khong-duoc-lot', 'bi-mat-op', 'bi-mat-job', 'hunter2', 'AKIAABCDEFGHIJKLMNOP', 'eyJhbGciOiJIUzI1NiJ9.payload.sig'];
  const q1 = (k, s) => cd(k).querySelector(s), qa = (k, s) => [...cd(k).querySelectorAll(s)];
  const chu = (n) => (n ? n.textContent.replace(/\s+/g, ' ').trim() : '');
  const envNut = (k, E) => qa(k, '#env-chung [data-env]').find((b) => b.getAttribute('data-env') === E);
  const envDang = (k, E) => !!envNut(k, E) && envNut(k, E).getAttribute('aria-selected') === 'true';
  const chonEnv = async (k, E) => { if (!envDang(k, E)) bamX(envNut(k, E), 'nút env ' + E); await cho(() => envDang(k, E)); await ngu(400); };
  const phim = (k, n, key) => n.dispatchEvent(new (cw(k).KeyboardEvent)('keydown', { key, bubbles: true, cancelable: true }));
  const goiDoc = (k, duong) => cw(k).performance.getEntriesByType('resource').filter((x) => new URL(x.name).pathname === duong).length;
  const lot = (t) => BI_MAT.filter((s) => t.includes(s));
  const goVao = (k, n, v) => { n.focus(); n.value = v; n.dispatchEvent(new (cw(k).Event)('input', { bubbles: true })); };
  const hopMo = (k) => qa(k, '.backdrop').filter((b) => !b.classList.contains('out')).pop() || null;
  const ngan = (k) => qa(k, '.drawer-wrap').filter((b) => !b.classList.contains('out')).pop() || null;
  // toast của trang sống 3,2 giây: mỗi khung ghi lại mọi toast từ lúc kịch bản bắt đầu nghe
  const ngheToast = (k) => { const d = cd(k); if (d.__toast) return; d.__toast = []; new (cw(k).MutationObserver)(() => d.querySelectorAll('.toasts .toast').forEach((t) => { const x = chu(t); if (!d.__toast.includes(x)) d.__toast.push(x); })).observe(d.body, { childList: true, subtree: true }); };
  const toasts = (k) => cd(k).__toast || [];
  // Jenkins: hàng của bảng Latest builds; chờ hết skeleton và stepper đã đọc
  const jkHang = () => qa('jk', '[data-rows] .jk-row');
  const jkCua = (svc) => jkHang().find((r) => (r.getAttribute('data-k') || '').endsWith('|' + svc));
  const svc = (r) => (r ? String(r.getAttribute('data-k') || '').split('|').pop() : ''); // tên service của hàng (workspace nhiều Project có cột Project đứng trước, M-J11)
  const jkTen = () => jkHang().map(svc);
  const whyK = (s) => `.jk-why[data-k$="|${s}"]`;
  const jkSan = async (n, giay = 25) => cho(() => !q1('jk', '[data-body] .skel') && jkHang().length === n && jkHang().every((r) => r.querySelector('.jk-steps')), giay);
  // Argo
  const arHang = () => qa('ar', '[data-list] .ag-item');
  const arHangCua = (app) => arHang().find((t) => (t.getAttribute('data-app') || '').endsWith('|' + app));
  const arSan = async (n, giay = 30) => cho(() => !q1('ar', '[data-list] .ag-skel') && arHang().length === n, giay);
  const whyD = () => { const w = ngan('ar'); return w && /^Why\? · /.test(chu(w.querySelector('.drawer-head h2'))) ? w : null; };
  const moWhy = async (app) => { const t = arHangCua(app); bamX(t && t.querySelector('[data-a=why]'), 'Why? của ' + app); await cho(() => whyD() && whyD().querySelector('.ag-why-d') && /Last sync/.test(chu(whyD())), 20); await ngu(600); };
  const dongWhy = async () => { const w = whyD(); if (w) bam(w.querySelector('[data-close]')); await cho(() => !whyD()); await ngu(300); };

  KB.jkMot = buocX('AC-272', async () => {
    await sangMan('jenkins'); await xong('jk'); ngheToast('jk');
    const lb = q1('jk', '.seg [data-m=builds]'); if (lb && lb.getAttribute('aria-selected') !== 'true') bamX(lb, 'Latest builds');
    await cho(() => jkHang().length >= 1, 25); await chonEnv('jk', 'SIT'); await jkSan(3);
    const t = jkHang().map(chu);
    kiem('AC-272', 'Latest builds một env (SIT): ba repo, mỗi hàng có stepper từ wfapi; web đang chạy, ledger hỏng ở Unit Test, order-svc Deployed; người trigger là You, timer', t.length === 3
      && qa('jk', '[data-rows] .jk-row .jk-steps').length === 3 && jkTen()[0] === 'web' && /Step \d+\/\d+ · Build/.test(t[0]) && /Failed at Unit Test/.test(chu(jkCua('ledger'))) && /timer/.test(chu(jkCua('ledger')))
      && /Deployed/.test(chu(jkCua('order-svc'))) && /You/.test(chu(jkCua('order-svc'))), t);
    kiem('AC-272', 'SIT: bốn ô đếm, không có Waiting approval (Q-M14)', qa('jk', '.jk-stat').length === 4 && !q1('jk', '.jk-stat[data-f=waiting]'), qa('jk', '.jk-stat').map(chu));
    kiem('AC-273', 'build đang chạy (BUILDING) đứng trên cùng (M-J8)', jkTen()[0] === 'web' && jkHang()[0].classList.contains('st-running'), t);
    const hang0 = goiDoc('jk', '/jenkins/hang'), bang0 = goiDoc('jk', '/bang') + goiDoc('jk', '/jenkins/bang'), t0 = Date.now();
    await chonEnv('jk', 'PT'); await jkSan(2);
    // một lần đọc /jenkins/hang cho mỗi Project của workspace (M-J11), bằng số lần của lần mở đầu
    kiem('AC-272', `đổi sang PT: hai repo của PT trong ${Date.now() - t0} ms, đọc /jenkins/hang như lần mở (bảng mọi env ở đệm 8 giây của cầu), không đọc /bang`, jkHang().length === 2 && !jkTen().includes('web')
      && goiDoc('jk', '/jenkins/hang') - hang0 === hang0 && hang0 >= 1 && goiDoc('jk', '/bang') + goiDoc('jk', '/jenkins/bang') === bang0, [jkHang().map(chu), hang0, goiDoc('jk', '/jenkins/hang'), bang0]);
    kiem('AC-272', 'PT có bước Approval: năm ô đếm, có Waiting approval dẫn sang Waiting (Q-M14)', qa('jk', '.jk-stat').length === 5 && q1('jk', '.jk-stat[data-f=waiting]').getAttribute('data-tip') === 'Approve these in Waiting', qa('jk', '.jk-stat').map(chu));
    await chonEnv('jk', 'SIT'); await jkSan(3);
    bamX(q1('jk', '[data-mine]'), 'Triggered by me'); await cho(() => q1('jk', '[data-mine]').checked && jkHang().length === 2);
    const toi = jkHang().map(chu);
    kiem('AC-272', 'Triggered by me: chỉ build của phuong (order-svc, web), cột người ghi You', toi.length === 2 && toi.every((x) => /You/.test(x)) && jkTen().sort().join() === 'order-svc,web', toi);
    bamX(q1('jk', '[data-mine]'), 'Triggered by me'); await cho(() => jkHang().length === 3);
    const sx = () => chu(q1('jk', '[data-s=at]'));
    const s0 = sx(); bamX(q1('jk', '[data-s=at]'), 'đầu cột Triggered'); await ngu(300); const s1 = sx();
    bamX(q1('jk', '[data-s=at]'), 'đầu cột Triggered'); await ngu(300);
    kiem('AC-272', 'bấm đầu cột Triggered: đảo chiều xếp, mũi tên của prototype (↓ mới trước, ↑ cũ trước)', s0 === 'Triggered ↓' && s1 === 'Triggered ↑' && sx() === 'Triggered ↓', [s0, s1, sx()]);
  });

  // FR-55 của 1.22 (giữ, Q-M4): ↑↓ đi giữa các hàng, Enter mở Why failed? (build hỏng) hay log, s đổi cách xếp. Dòng gợi ý phím của 1.22 không vẽ (D-45).
  KB.jkPhim = buocX('AC-272', async () => {
    const ds = jkHang(); ds[0].focus(); await ngu(100);
    phim('jk', cd('jk').activeElement, 'ArrowDown'); await ngu(150);
    kiem('§6', 'Jenkins ↓: con trỏ sang hàng thứ hai, hàng nhận focus (tabindex)', cd('jk').activeElement === jkHang()[1] && jkHang()[1].hasAttribute('tabindex'), chu(cd('jk').activeElement).slice(0, 80));
    phim('jk', cd('jk').activeElement, 's'); await ngu(300);
    kiem('§6', 'Jenkins s: xếp theo Service A→Z', chu(q1('jk', '[data-s=svc]')) === 'Service ↑' && jkTen().join() === 'ledger,order-svc,web', [chu(q1('jk', '[data-s=svc]')), jkTen()]);
    const l = jkCua('ledger'); l.focus(); phim('jk', l, 'Enter');
    await cho(() => q1('jk', whyK('ledger') + ' .jk-cause'), 20);
    kiem('§6', 'Jenkins Enter trên build hỏng: mở Why failed? của build ngay dưới hàng', !!q1('jk', whyK('ledger') + ' .jk-cause') && chu(q1('jk', whyK('ledger') + ' .jk-why-h')) === 'Failed at Unit Test', chu(q1('jk', '.jk-why')).slice(0, 200));
    const w = q1('jk', whyK('ledger'));
    kiem('AC-274', 'Why failed? (log của Jenkins giả): nguyên nhân «3 unit tests failed», dòng lỗi tô đỏ, gợi ý của prototype, nút Rebuild trên hàng', !!w && chu(w.querySelector('.jk-cause')) === '3 unit tests failed'
      && w.querySelectorAll('.jk-why-log .l-err').length > 0 && chu(w.querySelector('.jk-hint')) === 'Fix the code and push, or rebuild if the failure is flaky.' && !!jkCua('ledger').querySelector('[data-a=rebuild]'), w && chu(w).slice(0, 300));
    bamX(jkCua('ledger').querySelector('[data-a=why]'), 'Why failed? của ledger'); await cho(() => !q1('jk', '.jk-why'));
    phim('jk', jkHang()[0], 's'); await ngu(300); // về cách xếp mặc định (Triggered, mới trước)
    kiem('§6', 'Jenkins s lần nữa: về Triggered, build đang chạy trên cùng', chu(q1('jk', '[data-s=at]')) === 'Triggered ↓' && jkTen()[0] === 'web', [chu(q1('jk', '[data-s=at]')), jkTen()]);
  });

  KB.jkSo = buocX('AC-278', async () => {
    await chonEnv('jk', 'PT'); await jkSan(2);
    const b0 = BAM; bamX(q1('jk', '.seg [data-m=compare]'), 'Compare environments'); await cho(() => qa('jk', '.jk-mx .jk-mx-r:not(.head)').length >= 3, 20);
    const pr = q1('jk', '[data-promote]');
    // PT khác SIT ở order-svc (rc-1.1.0 ≠ rc-1.3.0) và web (chưa có build ở PT): hai repo cần promote
    kiem('SM-JA-C1', 'trigger theo chỗ lệch PT ≠ SIT: thêm đúng 1 lần bấm (Compare environments) là tới nút Trigger 2 where PT differs from SIT', BAM - b0 === 1 && !!pr && !pr.disabled && chu(pr) === 'Trigger 2 where PT differs from SIT', [BAM - b0, chu(pr)]);
    const r = qa('jk', '.jk-mx .jk-mx-r:not(.head)'), dif = qa('jk', '.jk-mx-c.dif');
    const difAt = dif.map((c) => [chu(c.closest('.jk-mx-r').querySelector('.jk-name')).split(' ')[0], [...c.parentNode.children].indexOf(c)].join('@')).sort().join();
    kiem('AC-278', 'Compare: ma trận Service × env (SIT, PT, UAT), cột PT tô; ô tô khi khác env ngay bên trái: order-svc@PT, web@PT (chưa build), ledger@UAT (chưa build)', r.length === 3 && /^Service\s*SIT\s*PT\s*UAT$/.test(chu(q1('jk', '.jk-mx-r.head'))) && chu(q1('jk', '.jk-mx-r.head .cur')) === 'PT'
      && difAt === 'ledger@3,order-svc@2,web@2' && /rc-1\.1\.0/.test(chu(dif.find((c) => /order-svc/.test(chu(c.closest('.jk-mx-r')))))), [r.map(chu), difAt]);
    bamX(q1('jk', '[data-diff]'), 'Only differences'); await ngu(300);
    kiem('AC-278', 'Only differences: còn đúng các repo có ô khác (cả ba)', qa('jk', '.jk-mx .jk-mx-r:not(.head)').length === 3 && q1('jk', '[data-diff]').checked, qa('jk', '.jk-mx .jk-mx-r:not(.head)').map(chu));
    bamX(q1('jk', '[data-promote]'), 'Trigger 1 where PT differs'); await cho(() => q1('jk', '.drawer .jk-trow'), 10);
    const sel = qa('jk', '.drawer .jk-trow.sel'), pick = sel.map((x) => x.getAttribute('data-svc') + '=' + x.querySelector('select').value).sort().join();
    kiem('AC-278', 'promote mở drawer Trigger builds on PT, chọn sẵn order-svc và web với tag đang chạy ở SIT (rc-1.3.0, feed0001)', /^Trigger builds on PT/.test(chu(q1('jk', '.drawer-head h2'))) && pick === 'order-svc=rc-1.3.0,web=feed0001', [chu(q1('jk', '.drawer-head h2')), pick]);
    bam(q1('jk', '.drawer [data-close]')); await cho(() => !ngan('jk')); await ngu(300);
    bamX(q1('jk', '[data-diff]'), 'Only differences'); bamX(q1('jk', '.seg [data-m=builds]'), 'Latest builds'); await chonEnv('jk', 'SIT'); await jkSan(3);
  });

  // SM-JA1, SM-JA2: bộ lái vừa đặt cờ web-xong (Jenkins giả báo build web #9 ở SIT xong). Không bấm gì: hàng phải tự đổi (đọc lại 45 giây, D-F1; SM-JA2 ≤ 60 s theo D-F3).
  KB.jkXong = buocX('SM-JA2', async () => {
    const t0 = Date.now(), b0 = BAM, web = () => jkCua('web');
    kiem('SM-JA1', 'build vừa trigger (web, đang chạy) đứng trên cùng của SIT, không cần bấm', jkTen()[0] === 'web' && jkHang()[0].classList.contains('st-running'), chu(jkHang()[0]).slice(0, 120));
    let thay = null;
    await cho(() => { const w = web(); if (w && w.classList.contains('st-success')) { thay = { flash: w.classList.contains('jk-flash'), an: w.getAnimations({ subtree: true }).length }; return true; } return false; }, 75);
    const ms = Date.now() - t0, w = web();
    kiem('SM-JA2', `Jenkins báo xong tới khi hàng đổi Deployed: ${(ms / 1000).toFixed(1)} s (đích ≤ 60 s, D-F3)`, !!w && w.classList.contains('st-success') && /Deployed/.test(chu(w)) && ms <= 60000, ms);
    kiem('SM-JA1', 'không bấm lần nào (tự đọc lại), Refresh không cần', BAM === b0, BAM - b0);
    await cho(() => toasts('jk').some((x) => /web #9 deployed to SIT/.test(x)), 5);
    kiem('FR-180', 'build xong lúc đang xem: toast «web #9 deployed to SIT»', toasts('jk').some((x) => /web #9 deployed to SIT/.test(x)), toasts('jk'));
    kiem('§6', 'build xong: hàng nháy (jk-flash của prototype, hoạt ảnh thật của WebKit)', !!thay && thay.flash && thay.an > 0, thay);
  });

  // FR-169: pill của thanh env trượt sang nút mới (transition left của prototype, --d-3); trạng thái (aria-selected) đổi ngay
  KB.jkTruot = buocX('§6', async () => {
    const p = q1('jk', '#env-chung .pill'), nut = envNut('jk', 'PT');
    bamX(nut, 'nút env PT'); const an = p.getAnimations(), dur = cw('jk').getComputedStyle(p).transitionDuration;
    const left = an.find((a) => a.transitionProperty === 'left');
    kiem('§6', 'đổi SIT → PT: pill trượt (transition left đang chạy, thời lượng --d-3 của Midnight), đích là nút PT, aria-selected đổi ngay', !!left && /0\.32s/.test(dur) && p.style.left === nut.offsetLeft + 'px' && nut.getAttribute('aria-selected') === 'true',
      [an.map((a) => a.transitionProperty), dur, p.style.left, nut.offsetLeft]);
    await ngu(600); kiem('§6', 'pill chạy xong thì không còn hoạt ảnh', p.getAnimations().length === 0, p.getAnimations().length);
    await jkSan(2); await chonEnv('jk', 'SIT'); await jkSan(3);
  });

  KB.arMot = buocX('AC-249', async () => {
    await sangMan('argo'); await xong('ar'); ngheToast('ar'); await cho(() => arHang().length >= 1, 30);
    kiem('FR-169', 'Argo mở ở SIT như env vừa dùng ở Jenkins (env chung)', envDang('ar', 'SIT'), qa('ar', '#env-chung [aria-selected=true]').map(chu));
    await chonEnv('ar', 'SIT'); await arSan(2);
    const t = arHang().map(chu);
    kiem('AC-249', 'Argo một env (SIT): hai app, câu health dưới nhãn (đã che), Last sync', t.length === 2 && t.some((x) => /order-svc/.test(x) && /exceeded its progress deadline/.test(x)) && !lot(t.join(' ')).length && arHang().every((r) => r.querySelector('.ag-ago')), t);
    bamX(q1('ar', '[data-sum] [data-h=Degraded]'), 'ô Degraded'); await ngu(400);
    kiem('AC-249', 'ô Degraded (thay Needs attention): chỉ app không Healthy', arHang().length === 1 && /order-svc/.test(chu(arHang()[0])), arHang().map(chu));
    bamX(q1('ar', '[data-sum] [data-h=OutOfSync]'), 'ô OutOfSync'); await ngu(400);
    kiem('AC-249', 'ô OutOfSync: chỉ app không Synced', arHang().length === 1 && /order-svc/.test(chu(arHang()[0])), arHang().map(chu));
    bamX(q1('ar', '[data-sum] [data-h=""]'), 'ô All apps'); await ngu(300);
    await chonEnv('ar', 'PT'); await arSan(2);
    kiem('AC-249', 'đổi sang PT: app của PT, ledger Progressing', arHang().length === 2 && arHang().some((r) => /pt-pay-ledger/.test(chu(r)) && /Progressing/.test(chu(r.querySelector('.ag-health')))), arHang().map(chu));
    bamX(q1('ar', '[data-mode] [data-m=cmp]'), 'Compare environments'); await cho(() => qa('ar', '[data-cmp] .ag-cmp-row:not(.head)').length >= 2, 20);
    kiem('AC-249', 'Compare environments: ma trận repo × env (SIT, PT, UAT)', qa('ar', '[data-cmp] .ag-cmp-row:not(.head)').length >= 2 && /Repo\s*SIT\s*PT\s*UAT/.test(chu(q1('ar', '[data-cmp] .ag-cmp-row.head'))), qa('ar', '[data-cmp] .ag-cmp-row').map(chu));
    bamX(q1('ar', '[data-mode] [data-m=latest]'), 'Latest'); await ngu(300); await chonEnv('ar', 'SIT'); await arSan(2);
  });

  KB.arCommit = buocX('AC-250', async () => {
    const o = await cho(() => { const r = arHangCua(JAPP); const c = r && r.querySelector('small.ag-cm'); return c && /^[0-9a-f]{8}$/.test(chu(c)) ? r : null; }, 20), l = arHangCua('sit-pay-ledger');
    kiem('AC-250', 'dòng hai của ô Tag là commit (M-A8): tag rc- ra commit 12345678, tag hex ra 1234abcd', !!o && chu(o.querySelector('small.ag-cm')) === '12345678' && !!l && chu(l.querySelector('small.ag-cm')) === '1234abcd', [o && chu(o.querySelector('[data-tagc]')), l && chu(l.querySelector('[data-tagc]'))]);
    const cu = await cho(() => { const r = arHangCua(JAPP); return r && r.querySelector('.ag-old'); }, 20); // nhãn gắn sau lượt đọc /bang
    // 1.22 có link sang build #41; M-A8 của Midnight là nhãn (badge) kèm câu, không link: kiểm câu nêu đúng build và tag
    kiem('AC-250', 'not the latest build: Jenkins SIT đã build rc-1.3.0 mà Argo chạy rc-1.2.0', !!cu && chu(cu) === 'not the latest build' && /Jenkins built rc-1\.3\.0 on SIT but Argo runs rc-1\.2\.0/.test(cu.getAttribute('title') || ''), cu && cu.outerHTML.slice(0, 300));
    await chonEnv('ar', 'PT'); await arSan(2); await ngu(1500);
    kiem('AC-250', 'PT: build mới nhất trùng tag đang chạy thì không có nhãn', !!arHangCua('pt-pay-order-svc') && !arHangCua('pt-pay-order-svc').querySelector('.ag-old'), arHangCua('pt-pay-order-svc') && chu(arHangCua('pt-pay-order-svc')));
    await chonEnv('ar', 'SIT'); await arSan(2);
  });

  // M-A9 (1.22 giữ): ↑↓ chọn hàng, Enter mở Why?, s xếp theo Last sync. Dòng gợi ý phím của 1.22 không vẽ (D-45).
  KB.arPhim = buocX('AC-249', async () => {
    const b = cd('ar').body; cd('ar').activeElement && cd('ar').activeElement.blur && cd('ar').activeElement.blur();
    phim('ar', b, 'ArrowDown'); await ngu(150); phim('ar', b, 'ArrowDown'); await ngu(150);
    const sel = qa('ar', '[data-list] .ag-row.sel');
    kiem('§6', 'Argo ↓ ↓: hàng thứ hai được chọn', sel.length === 1 && sel[0] === arHang()[1].querySelector('.ag-row'), sel.map(chu));
    phim('ar', b, 's'); await ngu(300);
    const th = q1('ar', '[data-head] [aria-sort]');
    kiem('§6', 'Argo s: xếp theo Last sync (mới trước), có aria-sort', !!th && /Last sync/.test(chu(th)) && th.getAttribute('aria-sort') === 'descending', th && th.outerHTML.slice(0, 200));
    phim('ar', b, 'Enter'); await cho(() => whyD(), 10);
    kiem('§6', 'Argo Enter: mở ngăn Why? của hàng đang chọn', !!whyD(), whyD() && chu(whyD().querySelector('.drawer-head h2')));
    await dongWhy();
  });

  KB.arWhy = buocX('AC-251', async () => {
    const b0 = BAM; await moWhy(JAPP); await cho(() => /panic: missing DB_URL/.test(chu(whyD() && whyD().querySelector('[data-last]'))), 20);
    const w = whyD(), t = chu(w), h = [...w.querySelectorAll('h4')].map(chu);
    kiem('AC-251', 'Why? đủ phần: Last sync, Unhealthy resources, Warning events · last hour, Actions; nút Logs của pod crash', ['Last sync', 'Unhealthy resources', 'Warning events · last hour', 'Actions'].every((x) => h.includes(x)) && !!w.querySelector('[data-w=log]'), h);
    kiem('AC-251', 'Last sync Failed kèm Job migrate; resource Pod order-svc-7f9c-xk2lp; Warning BackOff, không có event cũ hơn 1 giờ', /Phase\s*Failed/.test(t) && /migrate/.test(t) && /order-svc-7f9c-xk2lp/.test(t) && /BackOff/.test(t) && !/older than one hour/.test(t), t.slice(0, 600));
    kiem('AC-252', 'ngăn Why? không lọt value nào (câu health, op, events, log)', !lot(t).length, lot(t));
    kiem('SM-JA4', `từ bảng Argo tới câu lỗi của lần deploy hỏng: ${BAM - b0} lần bấm (đích ≤ 2)`, BAM - b0 <= 2 && /CrashLoopBackOff/.test(t) && /panic: missing DB_URL/.test(t), BAM - b0);
  });

  const lgD = () => { const w = ngan('ar'); return w && /Pod logs · /.test(chu(w.querySelector('.drawer-head h2'))) ? w : null; };
  const lg = (s) => lgD() && lgD().querySelector(s);
  const dong = () => (lgD() ? [...lgD().querySelectorAll('[data-log] .ag-ln')] : []);
  KB.arLog = buocX('AC-259', async () => {
    bamX(whyD() && whyD().querySelector('[data-w=log]'), 'Logs của pod crash (Why?)'); await cho(() => lgD() && /panic: missing DB_URL/.test(chu(lg('[data-log]'))), 20);
    kiem('AC-251', 'pod không khoẻ chọn sẵn, container app, có restart thì bật sẵn Previous run (M-A4)', lg('[data-l=pod]').value === 'order-svc-7f9c-xk2lp' && lg('[data-l=ctr]').value === 'app' && lg('[data-l=prev]').checked, [lg('[data-l=pod]').value, lg('[data-l=ctr]').value, lg('[data-l=prev]').checked]);
    kiem('AC-251', 'Previous run: log của lần chạy vừa chết, AWS key đã che', /panic: missing DB_URL/.test(chu(lg('[data-log]'))) && !lot(chu(lg('[data-log]'))).length, chu(lg('[data-log]')).slice(0, 300));
    bamX(lg('[data-l=prev]'), 'Previous run'); await cho(() => dong().length === 200, 20);
    kiem('AC-251', 'tắt Previous run: 200 dòng cuối, chân ghi Showing the last 200 lines', dong().length === 200 && /Showing the last 200 lines/.test(chu(lg('[data-full]'))), [dong().length, chu(lg('[data-full]'))]);
    bamX(lg('[data-l=full]'), 'Show full'); await cho(() => dong().length > 1000, 60);
    kiem('AC-259', 'Show full: 50 000 dòng cuối của 60 000, chân ghi cả lần chạy và Download có mọi dòng', dong().length === 50000 && /60[ ,]?000 lines/.test(chu(lg('[data-full]'))) && /last 50[ ,]?000/.test(chu(lg('[data-full]'))), [dong().length, chu(lg('[data-full]'))]);
    await ngu(1500); // 50 000 dòng vừa vẽ: chờ trang xong việc trước khi bấm tiếp
    bamX(lg('[data-lv=error]'), 'mức Error'); await cho(() => dong().length > 0 && dong().length < 1000, 10);
    const thay = dong().length, noi = [document.body.dataset.man, location.hash, !!lgD()].join(' '); // nếu ngăn kéo mất: đang ở màn nào
    kiem('AC-259', 'lọc mức Error áp cho cả log: chỉ dòng ERROR, đã che', thay > 0 && thay < 1000 && dong().every((x) => x.classList.contains('lv-error')) && !lot(chu(lg('[data-log]'))).length, [thay, chu(lg('[data-stat]')), noi]);
    bamX(lg('[data-lv=all]'), 'mức All'); await ngu(300);
    bamX(lg('[data-l=dl]'), 'Download'); await cho(() => toasts('ar').some((x) => /Saved to Downloads: .*\.log/.test(x)), 60);
    const tb = toasts('ar').find((x) => /Saved to Downloads/.test(x)) || '';
    kiem('AC-259', 'Download: toast có tên tệp .log và Show in Finder', /order-svc-7f9c-xk2lp_app_sit_\d{8}-\d{4}(-\d+)?\.log/.test(tb) && /Show in Finder/.test(tb), tb);
  });

  KB.arHoi = buocX('FR-165', async () => {
    bamX(lg('[data-l=ask]'), 'Ask Claude (Pod logs)'); await cho(() => toasts('ar').some((x) => /Claude/.test(x) && /Question about/.test(x)), 30);
    const t = toasts('ar').find((x) => /Question about/.test(x)) || '';
    kiem('FR-165', 'Ask Claude: toast nói Claude Code đã mở trong Terminal, câu hỏi đã gõ sẵn, chờ người dùng bấm Return', /Claude Code is open in Terminal with your question \(\d+ lines\) typed in\. Read it, then press Return to send\./.test(t), t);
    bam(lgD().querySelector('[data-close]')); await cho(() => !ngan('ar')); await ngu(300);
  });

  const datMa = () => fetch('/cai-dat/ma', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ moi: JMA }) }).then((r) => r.json());
  const moNap = async () => { const r = arHangCua(JAPP); bamX(r && r.querySelector('[data-a=secret]'), 'Reload secrets của ' + JAPP); await cho(() => hopMo('ar') && hopMo('ar').querySelector('.ag-plan'), 20); await ngu(300); };
  const nutHop = () => [...hopMo('ar').querySelectorAll('.modal-foot .btn')].pop();
  const goEnv = async () => { goVao('ar', hopMo('ar').querySelector('[data-gate]'), 'SIT'); await cho(() => !nutHop().disabled, 5); };
  KB.arNap = buocX('AC-257', async () => {
    await datMa(); await moNap();
    const m = hopMo('ar'), k = chu(m.querySelector('.modal-body'));
    // Prototype ghi số pod (Restart 2 pods one at a time), không liệt kê tên pod như 1.22: thứ tự và số lần xoá đo ở Argo giả (e2e_jk_argo_wk.sh)
    kiem('AC-256', 'kế hoạch Reload secrets: Secret, ExternalSecret, khoá AWS, hai pod lần lượt, Jig cannot undo; chưa gõ SIT thì nút khoá; không hỏi mã (Q-M2)', /Delete Secret order-svc-env \(made by ExternalSecret order-svc\)/.test(k) && /sit\/pay\/order-svc/.test(k)
      && /Restart 2 pods one at a time/.test(k) && /Jig cannot undo this/.test(k) && nutHop().disabled && !m.querySelector('input[type=password]'), k.slice(0, 500));
    await goEnv(); const t0 = Date.now(); bamX(nutHop(), 'Reload secrets & restart pods');
    let buoc = null;
    await cho(() => { const p = arHangCua(JAPP) && arHangCua(JAPP).querySelector('.ag-prog.done'); if (p) buoc = [...p.querySelectorAll('.ag-steps li')].map((x) => [chu(x), x.className]); return !!p; }, 150);
    const ms = Date.now() - t0;
    kiem('SM-JA6', `Reload secrets tới khi mọi pod chạy với giá trị mới: ${(ms / 1000).toFixed(1)} s (đích ≤ 120 s; Argo giả dựng Secret 0,6 s, pod Ready 1,2 s)`, !!buoc && ms <= 120000, ms);
    kiem('AC-257', 'Reload secrets đủ bước tới xong: xoá Secret, chờ ExternalSecret, khởi động lại từng pod (1/2, 2/2), Ready', !!buoc && buoc.map((x) => x[0]).join('|') === 'Delete Secret|Wait for ExternalSecret|Restart pod 1/2|Restart pod 2/2|Ready' && buoc.every((x) => /\bok\b/.test(x[1])), buoc);
    await cho(() => toasts('ar').some((x) => /Reload secrets finished\. 2\/2 pods Ready\./.test(x)), 10);
    kiem('AC-257', 'toast: order-svc · Reload secrets finished. 2/2 pods Ready.', toasts('ar').some((x) => /order-svc · Reload secrets finished\. 2\/2 pods Ready\./.test(x)), toasts('ar'));
  });

  KB.arDoiMo = buocX('AC-256', async () => {
    await ngu(10500); await cho(() => arHangCua(JAPP) && !arHangCua(JAPP).querySelector('.ag-prog'), 10); // kế hoạch đọc cây của Argo (đệm 10 giây ở cầu)
    await moNap(); await goEnv();  // cờ them-pod đặt SAU bước này: lúc gửi, cầu thấy pod mới mà kế hoạch không có
    kiem('AC-256', 'mở lại kế hoạch Reload secrets (hai pod mới sau lần trước), gõ đủ env', !nutHop().disabled && /Restart 2 pods one at a time/.test(chu(hopMo('ar'))), chu(hopMo('ar')).slice(0, 300));
  });
  KB.arDoiGui = buocX('AC-256', async () => {
    const n0 = toasts('ar').length; bamX(nutHop(), 'Reload secrets & restart pods'); await cho(() => toasts('ar').slice(n0).some((x) => /changed since you opened this/.test(x)), 30);
    kiem('AC-256', 'kế hoạch đổi (pod mới): không xoá gì, báo The pods or the Secret changed since you opened this. Nothing was deleted.', toasts('ar').slice(n0).some((x) => /The pods or the Secret changed since you opened this\. Nothing was deleted\./.test(x)) && !(arHangCua(JAPP) && arHangCua(JAPP).querySelector('.ag-prog')), toasts('ar').slice(n0));
    await arSan(2); await moNap();
    kiem('AC-256', 'mở lại: kế hoạch mới có ba pod (pod thêm của Argo)', /Restart 3 pods one at a time/.test(chu(hopMo('ar'))), chu(hopMo('ar')).slice(0, 300));
    const h = [...hopMo('ar').querySelectorAll('.modal-foot .btn')].find((b) => chu(b) === 'Cancel'); if (h) h.click(); await cho(() => !hopMo('ar')); await ngu(200);
  });

  KB.arKhoa = buocX('AC-258', async () => {
    await ngu(10500); await moWhy(JAPP);
    const w = whyD(), s = w.querySelector('[data-w=secret]'), r1 = w.querySelector('[data-w=restart1]'), dp = w.querySelector('[data-w=delpod]');
    const cau = 'Your Argo token cannot delete resources of this app.';
    kiem('AC-258', 'can-i no: Actions của Why? khoá kèm câu Your Argo token cannot delete resources of this app.', !!s && s.disabled && s.getAttribute('data-tip') === cau && !!r1 && r1.disabled && r1.getAttribute('data-tip') === cau && (!dp || (dp.disabled && dp.getAttribute('data-tip') === cau)),
      [s && s.outerHTML.slice(0, 200), r1 && r1.getAttribute('data-tip'), dp && dp.getAttribute('data-tip')]);
    await dongWhy();
  });
