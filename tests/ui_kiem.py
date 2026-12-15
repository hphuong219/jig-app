#!/usr/bin/env python3
"""Giữ bộ component không lệch: đọc mã nguồn, không chạy gì. Thoát 1 nếu có mục sai. Chọn đơn vị: ui_kiem.py AC-56."""
import re
import sys
from pathlib import Path
from nguon_cau import bridge_files, bridge_source, co_ma, ssh_files, ssh_js  # mã cầu: vỏ devops_cau.py + gói cau/ + cau/trang/ (ADR-2)

G = Path(__file__).resolve().parent.parent
read = lambda t: (G / t).read_text(encoding="utf8")

# FR-167: màu chỉ ở tệp theme ui/theme/midnight.css. Ngoại lệ duy nhất: 9 màu hãng của ui/brand.js (simple-icons, CC0), tệp đó không nằm trong danh sách quét.
# Mã màu được phép nằm ngoài tệp theme: (tệp, chuỗi, lý do). Thêm vào đây là nợ, phải có lý do và phải trả.
ALLOWED: list[tuple[str, str, str]] = []
BRAND_EXCEPTION = ("ui/brand.js", "9 màu thương hiệu simple-icons (FR-167, FR-168): logo chính chủ phải đúng màu hãng")
OUTSIDE_TOKEN = [*(str(f.relative_to(G)) for f in bridge_files()), *ssh_files(), "shell.html", "ui/token.css", "ui/thanh-phan.css", "ui/trang.css", "ui/mau.html", "ui/ui.css", "ui/jig.js",
                 "ssh_cm/entry.js"]
# Tên màu chỉ bắt khi đứng sau thuộc tính màu, để không nhầm với chữ thường trong mã.
ATTRIBUTES = r"(?:color|background|background-color|border(?:-[a-z]+)?|outline|fill|stroke|box-shadow)"
SAMPLES = re.compile(rf"#[0-9a-fA-F]{{3,8}}\b(?=\s*[;,)}}!'\" ])|\b(?:rgb|hsl)a?\(|(?<![\w-]){ATTRIBUTES}:\s*(?:white|black|red|green|blue|gray|grey)\b")
SKIP = re.compile(r"""\$\(['"`]#|querySelector(?:All)?\(['"`]|href=|\bid=|locator|url\("data:""")

broken_set = 0
selected = sys.argv[1:]


def check(code: str, name: str, correct: bool, add: str = ""):
    global broken_set
    if selected and code not in selected:
        return
    print(f"{'ok  ' if correct else 'HONG'} {code} {name} {add}".rstrip())
    broken_set += not correct


def stray_colors() -> list[str]:
    found = []
    for file in OUTSIDE_TOKEN:
        for number, line in enumerate(read(file).splitlines(), 1):
            for m in SAMPLES.finditer(line):
                before = line[max(0, m.start() - 24):m.start()]
                if SKIP.search(before) or re.search(r"[\s,>+~(]$", before) and line[m.end():m.end() + 1] in "{,:":
                    continue  # bộ chọn CSS hay JS kiểu #abc, không phải màu
                if any(t == file and c in line for t, c, _ in ALLOWED):
                    continue
                found.append(f"{file}:{number} {m.group(0)}")
    return found


def token(block_item: str) -> dict[str, str]:
    return {k: v.strip() for k, v in re.findall(r"(--[\w-]+):\s*([^;]+);", block_item)}


def midnight() -> dict[str, str]:
    """FR-167, Q-M9: một theme Midnight. Bảng token = ui/theme/midnight.css cộng bí danh 1.22 của ui/token.css (chỉ var(), không màu)."""
    theme = token(re.sub(r"/\*.*?\*/", "", read("ui/theme/midnight.css"), flags=re.S))
    return {**theme, **token(re.sub(r"/\*.*?\*/", "", read("ui/token.css"), flags=re.S).split("@media")[0])}


