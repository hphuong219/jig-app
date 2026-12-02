"""gate.py: kế toán sáu phép (SPEC §8). Đọc .shield/, chỉ ghi pack/<vòng>/GATE.md + GATE.json.

Exit: 0 qua · 2 đỏ · 3 toàn vẹn · 4 có MAU_THUAN. Không đọc STATE.md, không ghi biên lai.
"""
from __future__ import annotations

import sys
import json
import re
from pathlib import Path

from . import ledger, model, state, util

FIX_WORDS = re.compile(r"\b(fix|sửa|vá)\b", re.IGNORECASE)


def units_in_scope(units: dict[str, dict], rnd: int) -> dict[str, dict]:
    """Đơn vị thuộc phạm vi vòng: round_born ≤ vòng, chưa retired, và không phải ứng viên.
    Ứng viên (candidate = true) là ý tưởng nảy giữa vòng: có ID, đúc biên lai được, nhưng gate không đếm
    cho tới khi bỏ cờ ở thì B của vòng sau. Biên lai còn hiệu lực đi theo.
    """
    return {k: u for k, u in units.items()
            if int(u.get("round_born", 1)) <= rnd and not u.get("retired") and not u.get("candidate")}


def integrity(root: Path, units: dict, lenses: dict) -> list[str]:
    """Phép 1: schema biên lai, chuỗi hash, đơn vị và lăng kính tồn tại, nguồn ⊆ nguồn lens."""
    errs: list[str] = []
    for p in ledger.receipt_files(root):
        ok, msg = util.verify_chain(p)
        if not ok:
            errs.append(f"chuỗi hash: {msg}")
        for r in util.read_jsonl(p):
            errs += model.validate_receipt(r, units, lenses)
    dp = ledger.debt_path(root)
    if dp.exists():
        ok, msg = util.verify_chain(dp)
        if not ok:
            errs.append(f"chuỗi hash nợ: {msg}")
    return errs


def compute_states(root: Path, rnd: int) -> dict:
    """Tính trạng thái mọi đơn vị trong phạm vi vòng.

    vd: → {"units": {"AD-7": {"state":"BI_BAC","tier":1,...}}, "receipts": [...], "debts": {...}}
    """
    units = model.load_units(root)
    lenses = model.load_lenses(root)
    scope = units_in_scope(units, rnd)
    receipts = ledger.all_receipts(root, upto=rnd)
    debts = ledger.debt_state(root, rnd)
    open_by_unit = {d["unit"] for d in debts.values() if d["open"]}
    out: dict[str, dict] = {}
    for uid, u in scope.items():
        sh = util.scope_hash(root, u.get("scope", []))
        st = state.derive_state(u, receipts, uid in open_by_unit, rnd, sh, all_receipts=receipts)
        mine = [r for r in receipts if r.get("unit") == uid]
        giu_valid = [r for r in mine if r.get("verdict") == "GIU" and r.get("kind") in ("DO", "DOC")
                     and state.is_valid(r, st["tier"], rnd, sh)]
        st["missing"] = [] if st["state"] == "DA_KIEM" else state.missing_for(u, st["tier"], giu_valid, st.get("missing_needs", []))
        st["receipt_cmd"] = u.get("receipt_cmd")
        st["type"] = u.get("type")
        st["scope_hash"] = sh
        st["earliest_giu_round"] = min((int(r.get("round", rnd)) for r in giu_valid), default=None)
        st["has_pair"] = state.pair_ok(st["tier"], giu_valid)
        st["n_receipts"] = len(mine)
        out[uid] = st
    return {"units": out, "receipts": receipts, "debts": debts, "lenses": lenses, "all_units": units,
            "breadth": breadth(root, rnd, scope)}


MODULE_RE = re.compile(r"srcroot/([\w.-]+)/([\w.-]+)")


def _module_of(u: dict) -> str | None:
    """Module chứa một đơn vị, lấy từ scope/source. vd: srcroot/bff/bff-portal/... → "bff/bff-portal".

    Scope viết tay hay có sao: `srcroot/boundaries/*/adapter/postgres/repos.go` phủ NĂM module,
    không phải một module tên `*`. Gặp ký tự thay thế thì trả None — thà nói không biết còn hơn
    bịa ra một module rồi báo cả năm module thật là «bỏ trắng».
    """
    for s in list(u.get("scope", [])) + [str(u.get("source", ""))]:
        m = MODULE_RE.search(str(s))
        if m and not any(c in m.group(1) + m.group(2) for c in "*?["):
            return f"{m.group(1)}/{m.group(2)}"
    return None


