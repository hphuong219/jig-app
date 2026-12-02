// ── Dải kết nối (FR-66): trạng thái lấy từ ttPhien như thanh Phiên nên hai chỗ không lệch nhau. DAI nhớ theo Host: đã thấy đứt (mat) thì lần đầu về xong là Reconnected trong DAI_MS.
const DAI = {},
  DAI_MS = 3000;
let daiHen = null,
  kyDai = '';
const IC_DAI = {
  vua: '<path d="M12 4 2 20h20zM12 10v4m0 3v.5"/>',
  nang: '<circle cx="12" cy="12" r="9"/><path d="M12 7v6m0 3v.5"/>',
  ok: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
};
const theoDai = (ds, luc) => {
  Object.entries(ds).forEach(([h, k]) => {
    const tt = ttPhien(k).tt,
      d = DAI[h] || (DAI[h] = { mat: false, ve: 0 });
    if (tt === 'lai' || tt === 'dut') {
      d.mat = true;
      d.ve = 0;
    } else if (tt === 'xong' && d.mat) {
      d.mat = false;
      d.ve = luc + DAI_MS;
    }
  });
  Object.keys(DAI)
    .filter(h => !ds[h])
    .forEach(h => delete DAI[h]);
};
// Nội dung dải cho một Phiên, null là không có dải. Câu giữ chạy theo giu_tren_host: true giữ chạy, false đã dừng, chưa biết thì bỏ câu.
const noiDai = (h, k, luc) => {
  const t = ttPhien(k),
    d = DAI[h],
    g = t.giu ? !t.giuNang : null,
    toi = k.toi_da_noi || 8,
    n = (k.tabs && k.tabs.length) || 1;
  const giu =
    g === true ? 'Programs keep running on the Host.' : g === false ? 'Programs in the terminals have stopped.' : '';
  if (t.tt === 'lai')
    return {
      kieu: 'vua',
      dam: 'Connection lost.',
      chu: ` Reconnecting (${Math.max(1, k.lan_noi || 0)} of ${toi})… `,
      phu: giu,
      nut: { chu: 'Reconnect now', lop: 'j-nut--phu' },
    };
  if (t.tt === 'dut')
    return {
      kieu: 'nang',
      dam: `Could not reconnect after ${toi} tries.`,
      chu: ' ',
      phu: [giu, 'Check the network, then reconnect.'].filter(Boolean).join(' '),
      nut: { chu: 'Reconnect', lop: 'j-nut--chinh' },
      gap: true,
    };
  if (d && d.ve > luc)
    return {
      kieu: 'ok',
      dam: 'Reconnected.',
      chu: ' ',
      phu:
        g === true
          ? n === 1
            ? 'The terminal is where you left it.'
            : n === 2
              ? 'Both terminals are where you left them.'
              : `All ${n} terminals are where you left them.`
          : '',
    };
  return null;
};
// Reconnect ở dải giữ chỗ đang xem (Tab tệp vẫn là Tab tệp), khác nút Reconnect trên thanh đưa con trỏ về terminal.
const noiDaiLam = async (h, n) => {
  n.disabled = true;
  const r = await gui('/ssh/noi-lai', { host: h, cay: ft(h).duong || '' }).catch(() => ({
    loi: 'Could not reach Jig.',
  }));
  if (r.loi) bao(r.loi, true);
  kyDai = '';
  await nap();
  vaoNoi();
};
const veDai = () => {
  const o = $('#dai'),
    h = chon,
    k = PHIEN[h],
    luc = Date.now(),
    d = k ? noiDai(h, k, luc) : null,
    ky = JSON.stringify([h, d]);
  clearTimeout(daiHen);
  if (d && d.kieu === 'ok') daiHen = setTimeout(veDai, DAI[h].ve - luc + 20);
  if (ky === kyDai) return;
  kyDai = ky;
  o.textContent = '';
  o.setAttribute('aria-live', d && d.gap ? 'assertive' : 'polite');
  if (!d) return;
  const the = el('div', null, 'dai-the' + (d.kieu === 'vua' ? '' : ' ' + d.kieu));
  the.dataset.tt = d.kieu;
  the.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${IC_DAI[d.kieu]}</svg>`;
  const c = el('div', null, 'dai-chu');
  c.append(el('b', d.dam), d.chu);
  if (d.phu) c.append(el('span', d.phu));
  the.append(c);
  if (d.nut) {
    const b = el('button', d.nut.chu, 'j-nut ' + d.nut.lop);
    b.type = 'button';
    b.onclick = () => noiDaiLam(h, b);
    the.append(b);
  }
  o.append(the);
};
