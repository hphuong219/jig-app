// Hàm của kịch bản tests/e2e_git_midnight_wk.sh (màn GitLab Midnight trên WebKit thật). Bộ lái tests/wk_tab.swift nạp tệp này ở atDocumentStart,
// trước script của trang: bắt lỗi JS và mọi toast từ đầu; KB.* gọi bằng dòng «js …» của kịch bản. Mỗi hàm kiểm trả các dòng «ok   <mã> <tên>» hay
// «HONG <mã> <tên> <thực tế>» nối bằng xuống dòng; vỏ .sh lọc các dòng đó. Không dữ liệu thật, không token.
window.__loi = []; window.__toast = [];
// AC-695: ghi URL mọi lời gọi fetch của trang (để khẳng định /git/mr/xem mang pl=)
window.__url = [];
{ const f0 = window.fetch; window.fetch = function (u, o) { try { __url.push(String((u && u.url) || u)); } catch (e) { /* bỏ */ } return f0.apply(this, arguments); }; }
addEventListener('error', (e) => __loi.push(String(e.message)));
addEventListener('unhandledrejection', (e) => __loi.push(String(e.reason)));
new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.classList.contains('toast')) __toast.push(n.textContent.replace(/\s+/g, ' ').trim()); })))
  .observe(document.documentElement, { childList: true, subtree: true });
