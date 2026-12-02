const LEN = [];
let lenDang = null,
  lenId = 0,
  dangDoc = false;
const baoTep = () => {
  ghiKg();
  datClaude();
  if (!CHA) return;
  const t = chon ? ft(chon) : null;
  parent.postMessage(
    {
      ssh: 'tep',
      host: chon,
      duong: (t && t.duong) || '',
      ds: (t && t.ds) || [],
      mo: (t && t.mo) || {},
      tran: (t && t.tran) || 0,
      tabs: t ? t.tabs.map(b => b.duong) : [],
      doi: t ? t.tabs.filter(coDoi).map(b => b.duong) : [],
      cat: !!(t && t.cat),
      loi: (t && t.loi) || '',
      hien: (t && t.hien) || '',
      doc: dangDoc,
      len: LEN.map(it => ({ id: it.id, ten: it.f.name, den: it.thu_muc, tt: it.tt, pt: it.pt, loi: it.loi || '' })),
    },
    CHA,
  );
};
const boLen = it => {
  LEN.splice(LEN.indexOf(it), 1);
  baoTep();
  chayLen();
};
const xongLen = (it, r) => {
  lenDang = null;
  if (r.ton_tai) it.tt = 'hoi';
  else if (r.loi) {
    it.tt = 'loi';
    it.loi = r.loi;
  } else {
    it.tt = 'xong';
    setTimeout(() => {
      if (LEN.includes(it)) boLen(it);
    }, 2500);
    if (FT[it.host]) lamMoi(it.host, it.thu_muc);
  }
  baoTep();
  chayLen();
};
const chayLen = () => {
  if (lenDang) return;
  const it = LEN.find(x => x.tt === 'cho');
  if (!it) return;
  const t = FT[it.host];
  if (!it.de && t && (dsCua(t, it.thu_muc) || []).some(x => x.ten === it.f.name)) {
    it.tt = 'hoi';
    baoTep();
    return chayLen();
  }
  it.tt = 'dang';
  it.pt = 0;
  baoTep();
  const x = (lenDang = new XMLHttpRequest());
  x.open('POST', '/ssh/len');
  x.setRequestHeader('Content-Type', 'application/json');
  x.setRequestHeader('X-Fa-Host', it.host);
  x.setRequestHeader('X-Fa-Duong', encodeURIComponent(noi(it.thu_muc, it.f.name)));
  x.setRequestHeader('X-Fa-De', it.de ? '1' : '0');
  x.upload.onprogress = e => {
    if (e.lengthComputable) {
      const n = Math.floor((e.loaded * 100) / e.total);
      if (n !== it.pt) {
        it.pt = n;
        baoTep();
      }
    }
  };
  x.onload = () => {
    let r;
    try {
      r = JSON.parse(x.responseText);
    } catch (e) {
      r = { loi: 'Jig returned an error.' };
    }
    xongLen(it, r);
  };
  x.onerror = () => xongLen(it, { loi: 'Could not send the file.' });
  x.onabort = () => xongLen(it, { loi: 'Cancelled.' });
  x.send(it.f);
};
const themLen = (fs, d) => {
  const t = ft(chon),
    o = typeof d === 'string' && d[0] === '/' ? d : t.duong;
  if (!o) return;
  [...fs]
    .filter(f => f instanceof File)
    .forEach(f => LEN.push({ id: ++lenId, f, host: chon, thu_muc: o, tt: 'cho', pt: 0 }));
  moCay(chon, o);
  baoTep();
  chayLen();
};
