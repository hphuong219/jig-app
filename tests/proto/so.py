#!/usr/bin/env python3
"""tests/proto/so.py — so hai JSON của tests/proto/probe.js (prototype ‖ Jig) theo PRD Jig Midnight §8, trừ dòng §9 theo mã M-….

    python3 tests/proto/so.py <tệp .json của tests/proto/chay.cjs> [--json] [--nguon-app=<thư mục bản chép prototype>]

--nguon-app: tự kiểm công cụ (tests/proto/tu_kiem.sh), bên app là bản chép prototype nên chữ tĩnh của bên app đọc từ bản chép đó.

In ba nhóm cho mỗi cỡ cửa sổ (1440×900, 1180×760): CHỈ PROTOTYPE CÓ, CHỈ APP CÓ, KHÁC CHỮ (và KHÁC SỐ cho mốc kích thước cố định của khung).
- P1 anatomy: khoá đường đi của phần tử có lớp hay data-id (anh em liên tiếp cùng khoá gộp một: danh sách sinh từ dữ liệu không đếm), số cột lưới.
- P2 nhãn: chữ trên màn, placeholder, data-tip, aria-label, title; mỗi dãy số đổi thành «#» trước khi so (số là dữ liệu). Chỉ so chuỗi TĨNH: chuỗi có nguyên văn trong mã nguồn của bên đó
  (prototype/*.js, screens/<màn>.js; Jig: shell.html, ui/, man/<màn>/trang/), để dữ liệu giả của prototype và dữ liệu thật của cầu không thành lệch.
  Cặp gần giống (difflib ≥ 0.75) thành KHÁC CHỮ.
- Icon: tên trong LINE (ui/jig.js) hay BRAND (ui/brand.js) gắn với chỗ dùng.
- P4: chạy ở trạng thái nào thì JSON ghi trạng thái đó; lớp phủ (hộp, palette, popover, toast) so tiêu đề, nút, ô nhập, anatomy.
Miễn trừ: tests/proto/mien_tru.json {"M-…": ["regex", …]}; mã phải có trong bảng §9 của PRD. Dòng khớp regex được trừ và đếm theo mã.
Thoát 0 khi không còn lệch ngoài §9, 1 khi còn, 2 khi đầu vào hỏng."""

from __future__ import annotations

import difflib
import json
import re
import sys
from pathlib import Path

G = Path(__file__).resolve().parent.parent.parent
PRD = G / "docs/prds/prd-jig-midnight-prototype-2026-11-30"
PROTO = PRD / "prototype"
SIZES = ("1440x900", "1180x760")


def icon_names() -> dict[str, str]:
    """Dấu vân tay (như probe.js) → tên icon. LINE từ ui/jig.js, BRAND từ ui/brand.js."""
    out = {}
    jig = (G / "ui/jig.js").read_text(encoding="utf-8")
    body = jig[jig.index("export const LINE = {"):]
    body = body[: body.index("\n};")]
    for a, b, svg in re.findall(r"^\s+(?:'([\w-]+)'|(\w+)): '(.*)',(?: //[^\n]*)?$", body, re.M):
        # probe đọc innerHTML: trình duyệt viết <path …/> thành <path …></path>. Hai tên cùng hình (wrap chép edit, D-07): giữ tên đầu
        svg = re.sub(r"<(\w+)([^<>]*?)\s*/>", r"<\1\2></\1>", svg)
        out.setdefault(re.sub(r"\s+", " ", svg).strip()[:60], a or b)
    for name, d in re.findall(r'^\s+"(\w+)": \{ c: "#\w+", d: "([^"]+)"', (G / "ui/brand.js").read_text(encoding="utf-8"), re.M):
        out[d[:40]] = "brand:" + name
    return out