def dug_units(root: Path, rnd: int) -> tuple[list[dict], int | None]:
    """Đơn vị `shield dig` đào được, lấy từ pack/<vòng>/units.dig.toml mới nhất ≤ vòng.

    Đây là MẪU SỐ THẬT của bề rộng. `coverage` của SPEC đếm trên đơn vị TRONG VÒNG, mà danh sách
    đó do người chọn — chọn ít đi là số đẹp lên. Vòng 6 xanh 0.16 trên 25 đơn vị tự chọn trong khi
    dig đã đào 693 đơn vị trải 9 module; quy về mẫu số thật là 0,6%. Một số đo lách được bằng cách
    nhìn ít hơn thì không phải số đo.
    vd: → ([{...}, ...], 0)  khi mỏ mới nhất là pack/0/units.dig.toml
    """
    packs = util.shield_dir(root) / "pack"
    best: tuple[int, Path] | None = None
    for d in sorted(packs.glob("*/units.dig.toml")) if packs.is_dir() else []:
        try:
            n = int(d.parent.name)
        except ValueError:
            continue
        if n <= rnd and (best is None or n > best[0]):
            best = (n, d)
    if best is None:
        return [], None
    return util.read_toml(best[1]).get("unit", []), best[0]


def breadth(root: Path, rnd: int, scope: dict[str, dict]) -> dict:
    """Bề rộng của vòng: bao nhiêu phần mỏ đã vào vòng, và module nào bị bỏ trắng.

    Trả `{}` khi chưa từng chạy `shield dig` — không đòi được thứ chưa ai đo.
    vd: mỏ 693 đơn vị / 9 module, vòng lấy 25 đơn vị / 3 module
        → {"units_dug":693, "units_in_round":25, "ty_le":0.0361, "modules_dug":9, "modules_in_round":3,
           "modules_trong":["bff/bff-portal", ...]}
    """
    dug, dug_round = dug_units(root, rnd)
    if not dug:
        return {}
    dug_ids = {u["id"] for u in dug}
    # Đếm GIAO, không đếm tổng: vòng còn đơn vị viết tay (P-*) không nằm trong mỏ, lấy
    # len(scope)/len(dug) sẽ ra tỉ lệ > 1 và che đúng chỗ mỏ còn bỏ sót.
    lay = dug_ids & set(scope)
    m_dug = {m for m in (_module_of(u) for u in dug) if m}
    # Module của đơn vị TỪ MỎ tra theo id, không tra lại theo scope: cùng một đơn vị mà hai bên
    # đọc scope khác nhau (mỏ ghi đường cụ thể, units.toml người sửa thành glob) là lệch giả.
    m_round = {m for m in (_module_of(u) for u in dug if u["id"] in lay) if m}
    m_round |= {m for m in (_module_of(u) for uid, u in scope.items() if uid not in dug_ids) if m}
    trong = sorted(m_dug - m_round)
    return {
        "units_dug": len(dug), "units_in_round": len(scope), "units_tu_mo": len(lay),
        "ty_le": round(len(lay) / (len(dug) or 1), 4),
        "modules_dug": len(m_dug), "modules_in_round": len(m_dug & m_round),
        "modules_trong": trong, "dig_round": dug_round,
    }


def hunting_lenses(lenses: dict) -> list[str]:
    """Id các lăng kính SĂN đã khai. vd: {"blind":{"covers":[],"mode":"san"}} → ["blind"]"""
    return sorted(lid for lid, lz in lenses.items()
                  if model.lens_mode(lz) == "san" and lz.get("runner", "agent") == "agent")


def _prev_gate(root: Path, rnd: int) -> dict | None:
    p = util.shield_dir(root) / "pack" / str(rnd - 1) / "GATE.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else None


