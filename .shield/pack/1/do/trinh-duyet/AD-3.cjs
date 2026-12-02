// AD-3: chỉ đọc tệp trong /Applications/Jig.app/Contents.
const { sh, fs } = require('./_lib.cjs');
const C = '/Applications/Jig.app/Contents';
let hong = 0; const kiem = (t, ok, v = '') => { console.log(`${ok ? 'ok  ' : 'HONG'} AD-3 ${t} ${v}`.trimEnd()); if (!ok) hong++; };
if (!fs.existsSync(`${C}/MacOS/Jig`)) { console.log('KHONG-DO không có app'); process.exit(3); }
// Chuỗi Swift ngắn như CFM_KIEM_JS nằm thẳng trong lệnh máy, strings không thấy được. Đo bằng dựng lại: vùng mã phát hành phải trùng bản không KIEM và khác bản có KIEM.
const crypto = require('crypto'), NG = process.env.HOME + '/cfm-thu-nguon', W = process.env.HOME + '/.cache/pt-promote/lk/trinh-duyet-hunter/dung3'; sh(`rm -rf ${W}; mkdir -p ${W}`);
const dung = (co, ra) => sh(`cd ${NG} && swiftc -O -swift-version 5 -target arm64-apple-macos13.0 ${co} -framework Cocoa -framework WebKit app/main.swift -o ${W}/${ra}`, 180000);
const ma = (f) => crypto.createHash('md5').update(sh(`otool -t ${f} | tail -n +3`, 60000)).digest('hex');
dung('', 'phat'); dung('-D KIEM', 'kiem');
const a = ma(`${C}/MacOS/Jig`), r = ma(`${W}/phat`), t = ma(`${W}/kiem`);
kiem('đối chứng: bản có KIEM khác bản phát hành, phép đo có răng', t !== r);
kiem('binary trong app trùng bản dựng không KIEM', a === r);
kiem('binary trong app không phải bản KIEM', a !== t);
sh(`rm -rf ${W}`);
const st = sh(`strings -a ${C}/MacOS/Jig`, 30000); kiem('strings không thấy móc test', !/CFM_|KIEM/.test(st));
kiem('Info.plist không gài môi trường', !/LSEnvironment/.test(fs.readFileSync(`${C}/Info.plist`, 'utf8')));
const tep = sh(`find ${C}/Resources -maxdepth 2 -type f -not -name devops.env`).split('\n'); kiem('Resources không có tệp test', !tep.some((t) => /tests?\/|\.test\.|e2e/.test(t)), String(tep.length));
kiem('chữ ký còn nguyên', (() => { try { sh(`codesign --verify --deep ${C}/.. 2>&1`); return true; } catch { return false; } })());
console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
