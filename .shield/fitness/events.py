#!/usr/bin/env python3
"""events.py — tên event: hằng phát ra so với nhánh `case` ở consumer, và bộ hằng lệch giữa hai module.

Tên event là chuỗi song song chép tay giữa hai module (review-architect W3); một event phát ra mà
không consumer nào nhận (W12 `DemandHierarchyChanged`) chỉ lộ khi đối chiếu bằng máy.

vd: hằng EventDemandHierarchyChanged = "DemandHierarchyChanged" được phát, không `case` nào nhận → vi phạm
    module A định nghĩa 8 hằng, module B 6 hằng, lệch 2 → cảnh báo drift bộ hằng
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import Finding, go_files, modules, read, rel, run, strip_code  # noqa: E402

CONST = re.compile(r"\b(Event\w+)\s*=\s*\"(\w+)\"")
SWITCH = re.compile(r"^\s*switch\s+(?:\w+\.)?(?:EventType|eventType|evType|typ|kind)\s*\{")
CASE = re.compile(r"^\s*case\s+([^:]+):")


def check(root: Path, args) -> list[Finding]:
    mods = modules(root)
    consts: dict[Path, dict[str, tuple[str, str, int]]] = {}   # module → const_name → (literal, file, line)
    literal_of: dict[str, str] = {}
    usages: dict[str, list[tuple[str, int]]] = {}
    cases: set[str] = set()
    string_cases: list[tuple[str, int, str]] = []
    for d in mods:
        consts[d] = {}
        for f in go_files(d):
            lines = read(f).splitlines()
            in_switch = 0
            for i, l in enumerate(lines):
                for m in CONST.finditer(l):
                    consts[d][m.group(1)] = (m.group(2), rel(root, f), i + 1)
                    literal_of[m.group(1)] = m.group(2)
                if SWITCH.match(l):
                    in_switch = 1
                    continue
                if in_switch:
                    code = strip_code(l)
                    in_switch += code.count("{") - code.count("}")
                    cm = CASE.match(l)
                    if cm:
                        for tok in cm.group(1).split(","):
                            tok = tok.strip()
                            sm = re.fullmatch(r"\"(\w+)\"", tok)
                            if sm:
                                cases.add(sm.group(1))
                                string_cases.append((rel(root, f), i + 1, sm.group(1)))
                            else:
                                cases.add(tok.split(".")[-1])
                    if in_switch <= 0:
                        in_switch = 0
                    continue
                for name in re.findall(r"\bEvent[A-Z]\w+\b", strip_code(l)):
                    if not CONST.search(l):
                        usages.setdefault(name, []).append((rel(root, f), i + 1))
    out = []
    # (a) hằng được dùng (phát ra) nhưng không case nào nhận, tính theo tên hằng lẫn literal
    consumed = {c for c in cases} | {literal_of.get(c, c) for c in cases}
    for name, sites in sorted(usages.items()):
        lit = literal_of.get(name)
        if lit is None:
            continue
        if name not in consumed and lit not in consumed:
            p, ln = sites[0]
            out.append(Finding(p, ln, f"event {lit} được phát nhưng không consumer nào có case nhận"))
    # (b) case bằng chuỗi trần, không phải hằng
    for p, ln, lit in string_cases:
        if lit not in literal_of.values():
            out.append(Finding(p, ln, f"case \"{lit}\" là chuỗi trần, không có hằng nào định nghĩa"))
    # (c) bộ hằng lệch giữa các module cùng chia sẻ danh sách event
    rich = {d: {v[0] for v in c.values()} for d, c in consts.items() if len(c) >= 3}
    dl = list(rich.items())
    for i, (da, sa) in enumerate(dl):
        for db, sb in dl[i + 1:]:
            for src, dst, diff in ((da, db, sa - sb), (db, da, sb - sa)):
                for lit in sorted(diff):
                    cname = next(k for k, v in consts[src].items() if v[0] == lit)
                    _, p, ln = consts[src][cname]
                    out.append(Finding(p, ln, f"module {mods[src].split('/')[-1]} có hằng {lit}, module {mods[dst].split('/')[-1]} không: bộ hằng lệch"))
    return out


if __name__ == "__main__":
    run(check, {"id": "FIT-events", "title": "tên event phát ra so với case nhận và bộ hằng giữa module",
                "fix": "một package hằng event dùng chung; event phát ra phải có consumer hoặc ghi rõ 'phát sẵn, chưa ai nhận'"})