def leak(root: Path, rnd: int, receipts: list[dict]) -> tuple[float | None, list[str]]:
    """Tỉ lệ lọt theo SPEC §8: đơn vị DA_KIEM ở GATE N-1 mà vòng N có BÁC hoặc commit sửa nhắc tới.

    vd: N-1 có 4 DA_KIEM, vòng N có 1 BÁC trên một trong số đó → (0.25, ["AC-3"])
    """
    prev = _prev_gate(root, rnd)
    if rnd <= 1 or prev is None:
        return None, []
    prev_ok = [u for u, s in prev.get("units", {}).items() if s.get("state") == "DA_KIEM"]
    if not prev_ok:
        return 0.0, []
    since = prev.get("generated_at")
    leaked: list[str] = []
    for u in prev_ok:
        if any(r.get("unit") == u and r.get("verdict") == "BAC" and int(r.get("round", 0)) == rnd for r in receipts):
            leaked.append(u)
            continue
        args = ["log", f"--grep={u}", "--format=%s%n%b"]
        if since:
            args.append(f"--since={since}")
        out = util.git(root, *args) or ""
        if out and FIX_WORDS.search(out):
            leaked.append(u)
    return round(len(leaked) / len(prev_ok), 4), leaked


def metrics(root: Path, rnd: int, comp: dict) -> dict:
    """Sáu số đo (SPEC §8) + bề rộng.  vd: 3/4 đơn vị DA_KIEM → coverage 0.75

    `coverage` giữ nguyên nghĩa SPEC (trên đơn vị TRONG VÒNG). `coverage_that` chia lại trên
    số đơn vị dig ĐÀO ĐƯỢC — hai số bằng nhau nghĩa là vòng đã lấy trọn mỏ; lệch nhau bao nhiêu
    là đúng bấy nhiêu phần hệ thống chưa ai nhìn. Xem `dug_units` về lý do phải có số thứ hai.
    """
    us = comp["units"]
    receipts = comp["receipts"]
    n = len(us) or 1
    br = comp.get("breadth") or {}
    da_kiem = sum(1 for s in us.values() if s["state"] == "DA_KIEM")
    with_receipt = [u for u, s in us.items() if s["n_receipts"] > 0]
    round_recs = [r for r in receipts if int(r.get("round", 0)) == rnd and r.get("kind") != "KY"]
    refuted_n = sum(1 for r in round_recs if r.get("mint") in ("contradicted", "failed"))
    lk, leaked = leak(root, rnd, receipts)
    open_debts = [d for d in comp["debts"].values() if d["open"]]
    ky = [r for r in receipts if r.get("kind") == "KY" and int(r.get("round", 0)) == rnd]
    return {
        "coverage": round(da_kiem / n, 4),
        "coverage_that": round(da_kiem / br["units_dug"], 4) if br.get("units_dug") else None,
        "be_rong": br.get("ty_le"),
        "independence": round(sum(1 for u in with_receipt if us[u]["has_pair"]) / (len(with_receipt) or 1), 4),
        "refuted": round(refuted_n / (len(round_recs) or 1), 4),
        "leak": lk, "leaked_units": leaked,
        "debt_age": round(sum(d["age"] for d in open_debts) / (len(open_debts) or 1), 2) if open_debts else 0.0,
        "debt_moves": sum(d["moves"] for d in open_debts),
        # Mọi đường nới đều đi qua đây: dời nợ, đổi bậc, chạm nhân, và MIỄN dòng đỏ.
        "loosening": sum(1 for r in ky if r.get("debt") or r.get("tier") or r.get("kernel") or r.get("waive")),
    }


def _co_bo_do(root: Path, uid: str, receipts: list[dict], rnd: int) -> bool:
    """Đơn vị đã có bộ dò chưa: biên lai `machine` kèm `pattern` ở vòng này, hoặc một mục catalog
    (`.shield/catalog/P-*/README.md` hay bản canonical) nhắc tới id đơn vị ở phần «Sinh từ».
    vd: X-san.nul-byte có README P-NUL-1 ghi "Sinh từ … X-san.nul-byte" → True
    """
    if any(m.get("unit") == uid and m.get("lens") == "machine" and m.get("pattern")
           and int(m.get("round", 0)) == rnd for m in receipts):
        return True
    for base in (util.shield_dir(root) / "catalog", Path(__file__).resolve().parents[1] / "catalog"):
        if not base.is_dir():
            continue
        for rd in base.glob("P-*/README.md"):
            try:
                if uid in rd.read_text(encoding="utf-8"):
                    return True
            except OSError:
                pass
    return False