window.KB = (() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const chu = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : null);
  const row = (k) => $(`[data-list] [data-k="${k}"]`);
  const hop = () => $$('.backdrop').filter((b) => !b.classList.contains('out')).pop();
  let ra = [];
  const ok = (ma, ten, dk, thuc) => { ra.push((dk ? 'ok   ' : 'HONG ') + ma + ' ' + ten + (dk ? '' : ' ' + JSON.stringify(thuc))); };
  const xong = () => { const r = ra.join('\n'); ra = []; return r; };
  const bam = (sel) => { const e = $(sel); if (!e) return 'KHONG ' + sel; e.click(); return 'ok'; };
  const nut = (t) => { const m = hop(); const b = m && $$('.modal-foot .btn', m).find((x) => x.textContent.trim() === t); if (!b) return 'KHONG nút ' + t; b.click(); return 'ok'; };
  const go = (sel, v) => { const g = hop() && $(sel, hop()); if (!g) return 'KHONG ' + sel; g.value = v; g.dispatchEvent(new Event('input', { bubbles: true })); return 'ok'; };
  const tick = (k) => { const c = $(`[data-list] [data-k="${k}"] [data-pick]`); if (!c) return 'KHONG ô chọn ' + k; c.click(); return 'ok'; };
  const loc = (f) => bam(`.gl-filter [data-f=${f}]`);
  const dem = () => Object.fromEntries($$('.gl-filter [data-f]').map((b) => [b.getAttribute('data-f'), chu(b.querySelector('.gl-count'))]));
  const hang = () => $$('[data-list] [data-k]').map((r) => r.getAttribute('data-k'));
  const toastCo = (t) => __toast.includes(t);
  const loiJs = (ma) => ok(ma, 'trang không có lỗi JS', !__loi.length, __loi);
  // MR 5: tiêu đề có thẻ HTML và handler; trang phải hiện nguyên chữ (esc), không dựng phần tử, không chạy handler
  const T5 = 'feat: export <b>CSV</b> & "XLSX" <img src=x onerror=\'window.__xss=1\'>';
  return {
    bam, nut, go, tick, loc,
    moi: () => { __toast.length = 0; return 'ok'; },
    san: () => !!$('[data-list] [data-k]'),
    // Lượt 1: đọc (FR-186), không phần tử approve (AC-717, Approve gỡ ở 2.4.2), D-06, ngăn kéo (FR-190)
    doc() {
      ok('AC-279', 'đầu trang GitLab, dòng phụ là nhóm của Project', chu($('.page-head h1')) === 'GitLab' && chu($('.page-head code[data-group]')) === 'g/pay', [chu($('.page-head h1')), chu($('.page-head code[data-group]'))]);
      const d = dem();
      ok('AC-279', 'bốn bộ lọc có số từ GitLab giả: Open 7, Mine 1, Merged 1, Closed 1', JSON.stringify(d) === JSON.stringify({ open: '7', mine: '1', merged: '1', closed: '1' }), d);
      ok('AC-279', 'sắp cập nhật gần nhất trước', JSON.stringify(hang()) === JSON.stringify(['order-svc !1', 'ledger !2', 'pay-web !3', 'order-svc !4', 'ledger !5', 'pay-web !6', 'order-svc !7']), hang());
      const ap = $$('[data-act=approve],[data-act=unapprove],[data-b=approve],[data-d=approve]');
      ok('AC-717', 'không còn phần tử approve nào (nút hàng, thanh chọn nhiều, ngăn kéo)', !ap.length, ap.map((e) => e.outerHTML.slice(0, 120)));
      ok('AC-717', 'không còn bộ lọc Needs my approval, badge Yours hay Cannot approve', !$('.gl-filter [data-f=me]') && !/Yours|Cannot approve|Needs my approval/.test(chu($('.gl-filter')) + ' ' + chu($('[data-list]'))), chu($('.gl-filter')));
      const acts = $$('[data-list] [data-k]').map((r) => [r.getAttribute('data-k'), chu($('.gl-acts', r))]).filter(([, t]) => t !== 'MergeClose');
      ok('AC-717', 'mỗi MR mở chỉ có Merge và Close', !acts.length, acts);
      const p7 = chu($('[data-k="order-svc !7"] .gl-pipe')), t7 = $('[data-k="order-svc !7"] [data-act=merge]');
      ok('AC-279', 'D-06: pipeline canceled hiện nhãn «failed» của prototype; Merge khoá «Pipeline failed»', p7 === 'failed' && t7.disabled && t7.parentNode.getAttribute('data-tip') === 'Pipeline failed', [p7, t7 && t7.parentNode.outerHTML.slice(0, 200)]);
      const nhan = [...new Set($$('[data-list] .gl-pipe').map(chu))].sort();
      ok('AC-279', 'D-06: mọi badge pipeline trong tập passed/failed/running/pending/none', nhan.every((x) => ['passed', 'failed', 'running', 'pending', 'none'].includes(x)), nhan);
      const t5 = $('[data-k="ledger !5"] .gl-title');
      ok('AC-279', 'tiêu đề có ký tự HTML hiện nguyên chữ, không dựng thẻ, không chạy handler', !!t5 && t5.textContent === T5 && t5.getAttribute('title') === T5 && !t5.querySelector('b,img') && !$('[data-list] img') && !window.__xss, t5 && t5.innerHTML);
      const e1 = $('[data-k="order-svc !1"] .gl-line1 .badge.warn');
      ok('AC-283', 'note MARK: cờ env trên hàng, tip nêu env thiếu', chu(e1) === 'env' && e1.getAttribute('data-tip') === 'Jig check: new env variables missing in UAT' && !!e1.querySelector('svg'), e1 && e1.outerHTML);
      const l1 = $('[data-k="order-svc !1"] a.gl-iid');
      ok('AC-279', 'M-G4: !iid là link mở MR trên GitLab', !!l1 && /\/g\/pay\/order-svc\/-\/merge_requests\/1$/.test(l1.href) && l1.target === '_blank', l1 && l1.href);
      loiJs('AC-279');
      return xong();
    },
    keo() {
      const d = $('.drawer');
      ok('AC-283', 'ngăn kéo: tiêu đề, dòng phụ', !!d && chu($('.drawer-head h2', d)) === 'order-svc !1' && /^feature\/OR-1-checkout → develop · opened by Cong Nguyen · updated /.test(chu($('.drawer-head .muted', d))), d && chu($('.drawer-head', d)));
      ok('AC-283', 'M-G5: chặng thật của pipeline (job theo stage)', JSON.stringify($$('.gl-stage', d).map((s) => [chu(s), s.className])) === JSON.stringify([['build', 'gl-stage ok'], ['test', 'gl-stage ok'], ['sonar', 'gl-stage ok']]), $$('.gl-stage', d).map((s) => [chu(s), s.className]));
      const cb = $$('.gl-sec', d)[1];
      ok('AC-283', 'callout Jig check từ note MARK (env thiếu: callout không info), nguyên văn prototype', !!cb && cb.classList.contains('callout') && !cb.classList.contains('info') && !!cb.querySelector('svg') && chu(cb) === 'Jig check · new env variablesThis merge request reads ORDER_RETRY_URL that develop does not. Missing in UAT — add it in Secrets before deploying.', cb && chu(cb));
      ok('AC-283', 'Description, Approved by, Changes đọc từ GitLab', chu($$('.gl-sec', d)[2]) === 'DescriptionStops double orders on retry.' && chu($$('.gl-sec', d)[3]) === 'Approved byThu Tran' && /^Changes 2 files\+8−1 ?src\/checkout\.ts\+3−1 ?test\/checkout\.spec\.ts\+5−0$/.test(chu($$('.gl-sec', d)[4])), $$('.gl-sec', d).map(chu));
      const a = $('[data-d=open]', d);
      ok('AC-283', 'M-G4: Open in GitLab trong ngăn kéo', !!a && /\/g\/pay\/order-svc\/-\/merge_requests\/1$/.test(a.href), a && a.href);
      const nd = $$('.drawer-head .btn', d).map(chu);
      ok('AC-717', 'ngăn kéo: Open in GitLab, Merge (mở: đủ 1 approval), Close; không có Approve', JSON.stringify(nd) === JSON.stringify(['Open in GitLab', 'Merge', 'Close', '']) && !$('[data-d=approve]', d) && !!$('[data-d=merge]', d) && !$('[data-d=merge]', d).disabled, nd);
      const xem1 = __url.filter((u) => u.includes('/git/mr/xem?') && /[?&]iid=1(&|$)/.test(u));
      ok('AC-695', 'ngăn kéo MR có pipeline: request /git/mr/xem mang pl=10 (id head pipeline của hàng), chặng vẫn hiện', xem1.length > 0 && xem1.every((u) => /[?&]pl=10(&|$)/.test(u)) && $$('.gl-stage', d).length === 3, xem1);
      loiJs('AC-283');
      return xong();
    },
    keo5() {
      const h = $('.drawer .gl-dtitle');
      ok('AC-283', 'ngăn kéo: tiêu đề có ký tự HTML hiện nguyên chữ; không note thì không có callout Jig check', !!h && h.textContent === T5 && !h.querySelector('b,img') && !window.__xss && !$('.drawer .callout'), h && h.innerHTML);
      return xong();
    },
    // Lượt 2: thanh chọn nhiều sau khi chọn ledger !2 và pay-web !3 (cả hai đủ approval, cùng Project)
    thanh() {
      const bar = $('[data-bulk]');
      ok('AC-281', 'thanh chọn nhiều: 2 selected · 2 ready to merge · 2 to close, Merge 2, Close 2', !!bar && !bar.hidden && chu(bar).replace(' ⌘↵', '') === '2selected·2 ready to merge · 2 to close Clear Merge 2 Close 2' && !$('[data-b=approve]', bar), bar && chu(bar));
      return xong();
    },
    // Lượt 2: Merge một, Merge nhiều (FR-188, D-04)
    hopMerge1() {
      const m = hop(), sw = m ? $$('.switch', m) : [];
      ok('AC-281', 'hộp Merge một MR: tiêu đề, công tắc theo MR (squash tắt, xoá nhánh bật), ô gõ develop, nút khoá', !!m && chu($('h2', m)) === 'Merge order-svc !1' && sw.length === 2 && !sw[0].checked && sw[1].checked
        && chu($('.field label', m)) === 'Type develop to confirm' && $$('.modal-foot .btn', m).pop().disabled, m && [chu(m), sw.map((s) => s.checked)]);
      return xong();
    },
    daMerge1() {
      ok('AC-281', 'merge một: hàng rời danh sách Open', !row('order-svc !1'), hang());
      ok('AC-281', 'merge một: toast «Merged order-svc !1 into develop · source branch deleted»', toastCo('Merged order-svc !1 into develop · source branch deleted'), __toast);
      ok('AC-281', 'merge một: Merged 2', dem().merged === '2', dem());
      loiJs('AC-281');
      return xong();
    },
    hopMerge2() {
      const m = hop(), sw = m ? $$('.switch', m) : [];
      ok('AC-281', 'hộp Merge nhiều: tiêu đề, danh sách đánh số theo thứ tự, câu dừng ở MR hỏng, gõ «develop, main»', !!m && chu($('h2', m)) === 'Merge 2 merge requests'
        && JSON.stringify($$('ol.gl-ul li', m).map(chu)) === JSON.stringify(['ledger !2 fix/LD-2-rounding → develop', 'pay-web !3 feature/PW-3-receipt → main'])
        && /Merged one at a time in this order\. Jig stops at the first one that fails\./.test(chu(m)) && chu($('.field label', m)) === 'Type develop, main to confirm', m && chu(m));
      ok('AC-281', 'D-04: không có Mixed; mặc định của prototype cho lô (Squash tắt, Delete source branch bật) dù hai MR khác squash', !!m && !$('.gl-mixed', m) && !/Mixed/.test(chu(m)) && sw.length === 2 && !sw[0].checked && sw[1].checked && !sw[0].indeterminate && !sw[1].indeterminate, m && [chu(m), sw.map((s) => [s.checked, s.indeterminate])]);
      return xong();
    },
    daMerge2() {
      ok('AC-281', 'merge nhiều: hai hàng rời danh sách', !row('ledger !2') && !row('pay-web !3'), hang());
      ok('AC-281', 'merge nhiều: mỗi MR một toast', toastCo('Merged ledger !2 into develop · source branch deleted') && toastCo('Merged pay-web !3 into main · source branch deleted'), __toast);
      ok('AC-281', 'merge nhiều: Merged 4, Open 4', dem().merged === '4' && dem().open === '4', dem());
      loiJs('AC-281');
      return xong();
    },
    // Lượt 3: Close (FR-189), đọc lại sau Refresh
    hopClose() {
      const m = hop();
      ok('AC-282', 'hộp Close danger nguyên văn', !!m && chu($('h2', m)) === 'Close order-svc !4?' && $$('.modal-body p', m).map(chu).join('|') === 'chore: drop old flag|The merge request is closed on GitLab, not merged. The branch chore/OR-4-flag stays. Anyone can reopen it on GitLab.'
        && !!$$('.modal-foot .btn', m).find((b) => chu(b) === 'Close merge request' && b.classList.contains('danger')), m && chu(m));
      return xong();
    },
    daClose() {
      ok('AC-282', 'close: hàng rời Open, toast «Closed order-svc !4», Closed 2', !row('order-svc !4') && toastCo('Closed order-svc !4') && dem().closed === '2', [hang(), __toast, dem()]);
      return xong();
    },
    locClosed() {
      ok('AC-282', 'lọc Closed có order-svc !4 (badge Closed)', JSON.stringify(hang()) === JSON.stringify(['order-svc !4', 'pay-web !9']) && chu($('[data-k="order-svc !4"] .badge.err')) === 'Closed', hang());
      return xong();
    },
    sauRefresh() {
      const d = dem();
      ok('AC-279', 'Refresh đọc lại GitLab: kết quả ghi còn (Open 3, Mine 1, Merged 4, Closed 2), toast Refresh', JSON.stringify(d) === JSON.stringify({ open: '3', mine: '1', merged: '4', closed: '2' }) && toastCo('Merge requests read from GitLab just now'), [d, __toast]);
      ok('AC-279', 'lọc Merged có ba MR vừa merge', ['order-svc !1', 'ledger !2', 'pay-web !3'].every((k) => !!row(k)), hang());
      loiJs('AC-282');
      return xong();
    },
    // Lượt 4: Tags (FR-191, D-19)
    tags() {
      const h = $('.gl-tagform .gl-h');
      ok('AC-284', 'Tags: Version, Repos 0 of 3, Select all rồi nút nhóm Boundary, Web (D-19)', !!h && chu($('.gl-tagform .field label')) === 'Version' && chu($('[data-n]', h)) === '0 of 3'
        && JSON.stringify($$('.btn', h).map(chu)) === JSON.stringify(['Select all', 'Boundary', 'Web']), h && chu(h));
      // D-35: thẻ trái rộng 320px; «x of y» một dòng, mọi nút nằm trong thẻ, nút nhóm ở dòng dưới Select all
      const f = $('.gl-tagform').getBoundingClientRect(), nn = $('[data-n]', h).getBoundingClientRect(), sa = $('[data-allr]', h).getBoundingClientRect();
      const lh = parseFloat(getComputedStyle($('[data-n]', h)).lineHeight) || 16, gb = $$('[data-grp]', h).map((b) => b.getBoundingClientRect());
      ok('AC-284', 'D-35 bố cục: «x of y» một dòng, nút nhóm trong thẻ, ở dòng dưới Select all', nn.height < lh * 1.6 && [sa, ...gb].every((r) => r.left >= f.left && r.right <= f.right) && gb.every((r) => r.top >= sa.bottom),
        { n: nn.height, lh, the: [f.left, f.right], sa: [sa.left, sa.right, sa.bottom], gb: gb.map((r) => [r.left, r.right, r.top]) });
      return xong();
    },
    nhom() {
      const c = $$('.gl-repos input[type=checkbox]').filter((b) => b.checked).map((b) => b.value);
      ok('AC-284', 'D-19: bấm Web chọn đúng repo của nhóm experiences', JSON.stringify(c) === JSON.stringify(['pay-web']) && chu($('.gl-tagform [data-n]')) === '1 of 3', c);
      return xong();
    },
    keHoach() {
      const o = $('[data-out]'), r = o && $$('.gl-tagrow', o).map(chu);
      ok('AC-284', 'kế hoạch: Tags to create 1, pay-web v1.2.3-rc-2 c3c3c3c3 không cảnh báo, Create 1 tags', !!o && /^Tags to create1/.test(chu($('.card-head', o))) && JSON.stringify(r) === JSON.stringify(['pay-webv1.2.3-rc-2c3c3c3c3—']) && chu($('[data-go]', o)) === 'Create 1 tags', o && chu(o));
      return xong();
    },
    hopTag() {
      const m = hop();
      ok('AC-284', 'hộp Create 1 tags on GitLab, gõ TAG, nút khoá tới khi gõ đúng', !!m && chu($('h2', m)) === 'Create 1 tags on GitLab' && chu($('.field label', m)) === 'Type TAG to confirm' && $$('.modal-foot .btn', m).pop().disabled, m && chu(m));
      return xong();
    },
    daTag() {
      ok('AC-284', 'Created ở hàng, toast «Created 1 tags», nút Create biến mất', chu($('[data-out] [data-r="pay-web"] .badge.ok')) === 'Created' && toastCo('Created 1 tags') && !$('[data-out] [data-go]'), [chu($('[data-out]')), __toast]);
      loiJs('AC-284');
      return xong();
    },
  };
})();
