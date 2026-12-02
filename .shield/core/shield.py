#!/usr/bin/env python3
"""shield.py: CLI của Shield runtime (SPEC §9). Chạy được cả ở shield/core/ lẫn <dự án>/.shield/core/.

  shield init --round N · claim add · receipt mint|sign · receipts --unit · gate <pha> · next
  debt open|move|close · close · audit · catalog selfcheck|run · fitness run · panel prep|mint|summary
"""
from __future__ import annotations

import argparse
import datetime as _dt
import json
import subprocess
import sys
from pathlib import Path

_HERE = Path(__file__).resolve().parent
if str(_HERE.parent) not in sys.path:
    sys.path.insert(0, str(_HERE.parent))

from core import gate as gate_mod  # noqa: E402
from core import ledger, model, util  # noqa: E402

TEMPLATE_UNITS = """# units.toml: đơn vị có ID. Không có ID hoặc không có receipt_cmd thì không tồn tại với gate.
# [[unit]]
# id = "AD-1"; type = "AD"; round_born = 1; title = "..."
# scope = ["src/**/*.go"]; receipt_cmd = "bash .shield/replay/x.sh"; falsifier = "..."
# needs = ["state"]; touches = []; tier_override = 0
"""
TEMPLATE_LENSES = """# lenses.toml: lăng kính. machine và human có sẵn.
# [[lens]]
# id = "state"; agent = "shield-hunter-state"; sources = ["db-song", "dua"]; covers = ["AD"]; writes = true; namespace = "state-hunter"
"""
TEMPLATE_RULES = """[phase.V]
require_sign = true
[phase.I]
forbid_states = ["CHUA_CO", "MOT_NGUON", "BI_BAC", "MAU_THUAN"]
require_summary = true
coverage = 1.0
chuaro_max = 0.10
require_prev_leak = true
[phase.P]
require_external_fixture = true
[debt]
max_moves_without_sign = 1
"""


def _root(args) -> Path:
    root = util.find_root(getattr(args, "root", None))
    util.load_env(root)   # cấu hình dự án (SHIELD_DSN, SHIELD_BASE_URL, token) trước khi bất kỳ lệnh nào chạy
    return root


def _out(args, human: str, data: dict | list | None = None) -> None:
    if getattr(args, "json", False) and data is not None:
        print(json.dumps(data, ensure_ascii=False, indent=1, sort_keys=True))
    else:
        print(human)


# ---------- lệnh ----------

def cmd_init(args) -> int:
    root = Path(args.root).resolve() if args.root else Path.cwd().resolve()
    b = util.shield_dir(root)
    for d in ("claims", "receipts", "replay", "fixtures/external", "catalog", "fitness", "hooks", "core"):
        (b / d).mkdir(parents=True, exist_ok=True)
    util.round_dir(root, args.round)
    for name, tpl in (("units.toml", TEMPLATE_UNITS), ("lenses.toml", TEMPLATE_LENSES), ("rules.toml", TEMPLATE_RULES)):
        p = b / name
        if not p.exists():
            p.write_text(tpl, encoding="utf-8")
    (b / "hooks.log").touch()
    _out(args, f"OK: .shield/ sẵn sàng tại {root}, vòng {args.round}", {"root": str(root), "round": args.round})
    return 0


