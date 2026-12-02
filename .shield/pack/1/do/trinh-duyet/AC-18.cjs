// AC-18: đứt ssh thật giữa lúc chép đè tệp gần 1 MB. Trên Linux còn gửi thêm HUP và TERM. Tệp phải nguyên bản cũ hoặc nguyên bản mới, tệp tạm được dọn.
const { chay, ngu, xa, xaVao, nha, post, NS, catKhiGhi } = require('./_lib.cjs');
const DIR = `${NS}.AC-18`;
const CU = 'dong cu\n'.repeat(120000);
chay('AC-18', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('srv', `rm -rf ${DIR}`); xa('lnx', `rm -rf ${DIR}`); });
  for (const [h, lan] of [['srv', 3], ['lnx', 3]]) for (let i = 0; i < lan; i++) {
    const tep = `${nha(h)}/${DIR}/a.conf`;
    xa(h, `rm -rf ${DIR}; mkdir ${DIR}; chmod 700 ${DIR}`); xaVao(h, `cat > ${DIR}/a.conf; chmod 640 ${DIR}/a.conf`, CU);
    const tam0 = xa(h, 'ls ${TMPDIR:-/tmp} | wc -l', 20000).trim();
    const c0 = xa(h, `cksum < ${DIR}/a.conf`, 20000).trim();
    const x = await mo(); await x.moHost(h); await x.moTep(tep); await x.vaoTep(); await x.p.keyboard.type(`#moi${i}`); await ngu(250);
    const co = xa(h, `wc -c < ${DIR}/a.conf`, 20000).trim();
    const q = await catKhiGhi(h, tep); await x.luu(2500); q.kill(); await ngu(1200);
    const n = +xa(h, `wc -c < ${DIR}/a.conf`, 20000).trim(), mode = xa(h, `ls -l ${DIR}/a.conf`, 20000).slice(0, 10), c1 = xa(h, `cksum < ${DIR}/a.conf`, 20000).trim();
    const moi = n === +co + `#moi${i}`.length, cu = c1 === c0;
    kiem(`${h} lần ${i}: tệp nguyên vẹn, không cụt`, moi || cu, `cỡ ${n}, cũ ${co}`);
    kiem(`${h} lần ${i}: giữ quyền tệp`, mode === '-rw-r-----', mode);
    await ngu(800);
    const tam1 = xa(h, 'ls ${TMPDIR:-/tmp} | wc -l', 20000).trim();
    kiem(`${h} lần ${i}: không để lại tệp tạm`, tam1 === tam0, `${tam0} -> ${tam1}`);
    await x.c.close(); await post('/ssh/tat', { host: h }); await ngu(1200);
  }
}, { han: 300000 });
