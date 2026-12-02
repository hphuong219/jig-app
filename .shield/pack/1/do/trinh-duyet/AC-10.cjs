// AC-10, FR-13: xoá tệp thật trên Host trong lúc đang sửa. Tạo lại không được ghi đè tệp đã có lại.
const { chay, ngu, xa, nha, NS } = require('./_lib.cjs');
const DIR = `${NS}.AC-10`;
chay('AC-10', async ({ mo, kiem, sauCung }) => {
  sauCung(() => { xa('srv', `rm -rf ${DIR}`); xa('lnx', `rm -rf ${DIR}`); });
  for (const h of ['lnx', 'srv']) {
    xa(h, `rm -rf ${DIR}; mkdir -p ${DIR}/con; printf 'mot\\n' > ${DIR}/a.conf; printf 'hai\\n' > ${DIR}/b.conf; printf 'ba\\n' > ${DIR}/con/c.conf; printf 'dich\\n' > ${DIR}/dich.conf; ln -s dich.conf ${DIR}/lien.conf`);
    const D = `${nha(h)}/${DIR}`; const x = await mo(); await x.moHost(h); const { p } = x;
    await x.moTep(`${D}/a.conf`); await x.vaoTep(); await p.keyboard.type('#chu-a'); await ngu(200);
    xa(h, `rm ${DIR}/a.conf`); await x.luu(1200);
    kiem(`${h}: tệp bị xoá báo đúng lý do`, (await x.tti()).includes('no longer on the Host'), await x.tti());
    kiem(`${h}: không báo thiếu quyền`, !/permission/i.test(await x.tti()));
    kiem(`${h}: chữ đang sửa còn nguyên`, (await x.chuTep()).includes('#chu-a'));
    kiem(`${h}: có nút Recreate`, await x.nut('Recreate').isVisible());
    await x.nut('Recreate').click(); await ngu(1200);
    kiem(`${h}: tạo lại có đủ chữ`, xa(h, `cat ${DIR}/a.conf`).includes('#chu-a'), await x.tti());
    kiem(`${h}: tạo lại xong trạng thái đã lưu, nút Recreate ẩn`, /^Saved/.test(await x.tti()) && !await x.nut('Recreate').isVisible(), await x.tti());
    await x.vaoTep(); await p.keyboard.type('#sau'); await ngu(200); await x.luu(1200);
    kiem(`${h}: lưu tiếp sau khi tạo lại`, xa(h, `cat ${DIR}/a.conf`).includes('#sau'), await x.tti());
    // Tệp có lại trong lúc đang chờ Recreate
    await x.moTep(`${D}/b.conf`); await x.vaoTep(); await p.keyboard.type('#chu-b'); await ngu(200);
    xa(h, `rm ${DIR}/b.conf`); await x.luu(1200);
    xa(h, `printf 'ban-khac\\n' > ${DIR}/b.conf`);
    await x.nut('Recreate').click(); await ngu(1200);
    kiem(`${h}: tệp đã có lại thì Recreate không ghi đè`, xa(h, `cat ${DIR}/b.conf`).trim() === 'ban-khac', xa(h, `cat ${DIR}/b.conf`).trim());
    kiem(`${h}: báo đổi trên Host, chữ còn`, (await x.tti()).includes('Changed on the Host') && (await x.chuTep()).includes('#chu-b'), await x.tti());
    // Cả thư mục mất
    await x.moTep(`${D}/con/c.conf`); await x.vaoTep(); await p.keyboard.type('#chu-c'); await ngu(200);
    xa(h, `rm -rf ${DIR}/con`); await x.luu(1200);
    kiem(`${h}: thư mục mất vẫn báo tệp mất`, (await x.tti()).includes('no longer on the Host'), await x.tti());
    await x.nut('Recreate').click(); await ngu(1200);
    kiem(`${h}: tạo lại khi thư mục mất báo dễ hiểu, chữ còn`, /folder/i.test(await x.tti()) && (await x.chuTep()).includes('#chu-c'), await x.tti());
    await x.c.close(); await require('./_lib.cjs').post('/ssh/tat', { host: h }); await ngu(800);
  }
});
