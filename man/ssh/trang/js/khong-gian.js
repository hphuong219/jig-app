// Không gian lần trước: tệp của Host vừa mở lại chỉ mở khi người dùng tới Host đó, để không đọc cùng lúc ở mọi Host.
let MO_TEP = {},
  kgHen = null,
  kgDaHoi = false;
const khoiTep = async h => {
  const ds = MO_TEP[h];
  if (!ds || h !== chon) return;
  delete MO_TEP[h];
  for (const d of ds) {
    if (h !== chon) return;
    await moDuong(d);
  }
};
const ghiKg = () => {
  const h = chon;
  if (!h || !PHIEN[h] || MO_TEP[h]) return;
  clearTimeout(kgHen);
  kgHen = setTimeout(() => {
    const t = FT[h];
    if (t && PHIEN[h])
      gui('/ssh/khong-gian', { host: h, tep: t.tabs.map(b => b.duong), cay: t.duong || '' }).catch(() => {});
  }, 1500);
};
const veKg = async () => {
  if (kgDaHoi) return;
  kgDaHoi = true;
  await nap().catch(() => {});
  let k;
  try {
    k = await lay('/ssh/khong-gian');
  } catch (e) {
    return;
  }
  const ds = k.host || [],
    o = $('#kg');
  if (!ds.length || Object.keys(PHIEN).length) return;
  const dem = (n, mot, nhieu) => (n ? n + ' ' + (n === 1 ? mot : nhieu) : '');
  o.replaceChildren(
    el('h3', 'Reopen your last workspace?'),
    ...ds.map(x => {
      const l = el('label'),
        c = el('input');
      c.type = 'checkbox';
      c.checked = true;
      c.value = x.host;
      l.append(
        c,
        el('b', x.host),
        el(
          'span',
          [dem(x.so_tab, 'terminal', 'terminals'), dem(x.so_tep, 'file', 'files'), dem(x.so_cong, 'port', 'ports')]
            .filter(Boolean)
            .join(', ') + (x.con ? ', still running' : ''),
          'goi',
        ),
      );
      return l;
    }),
  );
  const ok = el('button', 'Reopen', 'j-nut j-nut--chinh'),
    bo = el('button', 'Not now', 'j-nut j-nut--phu'),
    hang = el('div', null, 'kg-nut');
  ok.type = bo.type = 'button';
  ok.id = 'kg-mo';
  bo.id = 'kg-bo';
  hang.append(ok, bo);
  o.append(
    hang,
    el('p', 'Terminals open in the folders you left them in. Files and forwarded ports open again too.', 'goi'),
  );
  o.hidden = false;
  ok.onclick = async () => {
    const hosts = [...o.querySelectorAll('input:checked')].map(c => c.value);
    if (!hosts.length) return;
    ok.disabled = true;
    const r = await gui('/ssh/khoi-phuc', { hosts }).catch(() => ({ loi_host: { Jig: 'cannot be reached.' } }));
    o.hidden = true;
    Object.entries(r.mo || {}).forEach(([h, v]) => {
      if (v.tep.length) MO_TEP[h] = v.tep;
      if (v.cay) ft(h).duong = v.cay;
    });
    const loi = Object.entries(r.loi_host || {}).map(([h, s]) => h + ': ' + s);
    await nap();
    if (loi.length) bao('Could not reopen ' + loi.join(' '), true);
    const dau = Object.keys(r.mo || {})[0];
    if (dau) mo(dau);
  };
  bo.onclick = async () => {
    o.hidden = true;
    await gui('/ssh/khong-gian/bo', {}).catch(() => {});
  };
};
