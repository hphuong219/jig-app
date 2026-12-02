// Màn API: bộ request Postman theo workspace, chọn env, gửi giả, xem JSON tô màu. Request ghi cần mã xác nhận; PROD/PREPROD gõ tên env.
(() => {
  const { esc, icon, brand } = JIG;
  const gql = (op, body) => `query ${op} {\n  ${body}\n}`;
  // Bộ request: CFM lấy tên thật từ bo-mau/cfm.postman_collection.json; EduAI là REST của BFF
  const COLL = {
    cfm: { name: 'CFM', base: e => `https://${e.toLowerCase()}-api.classforme.vn`, folders: [
      { n: 'Portal / Session', r: [
        { id: 'signin', n: 'Sign in', m: 'POST', u: '/bff-portal/auth/dang-nhap', body: '{\n  "email": "{{adminEmail}}",\n  "password": "{{adminPassword}}"\n}', res: () => ({ accessToken: 'eyJhbGciOiJSUzI1NiJ9.••••', expiresIn: 3600, user: { id: 'adm_01H8Z', role: 'PLATFORM_ADMIN' } }) },
        { id: 'whoami', n: 'Who am I', m: 'POST', u: '/bff-portal/graphql', gql: true, body: gql('WhoAmI', 'me { id email roles lastSignInAt }'), res: () => ({ data: { me: { id: 'adm_01H8Z', email: 'ops@classforme.vn', roles: ['PLATFORM_ADMIN'], lastSignInAt: new Date().toISOString() } } }) }] },
      { n: 'Portal / Stores', r: [
        { id: 'queue', n: 'Store approval queue', m: 'POST', u: '/bff-portal/graphql', gql: true, body: gql('StoreQueue', 'storeApprovalQueue(first: 3) { totalCount nodes { id name status submittedAt } }'), res: () => ({ data: { storeApprovalQueue: { totalCount: 14, nodes: [{ id: 'st_7781', name: 'Lớp Vẽ Bé Na', status: 'PENDING', submittedAt: '2026-11-29T08:12:00Z' }, { id: 'st_7790', name: 'IELTS Thầy Minh', status: 'PENDING', submittedAt: '2026-11-29T10:40:00Z' }, { id: 'st_7802', name: 'Piano Home', status: 'NEEDS_INFO', submittedAt: '2026-11-30T01:05:00Z' }] } } }) },
        { id: 'approve', n: 'Approve store', m: 'POST', u: '/bff-portal/graphql', gql: true, write: true, body: 'mutation ApproveStore {\n  approveStore(id: "st_7781") { id status }\n}', res: () => ({ data: { approveStore: { id: 'st_7781', status: 'APPROVED' } } }) },
        { id: 'detail', n: 'Store detail', m: 'POST', u: '/bff-portal/graphql', gql: true, body: gql('Store', 'store(id: "st_7781") { id name owner { name } ratings { average count } }'), res: () => ({ data: { store: { id: 'st_7781', name: 'Lớp Vẽ Bé Na', owner: { name: 'Nguyễn Na' }, ratings: { average: 4.8, count: 126 } } } }) }] },
      { n: 'Portal / Orders', r: [
        { id: 'counters', n: 'Order counters', m: 'POST', u: '/bff-portal/graphql', gql: true, body: gql('Counters', 'orderCounters { pending paid refunded }'), res: e => e === 'UAT' ? null : ({ data: { orderCounters: { pending: 37, paid: 1204, refunded: 9 } } }) },
        { id: 'orders', n: 'Orders', m: 'POST', u: '/bff-portal/graphql', gql: true, body: gql('Orders', 'orders(first: 2) { nodes { id total currency status } }'), res: () => ({ data: { orders: { nodes: [{ id: 'od_99120', total: 1200000, currency: 'VND', status: 'PAID' }, { id: 'od_99121', total: 450000, currency: 'VND', status: 'PENDING' }] } } }) }] },
      { n: 'Marketplace', r: [
        { id: 'stores', n: 'Published stores', m: 'POST', u: '/bff-marketplace/graphql', gql: true, body: gql('Stores', 'publishedStores(first: 2) { nodes { slug name } }'), res: () => ({ data: { publishedStores: { nodes: [{ slug: 'ielts-thay-minh', name: 'IELTS Thầy Minh' }, { slug: 'piano-home', name: 'Piano Home' }] } } }) }] },
    ] },
    eduai: { name: 'EduAI workshop', base: e => `https://${e.toLowerCase()}.eduai.corp.example`, folders: [
      { n: 'bff-workshop', r: [
        { id: 'health', n: 'Health', m: 'GET', u: '/bff-workshop/health', res: () => ({ status: 'ok', version: MOCK.tag(4, JIG.env), uptimeSec: 86213, deps: { postgres: 'ok', redis: 'ok', 'classroom-session': 'ok' } }) },
        { id: 'sessions', n: 'Active sessions', m: 'GET', u: '/bff-workshop/v1/sessions/active?limit=2', res: e => e === 'UAT' ? null : ({ items: [{ id: 'ss_51', title: 'Prompting 101', learners: 28, startedAt: '2026-11-30T02:00:00Z' }, { id: 'ss_52', title: 'Agents in practice', learners: 19, startedAt: '2026-11-30T03:30:00Z' }], next: null }) },
        { id: 'create', n: 'Create session', m: 'POST', u: '/bff-workshop/v1/sessions', write: true, body: '{\n  "title": "Smoke test {{$timestamp}}",\n  "lessonId": "ls_204"\n}', res: () => ({ id: 'ss_' + Math.floor(Math.random() * 900 + 100), status: 'DRAFT', createdBy: MOCK.me.handle }) }] },
      { n: 'lesson-authoring', r: [
        { id: 'drafts', n: 'Drafts of a lesson', m: 'GET', u: '/lesson-authoring/v1/lessons/ls_204/drafts', res: () => ({ lessonId: 'ls_204', drafts: [{ rev: 12, savedAt: '2026-11-30T03:59:40Z', autosave: true, words: 1840 }] }) },
        { id: 'publish', n: 'Publish lesson', m: 'PUT', u: '/lesson-authoring/v1/lessons/ls_204/publish', write: true, body: '{\n  "rev": 12\n}', res: () => ({ lessonId: 'ls_204', status: 'PUBLISHED', rev: 12 }) }] },
      { n: 'identity-workspace', r: [
        { id: 'me', n: 'Me', m: 'GET', u: '/identity/v1/me', res: () => ({ id: 'u_' + MOCK.me.handle, name: MOCK.me.name, workspaces: ['eduai'], roles: ['INSTRUCTOR', 'ADMIN'] }) },
        { id: 'del', n: 'Remove member', m: 'DELETE', u: '/identity/v1/workspaces/eduai/members/u_test', write: true, res: () => ({ removed: true }) }] },
    ] },
  };

  let el, ws, C, sel, tab = 'body', rtab = 'pretty', last = null, openF = null;
  const allReq = () => C.folders.flatMap(f => f.r);

  function render(host, ctx) {
    el = host; ws = ctx.ws; C = COLL[ws.id];
    if (!ws.envs.includes(JIG.env)) JIG.setEnv(ws.envs[0]);
    sel = allReq().find(r => r.id === JIG.store.get('api-' + ws.id)) || C.folders[0].r[0];
    openF = openF && openF.ws === ws.id ? openF : { ws: ws.id, set: new Set(C.folders.map(f => f.n)) };
    last = null;
    const side = (JIG.store.get('look', {}).sideSide || 'left');
    host.innerHTML = JIG.pageHead({ brandName: 'postman', title: 'API', sub: `Send requests from the ${esc(C.name)} Postman collection with the env's own variables.`, actions: `<button class="btn" data-import>${icon('download')}Import collection</button>` })
      + `<div class="toolbar" data-envbar></div><div class="ap-grid ${side === 'right' ? 'flip' : ''}"><aside class="card ap-coll"><div class="ap-coll-h">${brand('postman', 18)}<b>${esc(C.name)}</b><span class="faint">${allReq().length}</span></div><div class="ap-search"><input class="input" placeholder="Filter requests" data-q></div><div class="ap-tree" data-tree></div></aside><section class="ap-main"><div class="card ap-req" data-req></div><div class="card ap-res" data-res></div></section></div>`;
    host.querySelector('[data-envbar]').append(JIG.envTabs({ envs: ws.envs, onChange: () => { last = null; drawReq(); drawRes(); } }));
    host.querySelector('[data-q]').oninput = drawTree;
    host.querySelector('[data-import]').onclick = () => JIG.modal({ title: `${brand('postman', 20)} Import collection`, body: `<p>Pick a <code>.postman_collection.json</code> and its <code>.env.json</code>. Jig keeps secrets of the env in the Keychain, not in the file.</p>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Choose files…', kind: 'primary', value: 1 }] }).then(v => v && JIG.toast('Prototype: import is not simulated', 'info'));
    drawTree(); drawReq(); drawRes();
  }

  const mCls = m => 'ap-m-' + m.toLowerCase();

  function drawTree() {
    const q = (el.querySelector('[data-q]').value || '').toLowerCase(), box = el.querySelector('[data-tree]');
    box.innerHTML = C.folders.map(f => {
      const rs = f.r.filter(r => !q || r.n.toLowerCase().includes(q) || r.u.toLowerCase().includes(q)); if (!rs.length) return '';
      const o = q || openF.set.has(f.n);
      return `<div class="ap-folder"><button class="ap-f ${o ? 'open' : ''}" data-f="${esc(f.n)}"><span class="ap-car">${icon('right')}</span>${icon('folder')}<span>${esc(f.n)}</span></button><button class="ap-run" data-run="${esc(f.n)}" data-tip="Run folder" aria-label="Run folder ${esc(f.n)}">${icon('play')}</button><div class="ap-kids ${o ? 'open' : ''}"><div>${rs.map(r => `<button class="ap-r ${r === sel ? 'on' : ''}" data-r="${r.id}"><span class="ap-m ${mCls(r.m)}">${r.gql ? 'GQL' : r.m}</span><span class="ap-rn">${esc(r.n)}</span>${r.write ? '<span class="ap-w" data-tip="Writes data">W</span>' : ''}<span class="ap-st" data-st="${r.id}"></span></button>`).join('')}</div></div></div>`;
    }).join('') || `<div class="empty">${icon('search')}<span>No request matches</span></div>`;
    box.querySelectorAll('[data-f]').forEach(b => b.onclick = e => { const n = b.dataset.f; openF.set.has(n) ? openF.set.delete(n) : openF.set.add(n); b.classList.toggle('open'); b.parentElement.querySelector('.ap-kids').classList.toggle('open'); });
    box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { sel = allReq().find(r => r.id === b.dataset.r); JIG.store.set('api-' + ws.id, sel.id); last = null; box.querySelectorAll('.ap-r').forEach(x => x.classList.toggle('on', x === b)); drawReq(); drawRes(); });
    box.querySelectorAll('[data-run]').forEach(b => b.onclick = e => { e.stopPropagation(); runFolder(C.folders.find(f => f.n === b.dataset.run)); });
  }

  const vars = () => ({ baseUrl: C.base(JIG.env), adminEmail: 'ops@' + (ws.id === 'cfm' ? 'classforme.vn' : 'corp.example'), adminPassword: '••••••••', token: 'eyJh••••' });
  const hlVars = s => esc(s).replace(/\{\{(\$?[\w]+)\}\}/g, (m, k) => `<span class="ap-var ${k in vars() || k.startsWith('$') ? '' : 'miss'}" data-tip="${k in vars() ? esc(vars()[k]) : k.startsWith('$') ? 'Dynamic' : 'Not set in ' + JIG.env}">{{${k}}}</span>`);

  function drawReq() {
    const r = sel, box = el.querySelector('[data-req]');
    const heads = [['Content-Type', 'application/json'], ['Authorization', 'Bearer {{token}}'], ['X-Jig-Env', JIG.env]];
    box.innerHTML = `<div class="ap-urlbar"><span class="ap-m big ${mCls(r.m)}">${r.m}</span><div class="ap-url mono"><span>{{baseUrl}}${esc(r.u)}</span></div><button class="btn primary ap-send" data-send>${icon('play')}Send<kbd>⌘↵</kbd></button></div>
      <div class="ap-resolved mono faint">${icon('right')}${esc(vars().baseUrl + r.u)}${r.write ? `<span class="badge warn">${icon('lock')}Writes data · asks for your code</span>` : ''}</div>
      <div class="ap-rtabs"></div><div class="ap-rbody" data-rbody></div>`;
    box.querySelector('.ap-url span').innerHTML = hlVars('{{baseUrl}}' + r.u);
    const t = JIG.tabs([{ id: 'body', label: r.gql ? 'Query' : 'Body' }, { id: 'headers', label: `Headers <span class="faint">${heads.length}</span>` }, { id: 'vars', label: `Variables <span class="faint">${JIG.env}</span>` }], { active: tab, onChange: id => { tab = id; body(); } });
    t.el.querySelectorAll('button').forEach((b, i) => b.innerHTML = [r.gql ? 'Query' : 'Body', `Headers <span class="faint">${heads.length}</span>`, `Variables <span class="faint">${JIG.env}</span>`][i]);
    box.querySelector('.ap-rtabs').append(t.el);
    const body = () => {
      const b = box.querySelector('[data-rbody]');
      if (tab === 'body') b.innerHTML = r.body ? `<pre class="ap-code" contenteditable="true" spellcheck="false">${r.gql ? hlGql(r.body) : hlVars(r.body)}</pre>` : `<div class="ap-none faint">${r.m} request has no body.</div>`;
      if (tab === 'headers') b.innerHTML = `<div class="ap-kv">${heads.map(([k, v]) => `<span class="mono">${k}</span><span class="mono">${hlVars(v)}</span>`).join('')}</div>`;
      if (tab === 'vars') b.innerHTML = `<div class="ap-kv">${Object.entries(vars()).map(([k, v]) => `<span class="mono ap-var">{{${k}}}</span><span class="mono">${esc(v)}</span>`).join('')}</div><p class="faint ap-note">${icon('lock')}Secrets come from AWS for ${JIG.env}, never from the collection file.</p>`;
    };
    body();
    box.querySelector('[data-send]').onclick = () => send(r);
    box.onkeydown = e => { if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); send(r); } };
  }
  const hlGql = s => esc(s).replace(/\b(query|mutation)\b/g, '<span class="j-k">$1</span>').replace(/(\w+)(\()/g, '<span class="j-f">$1</span>$2').replace(/(&quot;[^&]*&quot;)/g, '<span class="j-s">$1</span>').replace(/\b(\d+)\b/g, '<span class="j-n">$1</span>');

  // Tô màu JSON: khoá, chuỗi, số, bool/null
  const hlJson = o => esc(JSON.stringify(o, null, 2)).replace(/(&quot;(?:[^&]|&(?!quot;))*&quot;)(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?)/g, (m, s, colon, kw, num) => s ? `<span class="${colon ? 'j-key' : 'j-s'}">${s}</span>${colon || ''}` : kw ? `<span class="j-k">${kw}</span>` : `<span class="j-n">${num}</span>`);

  async function guard(r) {
    if (!r.write) return true;
    if (['PROD', 'PREPROD'].includes(JIG.env)) return JIG.confirm({ title: `Send a write request to ${JIG.env}?`, danger: true, body: `<p><b>${esc(r.n)}</b> changes data on <b>${JIG.env}</b>. Type the env name to send.</p>`, confirm: 'Send', typeToConfirm: JIG.env });
    const v = await JIG.modal({ title: 'Confirmation code', body: `<p><b>${esc(r.n)}</b> writes data on ${JIG.env}. Type your confirmation code.</p><div class="field" style="margin-top:12px"><input class="input" type="password" data-code autocomplete="off" placeholder="Your code"></div>`, actions: [{ label: 'Cancel', kind: 'ghost', value: null }, { label: 'Send', kind: 'primary', value: 1 }], onMount(m) { const i = m.querySelector('[data-code]'), b = m.querySelector('.modal-foot .btn:last-child'); b.disabled = true; i.oninput = () => b.disabled = i.value.length < 4; setTimeout(() => i.focus(), 40); i.onkeydown = e => e.key === 'Enter' && !b.disabled && b.click(); } });
    return !!v;
  }

  async function send(r, quiet) {
    if (!quiet && !await guard(r)) return null;
    const btn = el.querySelector('[data-send]'); if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span>Sending…'; }
    const st = el.querySelector(`[data-st="${r.id}"]`); if (st) st.innerHTML = '<span class="spin"></span>';
    if (!quiet) drawRes(true);
    const ms = 120 + Math.floor(Math.random() * 380); await JIG.sleep(ms + 250);
    const data = r.res(JIG.env);
    const res = data ? { code: r.m === 'POST' && !r.gql && r.write ? 201 : 200, ms, data } : { code: 401, ms, data: { errors: [{ message: 'Token expired', extensions: { code: 'UNAUTHENTICATED' } }] } };
    if (st) st.innerHTML = `<span class="dot ${res.code < 300 ? 'ok' : 'err'}"></span>`;
    if (btn) { btn.disabled = false; btn.innerHTML = `${icon('play')}Send<kbd>⌘↵</kbd>`; }
    if (!quiet || r === sel) { last = { ...res, r }; drawRes(); }
    return res;
  }

  function drawRes(loading) {
    const box = el.querySelector('[data-res]');
    if (loading) { box.innerHTML = `<div class="ap-res-h"><b>Response</b><span class="ap-prog"></span></div><div class="ap-res-body"><div class="skel" style="width:30%"></div><div class="skel" style="width:55%;margin-top:10px"></div><div class="skel" style="width:42%;margin-top:10px"></div></div>`; return; }
    if (!last) { box.innerHTML = `<div class="ap-res-h"><b>Response</b></div><div class="empty ap-empty">${brand('postman', 36)}<b>Send the request to see the response</b><span><kbd>⌘</kbd> <kbd>↵</kbd> sends from anywhere in the request</span></div>`; return; }
    const ok = last.code < 300, json = JSON.stringify(last.data, null, 2), size = new Blob([json]).size;
    box.innerHTML = `<div class="ap-res-h"><b>Response</b><span class="badge ${ok ? 'ok' : 'err'} ap-code-b">${last.code} ${ok ? (last.code === 201 ? 'Created' : 'OK') : 'Unauthorized'}</span><span class="faint">${last.ms} ms</span><span class="faint">${size < 1024 ? size + ' B' : (size / 1024).toFixed(1) + ' KB'}</span><span class="grow"></span><div class="seg ap-rseg"><button data-v="pretty" class="${rtab === 'pretty' ? 'on' : ''}">Pretty</button><button data-v="raw" class="${rtab === 'raw' ? 'on' : ''}">Raw</button><button data-v="headers" class="${rtab === 'headers' ? 'on' : ''}">Headers</button></div><button class="btn sm ghost icon" data-copy data-tip="Copy response" aria-label="Copy response">${icon('copy')}</button><button class="btn sm ghost" data-curl>${icon('terminal')}cURL</button></div>
      ${ok ? '' : `<div class="callout err ap-err">${icon('alert')}<span>The ${JIG.env} session token expired. Run <b>Sign in</b> first, then send again.</span><button class="btn sm" data-fix>Run Sign in</button></div>`}
      <div class="ap-res-body"><pre class="ap-json">${rtab === 'pretty' ? hlJson(last.data) : rtab === 'raw' ? esc(JSON.stringify(last.data)) : `<span class="j-key">content-type</span>: application/json; charset=utf-8\n<span class="j-key">x-request-id</span>: ${Math.random().toString(16).slice(2, 14)}\n<span class="j-key">x-envoy-upstream-service-time</span>: ${last.ms - 20}\n<span class="j-key">date</span>: ${new Date().toUTCString()}`}</pre></div>`;
    box.querySelectorAll('[data-v]').forEach(b => b.onclick = () => { rtab = b.dataset.v; drawRes(); });
    box.querySelector('[data-copy]').onclick = () => { navigator.clipboard?.writeText(json).catch(() => { }); JIG.toast('Response copied'); };
    box.querySelector('[data-curl]').onclick = () => JIG.copy(`curl -X ${last.r.m} '${vars().baseUrl + last.r.u}' -H 'Authorization: Bearer …'`, 'cURL copied');
    box.querySelector('[data-fix]')?.addEventListener('click', async () => {
      const si = allReq().find(r => r.id === 'signin' || r.id === 'me'); await send(si, true); last = null; JIG.toast('Signed in. Sending again…', 'info'); await JIG.sleep(200);
      // Sau khi đăng nhập lại, request lỗi thành công
      const orig = sel.res; sel.res = () => orig('SIT'); await send(sel, true); sel.res = orig;
    });
  }

  async function runFolder(f) {
    const reads = f.r.filter(r => !r.write), skipped = f.r.length - reads.length;
    JIG.toast(`Running ${reads.length} request${reads.length > 1 ? 's' : ''} in ${esc(f.n)}${skipped ? ` · ${skipped} write request skipped` : ''}`, 'info');
    let fail = 0;
    for (const r of reads) { const res = await send(r, true); if (res.code >= 300) { fail++; break; } }
    JIG.toast(fail ? `${esc(f.n)}: stopped at the first error` : `${esc(f.n)}: all ${reads.length} passed`, fail ? 'err' : 'ok');
  }

  JIG.screen('api', { render });
})();
