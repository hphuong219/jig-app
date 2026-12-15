#!/usr/bin/env python3
"""In một dòng một đơn vị. Đọc mã nguồn, không chạy gì. Thoát 1 nếu có đơn vị SAI. Chọn đơn vị: bat_bien.py AD-1."""
import base64
import re
import sys
from pathlib import Path
from nguon_cau import bridge_source  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

G = Path(__file__).resolve().parent.parent
read = lambda t: (G / t).read_text(encoding="utf8")


def ad1():
    """Cầu và mọi ttyd chỉ nghe loopback."""
    s = bridge_source()
    return bool(re.search(r'ThreadingHTTPServer\(\("127\.0\.0\.1", config\.PORT\)', s)) and '[TTYD, "-i", "127.0.0.1"' in s and "0.0.0.0" not in s


def ad2():
    """App nạp script bộ gõ vào mọi frame và bản dựng có chép tệp đó."""
    s = read("app/main.swift")
    b = read("build-app.sh")
    return 'forResource: "terminal_ime"' in s and 'forResource: "phim"' in s and s.count("forMainFrameOnly: false") >= 2 and "cp app/terminal_ime.js" in b and "app/phim.js" in b


def ad3():
    """Bản phát hành không có móc test: mọi chỗ đọc CFM_* nằm trong #if KIEM."""
    empty_flag = False
    for d in read("app/main.swift").splitlines():
        if d.strip().startswith("#if KIEM"):
            empty_flag = True
        elif d.strip().startswith("#endif"):
            empty_flag = False
        elif '"CFM_' in d and not empty_flag:
            return False
    return True


def ac37():
    """Cập nhật có chữ ký, Sparkle ghim bản, không tự tải/tự cài (D-121: kiểm nền chỉ từ khối moc-kiem), feed chỉ nằm trong Info.plist (mã không tự đặt), khoá riêng không nằm trong repo."""
    s, b, p = read("app/main.swift"), read("build-app.sh"), read("phat-hanh.sh")
    lock = read("app/capnhat.pub").strip()
    return (
        len(base64.b64decode(lock)) == 32
        and "SUPublicEDKey" in b and "<key>SUEnableAutomaticChecks</key><false/>" in b and "<key>SUVerifyUpdateBeforeExtraction</key><true/>" in b
        and "SUFeedURL" not in re.sub(r'infoDictionary\?\["SUFeedURL"\]|object\(forInfoDictionaryKey: "SUFeedURL"\)', "", s)  # D-121: được đọc khoá (cổng kiểm nền), không được đặt
        and 'SP_SHA=1a856d2a9edb8e628de88121d7be04cf0e2167f8641650b78fca00b14244cf27' in b and "shasum -a 256" in b
        and "startingUpdater: false" in s and "('127.0.0.1',0)" in s and khong_tu_cai(s, b) and nen_chi_o_moc(s) and nen_chi_bao(s) and nen_nhuong(s)
        and not (G / "app" / "capnhat-ed25519.key").exists() and "$HOME/.config/jig/capnhat-ed25519.key" in p
    )


# D-121 (AC-637): kiểm nền theo ba mốc giờ thay D-91. Biên lai của AC-633 (bộ hẹn mốc ở app/main.swift) chạy ac637, ac37, ac400; e2e ở tests/e2e_capnhat_mang.sh ca 633. Sparkle chỉ hỏi feed và hiện hộp; không tự tải, không tự cài, không lịch kiểm riêng của Sparkle.
MOC = re.compile(r"\n *// MARK: moc-kiem\b.*?\n *// MARK: het-moc-kiem\b", re.S)  # khối có thể nằm trong class CapNhat (thụt lề)


def khong_tu_cai(s, b):
    """Info.plist tắt tự kiểm/tự cài của Sparkle, không SUScheduledCheckInterval; mã không bật automaticallyChecks/DownloadsUpdates."""
    return (
        "<key>SUAllowsAutomaticUpdates</key><false/>" in b and "<key>SUEnableAutomaticChecks</key><false/>" in b
        and re.search(r"<key>SU(AllowsAutomaticUpdates|EnableAutomaticChecks|AutomaticallyUpdate)</key>\s*<true/>", b) is None
        and "SUScheduledCheckInterval" not in b + s
        and re.search(r"automatically(ChecksFor|Downloads)Updates\s*=\s*true", s) is None
    )


def nen_chi_o_moc(s):
    """checkForUpdatesInBackground (nếu có) chỉ nằm trong khối // MARK: moc-kiem … // MARK: het-moc-kiem."""
    k = MOC.search(s)
    ngoai = s[: k.start()] + s[k.end():] if k else s
    return "checkForUpdatesInBackground" not in ngoai