def source_text(side: str, man: str, proto: Path = PROTO) -> str:
    """Mã nguồn của một bên, để biết chuỗi nào là chữ tĩnh (không phải dữ liệu). proto: thư mục prototype (tự kiểm: bản chép)."""
    files: list[Path] = []
    if side == "proto":
        files += [proto / "app.js", proto / "index.html"]
        if man != "khung":
            files += [proto / "screens" / f"{man}.js"]
    else:
        files += [G / "shell.html", *sorted((G / "ui").glob("*.js")), *sorted((G / "ui").glob("*.html"))]
        if man != "khung":
            d = G / "man" / man / "trang"
            files += sorted(p for p in d.rglob("*") if p.suffix in (".js", ".html") and "vendor" not in p.parts) if d.is_dir() else []
    return "\n".join(p.read_text(encoding="utf-8") for p in files if p.is_file())


def exemptions() -> dict[str, list[re.Pattern]]:
    f = Path(__file__).with_name("mien_tru.json")
    raw = json.loads(f.read_text(encoding="utf-8")) if f.exists() else {}
    prd = (PRD / "prd.md").read_text(encoding="utf-8")
    sec9 = prd[prd.index("## 9. Miễn trừ"): prd.index("## 10.")]
    bad = [k for k in raw if not k.startswith("_") and f"| {k} |" not in sec9]
    if bad:
        print(f"HONG mien_tru.json có mã không nằm trong §9 của PRD: {', '.join(bad)}")
        sys.exit(2)
    return {k: [re.compile(p) for p in v] for k, v in raw.items() if not k.startswith("_")}


def so_hoa(label: str) -> str:
    """Số trong nhãn là dữ liệu (đếm, mã build, độ trễ, user_8297 của log giả): so nhãn sau khi đổi mỗi dãy số thành «#»."""
    return re.sub(r"\d+", "#", label)


def static(label: str, src: str) -> bool:
    t = label.strip()
    if len(t) < 2 or not re.search(r"[A-Za-z]", t):
        return False
    if t in src:
        return True
    # chuỗi ghép từ mảnh tĩnh và dữ liệu: mọi mảnh chữ dài ≥ 4 có trong mã
    parts = [p for p in re.split(r"[\d:#/·•,()]+", t) if len(p.strip()) >= 4]
    return bool(parts) and all(p.strip() in src for p in parts)