def cmd_claim_add(args) -> int:
    root = _root(args)
    if args.file:
        objs = [json.loads(ln) for ln in Path(args.file).read_text(encoding="utf-8").splitlines() if ln.strip()]
    else:
        objs = [json.loads(args.json_obj)]
    # Kiểm TRỌN tệp trước khi ghi dòng nào: bản cũ ghi từng dòng nên một dòng hỏng ở giữa để
    # lại tệp ghi dở và vẫn trả exit 3 — người nộp không biết phần nào đã vào sổ. Vòng 7 gặp
    # thật: 63 dòng vào sổ rồi mới báo lỗi ở dòng 64.
    units = model.load_units(root)
    lenses = model.load_lenses(root)
    loi: list[str] = []
    for i, o in enumerate(objs, 1):
        o = dict(o)
        o.setdefault("lens", args.lens)
        uid = str(o.get("unit", ""))
        # Đơn vị ứng viên chưa lập thì chưa có trong `units`; bỏ qua ở lượt kiểm khô, `claim_add`
        # sẽ lập rồi kiểm lại.
        if uid.startswith("X-") and uid not in units:
            continue
        loi += [f"dòng {i}: {e}" for e in model.validate_claim(o, units, lenses, lens_file=args.lens)]
    if loi:
        print("[ERR] không ghi dòng nào — tệp có khẳng định không hợp lệ:\n  " + "\n  ".join(loi[:20]),
              file=sys.stderr)
        return 3
    n = 0
    for o in objs:
        ledger.claim_add(root, args.round, args.lens, o)
        n += 1
    _out(args, f"OK: đã ghi {n} khẳng định vào claims/{args.round}/{args.lens}.jsonl", {"added": n})
    return 0


def cmd_claim_retract(args) -> int:
    root = _root(args)
    r = ledger.claim_retract(root, args.round, args.lens, args.line, args.reason, args.by)
    _out(args, f"OK: thu hồi claims/{args.round}/{args.lens}.jsonl dòng {args.line} — {args.reason}", r)
    return 0


def cmd_receipt_mint(args) -> int:
    root = _root(args)
    recs = ledger.receipt_mint(root, args.round, args.lens, timeout=args.timeout)
    lines = [f"  {r['id']} {r['unit']} {r['kind']} {r['verdict']} mint={r['mint']} lens={r['lens']}" for r in recs]
    _out(args, f"Đã đúc {len(recs)} biên lai vòng {args.round}\n" + "\n".join(lines), recs)
    return 0


def cmd_receipt_sign(args) -> int:
    root = _root(args)
    r = ledger.receipt_sign(root, args.round, args.unit, args.by, claim=args.claim, debt=args.debt,
                            tier=args.tier, kernel=args.kernel)
    _out(args, f"OK: {r['id']} KÝ cho {args.unit} bởi {args.by}", r)
    return 0


def cmd_tai_do(args) -> int:
    root = _root(args)
    recs = ledger.receipt_tai_do(root, args.round, timeout=args.timeout,
                                 vong_truoc=not args.chi_chua_ro, chua_ro=not args.chi_vong_truoc)
    dem = {}
    for r in recs:
        dem[r["verdict"]] = dem.get(r["verdict"], 0) + 1
    _out(args, f"Tái đo vòng {args.round}: {len(recs)} biên lai — " + ", ".join(f"{k} {v}" for k, v in sorted(dem.items())),
         {"receipts": recs})
    for r in recs:
        print(f"  {r['id']} {r['unit']} {r['verdict']} exit={r['exit']} ← {r['claim_ref']}")
    return 0


def cmd_waive(args) -> int:
    root = _root(args)
    r = ledger.receipt_waive(root, args.round, args.unit, args.by, args.reason)
    _out(args, f"OK: {r['id']} MIỄN {args.unit} vòng {args.round} bởi {args.by} — {args.reason}", r)
    return 0


def cmd_receipts(args) -> int:
    root = _root(args)
    rows = ledger.receipts_for_unit(root, args.unit, args.round, reader=args.reader)
    lines = [f"  {r['id']} v{r['round']} {r['kind']} {r['verdict']} lens={r['lens']} mint={r.get('mint')}" for r in rows]
    _out(args, f"{len(rows)} biên lai của {args.unit} (đã ghi vết đọc)\n" + "\n".join(lines), rows)
    return 0


def cmd_gate(args) -> int:
    root = _root(args)
    code, rep = gate_mod.run_gate(root, args.phase, args.round, write=not args.dry)
    if args.json:
        print(json.dumps(rep, ensure_ascii=False, indent=1, sort_keys=True))
    else:
        print(gate_mod.render_md(rep), end="")
    return code