def nen_chi_bao(s):
    """AC-635: DriverThu (bản thử) cho lượt nền (!state.userInitiated) ghi «BAO <số>» rồi trả .dismiss trước mọi .install; lượt bấm tay vẫn .install.
    Falsifier: lượt nền trả .install → SAI ở đây, và e2e ca 633 thấy .zip trong feed-log, so_cau thành 200."""
    i = s.find("func showUpdateFound(")
    h = ham_chua(s, i + 1) if i >= 0 else ""
    nen = re.search(r'if !state\.userInitiated \{ ghiKiem\("BAO [^"]*"\); return reply\(\.dismiss\) \}', h)
    return bool(nen) and "reply(.install)" in h[nen.end():] and h.count("reply(") == 2


def nen_nhuong(s):
    """AC-638: lượt nền nhường Sparkle và người dùng. Khối moc-kiem: chặn bận (phucVu != nil hoặc sessionInProgress) đứng trước checkForUpdatesInBackground
    và ghi KHOA_CUOI (mốc đó coi như xong, không gửi); khối không gọi lượt bấm tay (checkForUpdates() bỏ qua Skip); mã không đụng khoá Skip của Sparkle.
    Falsifier: bỏ chặn bận, hay mốc gọi checkForUpdates()/xoá SUSkippedVersion → SAI ở đây; e2e ca 638 thấy BAO 200 khi đã Skip, hay request khi hộp đang mở."""
    k = MOC.search(s)
    khoi = k.group(0) if k else ""
    ban = re.search(r"if phucVu != nil \|\| \(daChay && updater\.sessionInProgress\) \{(.*?)\n *\}", khoi, re.S)
    nen = khoi.find("updater.checkForUpdatesInBackground()")
    return bool(
        ban and 0 <= ban.end() < nen and re.search(r"return luu\.set\(now, forKey: CapNhat\.KHOA_CUOI\)", ban.group(1))
        and re.search(r"\.checkForUpdates\(\)|checkForUpdateInformation|resetUpdateCycle", khoi) is None
        and re.search(r"SUSkipped|skippedVersion|ignoreSkipped", s) is None
    )


def ac638():
    """Ngoại lệ Sparkle của kiểm nền (AC-638, FR-299): nen_nhuong, và móc giữ hộp JIG_GIU_HOP của e2e chỉ trong #if KIEM, không trả lời hộp bấm tay."""
    s = read("app/main.swift")
    return nen_nhuong(s) and trong_kiem(s, ("JIG_GIU_HOP", "hopCho")) and nen_chi_bao(s)


def trong_kiem(s, chu):
    """Mọi dòng chứa một trong các chữ nằm trong nhánh #if KIEM (không tính #else của nó); có ít nhất một dòng."""
    ngan, thay = [], 0
    for d in s.splitlines():
        x = d.strip()
        if x.startswith("#if"):
            ngan.append(x.split()[1:] == ["KIEM"])
        elif x.startswith("#else") and ngan:
            ngan[-1] = False
        elif x.startswith("#endif") and ngan:
            ngan.pop()
        elif any(c in d for c in chu):
            thay += 1
            if not any(ngan):
                return False
    return thay > 0


def ham_chua(s, i):
    """Đoạn hàm Swift bao vị trí i: từ dòng `func` gần nhất phía trước tới dòng `}` cùng thụt lề."""
    dau = max((m for m in re.finditer(r"(?m)^( *)(?:@objc )?(?:private )?(?:override )?func \w+", s[:i])), key=lambda m: m.start(), default=None)
    if dau is None:
        return ""
    cuoi = re.search(r"(?m)^" + dau.group(1) + r"\}", s[dau.end():])
    return s[dau.start(): dau.end() + (cuoi.end() if cuoi else len(s))]


def ac637():
    """Kiểm nền theo mốc (D-121, FR-299): khối // MARK: moc-kiem … het-moc-kiem có ba mốc 8,0 12,0 17,30 và bộ hẹn (Timer), gọi checkForUpdatesInBackground,
    và đó là chỗ duy nhất gọi nó; mọi lối batDau() ngoài lượt bấm tay (hàm có updater.checkForUpdates()) phải đọc SUFeedURL trong Info.plist trước batDau,
    và có ít nhất một lối như thế (fork bỏ SUFeedURL thì không kiểm nền); JIG_MOC/JIG_KIEM_NEN chỉ trong #if KIEM (--kiem mặc định không kiểm nền);
    không tự tải/tự cài (khong_tu_cai). Tài liệu theo D-121: SECURITY.md và app/Read-first.txt hết câu «chỉ hỏi mạng khi bấm» và nêu ba mốc."""
    s, b = read("app/main.swift"), read("build-app.sh")
    tl = read("SECURITY.md") + read("app/Read-first.txt")
    tai_lieu = not re.search(r"only when you click|chỉ hỏi mạng khi", tl) and all(tl.count(x) >= 2 for x in ("08:00", "12:00", "17:30"))
    k = MOC.search(s)
    khoi = k.group(0) if k else ""
    moc = all(re.search(r"\b" + h + r"\s*,\s*" + m + r"\b", khoi) for h, m in (("8", "0"), ("12", "0"), ("17", "30")))
    goi = [m.start() for m in re.finditer(r"(?<!func )\bbatDau\(\)", s)]
    nen = [(i, ham_chua(s, i)) for i in goi if "updater.checkForUpdates()" not in ham_chua(s, i)]
    cong = all(0 <= h.find('"SUFeedURL"') < h.find("batDau()") for _, h in nen)
    return bool(
        k and moc and "Timer" in khoi and "checkForUpdatesInBackground" in khoi and nen_chi_o_moc(s)
        and nen and cong
        and trong_kiem(s, ("JIG_MOC",)) and trong_kiem(s, ("JIG_KIEM_NEN",))
        and khong_tu_cai(s, b) and "Delete :SUFeedURL" in b and tai_lieu
    )