def _detector(root: Path, pattern: str) -> Path | None:
    """Tìm detect.py của mục catalog: bản cài trong .shield trước, canonical shield/catalog sau.
    vd: "IB-1" → .shield/catalog/P-IB-1/detect.py
    """
    for base in (util.shield_dir(root) / "catalog", Path(__file__).resolve().parents[1] / "catalog"):
        p = base / f"P-{pattern}" / "detect.py"
        if p.is_file():
            return p
    return None


def _replay_red(root: Path, pattern: str) -> tuple[bool, str]:
    """Chạy bộ dò THẬT trên kho tái phát: mọi mục [[expect]] của pattern phải đỏ.
    Mẫu lấy từ `sample` (file lưu sẵn) hoặc `snapshot` + `path` qua git show.
    vd: expect IB-1 với sample repos_ib1.go, detect exit 1 → (True, "")
    """
    rd = util.shield_dir(root) / "replay"
    expects = []
    for toml in sorted(rd.glob("*.toml")) if rd.is_dir() else []:
        for e in util.read_toml(toml).get("expect", []):
            if str(e.get("pattern")) == pattern:
                expects.append(e)
    if not expects:
        return False, f"bộ dò {pattern} chưa có trong kho tái phát .shield/replay/"
    det = _detector(root, pattern)
    if det is None:
        return False, f"không tìm thấy detect.py của P-{pattern}"
    import subprocess, tempfile
    for e in expects:
        sample = e.get("sample")
        if sample:
            target = root / sample
            if not target.is_file():
                return False, f"kho tái phát {pattern}: thiếu file mẫu {sample}"
        else:
            blob = util.git(root, "show", f"{e.get('snapshot')}:{e.get('path')}")
            if blob is None:
                return False, f"kho tái phát {pattern}: không lấy được {e.get('snapshot')}:{e.get('path')} từ git"
            tmp = tempfile.NamedTemporaryFile("w", suffix=Path(str(e.get("path"))).suffix, delete=False, encoding="utf-8")
            tmp.write(blob); tmp.close()
            target = Path(tmp.name)
        r = subprocess.run([sys.executable, str(det), str(root), "--stdin-file", str(target)],
                           stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=120, cwd=str(root))
        want_red = bool(e.get("red", True))
        if (r.returncode == 1) != want_red:
            return False, f"bộ dò {pattern} không còn cắn mẫu tái phát {sample or e.get('path')} (exit {r.returncode})"
    return True, ""