def compare(p: dict, a: dict, man: str, names: dict, src_p: str, src_a: str) -> list[tuple[str, str, str, str]]:
    """[(nhóm, khoá, prototype, app)]; nhóm: chi_proto, chi_app, khac_chu, khac_so."""
    out: list[tuple[str, str, str, str]] = []
    nm = lambda ic: (names.get(ic.get("fp", ""), "?" + ic.get("fp", "")[:16]) + (":disc" if ic.get("disc") else "")) if ic else "-"
    kp, ka = p.get("khung"), a.get("khung")
    if kp and ka:
        if kp.get("app") and ka.get("app"):
            for f in ("disp", "cols", "first"):
                if kp["app"][f] != ka["app"][f]:
                    out.append(("khac_so", f".app {f}", str(kp["app"][f]), str(ka["app"][f])))
        elif kp.get("app"):
            out.append(("chi_proto", ".app", "", ""))
        if abs(kp["rail"]["rect"][2] - ka["rail"]["rect"][2]) > 1:
            out.append(("khac_so", ".rail width", str(kp["rail"]["rect"][2]), str(ka["rail"]["rect"][2])))
        ip, ia = {x["id"]: x for x in kp["items"]}, {x["id"]: x for x in ka["items"]}
        if [x["id"] for x in kp["items"]] != [x["id"] for x in ka["items"] if x["id"] in ip]:
            out.append(("khac_chu", "rail thứ tự", " ".join(x["id"] for x in kp["items"]), " ".join(x["id"] for x in ka["items"])))
        for i in ip.keys() - ia.keys():
            out.append(("chi_proto", f".rail-item[data-id={i}]", ip[i]["label"], ""))
        for i in ia.keys() - ip.keys():
            out.append(("chi_app", f".rail-item[data-id={i}]", "", ia[i]["label"]))
        for i in ip.keys() & ia.keys():
            x, y = ip[i], ia[i]
            for f in ("label", "tip", "tag"):
                if x[f] != y[f]:
                    out.append(("khac_chu", f".rail-item[data-id={i}] {f}", x[f], y[f]))
            if nm(x["icon"]) != nm(y["icon"]):
                out.append(("khac_chu", f".rail-item[data-id={i}] icon", nm(x["icon"]), nm(y["icon"])))
            for j, f in ((2, "width"), (3, "height")):
                if abs(x["rect"][j] - y["rect"][j]) > 1:
                    out.append(("khac_so", f".rail-item[data-id={i}] {f}", str(x["rect"][j]), str(y["rect"][j])))
            if x["icon"] and y["icon"] and abs(x["icon"]["rect"][2] - y["icon"]["rect"][2]) > 1:
                out.append(("khac_so", f".rail-item[data-id={i}] icon size", str(x["icon"]["rect"][2]), str(y["icon"]["rect"][2])))
        if bool(kp["ws"]) != bool(ka["ws"]):
            out.append(("chi_proto" if kp["ws"] else "chi_app", ".rail-ws", (kp["ws"] or {}).get("tip", ""), (ka["ws"] or {}).get("tip", "")))
        elif kp["ws"]:
            for j, f in ((2, "width"), (3, "height")):
                if abs(kp["ws"]["rect"][j] - ka["ws"]["rect"][j]) > 1:
                    out.append(("khac_so", f".rail-ws {f}", str(kp["ws"]["rect"][j]), str(ka["ws"]["rect"][j])))
            if (len(kp["ws"]["text"]) == 1) != (len(ka["ws"]["text"]) == 1):
                out.append(("khac_chu", ".rail-ws chữ (một chữ cái)", kp["ws"]["text"], ka["ws"]["text"]))
            if bool(re.fullmatch(r".+ — switch workspace", kp["ws"]["tip"])) != bool(re.fullmatch(r".+ — switch workspace", ka["ws"]["tip"])):
                out.append(("khac_chu", ".rail-ws data-tip", kp["ws"]["tip"], ka["ws"]["tip"]))
        if kp["sep"] != ka["sep"]:
            out.append(("chi_proto" if kp["sep"] else "chi_app", ".rail-sep", "", ""))
        tp, ta = kp.get("topbar"), ka.get("topbar")
        if bool(tp) != bool(ta):
            out.append(("chi_proto" if tp else "chi_app", ".topbar", "", ""))
        elif tp:
            if abs(tp["rect"][3] - ta["rect"][3]) > 1:
                out.append(("khac_so", ".topbar height", str(tp["rect"][3]), str(ta["rect"][3])))
            cp, ca = (tp.get("crumb") or {}).get("parts", []), (ta.get("crumb") or {}).get("parts", [])
            if cp != ca:
                out.append(("khac_chu", "#crumb cấu trúc", " ".join(cp), " ".join(ca)))
            rp, ra = {f"{x['k']} {x['text']}" for x in tp["right"]}, {f"{x['k']} {x['text']}" for x in ta["right"]}
            for x in sorted(rp - ra):
                out.append(("chi_proto", "topbar phải", x, ""))
            for x in sorted(ra - rp):
                out.append(("chi_app", "topbar phải", "", x))
        if kp["prod"]["on"] or ka["prod"]["on"]:
            if (kp["prod"]["main"], kp["prod"]["after"]) != (ka["prod"]["main"], ka["prod"]["after"]):
                out.append(("khac_so", "viền PROD", f"{kp['prod']['main']}|{kp['prod']['after']}", f"{ka['prod']['main']}|{ka['prod']['after']}"))
        if kp["fullView"] != ka["fullView"]:
            out.append(("khac_chu", "body.full-view", str(kp["fullView"]), str(ka["fullView"])))
    # lớp phủ
    op, oa = p.get("overlay") or [], a.get("overlay") or []
    used = set()
    for x in op:
        m = next((i for i, y in enumerate(oa) if i not in used and (y["title"] and y["title"] == x["title"] or y["k"] == x["k"])), None)
        if m is None:
            m = next((i for i, y in enumerate(oa) if i not in used), None) if len(op) == 1 and len(oa) == 1 else None
        if m is None:
            out.append(("chi_proto", f"lớp phủ {x['k']}", x["title"] or ", ".join(x["labels"][:3]), ""))
            continue
        used.add(m)
        y = oa[m]
        # cặp ghép vì mỗi bên chỉ có một lớp phủ (khác tiêu đề, khác loại): khoá ghi cả hai loại, vd «div.modal~div.ag-pop.ws-menu»
        kx = x["k"] if x["k"] == y["k"] or (x["title"] and x["title"] == y["title"]) else f"{x['k']}~{y['k']}"
        if x["title"] != y["title"]:
            out.append(("khac_chu", f"lớp phủ {kx} tiêu đề", x["title"], y["title"]))
        for f in ("ph",):
            px, py = {i[f] for i in x["inputs"]}, {i[f] for i in y["inputs"]}
            for v in sorted(px - py):
                out.append(("chi_proto", f"lớp phủ {kx} placeholder", v, ""))
            for v in sorted(py - px):
                out.append(("chi_app", f"lớp phủ {kx} placeholder", "", v))
        ap, aa = {r["k"] for r in x["anatomy"]}, {r["k"] for r in y["anatomy"]}
        for v in sorted(ap - aa):
            out.append(("chi_proto", f"lớp phủ {kx} anatomy", v, ""))
        for v in sorted(aa - ap):
            out.append(("chi_app", f"lớp phủ {kx} anatomy", "", v))
        lp = {so_hoa(t) for t in x["labels"] if static(t, src_p)}
        la = {so_hoa(t) for t in y["labels"] if static(t, src_a)}
        out += label_diff(f"lớp phủ {kx} nhãn", lp - {so_hoa(t) for t in y["labels"]}, la - {so_hoa(t) for t in x["labels"]})
    for i, y in enumerate(oa):
        if i not in used:
            out.append(("chi_app", f"lớp phủ {y['k']}", "", y["title"] or ", ".join(y["labels"][:3])))
    # màn
    sp, sa = p.get("screen") or {}, a.get("screen") or {}
    if man != "khung":
        ap, aa = {r["p"] for r in sp.get("anatomy", [])}, {r["p"] for r in sa.get("anatomy", [])}
        for v in sorted(ap - aa):
            out.append(("chi_proto", "anatomy", v, ""))
        for v in sorted(aa - ap):
            out.append(("chi_app", "anatomy", "", v))
        cp = {r["p"]: r.get("cols") for r in sp.get("anatomy", []) if r.get("cols")}
        ca = {r["p"]: r.get("cols") for r in sa.get("anatomy", []) if r.get("cols")}
        for k in cp.keys() & ca.keys():
            if cp[k] != ca[k]:
                out.append(("khac_so", f"số cột {k}", str(cp[k]), str(ca[k])))
    lp = {so_hoa(t) for t in sp.get("labels", []) if static(t, src_p)}
    la = {so_hoa(t) for t in sa.get("labels", []) if static(t, src_a)}
    out += label_diff("nhãn", lp - {so_hoa(t) for t in sa.get("labels", [])}, la - {so_hoa(t) for t in sp.get("labels", [])})
    ip = sorted(f"{names.get(i['fp'], '?')}@{i['at']}" for i in sp.get("icons", []))
    ia = sorted(f"{names.get(i['fp'], '?')}@{i['at']}" for i in sa.get("icons", []))
    for v in sorted(set(ip) - set(ia)):
        out.append(("chi_proto", "icon", v, ""))
    for v in sorted(set(ia) - set(ip)):
        out.append(("chi_app", "icon", "", v))
    return out