def ac636():
    """Fork và bản thử mặc định không kiểm nền (AC-636, FR-299): batDauNen mở bằng một guard đọc SUFeedURL trong Info.plist và nenThu, đứng trước kiemNen = true,
    batDau(), henMoc() và mọi đăng ký thông báo; kiemNen = true chỉ ở đó (kiemMoc, henMoc đều guard kiemNen); nenThu ở #if KIEM là JIG_KIEM_NEN == "1" (mặc định tắt),
    ở #else là true; build-app.sh nhánh (( FORK )) xoá SUFeedURL khỏi Info.plist. Lối gọi batDau() khác đều đọc SUFeedURL trước (ac637).
    Falsifier: bỏ cổng JIG_KIEM_NEN hay SUFeedURL, đặt kiemNen trước guard, gỡ Delete :SUFeedURL ở fork → SAI ở đây; e2e ca 636 thấy request appcast."""
    s, b = read("app/main.swift"), read("build-app.sh")
    i = s.find("func batDauNen()")
    h = ham_chua(s, i + len("func batDauNen()")) if i >= 0 else ""
    cong = re.search(r'\n *guard Bundle\.main\.object\(forInfoDictionaryKey: "SUFeedURL"\) != nil, nenThu else \{ return \}\n', h)
    sau = [h.find(x) for x in ("kiemNen = true", "batDau()", "henMoc()", "addObserver")]
    thu = re.search(r"#if KIEM\n(.*?)\n *#else\n(.*?)\n *#endif", s[s.find("class CapNhat"):], re.S)
    fork = re.search(r"\nif \(\( FORK \)\); then\n(.*?)\nfi\n", b, re.S)
    return bool(
        cong and all(x > cong.start() for x in sau) and s.count("kiemNen = true") == 1
        and re.search(r"func kiemMoc\(.*?\n *guard kiemNen else \{ return \}", s, re.S) and re.search(r"func henMoc\(\) \{.*?guard kiemNen,", s, re.S)
        and thu and 'let nenThu = ProcessInfo.processInfo.environment["JIG_KIEM_NEN"] == "1"' in thu.group(1) and "let nenThu = true" in thu.group(2)
        and s.count("let nenThu") == 2 and trong_kiem(s, ("JIG_KIEM_NEN",))
        and fork and re.search(r'^ *\$PB [^\n]*-c "Delete :SUFeedURL"', fork.group(1), re.M)
    )


def ac128():
    """Gói cầu giữ ranh giới (ADR-2, FR-215): config không import gói, màn SSH không import màn khác, mỗi module ≤ 800 dòng, devops_cau.py chỉ là vỏ.
    Ranh giới đủ của FR-215 (màn với màn, nguon/ui với man/, đường, CSS, JS) ở tests/ranh_gioi.py (make ranh-gioi)."""
    import ast
    ok = True
    for p in sorted([*(G / "cau").rglob("*.py"), *(G / "man").glob("*/cau/*.py"), *(G / "nguon").rglob("*.py")]):
        rel = p.relative_to(G).with_suffix("").parts
        cay = ast.parse(p.read_text(encoding="utf8"))
        ten = {a.name for n in ast.walk(cay) if isinstance(n, ast.ImportFrom) and n.module == "cau" for a in n.names}
        khac = {n.module for n in ast.walk(cay) if isinstance(n, ast.ImportFrom) and (n.module or "").startswith("man.") and not n.module.startswith("man.ssh.")}
        ok &= not (rel == ("cau", "config") and ten) and not (rel[:2] == ("man", "ssh") and khac) and (len(p.read_text(encoding="utf8").splitlines()) <= 800 or p.name == "goi_api.py")  # goi_api.py dời nguyên từ gốc (FR-215), chưa từng trong gói cầu; tách khi làm FR-214
    vo = ast.parse(read("devops_cau.py"))
    return ok and [n.name for n in vo.body if isinstance(n, (ast.FunctionDef, ast.ClassDef))] == ["_owners", "_Shell"]