def cmd_next(args) -> int:
    root = _root(args)
    comp = gate_mod.compute_states(root, args.round)
    todo = [(uid, s) for uid, s in comp["units"].items() if s["state"] != "DA_KIEM"]
    todo.sort(key=lambda kv: (kv[1]["tier"], kv[0]))
    picked = todo[: args.limit]
    if not picked:
        _out(args, "Mọi đơn vị trong phạm vi vòng đã DA_KIEM.", [])
        return 0
    lines = []
    for uid, s in picked:
        lines.append(f"{uid} [bậc {s['tier']}, {s['state']}]")
        for m in s["missing"] or ["nợ có tên hoặc phân xử"]:
            lines.append(f"  thiếu: {m}")
        lines.append(f"  lệnh: {s['receipt_cmd']}")
    _out(args, "\n".join(lines), [{"unit": u, **s} for u, s in picked])
    return 0


def cmd_debt(args) -> int:
    root = _root(args)
    if args.op == "open":
        ev = ledger.debt_open(root, args.id, args.unit, args.round, args.target, args.owner)
    elif args.op == "move":
        ev = ledger.debt_move(root, args.id, args.target, args.round, sign=args.sign)
    else:
        ev = ledger.debt_close(root, args.id, args.receipt, args.round)
    _out(args, f"OK: nợ {args.id} {args.op}", ev)
    return 0


def cmd_close(args) -> int:
    root = _root(args)
    marker = util.shield_dir(root) / "SPIKE"
    if marker.exists() and marker.read_text(encoding="utf-8").strip():
        print(f"Đang có spike `{marker.read_text(encoding='utf-8').strip()}` mở: đóng spike trước khi đóng vòng.", file=sys.stderr)
        return 2
    code, rep = gate_mod.run_gate(root, "I", args.round, write=True)
    red = list(rep.get("red", []))
    if code == 3:
        red = rep.get("integrity", [])
    debts = rep.get("debts", {})
    for d in debts.values():
        if d["open"] and int(d["target"]) <= args.round:
            red.append(f"nợ {d['id']} hẹn vòng {d['target']} nhưng vòng {args.round} đang đóng: dời (có KÝ) hoặc trả")
    m_units = [u for u, s in rep.get("units", {}).items() if s.get("type") == "M"]
    if m_units and not any(rep["units"][u]["state"] == "DA_KIEM" for u in m_units):
        red.append("có đơn vị M nhưng chưa đơn vị nào DA_KIEM: vòng chưa có số đo thật")
    d = util.round_dir(root, args.round)
    body = [f"# CLOSE vòng {args.round} · {util.now_iso()}", "", "Kết luận: " + ("ĐÓNG ĐƯỢC" if not red else "CHƯA ĐÓNG"), ""]
    body += [f"- {r}" for r in red] or ["- không có điểm đỏ"]
    body += ["", "Số đo: " + json.dumps(rep.get("metrics", {}), ensure_ascii=False)]
    (d / "CLOSE.md").write_text("\n".join(body) + "\n", encoding="utf-8")
    _out(args, "\n".join(body), {"closed": not red, "red": red, "metrics": rep.get("metrics", {})})
    return 0 if not red else 2


def _parse_ts(s: str) -> _dt.datetime | None:
    try:
        return _dt.datetime.fromisoformat(s.replace("Z", "+00:00"))
    except (ValueError, AttributeError):
        return None