def run_gate(root: Path, phase: str, rnd: int, write: bool = True) -> tuple[int, dict]:
    """Chạy gate; trả (exit, báo cáo). Ghi GATE.md + GATE.json khi write=True."""
    phase = phase.upper()
    rules = model.load_rules(root)
    prule = rules["phase"].get(phase, {})
    units = model.load_units(root)
    lenses = model.load_lenses(root)
    report: dict = {"phase": phase, "round": rnd, "generated_at": util.now_iso(), "red": [], "units": {}, "metrics": {}}

    errs = integrity(root, units, lenses)
    if errs:
        report["integrity"] = errs
        report["exit"] = 3
        if write:
            _write(root, rnd, report)
        return 3, report

    comp = compute_states(root, rnd)
    us = comp["units"]
    receipts = comp["receipts"]
    debts = comp["debts"]
    red: list[str] = report["red"]

    # phép 2: trạng thái theo luật pha
    for uid, s in us.items():
        if s["state"] in prule.get("forbid_states", []):
            red.append(f"{uid}: trạng thái {s['state']} bị cấm ở pha {phase}. Thiếu: {'; '.join(s['missing']) or 'nợ có tên'}. Lệnh: {s['receipt_cmd']}")
    if prule.get("require_sign"):
        for uid, s in us.items():
            if not any(r.get("unit") == uid and r.get("kind") == "KY" and state.is_valid(r, s["tier"], rnd, s["scope_hash"]) for r in receipts):
                red.append(f"{uid}: pha V cần biên lai KÝ của Authority (shield receipt sign --unit {uid} --by nguoi:<tên>)")
    if prule.get("require_summary") and not (util.shield_dir(root) / "pack" / str(rnd) / "SUMMARY.md").exists():
        red.append(f"pack/{rnd}/SUMMARY.md chưa có: panel chưa chạy hoặc chưa tổng hợp (shield panel summary --round {rnd})")
    if prule.get("require_prev_leak") and rnd > 1 and _prev_gate(root, rnd) is None:
        red.append(f"lọt của vòng {rnd - 1} chưa đếm được: thiếu pack/{rnd - 1}/GATE.json")
    # Phép 7b — TÁI ĐO. Vòng N-1 có BÁC đo được mà vòng N chưa chạy lại lệnh của chúng thì vòng N
    # không biết lỗi nào đã đóng; đóng lỗi là việc của sổ (`shield tai-do`), không phải của trí nhớ.
    if prule.get("require_tai_do") and rnd > 1:
        bac_truoc = [r for r in receipts if int(r.get("round", 0)) == rnd - 1
                     and r.get("kind") == "DO" and r.get("verdict") == "BAC" and r.get("reproduce")
                     and not units.get(r.get("unit"), {}).get("retired")]   # nghỉ hưu thì thôi
        da_tai_do = {str(r.get("claim_ref", ""))[7:] for r in receipts
                     if int(r.get("round", 0)) == rnd and str(r.get("claim_ref", "")).startswith("tai-do:")}
        thieu = [r["id"] for r in bac_truoc if r["id"] not in da_tai_do]
        if thieu:
            red.append(f"vòng {rnd} chưa tái đo {len(thieu)}/{len(bac_truoc)} BÁC của vòng {rnd - 1} "
                       f"(shield tai-do --round {rnd}); thiếu: {', '.join(thieu[:5])}{'…' if len(thieu) > 5 else ''}")
    if prule.get("require_external_fixture") and not any(
            r.get("kind") == "DO" and r.get("fixture_origin") == "ngoai" and int(r.get("round", 0)) == rnd for r in receipts):
        red.append("pha P cần ít nhất một biên lai ĐO với fixture_origin=ngoai trong vòng này")
    if prule.get("require_metric") and not any(s["type"] == "M" and s["state"] == "DA_KIEM" for s in us.values()):
        red.append("pha E cần ít nhất một đơn vị M ở DA_KIEM")

    # phép 3: phủ theo lăng kính
    cov_min = float(prule.get("coverage", 0.0))
    chuaro_max = float(prule.get("chuaro_max", 1.0))
    report["coverage_by_lens"] = {}
    for lid, lz in lenses.items():
        covers = set(lz.get("covers", []))
        if not covers:
            continue
        targets = [u for u, s in us.items() if s["type"] in covers]
        if not targets:
            continue
        mine = [r for r in receipts if r.get("lens") == lid and int(r.get("round", 0)) == rnd]
        covered = {r["unit"] for r in mine}
        chuaro = {r["unit"] for r in mine if r.get("verdict") == "CHUA_RO"}
        cov = len([u for u in targets if u in covered]) / len(targets)
        share = len([u for u in targets if u in chuaro]) / len(targets)
        report["coverage_by_lens"][lid] = {"coverage": round(cov, 4), "chuaro": round(share, 4), "missing": sorted(set(targets) - covered)}
        if cov < cov_min:
            red.append(f"lăng kính {lid} phủ {cov:.0%} < {cov_min:.0%}; thiếu: {', '.join(sorted(set(targets) - covered))}")
        if share > chuaro_max:
            red.append(f"lăng kính {lid} có {share:.0%} đơn vị CHUA_RO > trần {chuaro_max:.0%}: lăng kính này là L bị BÁC")

    # phép 3b: bề rộng và đội hình — gate chấm chính CẤU HÌNH của vòng.
    #
    # Năm phép kia soi đơn vị, biên lai, nợ, ratchet: không phép nào hỏi «vòng này có nhìn đủ rộng
    # không». Nên một vòng vẫn xanh được khi soi 25/693 đơn vị trên 3/9 module với 0 lăng kính săn —
    # đúng thứ đã xảy ra ở vòng 6. Số đo lách được bằng cách nhìn ít hơn thì phải có phép chặn.
    br = comp.get("breadth") or {}
    report["breadth"] = br
    if br:
        rong_min = float(prule.get("be_rong", 0.0))
        if br["ty_le"] < rong_min:
            red.append(f"bề rộng {br['ty_le']:.0%} < {rong_min:.0%}: vòng lấy {br['units_tu_mo']}/{br['units_dug']} "
                       f"đơn vị dig đào được (mỏ vòng {br['dig_round']}). Lấy thêm: "
                       f"shield dig --promote <file id> --round {rnd}")
        trong_max = int(prule.get("module_trong_toi_da", 10 ** 6))
        if len(br["modules_trong"]) > trong_max:
            red.append(f"{len(br['modules_trong'])} module dig có đơn vị mà vòng bỏ trắng (trần {trong_max}): "
                       + ", ".join(br["modules_trong"]))
    elif prule.get("require_dig"):
        red.append(f"chưa có mỏ đơn vị để đo bề rộng: chạy `shield dig --round {rnd}` trước")

    san = hunting_lenses(lenses)
    san_min = int(prule.get("san_min", 0))
    if san_min:
        san_co_bl = sorted({r.get("lens") for r in receipts
                            if r.get("lens") in san and int(r.get("round", 0)) == rnd})
        report["hunting_lenses"] = {"khai": san, "co_bien_lai": san_co_bl}
        if len(san_co_bl) < san_min:
            red.append(f"lăng kính SĂN nộp biên lai: {len(san_co_bl)} < {san_min}. Đã khai: {', '.join(san) or '(chưa khai cái nào)'}. "
                       "Lăng kính phủ chỉ trả lời được ô đã có người viết ra; không có lăng kính săn thì "
                       "vòng không thể tìm ra lớp lỗi chưa ai nghĩ tới.")

    # phép 4: ratchet
    for r in receipts:
        if r.get("verdict") != "BAC" or int(r.get("round", 0)) >= rnd:
            continue
        uid = r.get("unit")
        if uid not in us or us[uid]["state"] != "DA_KIEM":
            continue
        det = [m for m in receipts if m.get("unit") == uid and m.get("lens") == "machine" and m.get("pattern")
               and int(m.get("round", 0)) == rnd and m.get("verdict") == "GIU"]
        if not det:
            red.append(f"{uid}: từng BÁC ở vòng {r.get('round')} nhưng chưa có bộ dò (biên lai lens machine kèm pattern) trong vòng này")
            continue
        for m in det:
            ok, why = _replay_red(root, str(m["pattern"]))
            if not ok:
                red.append(f"{uid}: {why}")

    # phép 4b — HẠN CHÓT THÀNH BỘ DÒ. Luật 4 nói BÁC đã xác nhận phải thành bộ dò có mẫu dương,
    # nhưng không nói KHI NÀO; và phép 4 ở trên chỉ hỏi khi đơn vị đã lành (DA_KIEM). Một lỗi còn
    # tái hiện `detector_deadline` vòng liên tiếp là một CƠ CHẾ đã xác nhận: đếm nó theo triệu chứng
    # thêm nữa là lặp lại VIPER (184 dòng QC, một lớp `\x00` = bảy đơn vị). Đỏ này thuộc về sổ,
    # không phải nợ của người; `shield catalog draft <unit>` dựng khung.
    han = int(prule.get("detector_deadline", 0) or 0)
    if han > 0:
        for uid, s in us.items():
            if s["state"] not in ("BI_BAC", "NO", "MAU_THUAN"):
                continue
            lien_tiep = 0
            for k in range(rnd, 0, -1):
                if any(r.get("unit") == uid and r.get("kind") == "DO" and r.get("verdict") == "BAC"
                       and int(r.get("round", 0)) == k for r in receipts):
                    lien_tiep += 1
                else:
                    break
            if lien_tiep >= han and not _co_bo_do(root, uid, receipts, rnd):
                red.append(f"{uid}: BÁC tái hiện {lien_tiep} vòng liên tiếp mà chưa thành bộ dò "
                           f"(shield catalog draft --unit {uid} --round {rnd})")

    # phép 5: nợ. Dòng đỏ có biên lai MIỄN (KÝ kèm `waive`) của CHÍNH vòng này thì không đỏ,
    # nhưng được liệt kê riêng và đếm vào `loosening`. Miễn bằng lời không tồn tại với gate.
    open_by_unit = {d["unit"] for d in debts.values() if d["open"]}
    mien = {r["unit"]: r for r in receipts
            if r.get("kind") == "KY" and int(r.get("round", 0)) == rnd and r.get("waive")}
    report["mien"] = []
    def do_hoac_mien(uid: str, dong: str) -> None:
        if uid in mien:
            report["mien"].append(f"{dong} — MIỄN bởi {mien[uid]['by']}: {mien[uid]['waive']}")
        else:
            red.append(dong)
    for uid, s in us.items():
        if s["state"] == "BI_BAC":
            do_hoac_mien(uid, f"{uid}: BI_BAC chưa có dòng nợ (shield debt open --id D-<tên> --unit {uid} --round {rnd} --target <vòng> --owner <người>)")
        if s["state"] == "MOT_NGUON" and s.get("earliest_giu_round") is not None and s["earliest_giu_round"] < rnd and uid not in open_by_unit:
            do_hoac_mien(uid, f"{uid}: MOT_NGUON kéo dài hơn một vòng, cần dòng nợ")
    max_unsigned = int(rules["debt"].get("max_moves_without_sign", 1))
    for d in debts.values():
        if d["open"] and d["unsigned_moves"] > max_unsigned:
            red.append(f"nợ {d['id']}: dời {d['moves']} lần, {d['unsigned_moves']} lần không KÝ (trần {max_unsigned})")

    # phép 6: số đo
    report["metrics"] = metrics(root, rnd, comp)
    report["units"] = {u: {k: v for k, v in s.items() if k != "scope_hash"} for u, s in us.items()}
    report["debts"] = debts
    has_mt = any(s["state"] == "MAU_THUAN" for s in us.values())
    code = 4 if has_mt else (2 if red else 0)
    report["exit"] = code
    if write:
        _write(root, rnd, report)
    return code, report


