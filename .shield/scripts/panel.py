#!/usr/bin/env python3
"""panel.py — panel v0 (SPEC §13): chuẩn bị brief cho từng lăng kính, đúc mọi khẳng định, tổng hợp.

    python3 shield/scripts/panel.py prep    --root <dự án> --round 4   → .shield/pack/4/briefs/<lens>.md + BATCHES.md
    python3 shield/scripts/panel.py mint    --root <dự án> --round 4   → gọi .shield/core/shield.py receipt mint
    python3 shield/scripts/panel.py summary --root <dự án> --round 4   → .shield/pack/4/SUMMARY.md

Việc spawn agent nằm ở lệnh /shield-panel trong Claude Code; script này không gọi LLM.
Không tính trạng thái đơn vị (việc của gate).
"""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
import tomllib
from collections import defaultdict
from pathlib import Path

CLAIM_TEMPLATE = {
    "unit": "AD-7 | X-san.<tên-mới>", "claim": "một câu tả cái bạn THẤY", "kind": "DO|DOC|SUY",
    "invariant": "một câu tả cái PHẢI ĐÚNG — bắt buộc với đơn vị mới X-san; reproduce thoát 1 khi nó bị phá",
    "verdict": "CHỈ với DOC: GIU|BAC|CHUA_RO — DO KHÔNG có trường này, máy suy từ mã thoát",
    "lens": "<lens>", "reproduce": "lệnh shell chạy từ gốc dự án (bắt buộc với DO, DOC): 0 = bất biến giữ · 1 = bị phá · 3 = không đo được",
    "loc": "path:line (DOC)", "quote": "chuỗi phải có trong đoạn (DOC)", "evidence": "đường dẫn ảnh/log (DO)",
    "pham_vi": {"da_soi": 1, "tong": 1, "cach": "lệnh đếm hoặc loc — BẮT BUỘC khi DOC kết luận GIU"},
    "by": "agent:<lens>@r<vòng>-<n>", "snapshot": "<sha>", "falsifier_tried": "một câu (AD, L)",
    "chuaro_reason": "đường dẫn log máy (chỉ DOC CHUA_RO; DO thì máy tự trỏ)",
}


def find_root(arg: str | None) -> Path:
    if arg:
        return Path(arg).resolve()
    if os.environ.get("SHIELD_ROOT"):
        return Path(os.environ["SHIELD_ROOT"]).resolve()
    return Path.cwd().resolve()


def load_toml(p: Path, key: str) -> list[dict]:
    """Đọc mảng bảng TOML. vd: lenses.toml, 'lens' → [{id:'state',...}]"""
    if not p.exists():
        return []
    return tomllib.load(p.open("rb")).get(key, [])


def units_in_round(units: list[dict], round_no: int) -> list[dict]:
    return [u for u in units if int(u.get("round_born", 0)) <= round_no]


def covered_units(lens: dict, units: list[dict]) -> list[dict]:
    """Đơn vị lens phải phủ theo covers. vd: covers=['AD'] → mọi unit type AD."""
    covers = set(lens.get("covers", []))
    return [u for u in units if u.get("type") in covers] if covers else []


# ---------- prep ----------

