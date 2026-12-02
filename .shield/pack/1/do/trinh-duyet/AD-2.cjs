// AD-2: chỉ đọc tệp trong /Applications/Jig.app/Contents. Không mở app, nên không đo được script chạy trong frame ở WKWebView thật; đo tệp đã chép và lời gọi trong binary.
const { sh, fs, NGUON } = require('./_lib.cjs');
const crypto = require('crypto'); const C = '/Applications/Jig.app/Contents';
const md5 = (f) => crypto.createHash('md5').update(fs.readFileSync(f)).digest('hex');
let hong = 0; const kiem = (t, ok, v = '') => { console.log(`${ok ? 'ok  ' : 'HONG'} AD-2 ${t} ${v}`.trimEnd()); if (!ok) hong++; };
if (!fs.existsSync(`${C}/MacOS/Jig`)) { console.log('KHONG-DO không có app'); process.exit(3); }
for (const t of ['terminal_ime.js', 'phim.js']) { kiem(`Resources có ${t}`, fs.existsSync(`${C}/Resources/${t}`)); kiem(`${t} trong app trùng cây nguồn`, md5(`${C}/Resources/${t}`) === md5(`${NGUON}/app/${t}`)); }
// Chuỗi Swift ngắn nằm thẳng trong lệnh máy nên strings không thấy, và otool không chỉ ra đối số. Thay vào đó dựng lại từ main.swift của cây nguồn bằng đúng cờ của build-app.sh, so vùng mã: trùng thì binary phát hành chính là mã có forMainFrameOnly: false.
const W = process.env.HOME + '/.cache/pt-promote/lk/trinh-duyet-hunter/dung'; sh(`rm -rf ${W}; mkdir -p ${W}`);
const dung = (co, ra) => sh(`cd ${NGUON} && swiftc -O -swift-version 5 -target arm64-apple-macos13.0 ${co} -framework Cocoa -framework WebKit app/main.swift -o ${W}/${ra}`, 180000);
const ma = (f) => crypto.createHash('md5').update(sh(`otool -t ${f} | tail -n +3`, 60000)).digest('hex');
dung('', 'x');
kiem('binary phát hành có cùng vùng mã với bản dựng từ cây nguồn', ma(`${C}/MacOS/Jig`) === ma(`${W}/x`));
const src = fs.readFileSync(`${NGUON}/app/main.swift`, 'utf8');
kiem('cây nguồn nạp hai script vào mọi frame', ['"terminal_ime"', '"phim"'].every((t) => src.includes(`forResource: ${t}`)) && (src.match(/injectionTime: \.atDocumentEnd, forMainFrameOnly: false/g) || []).length === 2 && !/forMainFrameOnly: true/.test(src));
sh(`rm -rf ${W}`);
console.log(hong ? `BI-PHA ${hong}` : 'GIU'); process.exit(hong ? 1 : 0);