def fr215_goi():
    """Bản dựng không mang module đã dời (FR-215): deploy.sh và phat-hanh.sh cùng gọi xoa-cu.sh trước khi dựng; xoa-cu.sh chỉ xoá đường không còn trong repo
    và phủ mọi module cau/*.py đã bỏ từ bản 1.22.2 (7eb3fa4) mà build-app.sh còn chép theo glob."""
    import shlex
    import subprocess
    x, d, p = read("xoa-cu.sh"), read("deploy.sh"), read("phat-hanh.sh")
    duong = [w for dong in x.replace("\\\n", " ").splitlines() if dong.startswith("rm ") for w in shlex.split(dong)[2:]]
    cu = subprocess.run(["git", "-C", str(G), "diff", "--name-only", "--diff-filter=DR", "-M", "7eb3fa4", "HEAD", "--", "cau/*.py"], capture_output=True, text=True)
    bo = {Path(t).relative_to("cfm-devops-console").as_posix() for t in cu.stdout.split()} if cu.returncode == 0 else set()
    bo = {t for t in bo if not (G / t).exists()}
    phu = lambda t: any(t == q or t.startswith(q + "/") for q in duong)  # bản chép không có .git thì bo rỗng: chỉ kiểm phần còn lại
    return (
        bool(duong) and not any((G / t).exists() for t in duong) and all(phu(t) for t in bo)
        and -1 < d.find("xoa-cu.sh") < d.find("build-app.sh --cai") and "rm -" not in d
        and 0 < p.find('"$D/xoa-cu.sh"') < p.find("zsh build-app.sh") and "rm -f cau/" not in p
    )


FEED = "https://github.com/hphuong219/jig-app/releases/latest/download/appcast.xml"  # D-90


def ac400():
    """Check for Updates… (FR-250, D-121 thay D-91): feed GitHub viết cứng trong Info.plist, JIG_FEED chỉ ở --kiem, không tự tải/tự cài, kiểm nền chỉ từ khối moc-kiem, fork bỏ feed, menu liền sau Install Update from File…, SIGUSR2 bấm đúng hàm của menu."""
    s, b = read("app/main.swift"), read("build-app.sh")
    feed = [d for d in b.splitlines() if "JIG_FEED" in d]
    fork = [d for d in b.splitlines() if "Delete :CFBundleDocumentTypes" in d]
    don = re.search(r"func don\(\) \{(.*?)\n    \}", s, re.S)
    sig = re.search(r"makeSignalSource\(signal: SIGUSR2.*?\n(.*?)\n", s, re.S)
    return (
        f"FEED={FEED}\n" in b and "<key>SUFeedURL</key><string>$FEED</string>" in b
        and khong_tu_cai(s, b) and nen_chi_o_moc(s)
        and bool(feed) and all("--kiem" in d for d in feed)
        and len(fork) == 1 and "Delete :SUFeedURL" in fork[0]
        and "startingUpdater: false" in s
        and bool(don) and "feed = nil" in don.group(1)
        and '("Install Update from File…", #selector(App.chonCapNhat(_:)), ""), ("Check for Updates…", #selector(App.kiemCapNhat(_:)), "")' in s
        and "@objc func kiemCapNhat(_ s: Any?) { capNhat.kiemMang() }" in s
        and bool(sig) and "kiemCapNhat" in sig.group(1)
    )


def ac401():
    """Check for Updates… cài bản mới, giữ dữ liệu (FR-250, FR-251): tests/e2e_capnhat_mang.sh ca 401 gói bằng phat-hanh.sh --goi kèm url gốc là feed cục bộ, bấm bằng SIGUSR2, gieo CAU_MA_TEP, CAU_TO_CHUC_TEP, CAU_SETUP_TEP, CAU_API_TEP, JIG_KEYCHAIN_SERVICE, so từng tệp đã gieo và mục Keychain thử, không so cả cây ~/.config/fa-cau."""
    f = G / "tests/e2e_capnhat_mang.sh"
    if not f.is_file():
        return False
    s = f.read_text(encoding="utf8")
    ca = re.search(r"\nif co_ca 401; then\n(.*?)\nfi\n", s, re.S)
    ca = ca.group(1) if ca else ""
    ma = [d for d in s.splitlines() if not d.lstrip().startswith("#")]
    return (
        bool(ca) and re.search(r"CA=\$\{CA:-[0-9,]*\b401\b", s) is not None
        and re.search(r'"\$D/phat-hanh\.sh" --goi "\$X/b200/Jig\.app" \S+ \S+ "http://127\.0\.0\.1:\$FEED_CONG"', ca) is not None
        and "Jig-2.0.0-github/appcast.xml" in ca and 'kill -USR2 "$P"' in ca and "^CHAY so=200" in ca
        and all(v in s for v in ("CAU_MA_TEP=", "JIG_KEYCHAIN_SERVICE=")) and all(v + "=$X/" in ca for v in ("CAU_TO_CHUC_TEP", "CAU_SETUP_TEP", "CAU_API_TEP"))
        and 'for f in "${GIEO[@]}"' in ca and "shasum -a 256 -c" in ca
        and "security add-generic-password -s $ID" in ca and "security find-generic-password -s $ID -a THU -w" in ca and "exit 3" in ca
        and "codesign --verify --deep run/Jig.app" in ca and "CFBundleShortVersionString" in ca
        and not any("fa-cau" in d for d in ma)
    )