def theme_block(file: str, ten: str) -> dict[str, str]:
    """Token màu của khối html[data-theme="<ten>"] trong một tệp theme (bỏ token trang trí --fr-*), cộng bí danh 1.22 của ui/token.css."""
    s = re.sub(r"/\*.*?\*/", "", read(file), flags=re.S)
    i = s.index(f'html[data-theme="{ten}"]')
    block = s[s.index("{", i) + 1:s.index("\n}", i)]
    own = {k: v for k, v in token(block).items() if not k.startswith("--fr-")}
    return {**own, **token(re.sub(r"/\*.*?\*/", "", read("ui/token.css"), flags=re.S).split("@media")[0])}


def decode(table: dict[str, str], name: str, base: str = "--surface") -> str:
    """Màu đặc #RRGGBB của token: lần theo var(); màu có kênh alpha (#RRGGBBAA, như -soft) trộn lên nền base như trình duyệt vẽ."""
    v = table[name]
    while v.startswith("var("):
        v = table[v[4:-1]]
    if re.fullmatch(r"#[0-9a-fA-F]{8}", v):
        a, b = int(v[7:9], 16) / 255, decode(table, base)
        return "#" + "".join(f"{round(int(v[i:i + 2], 16) * a + int(b[i:i + 2], 16) * (1 - a)):02X}" for i in (1, 3, 5))
    return v


