// ── Đẩy trạng thái (FR-75, ADR-4): EventSource('/ssh/su-kien'), mỗi sự kiện là ảnh đủ như /ssh/trang-thai, id là phiên bản.
// Một luồng cho trang này. Lỗi thì đóng và nối lại sau SK_CHO_MS × số lần lỗi; trong lúc đó nhịp hỏi về NHIP_MS như cũ.
// Lỗi SK_LOI_TOI lần liên tiếp (không sự kiện nào tới giữa các lần) thì thôi SSE, chỉ còn hỏi định kỳ. Không báo gì: trạng thái
// vẫn tới bằng hỏi, nên không có gì sai để báo.
const SK_LOI_TOI = 3,
  SK_CHO_MS = 1000;
let SK = null,
  skSong = false,
  skLoi = 0;
const suKien = e => {
  let k;
  try {
    k = JSON.parse(e.data);
  } catch {
    return;
  }
  if (!k || typeof k !== 'object' || !k.phien) return;
  if (k.phien_ban == null) k.phien_ban = +e.lastEventId || 0;
  apDung(k);
};
const noiSuKien = () => {
  if (typeof EventSource !== 'function' || skLoi >= SK_LOI_TOI || SK) return;
  const es = new EventSource('/ssh/su-kien');
  SK = es;
  const nhan = e => {
    if (SK !== es) return;
    skLoi = 0;
    if (!skSong) {
      skSong = true;
      clearTimeout(nhip);
      nhip = setTimeout(nap, NHIP_SK_MS);
    }
    suKien(e);
  };
  es.addEventListener('trang-thai', nhan);
  es.onmessage = nhan;
  es.onerror = () => {
    if (SK !== es) return;
    es.close();
    SK = null;
    skSong = false;
    skLoi++;
    clearTimeout(nhip);
    nhip = setTimeout(nap, NHIP_MS);
    if (skLoi < SK_LOI_TOI) setTimeout(noiSuKien, SK_CHO_MS * skLoi);
  };
};