def ac406():
    """Cầu mồ côi khác bản (FR-251): chayCau đặt JIG_SO, kiemCau so so với CFBundleVersion, so rỗng chỉ hỏi gỡ cầu trong *.app/Contents/Resources/cau/, gỡ bằng SIGTERM sau khi kiểm devops_cau.py."""
    s = read("app/main.swift")
    ham = lambda ten: next((m.group(0) for m in [re.search(r"\n    func " + ten + r"\(.*?\n    \}\n", s, re.S)] if m), "")
    chay, kiem, hoi, go = ham("chayCau"), ham("kiemCau"), ham("hoiGoCauCu"), ham("goCauCu")
    tim = re.search(r"\nfunc cauNgheCong\(.*?\n\}\n", s, re.S)
    tim = tim.group(0) if tim else ""
    sig = go.find("kill(c.pid, SIGTERM)")
    return (
        'let SO_APP = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? ""' in s
        and 'env["JIG_SO"] = SO_APP' in chay
        and '["so"]' in kiem and "so != SO_APP" in kiem and "self.hoiGoCauCu(so)" in kiem
        and ".app/Contents/Resources/cau/devops_cau.py" in kiem and "!so.isEmpty ||" in kiem and "baoQuenMa(" in kiem
        and '"/usr/sbin/lsof"' in tim and '"-sTCP:LISTEN"' in tim and '"/bin/ps"' in tim and 'lenh.contains("devops_cau.py")' in tim
        and 'ghiKiem("HOI-GO-CAU so=\\(so)")' in hoi and "goCauCu()" in hoi and "launchctl" not in hoi + go
        and sig > 0 and 'c.lenh.contains("devops_cau.py")' in go[:sig] and "cauNgheCong()" in go[:sig]
        and "choNhaCong(Date().addingTimeInterval(5))" in go
    )


def ac402():
    """Zip bị sửa hay ký sai thì từ chối (FR-250): build-app.sh giữ SUVerifyUpdateBeforeExtraction true; tests/e2e_capnhat_mang.sh ca 402 có SUA (sửa một byte zip -github, ghi lại length) và KHAC (ký bằng k2), mỗi ca qua feed mạng, SIGUSR2, chờ ^LOI 25 s, so còn 100, codesign --verify."""
    f = G / "tests/e2e_capnhat_mang.sh"
    if not f.is_file():
        return False
    s, b = f.read_text(encoding="utf8"), read("build-app.sh")
    ca = re.search(r"\nif co_ca 402; then\n(.*?)\nfi\n", s, re.S)
    ca = ca.group(1) if ca else ""
    ham = re.search(r"\n  ca402\(\) \{(.*?)\n  \}\n", ca, re.S)
    ham = ham.group(1) if ham else ""
    goi = [d.split() for d in ca.splitlines() if d.strip().startswith("ca402 ")]
    return (
        "<key>SUVerifyUpdateBeforeExtraction</key><true/>" in b
        and bool(ham) and re.search(r"CA=\$\{CA:-[0-9,]*\b402\b", s) is not None
        and re.search(r'"\$D/phat-hanh\.sh" --goi "\$X/b200/Jig\.app" \S+ "\$X/\$2" "http://127\.0\.0\.1:\$FEED_CONG"', ham) is not None
        and "Jig-2.0.0-github" in ham and "sua_byte $G/Jig-2.0.0.zip" in ham and "length=" in ham and "stat -f %z $G/Jig-2.0.0.zip" in ham
        and "cp $G/appcast.xml $G/Jig-2.0.0.zip feed/" in ham and "chay_feed" in ham and "chay 100" in ham
        and 'kill -USR2 "$P"' in ham and "cho '^LOI ' 25" in ham and "grep -q '^/Jig-2.0.0.zip' feed-log.txt" in ham
        and '= 100 ]' in ham and "codesign --verify --deep run/Jig.app" in ham
        and "> k2" in ca and ["ca402", "SUA", "k1", "1"] in goi and ["ca402", "KHAC", "k2", "0"] in goi
    )