def cmd_round(args) -> int:
    """Mở vòng N: đặt ROUND, tạo pack/N, chép nợ mở và đơn vị chưa DA_KIEM của N-1 vào pack/N/OPEN.md.
    Không reset gì; biên lai vòng trước còn hiệu lực đi theo. Từ chối nếu spike đang mở.
    vd: shield round open 5 → ROUND=5, pack/5/OPEN.md liệt kê nợ D-07 và đơn vị chưa xong
    """
    root = _root(args)
    marker = util.shield_dir(root) / "SPIKE"
    if marker.exists() and marker.read_text(encoding="utf-8").strip():
        print("Đang có spike mở: đóng spike trước khi mở vòng.", file=sys.stderr)
        return 2
    n = args.n
    rf = util.shield_dir(root) / "ROUND"
    cur = int(rf.read_text().strip()) if rf.exists() and rf.read_text().strip() else 0
    if n <= cur:
        print(f"Vòng {n} không lớn hơn vòng hiện tại {cur}.", file=sys.stderr)
        return 2
    prev = gate_mod._prev_gate(root, n)
    d = util.round_dir(root, n)
    lines = [f"# OPEN vòng {n} · mở {util.now_iso()}", ""]
    if prev is None:
        lines.append(f"- Không có GATE.json của vòng {n - 1}: lọt(N-1) sẽ là null, chạy `shield gate I --round {n - 1}` nếu vòng đó có biên lai.")
    else:
        pending = [u for u, s in prev.get("units", {}).items() if s.get("state") != "DA_KIEM"]
        lines.append(f"## Đơn vị chưa DA_KIEM ở cuối vòng {n - 1}: {len(pending)}")
        lines += [f"- {u}: {prev['units'][u].get('state')}" for u in pending] or ["- không có"]
    debts = ledger.debt_state(root, n)
    opened = [dd for dd in debts.values() if dd["open"]]
    lines += ["", f"## Nợ mở mang sang: {len(opened)}"]
    lines += [f"- {dd['id']} ({dd['unit']}) hẹn vòng {dd['target']}, đã dời {dd['moves']} lần" for dd in opened] or ["- không có"]
    lines += ["", "Thì B: cập nhật units.toml (bỏ cờ candidate cho ý tưởng đã chín), ký KÝ, khai ngưỡng phản chứng cho đơn vị M."]
    (d / "OPEN.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    rf.write_text(f"{n}\n", encoding="utf-8")
    _out(args, f"MỞ vòng {n} — {len(opened)} nợ mang sang, xem {(d / 'OPEN.md').relative_to(root)}", {"round": n, "debts": len(opened)})
    return 0


def cmd_spike(args) -> int:
    """Sân chơi không đơn vị, không gate: hook chặn chỉ còn nhắc (trừ guard_sql), commit gắn SPIKE-<tên>.
    Đóng spike thì giả thuyết đổ vào pack/<vòng>/hypotheses.md; muốn gì thành "xong" phải qua B.
    vd: shield spike open thu-cache → .shield/SPIKE = "thu-cache", .shield/spike/thu-cache/HYPOTHESES.md
    """
    root = _root(args)
    marker = util.shield_dir(root) / "SPIKE"
    if args.op == "open":
        cur = marker.read_text(encoding="utf-8").strip() if marker.exists() else ""
        if cur:
            print(f"Đang có spike `{cur}` mở. Đóng nó trước: shield spike close", file=sys.stderr)
            return 2
        d = util.shield_dir(root) / "spike" / args.name
        d.mkdir(parents=True, exist_ok=True)
        hyp = d / "HYPOTHESES.md"
        if not hyp.exists():
            hyp.write_text(f"# Spike {args.name} · mở {util.now_iso()}\n\n"
                           "Mỗi dòng bắt đầu bằng `- ` là một giả thuyết SUY, sẽ đổ vào hypotheses.md của vòng khi đóng.\n"
                           "Không có gì ở đây được gọi là xong. Muốn xong thì khai đơn vị ở thì B.\n\n", encoding="utf-8")
        marker.write_text(args.name + "\n", encoding="utf-8")
        print(f"MỞ spike `{args.name}` — hook chặn chỉ còn nhắc (guard_sql vẫn chặn), commit ghi SPIKE-{args.name}. Ghi giả thuyết vào {hyp.relative_to(root)}")
        return 0
    name = marker.read_text(encoding="utf-8").strip() if marker.exists() else ""
    if not name:
        print("Không có spike nào đang mở.", file=sys.stderr)
        return 2
    rnd = args.round
    if rnd is None:
        rf = util.shield_dir(root) / "ROUND"
        rnd = int(rf.read_text().strip()) if rf.exists() else 1
    hyp = util.shield_dir(root) / "spike" / name / "HYPOTHESES.md"
    lines = [ln[2:].strip() for ln in hyp.read_text(encoding="utf-8").splitlines() if ln.startswith("- ")] if hyp.exists() else []
    out = util.round_dir(root, rnd) / "hypotheses.md"
    with out.open("a", encoding="utf-8") as f:
        f.write(f"\n## Từ spike {name} · đóng {util.now_iso()}\n")
        for ln in lines:
            f.write(f"- [spike:{name}] SUY: {ln}\n")
    marker.unlink()
    print(f"ĐÓNG spike `{name}` — {len(lines)} giả thuyết đổ vào {out.relative_to(root)}. Hook chặn trở lại. "
          "Cái gì đáng giữ: khai đơn vị (có thể candidate = true) rồi đúc biên lai; commit SPIKE-* không có CHECK.json nên chưa tính là mã đã kiểm.")
    return 0


def cmd_check(args) -> int:
    """Chạy lệnh kiểm (mặc định `make check`) và ghi bằng chứng pack/<vòng>/CHECK.json:
    exit code + hash cây làm việc. guard_commit đọc file này, không tin vết "đã chạy".
    vd: shield check --cmd true → CHECK.json {"exit":0,"tree":"…"} , exit 0
    """
    import subprocess, time
    root = _root(args)
    rnd = args.round
    if rnd is None:
        rf = util.shield_dir(root) / "ROUND"
        rnd = int(rf.read_text().strip()) if rf.exists() else 1
    cmd = args.cmd or "make check"
    t0 = time.time()
    r = subprocess.run(cmd, shell=True, cwd=str(root))
    rec = {"cmd": cmd, "exit": int(r.returncode), "ts": util.now_iso(), "round": rnd,
           "tree": util.worktree_hash(root), "duration_ms": int((time.time() - t0) * 1000)}
    out = util.round_dir(root, rnd) / "CHECK.json"
    out.write_text(json.dumps(rec, ensure_ascii=False, indent=1), encoding="utf-8")
    print(("XANH" if rec["exit"] == 0 else "ĐỎ") + f" — `{cmd}` exit {rec['exit']}, bằng chứng ở {out.relative_to(root)}")
    return 0 if rec["exit"] == 0 else 2


def cmd_audit(args) -> int:
    root = _root(args)
    log = util.read_jsonl(util.shield_dir(root) / "hooks.log")
    hook_ts = sorted(t for t in (_parse_ts(str(e.get("ts", ""))) for e in log) if t)
    prev = gate_mod._prev_gate(root, args.round)
    since = prev.get("generated_at") if prev else (hook_ts[0].isoformat() if hook_ts else None)
    fmt_args = ["log", "--format=%H|%cI|%s", "--reverse"]
    if since:
        fmt_args.append(f"--since={since}")
    out = util.git(root, *fmt_args) or ""
    commits = [ln.split("|", 2) for ln in out.splitlines() if ln.strip()]
    prev_t = _parse_ts(since) if since else None
    missing: list[dict] = []
    for h, ts, subj in commits:
        t = _parse_ts(ts)
        if t is None:
            continue
        has = any((prev_t is None or x > prev_t) and x <= t for x in hook_ts)
        if not has:
            missing.append({"commit": h[:8], "ts": ts, "subject": subj})
        prev_t = t
    lines = [f"{len(commits)} commit từ {since or 'đầu'}, {len(missing)} commit không có vết hook:"]
    lines += [f"  {m['commit']} {m['ts']} {m['subject']}" for m in missing]
    _out(args, "\n".join(lines), {"commits": len(commits), "no_hook_trace": missing})
    return 2 if (missing and args.strict) else 0


def _delegate(args, rel: str, extra: list[str]) -> int:
    """Uỷ quyền cho script ở thư mục anh em (catalog/, fitness/, scripts/)."""
    script = _HERE.parent / rel
    if not script.exists():
        print(f"[ERR] chưa có {rel}; luồng tương ứng chưa hiện thực.", file=sys.stderr)
        return 3
    cmd = [sys.executable, str(script), *extra]
    if getattr(args, "root", None):
        cmd += ["--root", args.root]
    return subprocess.run(cmd).returncode


def cmd_catalog(args) -> int:
    if args.op == "draft":
        root = _root(args)
        d = ledger.catalog_draft(root, args.unit, args.round)
        _out(args, f"OK: đã dựng khung {d.relative_to(root)} — viết phép dò vào detect.py rồi shield catalog selfcheck", {"dir": str(d)})
        return 0
    rel = "catalog/selfcheck.py" if args.op == "selfcheck" else "catalog/run.py"
    extra = ["--json"] if args.json else []
    return _delegate(args, rel, extra + list(args.extra))


def cmd_fitness(args) -> int:
    return _delegate(args, "fitness/run.py", (["--json"] if args.json else []) + list(args.extra))


def cmd_tests(args) -> int:
    """Chạy test cũ cho đơn vị AC (brownfield). Uỷ quyền scripts/tests_old.py."""
    return _delegate(args, "scripts/tests_old.py", (["--json"] if args.json else []) + list(args.extra))


def cmd_dig(args) -> int:
    """Uỷ quyền scripts/dig.py: khảo cổ đơn vị từ mã cho brownfield."""
    script = _HERE.parent / "scripts" / "dig.py"
    if not script.exists():
        print(f"[ERR] thiếu {script}", file=sys.stderr)
        return 3
    cmd = [sys.executable, str(script), "--root", str(_root(args)), "--round", str(args.round)]
    if args.incidents:
        cmd += ["--incidents", args.incidents]
    if getattr(args, "promote", None):
        cmd += ["--promote", args.promote]
    if getattr(args, "json", False):
        cmd.append("--json")
    return subprocess.run(cmd).returncode


def cmd_panel(args) -> int:
    return _delegate(args, "scripts/panel.py", [args.op, "--round", str(args.round)] + list(args.extra))


# ---------- parser ----------

def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="shield", description="Shield runtime: biên lai, máy giữ, vòng khép")
    ap.add_argument("--root", help="gốc dự án chứa .shield/")
    ap.add_argument("--json", action="store_true", help="in JSON máy đọc")
    sub = ap.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("init"); p.add_argument("--round", type=int, required=True); p.set_defaults(fn=cmd_init)

    c = sub.add_parser("claim").add_subparsers(dest="op", required=True)
    p = c.add_parser("add"); p.add_argument("--round", type=int, required=True); p.add_argument("--lens", required=True)
    g = p.add_mutually_exclusive_group(required=True); g.add_argument("--json-obj", dest="json_obj"); g.add_argument("--file")
    p.set_defaults(fn=cmd_claim_add)
    p = c.add_parser("retract"); p.add_argument("--round", type=int, required=True)
    p.add_argument("--lens", required=True); p.add_argument("--line", type=int, required=True)
    p.add_argument("--reason", required=True); p.add_argument("--by", required=True)
    p.set_defaults(fn=cmd_claim_retract)

    r = sub.add_parser("receipt").add_subparsers(dest="op", required=True)
    p = r.add_parser("mint"); p.add_argument("--round", type=int, required=True); p.add_argument("--lens")
    p.add_argument("--timeout", type=int, default=600); p.set_defaults(fn=cmd_receipt_mint)
    p = r.add_parser("sign"); p.add_argument("--round", type=int, required=True); p.add_argument("--unit", required=True)
    p.add_argument("--by", required=True); p.add_argument("--claim", default="ký"); p.add_argument("--debt")
    p.add_argument("--tier", type=int); p.add_argument("--kernel", action="store_true"); p.set_defaults(fn=cmd_receipt_sign)

    p = sub.add_parser("tai-do", help="sổ tự chạy lại BÁC của vòng trước và CHƯA RÕ máy suy của vòng này")
    p.add_argument("--round", type=int, required=True); p.add_argument("--timeout", type=int, default=600)
    p.add_argument("--chi-vong-truoc", action="store_true"); p.add_argument("--chi-chua-ro", action="store_true")
    p.set_defaults(fn=cmd_tai_do)

    p = sub.add_parser("waive", help="miễn một dòng đỏ của gate cho vòng này — có tên, có lý do, đếm vào loosening")
    p.add_argument("--round", type=int, required=True); p.add_argument("--unit", required=True)
    p.add_argument("--by", required=True); p.add_argument("--reason", required=True); p.set_defaults(fn=cmd_waive)

    p = sub.add_parser("receipts"); p.add_argument("--unit", required=True); p.add_argument("--round", type=int, required=True)
    p.add_argument("--reader"); p.set_defaults(fn=cmd_receipts)

    p = sub.add_parser("gate"); p.add_argument("phase", choices=["V", "I", "P", "E", "R", "v", "i", "p", "e", "r"])
    p.add_argument("--round", type=int, required=True); p.add_argument("--dry", action="store_true"); p.set_defaults(fn=cmd_gate)

    p = sub.add_parser("next"); p.add_argument("--round", type=int, required=True); p.add_argument("--limit", type=int, default=3)
    p.set_defaults(fn=cmd_next)

    d = sub.add_parser("debt").add_subparsers(dest="op", required=True)
    p = d.add_parser("open"); p.add_argument("--id", required=True); p.add_argument("--unit", required=True)
    p.add_argument("--round", type=int, required=True); p.add_argument("--target", type=int, required=True)
    p.add_argument("--owner", required=True); p.set_defaults(fn=cmd_debt)
    p = d.add_parser("move"); p.add_argument("--id", required=True); p.add_argument("--round", type=int, required=True)
    p.add_argument("--target", type=int, required=True); p.add_argument("--sign"); p.set_defaults(fn=cmd_debt)
    p = d.add_parser("close"); p.add_argument("--id", required=True); p.add_argument("--round", type=int, required=True)
    p.add_argument("--receipt", required=True); p.set_defaults(fn=cmd_debt)

    p = sub.add_parser("close"); p.add_argument("--round", type=int, required=True); p.set_defaults(fn=cmd_close)
    p = sub.add_parser("audit"); p.add_argument("--round", type=int, required=True); p.add_argument("--strict", action="store_true")
    p.set_defaults(fn=cmd_audit)
    p = sub.add_parser("check"); p.add_argument("--round", type=int); p.add_argument("--cmd")
    p.set_defaults(fn=cmd_check)
    p = sub.add_parser("dig"); p.add_argument("--round", type=int, default=0); p.add_argument("--incidents")
    p.add_argument("--promote", metavar="FILE", help="file id để chép đơn vị đã đào sang .shield/units.toml")
    p.set_defaults(fn=cmd_dig)
    rd = sub.add_parser("round").add_subparsers(dest="op", required=True)
    p = rd.add_parser("open"); p.add_argument("n", type=int); p.set_defaults(fn=cmd_round)
    sp = sub.add_parser("spike").add_subparsers(dest="op", required=True)
    p = sp.add_parser("open"); p.add_argument("name"); p.set_defaults(fn=cmd_spike)
    p = sp.add_parser("close"); p.add_argument("--round", type=int); p.set_defaults(fn=cmd_spike)

    p = sub.add_parser("catalog"); p.add_argument("op", choices=["selfcheck", "run", "draft"])
    p.add_argument("--unit"); p.add_argument("--round", type=int); p.add_argument("extra", nargs=argparse.REMAINDER)
    p.set_defaults(fn=cmd_catalog)
    p = sub.add_parser("fitness"); p.add_argument("op", choices=["run"]); p.add_argument("extra", nargs=argparse.REMAINDER); p.set_defaults(fn=cmd_fitness)
    p = sub.add_parser("tests"); p.add_argument("op", choices=["run"]); p.add_argument("extra", nargs=argparse.REMAINDER); p.set_defaults(fn=cmd_tests)
    p = sub.add_parser("panel"); p.add_argument("op", choices=["prep", "mint", "summary"]); p.add_argument("--round", type=int, required=True)
    p.add_argument("extra", nargs=argparse.REMAINDER); p.set_defaults(fn=cmd_panel)
    return ap


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        return int(args.fn(args))
    except util.BmvError as e:
        print(str(e), file=sys.stderr)
        return e.code


if __name__ == "__main__":
    raise SystemExit(main())