def brief_for(lens: dict, units: list[dict], round_no: int, root: Path) -> str:
    claims_path = f".shield/claims/{round_no}/{lens['id']}.jsonl"
    rows = "".join(f"| {u['id']} | {u.get('type')} | {str(u.get('title',''))[:70]} | {u.get('receipt_cmd','')} |\n" for u in units)
    tmpl = dict(CLAIM_TEMPLATE, lens=lens["id"], by=f"agent:{lens.get('agent', lens['id'])}@r{round_no}-<n>")
    ns = lens.get("namespace") or f"{lens['id']}-hunter"
    write_rule = (f"Bạn ở đợt GHI. Mọi dữ liệu tạo ra phải mang tiền tố namespace `{ns}`. Không UPDATE/DELETE tay. "
                  "Không chạy song song với lăng kính ghi khác." if lens.get("writes") else
                  "Bạn ở đợt ĐỌC, chạy trên snapshot đóng băng. Không ghi gì vào hệ thống hay DB.")
    mode = "phu" if lens.get("covers") else "san"
    if lens.get("mode") in ("phu", "san"):
        mode = lens["mode"]
    if mode == "san":
        return f"""# Brief lăng kính săn `{lens['id']}` — vòng {round_no}

Agent: `{lens.get('agent', lens['id'])}` · nguồn thô khai: {', '.join(lens.get('sources', [])) or '(chưa khai)'} · chế độ: **săn**, không phủ ai.

Bạn là thợ săn, không phải người điền form. **Cấm đọc `.shield/pack/`, `context/`, biên lai của lăng kính khác** và mọi tài liệu mô tả hệ thống: giá trị của bạn nằm ở chỗ bạn không biết tài liệu hứa gì, nên bạn tìm được lớp lỗi mà tài liệu không tưởng tượng ra. Chỉ chạm nguồn thô đã khai. Đi sâu bao lâu tuỳ bạn, không giới hạn số lệnh.

{write_rule}

## Cách nộp

Bạn chỉ nộp **khẳng định**, không tự ghi biên lai, không có bảng phải phủ. Không tìm thấy gì cũng là một khẳng định `GIU` ghi rõ phạm vi đã soi. Mỗi khẳng định một dòng JSON:

```bash
python3 .shield/core/shield.py claim add --lens {lens['id']} --json '{json.dumps(tmpl, ensure_ascii=False)}'
```

Luật nhãn: **`DO` KHÔNG có trường `verdict` — bạn không đặt tên cho kết quả, máy đặt.** `reproduce` phải khẳng định BẤT BIẾN của đơn vị: exit 0 = bất biến giữ, exit 1 = bất biến bị phá, **exit 3 (hay bất kỳ mã nào khác 0/1) = KHÔNG ĐO ĐƯỢC**; `receipt mint` chạy lại lệnh rồi ghi GIU/BAC/CHUA_RO theo đúng mã ấy. Nộp kèm `verdict` cho `DO` là bị từ chối. Vòng 7 đo được nhãn ngược theo cả hai chiều — lỗi thật nộp «GIU» vì «tôi thấy đúng là nó hỏng», giả thuyết tấn công bị bác nộp «BAC» vì «giả thuyết tôi sai» — nên ô ấy bị bỏ. Tìm ra lỗi thì: đặt `unit` mới `X-san.<tên>`, viết `invariant` là câu PHẢI ĐÚNG, và viết `reproduce` thoát 1 khi câu ấy bị phá. Săn mà thấy sạch cũng thế: `reproduce` thoát 0 khi bất biến giữ. Dùng nó: lệnh `curl` mất kết nối, thiếu biến môi trường, thiếu gói — những thứ ấy thoát 1 theo mặc định, mà 1 nghĩa là «bất biến bị vi phạm». Kiểm tiền đề trước rồi `exit 3` nếu không đủ điều kiện đo. `DOC` là đọc mã, bắt buộc `loc` và `quote`. `SUY` là giả thuyết chưa bắn, cứ nộp, lăng kính động sẽ bắn.

Luật `pham_vi` — **«sạch» phải đếm được**: mọi `GIU` mà `kind` KHÔNG phải `DO` bắt buộc kèm `"pham_vi": {{"da_soi": N, "tong": M, "cach": "<lệnh hoặc loc>"}}`. Soi một chỗ thì khai `1/1` kèm chính `loc`. **`N < M` là lấy mẫu ⇒ KHÔNG được `GIU`**, phải là `CHUA_RO`. `shield claim add` từ chối cả tệp nếu thiếu. Lý do: nộp một `loc` rồi viết câu phủ cả kho thì `1/1` tự tố cáo; và không đếm nổi `tong` nghĩa là chưa biết mình đang nói về cái gì.

**Tìm ra thứ chưa có ô thì ĐẶT ID MỚI, đừng nhét vào ô gần nhất.** Đặt `unit` là `X-san.<tên-ngắn>`; `shield claim add` tự lập một đơn vị **ứng viên** cho nó trong `.shield/units.candidate.toml` (gate không đếm ứng viên cho tới khi người ký nhận ở vòng sau). Đây là chỗ duy nhất đúng cho phát hiện ngoài bảng. Nhét vào ô gần nhất là hỏng sổ theo cả hai chiều: ghi `BAC` lên một đơn vị mà bất biến của nó thật ra vẫn đúng, hoặc ghi `GIU` rồi giấu phát hiện vào phần văn xuôi — vòng 7 đã đo được ca thứ hai, một lăng kính nộp 11/11 `GIU` trong khi hai dòng của nó mô tả lỗ phân quyền thật.

**Không Write/Edit thẳng vào `.shield/claims/`.** Nhiều lăng kính cùng viết một tệp; ghi thẳng là ĐÈ chứ không NỐI. Vòng 7 mất 153 dòng của ba agent đã chạy xong vì đúng một lượt ghi thẳng. Viết tệp jsonl của bạn ở thư mục tạm rồi nộp bằng `claim add --file`.

## Kết thúc

Xong thì ghi `{'.shield/pack/' + str(round_no) + '/briefs/' + lens['id'] + '.run.json'}` với `{{"tool_calls": <số>, "duration_ms": <số>}}` nếu biết, rồi dừng. Không hỏi ai.
"""
    return f"""# Brief lăng kính phủ `{lens['id']}` — vòng {round_no}

Agent: `{lens.get('agent', lens['id'])}` · nguồn thô khai: {', '.join(lens.get('sources', [])) or '(chưa khai)'} · phủ loại: {', '.join(lens.get('covers', []))}

**Đọc `.shield/pack/{round_no}/PACK.md` trước, không tự dò lại** những gì đã có bảng ở đó. Biên lai của đơn vị khác đọc qua `python3 .shield/core/shield.py receipts --unit <ID>`; lệnh đó ghi vết và làm bạn không còn độc lập với biên lai đã đọc, chỉ dùng khi thật cần.

{write_rule}

## Đơn vị bạn PHẢI phủ 100%

Mỗi đơn vị dưới đây phải có ít nhất một dòng khẳng định trong `{claims_path}`, kể cả khi sạch (verdict `GIU` kèm `loc` hoặc `reproduce`). Không chạy được vì hạ tầng thì `CHUA_RO` kèm `chuaro_reason` trỏ tới log máy, không viết văn xuôi.

| ID | Loại | Tiêu đề | Lệnh tạo biên lai đã khai |
|---|---|---|---|
{rows if rows else '| (không có đơn vị bắt buộc) | | | |'}

## Cách nộp

Bạn chỉ nộp **khẳng định**, không tự ghi biên lai. Mỗi khẳng định một dòng JSON:

```bash
python3 .shield/core/shield.py claim add --lens {lens['id']} --json '{json.dumps(tmpl, ensure_ascii=False)}'
```

Luật nhãn: **`DO` KHÔNG có trường `verdict` — bạn không đặt tên cho kết quả, máy đặt.** `reproduce` phải khẳng định BẤT BIẾN của đơn vị: exit 0 = bất biến giữ, exit 1 = bất biến bị phá, **exit 3 (hay bất kỳ mã nào khác 0/1) = KHÔNG ĐO ĐƯỢC**; `receipt mint` chạy lại lệnh rồi ghi GIU/BAC/CHUA_RO theo đúng mã ấy. Nộp kèm `verdict` cho `DO` là bị từ chối. Vòng 7 đo được nhãn ngược theo cả hai chiều — lỗi thật nộp «GIU» vì «tôi thấy đúng là nó hỏng», giả thuyết tấn công bị bác nộp «BAC» vì «giả thuyết tôi sai» — nên ô ấy bị bỏ. Tìm ra lỗi thì: đặt `unit` mới `X-san.<tên>`, viết `invariant` là câu PHẢI ĐÚNG, và viết `reproduce` thoát 1 khi câu ấy bị phá. Săn mà thấy sạch cũng thế: `reproduce` thoát 0 khi bất biến giữ. Dùng nó: lệnh `curl` mất kết nối, thiếu biến môi trường, thiếu gói — những thứ ấy thoát 1 theo mặc định, mà 1 nghĩa là «bất biến bị vi phạm». Kiểm tiền đề trước rồi `exit 3` nếu không đủ điều kiện đo. `DOC` là đọc mã hoặc schema, bắt buộc `loc` và `quote`. `SUY` là suy luận, không đếm vào trạng thái, panel chuyển sang giả thuyết chờ lăng kính động bắn. Không có bằng chứng thật thì không được `GIU`.

Luật `pham_vi` — **«sạch» phải đếm được**: mọi `GIU` mà `kind` KHÔNG phải `DO` bắt buộc kèm `"pham_vi": {{"da_soi": N, "tong": M, "cach": "<lệnh hoặc loc>"}}`. Soi một chỗ thì khai `1/1` kèm chính `loc`. **`N < M` là lấy mẫu ⇒ KHÔNG được `GIU`**, phải là `CHUA_RO`. `shield claim add` từ chối cả tệp nếu thiếu. Lý do: nộp một `loc` rồi viết câu phủ cả kho thì `1/1` tự tố cáo; và không đếm nổi `tong` nghĩa là chưa biết mình đang nói về cái gì.

**Không Write/Edit thẳng vào `{claims_path}`.** Nhiều agent có thể cùng phủ một lăng kính; ghi thẳng là ĐÈ chứ không NỐI, và phần của agent khác mất im lặng. Vòng 7 mất 153 dòng của ba lát đã chạy xong vì đúng một lượt ghi thẳng. Viết tệp jsonl của bạn ở thư mục tạm rồi nộp bằng `claim add --file`. Hook chặn, và đó là cố ý.

## Kết thúc

Xong thì ghi `{'.shield/pack/' + str(round_no) + '/briefs/' + lens['id'] + '.run.json'}` với `{{"tool_calls": <số>, "duration_ms": <số>}}` nếu biết, rồi dừng. Không hỏi ai.
"""