def ac403():
    """Lỗi mạng khi Check for Updates… (FR-252): tests/e2e_capnhat_mang.sh ca 403 có DONG (cổng feed đóng), 404 (feed thư mục rỗng), TREO (nhận kết nối không trả lời); DONG, 404 chờ ^LOI 30 s, TREO 120 s; trong lúc chờ thăm / và /phien-ban mỗi giây; app main.swift dùng SPUStandardUpdaterController ở nhánh không KIEM."""
    f = G / "tests/e2e_capnhat_mang.sh"
    if not f.is_file():
        return False
    s, m = f.read_text(encoding="utf8"), read("app/main.swift")
    ca = re.search(r"\nif co_ca 403; then\n(.*?)\nfi\n", s, re.S)
    ca = ca.group(1) if ca else ""
    ham = re.search(r"\n  ca403\(\) \{(.*?)\n  \}\n", ca, re.S)
    ham = ham.group(1) if ham else ""
    goi = [d.split() for d in ca.splitlines() if d.strip().startswith("ca403 ")]
    cho = re.search(r"\n    while \[ (.*?)\n    done;", ham, re.S)
    cho = cho.group(1) if cho else ""
    lop = re.search(r"final class CapNhat\b.*?\n    #if KIEM\n(.*?)\n    #else\n(.*?)\n    #endif", m, re.S)
    return (
        bool(ham) and re.search(r"CA=\$\{CA:-[0-9,]*\b403\b", s) is not None
        and ["ca403", "DONG", "30"] in goi and ["ca403", "404", "30"] in goi and ["ca403", "TREO", "120"] in goi
        and re.search(r"\n      DONG\) curl [^\n]*\$FEED_CONG[^\n]*\[ \$\? = 7 \]", ham) is not None
        and re.search(r"\n      404\) chay_feed", ham) is not None and "rm -rf feed/*" in ham
        and re.search(r"\n      TREO\) python3 -I treo\.py \$FEED_CONG", ham) is not None and "s.accept()" in ca and "send" not in ca.split("cat > treo.py", 1)[-1].split("\nP\n", 1)[0]
        and "chay 100" in ham and 'kill -USR2 "$P"' in ham
        and "sleep 1" in cho and "for d in / /phien-ban" in cho and "127.0.0.1:$CONG$d" in cho and "= 200 ]" in cho and "grep -q '^LOI ' run/kiem-log.txt && break" in cho
        and '[ -z "$sai" ]' in ham and "LOI sau ${GIAY} s" in ham and "grep -q '^/appcast.xml' feed-log.txt" in ham
        and lop is not None and "SPUStandardUpdaterController(" in lop.group(2) and "SPUStandardUpdaterController" not in lop.group(1)
        and re.search(r'func showUpdaterError\([^\n]*ghiKiem\("LOI ', m) is not None
    )


def ac405():
    """Tài liệu Check for Updates (FR-253): CONTRIBUTING §5 nhắc Jig-X.Y.Z.zip, appcast.xml, -github, latest cho hotfix, câu 2.1.1 và 2.1.2; Read-first hết 'does not check for updates by itself' và có Check for Updates; SECURITY nhắc Check for Updates; CHANGELOG [Unreleased] hay [2.2.0] có Check for Updates và câu 2.1.1 / 2.1.2."""
    c = read("CONTRIBUTING.md")
    p5 = c.split("## 5. Phát hành", 1)[-1]
    p5 = re.split(r"\n## ", p5, maxsplit=1)[0]
    rf, sc, cl = read("app/Read-first.txt"), read("SECURITY.md"), read("CHANGELOG.md")
    # mục ghi Check for Updates: [Unreleased] trước phát hành, [2.2.0] (mục đầu có nút) sau phát hành
    # (mục nào trong hai mục cũng được: [Unreleased] của bản sau có thể cũng nhắc Check for Updates mà không có câu 2.1.1 / 2.1.2)
    un = [m for m in re.split(r"\n## \[", cl) if m.startswith(("Unreleased]", "2.2.0]")) and "Check for Updates" in m]
    return (
        all(x in p5 for x in ("Jig-X.Y.Z.zip", "appcast.xml", "-github"))
        and re.search(r"hotfix[^\n]*latest|latest[^\n]*hotfix|Hotfix[^\n]*latest", p5, re.I) is not None
        and any("2.1.1" in l and "2.1.2" in l for l in p5.splitlines())
        and "does not check for updates by itself" not in rf and "Check for Updates" in rf
        and "Check for Updates" in sc
        and any("2.1.1" in l and "2.1.2" in l for m in un for l in m.splitlines())
    )