def luminance(h: str) -> float:
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    a, b, d = (x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
    return 0.2126 * a + 0.7152 * b + 0.0722 * d


def contrast(a: str, b: str) -> float:
    x, y = sorted((luminance(a), luminance(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


# AC-56: một nguồn
stray = stray_colors()
check("AC-56", "không có mã màu rời ngoài ui/token.css", not stray, " ".join(stray[:8]))
check("AC-56", "danh sách cho phép có lý do", all(len(x) == 3 and x[2] for x in ALLOWED), f"{len(ALLOWED)} mục")
bridge, frame, part, page, sample = bridge_source() + "".join(read(f) for f in ssh_files()), read("shell.html"), read("ui/thanh-phan.css"), read("ui/trang.css"), read("ui/mau.html")
PAGES_HTML = sorted(G.glob("man/*/trang/*.html")) + sorted(G.glob("man/*/trang/*/*.html"))  # Jig Midnight: trang của màn dựng lại nhúng __MIDNIGHT__ (ui/theme + ui.css), trang 1.22 còn lại nhúng __CSS__
no_shared = [str(f.relative_to(G)) for f in PAGES_HTML if "<style>__CSS__" not in f.read_text(encoding="utf8") and "<style>__MIDNIGHT__" not in f.read_text(encoding="utf8")]
check("AC-56", "các trang Công cụ và Khung đều nhúng bộ dùng chung (1.22: __CSS__; Midnight: __MIDNIGHT__)", len(PAGES_HTML) >= 8 and not no_shared and "/*__UI__*/" in frame and 'replace("/*__UI__*/", pages.UI)' in bridge, " ".join(no_shared))
check("AC-56", "Khung không tự khai token", ":root{" not in frame and ":root {" not in frame and "--bg:" not in frame)
b = read("build-app.sh")
check("AC-115", "màn SSH nằm ở man/ssh/trang/ (FR-215): cầu ghép HTML, CSS và các module js/ (FR-72), app chép đủ, make check kiểm cú pháp từng module",
      all((G / f).is_file() for f in ssh_files()) and "PAGE_SSH = \"\"\"" not in bridge_source()
      and '"__SSH_CSS__"' in bridge_source() and '"__SSH_JS__"' in bridge_source() and "__SSH_" not in read("man/ssh/trang/ssh.css") + ssh_js()
      and "rsync -a --exclude tests/ --exclude __pycache__/ --exclude README.md --exclude TESTS man nguon" in b and "for f in man/ssh/trang/js/*.js; do node --check" in read("Makefile"))
check("AC-56", "gói app có đủ CSS, không có trang tham khảo", all(t in b for t in ("ui/token.css", "ui/thanh-phan.css", "ui/trang.css")) and "mau.html" not in b)
check("AC-56", "CSP giữ nguyên: không mở style từ tệp", "style-src 'unsafe-inline';" in bridge)
has = set(re.findall(r"\.(j-[\w-]+)", part))
correct = set(re.findall(r"\bj-[a-z]+(?:-[a-z]+)*(?:--[a-z-]+)?", re.sub(r"--ic-[\w-]+", "", bridge + frame)))
check("AC-56", "mọi class j-* đang dùng đều có định nghĩa", correct <= has, " ".join(sorted(correct - has)))
check("AC-56", "mọi component có mặt ở trang tham khảo", all(c in sample for c in has), " ".join(sorted(c for c in has if c not in sample)))
# AC-392: bỏ kiểm «chốt FR-18: ô secret vẫn che, nút Show vẫn đổi lớp» — nó soi trang Secrets 1.22 (secret.js) đã gỡ; màn Midnight (sm.js) hiện value thẳng (M-SM12),
# chưa có che + Show từng field. Trả lại ở AC-384/AC-385 (che value PROD, Show từng field).
check("AC-56", "thanh-phan.css có hover, focus, disabled", all(t in part for t in (":hover", ":focus", ":disabled")))
light = dark = midnight()
GRANTS = [("--ink", "--surface", 7), ("--ink", "--bg", 7), ("--muted", "--surface", 4.5), ("--muted", "--bg", 4.5), ("--accent-ink", "--accent-soft", 4.5), ("--accent-ink", "--surface", 4.5), ("--on-accent", "--accent", 4.5), ("--on-nang", "--nang", 4.5),
       ("--nang", "--nang-soft", 4.5), ("--ok", "--ok-soft", 4.5), ("--vua", "--vua-soft", 4.5), ("--t-kw", "--surface", 4.5), ("--t-str", "--surface", 4.5), ("--t-num", "--surface", 4.5), ("--t-cmt", "--surface", 4.5), ("--t-fn", "--surface", 4.5), ("--t-type", "--surface", 4.5), ("--t-prop", "--surface", 4.5)]
# Cặp thêm ở FR-61: chữ trên nền hover/code/bg mà component dùng, và viền điều khiển, vòng focus đạt 3:1 (WCAG 1.4.11)
GRANTS += [("--ink", "--hover", 4.5), ("--ink", "--code", 4.5), ("--muted", "--hover", 4.5), ("--muted", "--code", 4.5), ("--accent-ink", "--bg", 4.5), ("--accent-ink", "--code", 4.5),
           ("--nang", "--surface", 4.5), ("--nang", "--bg", 4.5), ("--vua", "--surface", 4.5), ("--vua", "--bg", 4.5), ("--ok", "--surface", 4.5), ("--ok", "--bg", 4.5),
           ("--vien-dk", "--surface", 3), ("--vien-dk", "--bg", 3), ("--accent", "--surface", 3), ("--accent", "--bg", 3)]
# AC-160: huy hiệu số trên thanh hoạt động, chữ trên nền mục đang chọn (thanh hoạt động, Cây tệp)
GRANTS += [("--on-ok", "--ok", 4.5), ("--ink", "--select", 4.5), ("--accent-ink", "--select", 4.5)]
GRANTS += [(f"--tm-{t}", "--tm-background", 3) for t in ("red", "green", "yellow", "blue", "magenta", "cyan", "brightRed", "brightGreen", "brightYellow", "brightBlue", "brightMagenta", "brightCyan")] + [("--tm-foreground", "--tm-background", 7)]
# Q-M12 (M-K8): chữ phụ --ink-3 và viền ô nhập --line-control nâng vừa đủ sàn; chữ Midnight trên mọi bề mặt
GRANTS += [("--ink-3", "--surface-3", 4.5), ("--ink-3", "--surface", 4.5), ("--ink-2", "--surface-3", 4.5), ("--line-control", "--surface-3", 3), ("--line-control", "--surface", 3),
           ("--ok-ink", "--ok-soft", 4.5), ("--warn-ink", "--warn-soft", 4.5), ("--err-ink", "--err-soft", 4.5), ("--info-ink", "--info-soft", 4.5), ("--run-ink", "--run-soft", 4.5)]
frost = {**light, **theme_block("ui/theme/frost.css", "frost")}  # F-V1: Frost trên nền token không phải màu của Midnight (font, cỡ: chung)
for name, table in (("Midnight", light), ("Frost", frost)):
    poor = [f"{a}/{c} {contrast(decode(table, a), decode(table, c)):.2f}<{m}" for a, c, m in GRANTS if contrast(decode(table, a), decode(table, c)) < m]
    check("AC-56", f"tương phản chữ và nền đạt ở theme {name}", not poor, " ".join(poor))

# AC-260: bộ token đúng tên và giá trị prototype/theme/midnight.css; chỉ lệch có mã §9 (M-K8 --ink-3, --line-control; M-K5 --t-*, --tm-*;
# M-K12 (D-F9, PRD theme Frost 2026-12-14): Midnight đen trung tính, giá trị mới ghi ở MK12; bản prototype gốc không sửa)
MK12 = {"--bg": "#08080A", "--bg-grad": "radial-gradient(1200px 600px at 85% -10%, #1C1C1F 0%, transparent 60%), radial-gradient(900px 500px at -10% 110%, #141416 0%, transparent 55%), #08080A",
        "--rail": "#0B0B0D", "--surface": "#111113", "--surface-2": "#17171A", "--surface-3": "#1E1E21", "--overlay": "#050506CC", "--glass": "#141416E6",
        "--line": "#232326", "--line-strong": "#303033", "--ink": "#ECECEE", "--ink-2": "#ABABAE", "--ink-3": "#8C8C8F", "--ink-inv": "#0B0B0D", "--on-accent": "#0B0B0D",
        "--idle": "#7A7A7D", "--idle-soft": "#7A7A7D1F", "--brand-tile": "#ECECEE", "--scroll": "#363639", "--skeleton-a": "#18181B", "--skeleton-b": "#262629", "--selection": "#FFFFFF33"}
proto = token(re.sub(r"/\*.*?\*/", "", read("docs/prds/prd-jig-midnight-prototype-2026-11-30/prototype/theme/midnight.css"), flags=re.S))
mine = token(re.sub(r"/\*.*?\*/", "", read("ui/theme/midnight.css"), flags=re.S))
sai = [k for k in proto if " ".join(mine.get(k, "").split()) != " ".join(MK12.get(k, proto[k]).split())]
them = sorted(k for k in mine if k not in proto and k != "--line-control" and not k.startswith(("--t-", "--tm-")))
check("AC-260", "token Midnight đúng tên và giá trị prototype, chỉ lệch M-K8 (--ink-3, --line-control), M-K5 (--t-*, --tm-*), M-K12 (đen trung tính)",
      not sai and not them and mine.get("--line-control") == "#6A6A6D" and "M-K12" in read("ui/theme/midnight.css"), f"sai {sai} thêm {them}")

# F-V6 (M-K12): Midnight không còn sắc lam ở nền, viền, chữ phụ, terminal nền: mọi mã màu của các token này có R, G, B lệch nhau ≤ 3
TRUNG_TINH = ["--bg", "--bg-grad", "--rail", "--surface", "--surface-2", "--surface-3", "--overlay", "--glass", "--line", "--line-strong", "--line-control", "--ink", "--ink-2", "--ink-3",
              "--ink-inv", "--idle", "--idle-soft", "--brand-tile", "--scroll", "--skeleton-a", "--skeleton-b", "--selection", "--t-cmt", "--tm-background", "--tm-foreground", "--tm-cursor",
              "--tm-cursorAccent", "--tm-selectionBackground", "--tm-black", "--tm-white", "--tm-brightBlack", "--tm-brightWhite"]
def lam(v: str) -> bool:
    return any(max(c) - min(c) > 3 for c in ([int(h[i:i + 2], 16) for i in (0, 2, 4)] for h in re.findall(r"#([0-9a-fA-F]{6})", v)))
xanh = [k for k in TRUNG_TINH if k not in mine or lam(mine[k])]
check("F-V6", "Midnight đen trung tính (M-K12): nền, rail, surface, viền, chữ, overlay, glass, skeleton, scroll, selection, nền terminal R≈G≈B (lệch ≤ 3); nhấn indigo giữ",
      not xanh and mine.get("--accent") == "#7C8CFF", " ".join(xanh))

# F-V1: Frost có ĐÚNG bộ khoá màu của Midnight (thiếu khoá thì rơi về Midnight qua :root), không khai lại token không phải màu, --on-accent tối, terminal nền = --bg
mk = set(theme_block("ui/theme/midnight.css", "midnight")) - set(token(read("ui/token.css")))
fk = set(theme_block("ui/theme/frost.css", "frost")) - set(token(read("ui/token.css")))
KHONG_MAU = {k for k in mk if k.startswith(("--font", "--mono", "--fs-", "--s-", "--r-", "--h-", "--rail-w", "--ease", "--d-"))}
check("F-V1", "ui/theme/frost.css: đúng bộ khoá màu của midnight.css (kể cả --t-*, 21 --tm-*), không khai token không phải màu",
      fk == mk - KHONG_MAU and 'html[data-theme="frost"]' in read("ui/theme/frost.css"), f"thiếu {sorted(mk - KHONG_MAU - fk)} thừa {sorted(fk - (mk - KHONG_MAU))}")
# F-V1-Q4 (Authority 2026-12-15 Q4: Frost đổi cả cỡ, bố cục như zip): ngoài khối màu, frost.css được có MỘT khối hình học html[data-theme="frost"] riêng, chỉ thang chữ
# --fs-*, cao nút/ô nhập --h-btn, --h-btn-sm, --h-input và --rail-w; không font (Q3 font hệ thống), không --s-*, --r-*, --d-*, --ease (khung_midnight đọc --ease/--d-* tệp đầu)
_fr = re.sub(r"/\*.*?\*/", "", read("ui/theme/frost.css"), flags=re.S)
_khoi = [m.group(1) for m in re.finditer(r'(?m)^html\[data-theme="frost"\]\s*\{(.*?)\n\}', _fr, re.S)]
_hh = set(token(_khoi[1])) if len(_khoi) == 2 else set()
_cho = {"--fs-xs", "--fs-sm", "--fs-md", "--fs-lg", "--fs-xl", "--fs-2xl", "--h-btn", "--h-btn-sm", "--h-input", "--rail-w"}
check("F-V1", "ui/theme/frost.css: đúng hai khối html[data-theme=\"frost\"] (màu, rồi hình học F-V1-Q4); khối hình học chỉ có --fs-*, --h-btn*, --h-input, --rail-w",
      len(_khoi) == 2 and bool(_hh) and _hh <= _cho and not (set(token(_khoi[0])) & _cho), f"{len(_khoi)} khối, thừa {sorted(_hh - _cho)}")
check("F-V1", "Frost: --on-accent tối trên nhấn trắng, --tm-background = --bg, --accent-ink khác --ink, hai đầu --accent-grad chênh ≥ 1.5:1, skeleton khác surface",
      contrast(decode(frost, "--on-accent"), decode(frost, "--accent")) >= 7 and frost["--tm-background"] == frost["--bg"] and frost["--accent-ink"] != frost["--ink"]
      and contrast(*re.findall(r"#[0-9A-Fa-f]{6}", frost["--accent-grad"])[::2][:2]) >= 1.5 and frost["--skeleton-a"] != frost["--surface"]
      and all(contrast(decode(frost, f"--tm-{t}"), frost["--tm-background"]) >= 4.5 for t in ("foreground", "red", "green", "yellow", "blue", "magenta", "cyan", "white", "brightBlack")))
check("AC-260", "ui/ui.css là component của prototype trong @layer ui; viền .input, .select, .check dùng --line-control (M-K8)",
      read("ui/ui.css").count("@layer ui {") == 1 and ".input,.select{height:var(--h-input);padding:0 var(--s-5);border-radius:var(--r-3);border:1px solid var(--line-control)" in read("ui/ui.css")
      and "border:1.5px solid var(--line-control)" in read("ui/ui.css"))
check("AC-260", "token 1.22 chỉ còn là bí danh: ui/token.css không khai màu, không có cặp sáng/tối", "prefers-color-scheme" not in read("ui/token.css") and not re.search(r"#[0-9a-fA-F]{6}\b", read("ui/token.css")))
check("AC-260", "ngoại lệ màu hãng có lý do và chỉ ở ui/brand.js", bool(BRAND_EXCEPTION[1]) and len(re.findall(r'c: "#[0-9A-F]{6}"', read(BRAND_EXCEPTION[0]))) == 9)

# AC-314, AC-315, AC-316 (M-K9, M-K10 ở PRD Midnight §9): icon() không có width/height, nên svg chỉ có cỡ khi ui.css ghim theo ngữ cảnh
uicss = re.sub(r"/\*.*?\*/", "", read("ui/ui.css"), flags=re.S)
check("AC-314", "svg con trực tiếp của .callout có cỡ 16px, không co (M-K9; thiếu thì tam giác của .ag-note to cả trăm px)",
      ".callout>svg{width:16px;height:16px;flex:none;margin-top:1px}" in uicss)
check("AC-315", "luật 40px của .empty chỉ trúng icon minh hoạ (.empty>svg), nút trong .empty giữ .btn svg 15px (M-K10)",
      ".empty>svg{width:40px;height:40px;opacity:.6}" in uicss and not re.search(r"\.empty\s+svg\s*[{,]", uicss) and ".btn svg{width:15px;height:15px;flex:none}" in uicss)
check("AC-316", "trang màn trong iframe cuộn được: .view con trực tiếp của body cao 100% (body của trang là overflow:hidden)",
      "body>.view{height:100%}" in uicss and bool(re.search(r"\nbody\{[^}]*overflow:hidden", uicss)))

# AC-116: sàn kích thước FR-61, đọc từ token và từ luật component
px = lambda name: float(re.fullmatch(r"([\d.]+)px", light[name]).group(1))
co = {k: px(k) for k in light if k.startswith("--co-")}
check("AC-116", "chữ thân ≥ 14px", px("--co-than") >= 14, f"--co-than:{light['--co-than']}")
check("AC-116", "mọi cỡ chữ khác ≥ 12px", min(co.values()) >= 12, " ".join(f"{k}:{v:g}" for k, v in co.items() if v < 12))
check("AC-116", "hàng danh sách ≥ 28px, nút ≥ 32px, vùng bấm nút biểu tượng nhỏ ≥ 28px",
      px("--cao-hang") >= 28 and px("--cao-nut") >= 32 and px("--cao-ic") >= 28, f"--cao-hang:{light['--cao-hang']} --cao-nut:{light['--cao-nut']} --cao-ic:{light['--cao-ic']}")
check("AC-116", "thanh tab chứa được tab con và nút đóng", px("--cao-thanh") >= px("--cao-hang") + 4 and px("--cao-phu") >= px("--cao-hang") + 4)
rule = lambda selector: re.search(re.escape(selector) + r"\{([^}]*)\}", part).group(1)
check("AC-116", "component lấy chiều cao từ token: nút, nút biểu tượng, ô nhập, hàng, mục menu, nút đóng tab",
      "height:var(--cao-nut)" in rule(".j-nut") and "width:var(--cao-nut)" in rule(".j-nut--icon") and "height:var(--cao-nut)" in rule(".j-o")
      and "min-height:var(--cao-hang)" in rule(".j-hang") and "height:var(--cao-nut)" in rule(".j-menu button")
      and "width:var(--cao-ic)" in rule(".j-tab-x") and "height:var(--cao-ic)" in rule(".j-tab-x") and "height:var(--cao-hang)" in rule(".j-tab--nho"))
literal = [f"{t}: {m.group(0)}" for t in ("ui/thanh-phan.css", "ui/trang.css") for m in re.finditer(r"(?:font-size:|font:[^;}]*?)(\d+(?:\.\d+)?)px", read(t)) if float(m.group(1)) < 12]
check("AC-116", "ui/ không ghim cỡ chữ dưới 12px ngoài token", not literal, " ".join(literal))
check("AC-116", "ô nhập có viền điều khiển 3:1", "border:1px solid var(--vien-dk)" in rule(".j-o"))

# AC-57: Khung và thanh công cụ gọn
ssh_src = "".join(read(f) for f in ssh_files())  # AC-392: chỉ tìm trong mã SSH (thanh công cụ tệp); sm.js của Secrets cũng có bar.append(
version = ssh_src[ssh_src.index("bar.append("):].split(";")[0]
check("AC-57", "thanh công cụ tệp không còn Find, Wrap, cỡ chữ, Download, Reload from Host", not any(t in version for t in ("nut('", "mTim", "mNho", "mTo", "mTai", "nap2", "nutNgat")) and "b.nutThem" in version)
for t, reason in (("'Toggle Word Wrap'", "Wrap"), ("'Decrease Editor Text Size'", "cỡ chữ nhỏ"), ("'Increase Editor Text Size'", "cỡ chữ lớn"), ("'Download File'", "tải về"), ("'Reload File from Host'", "lấy bản trên Host"), ("'Toggle Hidden Files'", "tệp ẩn")):
    check("AC-57", f"Bảng lệnh có đường cho {reason}", t in frame)
check("AC-57", "Reload from Host khi có thay đổi chưa lưu vẫn hỏi (FR-69 thay haiLan bằng hộp thoại), kể cả từ Bảng lệnh", co_ma(bridge, "roi(()=>(coDoi(b)?hoiTep(b,'lay'):napTrang(h,b)))") and co_ma(bridge, "if(!n||n.style.display==='none')return;n.click()}"))
head = read("man/ssh/trang/ssh.html").split('id="cum"', 1)[1].split('<div class="pn-than"', 1)[0]  # FR-64 thay chốt cũ của AC-57 (Disconnect là nút biểu tượng); AC-150 gộp thanh Phiên thành cụm #cum trên hàng tab
check("AC-118", "thanh trên màn SSH chỉ còn nút chữ và menu Session (SM-15): không nút biểu tượng, Disconnect và End on Host nằm trong menu",
      "j-nut--icon" not in head and 'id="t-ngat"' not in head and 'id="t-het"' not in head and 'id="t-menu" aria-haspopup="menu"' in head and 'role="menu"' in head)
# AC-122 thay chốt cũ của AC-57 (tab terminal chung thanh với tab Host): FR-65 đưa hàng tab terminal lên hàng Tab tệp hay về panel, iframe ttyd không đổi chỗ trong DOM
check("AC-122", "hàng tab terminal đổi chỗ theo bố cục, iframe ttyd đứng yên trong #khung và đặt toạ độ qua biến CSS",
      co_ma(bridge, "cho=ed?$('#ed-dau'):$('#pn-dau')") and co_ma(bridge, "#khung>iframe{position:absolute;left:var(--tm-x") and co_ma(bridge, "h.style.setProperty('--tm-'+n"))
check("AC-122", "panel terminal: kéo đường kẻ 120 px tới hết vùng, nhớ chiều cao; bố cục nhớ theo từng Host", co_ma(bridge, "Math.max(120,h0-(v.clientY-y0))") and co_ma(bridge, "nhoGhi('jig-panel-cao',PN_CAO)") and co_ma(bridge, "nhoGhi('jig-bo-cuc',BO)"))
check("AC-57", "body trang terminal không cuộn được, Panel thu lại không đẩy terminal khỏi khung", "body{overflow:clip!important}" in read("app/phim.js") and "terminal-container" in read("app/phim.js"))
# AC-121 thay chốt "ô đường dẫn giữ phần cuối" của AC-57: FR-62 đổi ô đường dẫn thành breadcrumb cắt ở giữa
check("AC-121", "thanh bên là hàng Host (chuyển Phiên, Open Host…) rồi Explorer; không ô tìm, không danh sách mọi Host; trang SSH không còn hàng tab Host (FR-62 sửa 25/11)", 'id="ssh-tim"' not in frame and 'id="ssh-ds"' not in frame and 'id="hp-nut" aria-haspopup="menu"' in frame and "mucHp('Open Host…'" in frame and 'id="htabs"' not in read("man/ssh/trang/ssh.html"))
check("AC-121", "breadcrumb giữ đoạn đầu và cuối, gộp đoạn giữa thành …, rê thấy đường đầy đủ", "vet.title = d" in frame and "{ ten: '…', duong: an[an.length - 1].duong" in frame and "vet.scrollWidth > vet.clientWidth + 1" in frame)
check("AC-121", "thanh bên kéo rộng 220 đến 520 px và nhớ", "Math.min(520, Math.max(220, w0 + (goc0.classList.contains('ben-phai') ? x0 - v.clientX : v.clientX - x0)))" in frame and "localStorage.setItem('ssh-rong'" in frame and "--rong-nav:" in read("ui/token.css"))
check("AC-121", "tên bị cắt hiện đủ sau ≤ 500 ms; mọi thao tác của Explorer có trong menu … bằng chữ", "}, 350); });" in frame and all(f'id="{i}"' in frame for i in ("st-an-muc", "st-len", "st-moi-muc", "st-len-muc", "st-tep-muc", "st-tm-muc")))
check("FR-168", "rail như prototype: lưới .app rộng --rail-w 72 px rồi vùng main (AC-57 cũ ghim 52 px)", ".app{display:grid;grid-template-columns:var(--rail-w) minmax(0,1fr);height:100vh}" in read("ui/ui.css")
      and "--rail-w: 72px" in read("ui/theme/midnight.css") and '<div class="app" id="app">' in frame)

# AC-58: terminal theo theme
check("AC-58", "ttyd không ghim màu, theme đi qua query từ token", "SSH_MAU" not in bridge and co_ma(bridge, "k.url+'?theme='") and co_ma(bridge, "getPropertyValue('--tm-'+t)"))
items = [t.strip().strip("'") for t in re.search(r"const MAU_TM\s*=\s*\[(.*?)\]", bridge, re.S).group(1).split(",") if t.strip()]  # định dạng Biome: một dòng hay nhiều dòng
check("AC-58", "đủ token terminal cho mọi khoá theme (Midnight và Frost)", all(f"--tm-{t}" in light and f"--tm-{t}" in frost for t in items) and len(items) == 21)
check("AC-58", "đổi theme hệ thống thì terminal đổi theo", co_ma(bridge, "matchMedia('(prefers-color-scheme: dark)').addEventListener('change'") and co_ma(bridge, "f.src=urlTerm(k)"))
check("AC-58", "xterm không chừa chỗ thanh cuộn và không phủ cỡ khi đổi kích thước", '"scrollback=0"' in bridge and '"disableResizeOverlay=true"' in bridge and bridge.index('"scrollback=0"') < bridge.index('"fontSize=13"'))
sys.exit(1 if broken_set else 0)
