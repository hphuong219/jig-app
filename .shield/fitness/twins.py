#!/usr/bin/env python3
"""twins.py — file song sinh: cùng đường dẫn tương đối ở hai module, ≥95% dòng giống nhau.

Đây là gốc cấu trúc của khuôn K1 "vá một chỗ, quên chỗ song song": hai consumer.go, hai publisher.go,
hai outbox_messages. Không có module dùng chung thì mọi bản vá phải nhớ lan bằng tay.

vd: twins.py /repo --json → [{"a": "srcroot/boundaries/a/adapter/kafka/consumer.go", "b": "...", "ratio": 0.98}]
    twins.py /repo --for srcroot/boundaries/a/adapter/kafka/consumer.go → chỉ trả song sinh của file đó (cho guard_twin)
"""
import difflib
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _common import Finding, go_files, modules, read, rel, run  # noqa: E402

SKIP_NAMES = {"go.mod", "go.sum", "doc.go"}


def ratio(a: str, b: str) -> float:
    la, lb = a.splitlines(), b.splitlines()
    if not la or not lb:
        return 0.0
    return difflib.SequenceMatcher(None, la, lb, autojunk=False).ratio()


def file_map(d: Path) -> dict[str, Path]:
    return {str(p.relative_to(d)): p for p in go_files(d) if p.name not in SKIP_NAMES}


def find_twins(root: Path, threshold: float, only: Path | None = None) -> list[dict]:
    mods = list(modules(root).keys())
    maps = {d: file_map(d) for d in mods}
    out = []
    for i, a in enumerate(mods):
        for b in mods[i + 1:]:
            for relp, pa in maps[a].items():
                pb = maps[b].get(relp)
                if not pb:
                    continue
                if only is not None and only.resolve() not in (pa.resolve(), pb.resolve()):
                    continue
                r = ratio(read(pa), read(pb))
                if r >= threshold:
                    out.append({"a": rel(root, pa), "b": rel(root, pb), "ratio": round(r, 4)})
    return out


def check(root: Path, args) -> list[Finding]:
    only = Path(args.for_file) if args.for_file else None
    if only is not None and not only.is_absolute():
        only = root / only
    return [Finding(t["a"], 1, f"song sinh với {t['b']} (giống {t['ratio']:.0%}): sửa một thì phải sửa cả hai", t)
            for t in find_twins(root, args.threshold, only)]


def extra(ap):
    ap.add_argument("--threshold", type=float, default=0.95)
    ap.add_argument("--for", dest="for_file", help="chỉ tìm song sinh của một file")


if __name__ == "__main__":
    run(check, {"id": "FIT-twins", "title": "file song sinh xuyên boundary",
                "fix": "gom về module dùng chung, hoặc sửa cả hai trong cùng commit và ghi lý do"}, extra)