def ac464():
    """Bản --fork mang id vn.jig.fork (AC-464): build-app.sh đặt CFBundleIdentifier và LSEnvironment JIG_KEYCHAIN_SERVICE của fork là vn.jig.fork; Info.plist fork (heredoc với $ID của fork, bỏ các khoá nhánh --fork Delete) không còn chữ classforme; bản thường giữ vn.classforme.jig."""
    b = read("build-app.sh")
    thuong = re.search(r"(?m)^CO=\(\);.*?\bID=([a-z.]+);", b)
    fork = re.search(r"(?m)^\(\( FORK \)\) && ID=(\S+)(?:\s+#.*)?$", b)
    kc = re.findall(r"JIG_KEYCHAIN_SERVICE=(\S+)", b)
    nhanh = b.split("if (( FORK )); then", 1)[-1].split("\nfi", 1)[0]
    xoa = re.findall(r'-c "Delete :(\w+)"', nhanh)
    hd = re.search(r"<<X\n(.*?)\nX\n", b, re.S)
    if not (thuong and fork and hd and xoa):
        return False
    pl = hd.group(1).replace("$ID", fork.group(1))
    pl = "\n".join(l for l in pl.splitlines() if not any(f"<key>{k}</key>" in l for k in xoa))
    return (
        thuong.group(1) == "vn.classforme.jig"
        and fork.group(1) == "vn.jig.fork"
        and kc == ["vn.jig.fork"]
        and "classforme" not in pl and "classforme" not in nhanh
        and "<key>CFBundleIdentifier</key><string>$ID</string>" in hd.group(1)
        and re.fullmatch(r"[a-z][a-z.]{2,60}", fork.group(1)) is not None  # keychain.py:24-25 nhận tên dịch vụ này
    )


def ac626():
    """Ký bằng identity cố định (AC-626, FR-293, FR-297): build-app.sh chỉ có một lệnh codesign ký, dùng -s "${KY:--}" (không còn -s - viết cứng), --deep để mã lồng của Sparkle cùng leaf;
    KY lấy từ JIG_KY, bản phát hành (không --kiem, không --fork) mới đọc ~/.config/jig/ky-ten và thiếu thì exit 1 TRƯỚC khi biên dịch; JIG_KY_KEYCHAIN thành --keychain;
    không --options runtime, không entitlements (không Team ID thì library validation chặn Sparkle)."""
    b = read("build-app.sh")
    ma = [l.split("#", 1)[0] for l in b.splitlines() if not l.lstrip().startswith("#")]
    ky = [l for l in ma if re.match(r"\s*codesign\b", l)]
    cong = re.search(r'(?ms)^KY=\$\{JIG_KY:-\}; KC=\(\)\nif \[\[ -z \$KY && " \$\* " != \*" --kiem "\* \]\] && \(\( ! FORK \)\); then\n(.*?)\nfi\n', b)
    return bool(
        cong and len(ky) == 1
        and re.search(r'-s "\$\{KY:--\}" "\$\{KC\[@\]\}"', ky[0]) and "--deep" in ky[0] and "--force" in ky[0]
        and not any(re.search(r"(^|\s)-s\s+-(\s|$)", l) for l in ma)
        and '"$HOME/.config/jig/ky-ten"' in cong.group(1) and "exit 1" in cong.group(1) and "print -u2" in cong.group(1)
        and b.find("if [[ -z $KY") < b.find("swiftc ")
        and re.search(r'KC=\(--keychain "\$KC"\)', b) and "JIG_KY_KEYCHAIN" in b
        and not any(t in l for l in ma for t in ("--options", "runtime", "--entitlements", "entitlements"))
    )


def ac627():
    """Chỉ phát hành bản ký bằng chứng chỉ ghim (AC-627, FR-296): phat-hanh.sh đọc vân tay ở app/ky-chung-chi.sha1 (giữ chỗ CHUA_CO thì dừng, không biến môi trường nào thay được),
    kiem_ky chặn DR có cdhash, TeamIdentifier khác «not set», DR thiếu certificate leaf = H"<sha1>"; gọi kiem_ky ngay sau codesign --verify --deep, trước goi và hdiutil;
    ghim và mở keychain jig-ky (security unlock-keychain không -p, khoá lại khi thoát) trước build-app.sh; errSecInternalComponent được giải thích; nhánh SSH cấp tty (-t)."""
    p = read("phat-hanh.sh")
    ma = "\n".join(l.split(" #", 1)[0] for l in p.splitlines() if not l.lstrip().startswith("#"))
    pin = [l.strip() for l in read("app/ky-chung-chi.sha1").splitlines() if l.strip() and not l.lstrip().startswith("#")]
    ghim = re.search(r"(?ms)^ghim\(\) \{(.*?)^\}", p)
    kiem = re.search(r"(?ms)^kiem_ky\(\) \{(.*?)^\}", p)
    i = {k: ma.find(k) for k in ("SHA=$(ghim) || exit 1", "security unlock-keychain \"$KCP\"", "zsh build-app.sh", 'codesign --verify --deep "$A"', 'kiem_ky "$A" "$SHA" || exit 1', "\ngoi ", "hdiutil create")}
    return bool(
        len(pin) == 1 and (pin[0] == "CHUA_CO" or re.fullmatch(r"[0-9a-fA-F]{40}", pin[0]))
        and ghim and kiem and all(v > 0 for v in i.values()) and sorted(i.values()) == list(i.values())
        and "CHUA_CO" in ghim.group(1) and "return 1" in ghim.group(1) and "CONTRIBUTING.md §5" in ghim.group(1) and "ky-chung-chi.sha1" in ghim.group(1)
        and not re.search(r"\$\{?JIG_\w*SHA", p)
        and "grep -qi 'cdhash'" in kiem.group(1) and "TeamIdentifier=" in kiem.group(1) and '"not set"' in kiem.group(1)
        and 'grep -qiF "certificate leaf = H\\"$S\\""' in kiem.group(1) and kiem.group(1).count("return 1") >= 4
        and "unlock-keychain -p" not in p and "security lock-keychain" in p and "errSecInternalComponent" in ma
        and "exec $E -t mac" in ma
    )