def cmd_prep(root: Path, round_no: int) -> int:
    lenses = load_toml(root / ".shield" / "lenses.toml", "lens")
    if not lenses:
        print("[ERR] .shield/lenses.toml rỗng hoặc thiếu", file=sys.stderr)
        return 3
    units = units_in_round(load_toml(root / ".shield" / "units.toml", "unit"), round_no)
    out = root / ".shield" / "pack" / str(round_no) / "briefs"
    out.mkdir(parents=True, exist_ok=True)
    (root / ".shield" / "claims" / str(round_no)).mkdir(parents=True, exist_ok=True)
    read_batch, write_batch, khong_spawn = [], [], []
    for lens in lenses:
        (out / f"{lens['id']}.md").write_text(brief_for(lens, covered_units(lens, units), round_no, root))
        runner = lens.get("runner", "agent")
        if runner != "agent":
            # `machine` do bộ dò chạy, `human` chờ chữ ký. Bản cũ xếp cả hai vào đợt đọc, nên
            # BATCHES.md bảo panel spawn `shield-catalog` — một agent không tồn tại.
            khong_spawn.append(f"{lens['id']} ({runner})")
            continue
        (write_batch if lens.get("writes") else read_batch).append(
            f"{lens['id']} · agent `{lens.get('agent', lens['id'])}` · {'SĂN' if not lens.get('covers') else 'phủ ' + ','.join(lens['covers'])}")
    read_lines = [f"- {l}" for l in read_batch] or ["- (không)"]
    write_lines = [f"- {l}" for l in write_batch] or ["- (không)"]
    batches = ["# Đợt chạy", "", "## Đợt 1 — đọc, song song, trên snapshot đóng băng", *read_lines,
               "", "## Đợt 2 — ghi, TUẦN TỰ, mỗi lăng kính một namespace", *write_lines,
               "", "## Không spawn — chạy bằng script hoặc chờ chữ ký",
               *([f"- {l}" for l in khong_spawn] or ["- (không)"]), "",
               "Trước đợt 2: kiểm tiền đề môi trường (service sống, seed đã chạy, DB với tới được). Sau mỗi đợt: `panel.py mint`."]
    (out / "BATCHES.md").write_text("\n".join(batches) + "\n")
    print(f"OK — {len(lenses)} brief → {out} (đợt đọc {len(read_batch)}, đợt ghi {len(write_batch)}, "
          f"không spawn {len(khong_spawn)})")
    return 0