def label_diff(key: str, only_p: set, only_a: set) -> list[tuple[str, str, str, str]]:
    out, a_left = [], set(only_a)
    for t in sorted(only_p):
        best = max(a_left, key=lambda u: difflib.SequenceMatcher(None, t, u).ratio(), default=None)
        if best is not None and difflib.SequenceMatcher(None, t, best).ratio() >= 0.75:
            out.append(("khac_chu", key, t, best))
            a_left.discard(best)
        else:
            out.append(("chi_proto", key, t, ""))
    out += [("chi_app", key, "", t) for t in sorted(a_left)]
    return out


def main() -> int:
    args = [x for x in sys.argv[1:] if not x.startswith("--")]
    if not args:
        print(__doc__)
        return 2
    f = Path(args[0])
    data = json.loads(f.read_text(encoding="utf-8"))
    may = data.pop("_may", None) or {"engine": "chromium (bản cũ không ghi)"}
    man = next((v.get("man") for v in data.values() if isinstance(v, dict) and v.get("man")), "khung")
    names, ex = icon_names(), exemptions()
    nguon_app = next((x.split("=", 1)[1] for x in sys.argv[1:] if x.startswith("--nguon-app=")), "")
    src_p, src_a = source_text("proto", man), (source_text("proto", man, Path(nguon_app)) if nguon_app else source_text("app", man))
    report, total, mien = {}, 0, {}
    for size in SIZES:
        p, a = data.get(f"proto-{size}"), data.get(f"app-{size}")
        if not p or not a or p.get("loi") or a.get("loi"):
            print(f"HONG {size}: thiếu kết quả ({(p or {}).get('loi') or (a or {}).get('loi') or 'không có JSON'})")
            return 2
        rows, kept = compare(p, a, man, names, src_p, src_a), []
        for r in rows:
            line = " | ".join(r)
            code = next((c for c, pats in ex.items() if any(x.search(line) for x in pats)), None)
            if code:
                mien[code] = mien.get(code, 0) + 1
            else:
                kept.append(r)
        report[size] = {"lech": kept, "loi_trang": {"proto": p.get("loi_trang", []), "app": a.get("loi_trang", [])}, "chua_dung": bool(a.get("chua_dung") or p.get("chua_dung"))}
        total += len(kept)
    if "--json" in sys.argv:
        print(json.dumps({"man": man, "state": next((v.get("state") for v in data.values() if isinstance(v, dict)), ""), "may": may, "lech": total, "mien_tru": mien, "co": report}, ensure_ascii=False, indent=1))
        return 1 if total else 0
    state = next((v.get("state") for v in data.values() if isinstance(v, dict)), "")
    print(f"# Đo 1:1 màn {man}{' · trạng thái ' + state if state else ''} · {may.get('engine')} {may.get('version', '')} · prototype {PROTO.relative_to(G)} · {f}")
    names_g = {"chi_proto": "CHỈ PROTOTYPE CÓ", "chi_app": "CHỈ APP CÓ", "khac_chu": "KHÁC CHỮ", "khac_so": "KHÁC SỐ"}
    for size, r in report.items():
        print(f"\n## {size.replace('x', '×')}: {len(r['lech'])} lệch ngoài §9" + (" (trạng thái chưa dựng ở một bên)" if r["chua_dung"] else ""))
        for g, title in names_g.items():
            rows = [x for x in r["lech"] if x[0] == g]
            if not rows:
                continue
            print(f"### {title} ({len(rows)})")
            for _, k, pv, av in rows:
                print(f"- {k}: " + (f"`{pv}`" if pv else "") + (" → " if pv and av else "") + (f"`{av}`" if av else ""))
        for ben, errs in r["loi_trang"].items():
            for e in errs:
                print(f"! lỗi JS ở {ben}: {e}")
    print("\nMiễn trừ §9 đã trừ: " + (", ".join(f"{k} ×{v}" for k, v in sorted(mien.items())) or "không có"))
    print(f"TỔNG: {total} lệch ngoài §9 (cộng hai cỡ cửa sổ)")
    return 1 if total else 0


if __name__ == "__main__":
    sys.exit(main())