def render_md(report: dict) -> str:
    """GATE.md tiếng Việt: bảng đơn vị, danh sách đỏ, sáu số đo."""
    L = [f"# GATE {report['phase']} · vòng {report['round']} · {report['generated_at']}", ""]
    if report.get("integrity"):
        L += ["**Exit 3, lỗi toàn vẹn:**", ""] + [f"- {e}" for e in report["integrity"]]
        return "\n".join(L) + "\n"
    L += ["| Đơn vị | Loại | Bậc | Trạng thái | Biên lai thiếu | Lệnh |", "|---|---|---|---|---|---|"]
    for uid, s in sorted(report["units"].items(), key=lambda kv: (kv[1]["tier"], kv[0])):
        L.append(f"| {uid} | {s['type']} | {s['tier']} | {s['state']} | {'; '.join(s['missing']) or ''} | `{s['receipt_cmd']}` |")
    L += ["", f"**Exit {report['exit']}**", ""]
    if report["red"]:
        L += ["Đỏ:", ""] + [f"- {r}" for r in report["red"]] + [""]
    if report.get("mien"):
        L += ["Miễn có chữ ký (đếm vào `loosening`):", ""] + [f"- {r}" for r in report["mien"]] + [""]
    m = report["metrics"]
    L += ["| Số đo | Giá trị |", "|---|---|"]
    for k in ("coverage", "coverage_that", "be_rong", "independence", "refuted", "leak",
              "debt_age", "debt_moves", "loosening"):
        L.append(f"| {k} | {m.get(k)} |")
    if m.get("leaked_units"):
        L.append(f"| leaked_units | {', '.join(m['leaked_units'])} |")
    br = report.get("breadth") or {}
    if br:
        # In cạnh nhau để không đọc nhầm `coverage` là độ phủ hệ thống: nó là độ phủ DANH SÁCH TỰ CHỌN.
        L += ["", "## Bề rộng", "",
              f"- đơn vị: **{br['units_tu_mo']}/{br['units_dug']}** dig đào được đã vào vòng "
              f"(vòng có {br['units_in_round']} đơn vị, mỏ vòng {br['dig_round']})",
              f"- module: **{br['modules_in_round']}/{br['modules_dug']}** có đơn vị trong vòng"]
        if br["modules_trong"]:
            L.append(f"- bỏ trắng: {', '.join(br['modules_trong'])}")
    hl = report.get("hunting_lenses")
    if hl:
        L += ["", f"- lăng kính săn: khai {', '.join(hl['khai']) or '(không)'} · "
                  f"có biên lai vòng này {', '.join(hl['co_bien_lai']) or '(không)'}"]
    return "\n".join(L) + "\n"


def _write(root: Path, rnd: int, report: dict) -> None:
    d = util.round_dir(root, rnd)
    (d / "GATE.json").write_text(json.dumps(report, ensure_ascii=False, indent=1, sort_keys=True), encoding="utf-8")
    (d / "GATE.md").write_text(render_md(report), encoding="utf-8")