def ac629():
    """Tài liệu chứng chỉ ký (AC-629, FR-297): CONTRIBUTING §5 có lệnh tạo (CN «Jig Release Signing», không OU, codeSigning, -days 7300, -legacy), keychain jig-ky, -T /usr/bin/codesign, set-key-partition-list + errSecInternalComponent,
    bẫy list-keychains, ky-ten, ghim SHA-1 vào app/ky-chung-chi.sha1, xoá k.pem, sao lưu .p12, khôi phục, kiểm (find-identity, --kiem-ky), câu mất chứng chỉ, kiểm tay GIU=1;
    CHANGELOG [Unreleased] hay [2.2.2] nói chứng chỉ cố định, cấp quyền lần cuối, Gatekeeper, Chrome Safe Storage; Read-first giữ ý Gatekeeper và nhắc Full Disk Access;
    e2e_capnhat_mang.sh: GIU mặc định 0, không GIU thì don_ky xoá keychain thử."""
    c = read("CONTRIBUTING.md")
    p5 = re.split(r"\n## ", c.split("## 5. Phát hành", 1)[-1], maxsplit=1)[0]
    cl, rf, e = read("CHANGELOG.md"), read("app/Read-first.txt"), read("tests/e2e_capnhat_mang.sh")
    muc = next((m for m in re.split(r"\n## \[", cl) if m.startswith(("Unreleased]", "2.2.2]")) and "Jig Release Signing" in m), "")
    subj = re.findall(r'-subj "([^"]*)"', p5)
    dk = re.search(r"(?m)^don_ky\(\) \{(.*?)\}$", e, re.S)
    return bool(
        subj == ["/CN=Jig Release Signing"]
        and all(x in p5 for x in (
            "extendedKeyUsage=critical,codeSigning", "-days 7300", "pkcs12 -export -legacy", "jig-ky.keychain-db", "-T /usr/bin/codesign",
            "set-key-partition-list -S apple-tool:,apple:,codesign:", "errSecInternalComponent", "security list-keychains -d user", "~/.config/jig/ky-ten", "JIG_KY",
            'security find-certificate -c "Jig Release Signing" -Z', "app/ky-chung-chi.sha1", "CHUA_CO", "rm -f k.pem", "jig-ky.p12", "capnhat-ed25519.key",
            "**Khôi phục", "security find-identity -p codesigning", "./phat-hanh.sh --kiem-ky", "GIU=1", "don.sh",
            "Mất chứng chỉ = mọi máy mất quyền một lần, không mất đường cập nhật (vì cập nhật dựa trên khoá EdDSA)"))
        and all(x in muc for x in ("Check for Updates", "Full Disk Access", "Documents", "Downloads", "lần cuối", "Gatekeeper", "Chrome Safe Storage"))
        and "not notarized" in rf and "Open Anyway" in rf and "Full Disk Access" in rf and "one last time" in rf
        and "GIU=${GIU:-0}" in e and dk is not None and 'security delete-keychain "$KC"' in dk.group(1)
    )


CASES = {"AD-1": ad1, "AD-2": ad2, "AD-3": ad3, "AC-37": ac37, "AC-400": ac400, "AC-637": ac637, "AC-638": ac638, "AC-636": ac636, "AC-401": ac401, "AC-402": ac402, "AC-403": ac403, "AC-405": ac405, "AC-406": ac406, "AC-464": ac464, "AC-626": ac626, "AC-627": ac627, "AC-629": ac629, "AC-128": ac128, "FR-215": fr215_goi}
selected = sys.argv[1:] or list(CASES)
wrong = 0
for k in selected:
    ok = CASES[k]()
    wrong += not ok
    print(f"{k} {'OK' if ok else 'SAI'} {CASES[k].__doc__}")
sys.exit(1 if wrong else 0)
