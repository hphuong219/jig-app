#!/usr/bin/env python3
"""Hai appcast, một zip (FR-253, D-92): phat-hanh.sh --appcast sinh XML đúng, và luồng phát hành ký một lần, trỏ URL tuyệt đối tới release v$V.
Chạy được trên .203 (bash thuần, không cần Mac, không gọi mạng). Phần ký, zip, version khớp CFBundleVersion: tests/e2e_capnhat_mang.sh CA=404."""
import re
import subprocess
import sys
import tempfile
import xml.etree.ElementTree as ET
from pathlib import Path

G = Path(__file__).resolve().parent.parent
SP = "{http://www.andymatuschak.org/xml-namespaces/sparkle}"
URL = "https://github.com/hphuong219/jig-app/releases/download/v9.9.9/Jig-9.9.9.zip"
GHI_CHU = 'Sửa: A & B <b>đậm</b> ]]> "nháy"\n- dòng hai\n'
hong = 0


def kiem(ten: str, ok: bool, chi: str = "") -> None:
    global hong
    print(("ok   " if ok else "HONG ") + ten + (f" | {chi}" if chi and not ok else ""))
    hong += not ok


def appcast(*args: str) -> subprocess.CompletedProcess:
    return subprocess.run(["bash", str(G / "phat-hanh.sh"), "--appcast", *args], capture_output=True, text=True, timeout=30)


def item(xml: str):
    try:
        return ET.fromstring(xml).find("channel/item")
    except ET.ParseError:
        return None


with tempfile.TemporaryDirectory(prefix="jig-appcast-") as t:
    gc = Path(t) / "notes.md"
    gc.write_text(GHI_CHU, encoding="utf8")
    r = appcast("9.9.9", "20990101000000", "123", "SIGxyz=", URL, str(gc))
    it = item(r.stdout)
    kiem("AC-404 --appcast chạy được ngoài Mac, XML parse được", r.returncode == 0 and it is not None, r.stderr + r.stdout[:300])
    enc = it.find("enclosure") if it is not None else None
    a = enc.attrib if enc is not None else {}
    kiem("AC-404 enclosure URL tuyệt đối tới release v9.9.9, tên Jig-9.9.9.zip", a.get("url") == URL, str(a))
    kiem("AC-404 enclosure có sparkle:edSignature và length", a.get(SP + "edSignature") == "SIGxyz=" and a.get("length") == "123", str(a))
    sv = it.findtext(SP + "version") if it is not None else None
    kiem("AC-404 sparkle:version đúng số truyền vào", sv == "20990101000000" and it.findtext(SP + "shortVersionString") == "9.9.9", str(sv))
    mo = it.findtext("description") if it is not None else None
    kiem("AC-404 có ghi chú thì có <description>, ký tự đặc biệt không vỡ XML, ghi chú còn đủ chữ", bool(mo) and "<pre>" in mo and "Sửa: A &amp; B &lt;b&gt;đậm&lt;/b&gt; ]]&gt; &quot;nháy&quot;" in mo and "dòng hai" in mo, str(mo))

    r = appcast("9.9.9", "20990101000000", "123", "SIGxyz=", "Jig-9.9.9.zip")
    it = item(r.stdout)
    enc = it.find("enclosure") if it is not None else None
    kiem("AC-404 appcast của .jigupdate giữ URL tương đối Jig-9.9.9.zip, không ghi chú thì không <description>",
         r.returncode == 0 and enc is not None and enc.get("url") == "Jig-9.9.9.zip" and it.find("description") is None, r.stderr + r.stdout[:300])

    r = appcast("9.9.9", "1", "2")
    kiem("AC-404 --appcast thiếu tham số thì thoát khác 0", r.returncode != 0 and not r.stdout.strip(), r.stdout)
    r = appcast("9.9.9", "1", "2", "S", "Jig-9.9.9.zip", str(Path(t) / "khong-co.md"))
    kiem("AC-404 --appcast với tệp ghi chú không có thì thoát khác 0, không in appcast thiếu ghi chú", r.returncode != 0 and "<enclosure" not in r.stdout, r.stdout)

# Đọc tĩnh luồng phát hành: phần chạy thật chỉ có trên Mac (PlistBuddy, ditto, sign_update).
p = (G / "phat-hanh.sh").read_text(encoding="utf8")
goi = p[p.find("goi() {"):p.find("\n}\n", p.find("goi() {"))]
chinh = p[p.find('if [ "${1:-}" = --goi ]'):]
kiem("AC-404 --appcast đặt trước khối uname (chạy được trên .203, CI)", -1 < p.find('= --appcast ]') < p.find('"$(uname)" != Darwin'))
kiem("AC-404 ký zip đúng một lần trong cả phat-hanh.sh (ở goi), một zip dùng cho cả hai appcast", p.count('"$SIGN"') == 1 and goi.count('"$SIGN"') == 1 and goi.count("ditto -c") == 1, goi)
kiem("AC-404 goi: .jigupdate dùng URL tương đối, bản -github dùng url gốc, cùng $SIG và $LEN",
     'appcast "$PB" "$SO" "$LEN" "$SIG" "Jig-$PB.zip"' in goi and 'appcast "$PB" "$SO" "$LEN" "$SIG" "$U/Jig-$PB.zip"' in goi and "Jig-$PB-github" in goi, goi)
kiem("AC-404 luồng phát hành truyền url release v$V cho goi",
     "U=https://github.com/hphuong219/jig-app/releases/download/v$V" in chinh and 'goi "$PWD/$A" "$RA" "$K" "$U" "$GC"' in chinh)
aw = re.search(r"awk -v v=\"\$V\" '(.*?)' CHANGELOG\.md", chinh, re.S)
wf = (G / ".github/workflows/release.yml").read_text(encoding="utf8")
chuan = lambda s: re.sub(r"\s+", " ", s).strip()
kiem("AC-404 ghi chú lấy bằng cùng awk với release.yml, thiếu mục [X.Y.Z] thì dừng TRƯỚC khi dựng",
     bool(aw) and chuan(aw.group(1)) in chuan(wf) and -1 < chinh.find('[ -s "$GC" ] ||') < chinh.find("zsh build-app.sh"))
kiem("AC-404 chặn trùng thư mục Jig-$V-github như chặn .jigupdate", -1 < chinh.find('[ ! -e "$RA/Jig-$V-github" ] ||') < chinh.find("zsh build-app.sh"))
kiem("AC-404 in sẵn lệnh gh release upload đủ bốn tệp",
     bool(re.search(r'gh release upload v\$V .*Jig-\$V-github/Jig-\$V\.zip.*Jig-\$V-github/appcast\.xml.*Jig-\$V\.dmg.*Jig-\$V\.jigupdate', chinh)))

print("XANH" if not hong else f"HONG {hong}")
sys.exit(1 if hong else 0)