# ---------- mint ----------

def cmd_mint(root: Path, round_no: int, lens: str | None) -> int:
    cli = root / ".shield" / "core" / "shield.py"
    if not cli.exists():
        print(f"[ERR] thiếu {cli} — chưa cài core (luồng A) hoặc chưa install", file=sys.stderr)
        return 3
    cmd = [sys.executable, str(cli), "receipt", "mint", "--round", str(round_no)]
    if lens:
        cmd += ["--lens", lens]
    print("  $ " + " ".join(cmd))
    return subprocess.run(cmd, cwd=root).returncode


# ---------- summary ----------

def read_jsonl(p: Path) -> list[dict]:
    rows = []
    if p.exists():
        for line in p.read_text(errors="ignore").splitlines():
            line = line.strip()
            if line:
                try:
                    rows.append(json.loads(line))
                except json.JSONDecodeError:
                    rows.append({"_bad": line[:80]})
    return rows


def cmd_summary(root: Path, round_no: int) -> int:
    lenses = load_toml(root / ".shield" / "lenses.toml", "lens")
    units = units_in_round(load_toml(root / ".shield" / "units.toml", "unit"), round_no)
    rdir = root / ".shield" / "receipts" / str(round_no)
    cdir = root / ".shield" / "claims" / str(round_no)
    receipts = {l["id"]: read_jsonl(rdir / f"{l['id']}.jsonl") for l in lenses}
    claims = {l["id"]: read_jsonl(cdir / f"{l['id']}.jsonl") for l in lenses}
    lens_ids = [l["id"] for l in lenses]

    cell: dict[tuple[str, str], list[str]] = defaultdict(list)
    for lid, rows in receipts.items():
        for r in rows:
            if "unit" in r:
                cell[(r["unit"], lid)].append(r.get("verdict", "?"))
    matrix = "| Đơn vị | " + " | ".join(lens_ids) + " |\n|---|" + "---|" * len(lens_ids) + "\n"
    for u in units:
        matrix += f"| {u['id']} | " + " | ".join(",".join(cell.get((u["id"], lid), [])) or "·" for lid in lens_ids) + " |\n"

    findings: dict[tuple[str, str], dict] = {}
    for lid, rows in receipts.items():
        for r in rows:
            if r.get("verdict") == "BAC":
                findings.setdefault((r["unit"], r.get("claim", "")), {"unit": r["unit"], "claim": r.get("claim", ""), "lenses": set(), "mint": r.get("mint")})
                findings[(r["unit"], r.get("claim", ""))]["lenses"].add(lid)
    ftable = "| Đơn vị | Khẳng định BÁC | Lăng kính | Đúc |\n|---|---|---|---|\n" + "".join(
        f"| {f['unit']} | {f['claim'][:90]} | {', '.join(sorted(f['lenses']))} | {f['mint']} |\n" for f in findings.values()) if findings else "_(không có BÁC)_\n"

    cov_rows = ""
    for l in lenses:
        must = covered_units(l, units)
        got = {r["unit"] for r in receipts[l["id"]] if "unit" in r}
        got_claims = {c["unit"] for c in claims[l["id"]] if "unit" in c}
        cov = f"{sum(1 for u in must if u['id'] in got)}/{len(must)}" if must else "-"
        run = root / ".shield" / "pack" / str(round_no) / "briefs" / f"{l['id']}.run.json"
        stats = ""
        if run.exists():
            try:
                d = json.loads(run.read_text())
                stats = f"{d.get('tool_calls','?')} lệnh · {int(d.get('duration_ms',0))//1000}s"
            except Exception:  # noqa: BLE001
                stats = "run.json lỗi"
        cov_rows += f"| {l['id']} | {cov} | {len(claims[l['id']])} | {len(receipts[l['id']])} | {len(got_claims - got)} | {stats or '-'} |\n"

    body = f"""# SUMMARY — vòng {round_no}

> Do `panel.py summary` sinh từ biên lai đã đúc. Không tính trạng thái đơn vị; trạng thái do `shield gate` tính.

## Độ phủ từng lăng kính

| Lăng kính | Phủ (đơn vị có biên lai / phải phủ) | Khẳng định | Biên lai | Khẳng định chưa đúc | Công |
|---|---|---|---|---|---|
{cov_rows if cov_rows else '| (không có lăng kính) | | | | | |'}
## Phát hiện BÁC (dedup theo đơn vị × khẳng định)

{ftable}
## Đơn vị × lăng kính (phán quyết biên lai)

{matrix}"""
    out = root / ".shield" / "pack" / str(round_no) / "SUMMARY.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(body)
    print(f"OK — {out}: {len(findings)} BÁC, {sum(len(v) for v in receipts.values())} biên lai")
    return 0


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Panel v0 của Shield")
    ap.add_argument("cmd", choices=["prep", "mint", "summary"])
    ap.add_argument("--root")
    ap.add_argument("--round", type=int, required=True)
    ap.add_argument("--lens")
    a = ap.parse_args(argv)
    root = find_root(a.root)
    if not (root / ".shield").is_dir():
        print(f"[ERR] không thấy .shield/ ở {root} — chạy `shield init` hoặc install trước", file=sys.stderr)
        return 3
    if a.cmd == "prep":
        return cmd_prep(root, a.round)
    if a.cmd == "mint":
        return cmd_mint(root, a.round, a.lens)
    return cmd_summary(root, a.round)


if __name__ == "__main__":
    raise SystemExit(main())
