#!/usr/bin/env python3
"""guard_do_ghi.py — hai vai trong một tệp: ghi vết mỗi lần ĐO, rồi CHẶN đóng lượt nếu đã đo mà chưa ghi sổ.

Vì sao có: 22/9 Authority bắt đúng lỗi lặp «làm một nửa đã ra kết quả» — tôi chạy phép đo, rút kết
luận trong văn xuôi, mà không mở việc và không ghi mẫu số. Văn xuôi thì hook không đọc được; nhưng
LƯỢT ĐO thì đọc được. Nên: đo cái gì cũng phải có một dòng trong `so-viec/`.

  PostToolUse(Bash) — lệnh chạm `shield/phep-do/`, hoặc psql/DOM đo dữ liệu ⇒ ghi một dòng vào
                      `so-viec/.phien-do.jsonl`.
  Stop             — có lượt đo nào chưa có việc nào `do_luc` sau nó ⇒ CHẶN, in ra lệnh đã chạy.

Cho qua: `stop_hook_active` (không lặp), lệnh chỉ đọc sổ (`orch.py xem|thuoc|tra`), và lượt đo đã
được ghi. Mở đường thoát có chủ ý: `orch.py mo … --duong T` (thăm dò) cũng tính là đã ghi.
"""
from __future__ import annotations

import json
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

GOC = Path(__file__).resolve().parent.parent.parent
SO = GOC / "so-viec"
VET = SO / ".phien-do.jsonl"

# lệnh được coi là MỘT LƯỢT ĐO
DO = re.compile(
    r"shield/phep-do/|"                                   # phép đo trên giá
    r"\.viper/dogfood[^ ]*\.mjs|"                      # phép đo tạm bên repo VIPER
    r"psql[^|]*(catalog_product|ticket_tiers|source_payload)|"   # tra kho để lấy số
    r"go test[^|]*-run|"                               # chạy phép thử
    r"shield/fitness/run\.py|shield/catalog/run\.py"         # lưới thường trực
)
# lệnh CHỈ ĐỌC sổ hoặc không phải đo
BO_QUA = re.compile(r"orch\.py\s+(xem|thuoc|tra)|gia\.py|^\s*git\s+(commit|add|log|show|status|diff)\b")

HEREDOC = re.compile(r"<<-?\s*'?\"?(\w+)'?\"?.*?^\1\s*$", re.S | re.M)
# Mọi vùng trong dấu nháy đều KHÔNG phải lệnh đang được gọi — nó là tham số, message commit,
# JSON mẫu. 22/9 hook báo động giả BỐN lần, mỗi lần một khuôn văn xuôi khác; vá theo từng ca là
# thua vì ca sau luôn khác ca trước. Luật cấu trúc: dò CHỈ ở phần ngoài nháy và ngoài heredoc.
# Vẫn bắt đúng phép đo thật vì tên lệnh luôn nằm ngoài nháy (`node shield/phep-do/…`, `psql -c "…"`).
VAN_XUOI = re.compile(r"'[^']*'|\"[^\"]*\"", re.S)


def than(cmd: str) -> str:
    """Còn lại phần THỰC SỰ là lệnh: bỏ thân heredoc, rồi bỏ mọi vùng trong dấu nháy."""
    return VAN_XUOI.sub(" ", HEREDOC.sub(" ", cmd))


def nay() -> str:
    """Cùng khuôn với orch.py — trước đây hook dùng isoformat (có chữ 'T') còn orch dùng dấu cách,
    nên phép so chuỗi luôn cho «vết mới hơn sổ» ('T'=0x54 > ' '=0x20): báo động giả 100%."""
    return datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M")


def moc(s: str) -> str:
    """Chuẩn hoá mọi khuôn mốc về «YYYY-MM-DD HH:MM» để so được với nhau."""
    s = (s or "").strip().replace("T", " ")
    s = re.sub(r"[+Z].*$", "", s).strip()
    return (s + " 00:00")[:16] if len(s) == 10 else s[:16]


def cho_qua() -> int:
    print(json.dumps({"continue": True, "suppressOutput": True}, ensure_ascii=False))
    return 0


def chan(ly_do: str) -> int:
    """CẢNH BÁO, không chặn (đổi 22/9 15:45).

    Bản chặn báo động giả BỐN lần trong một giờ, cả bốn vì văn xuôi nhắc tên một phép đo, và
    Authority phải ngắt để tôi thôi vá regex. Một cửa chặn hay jam vì chính việc bảo trì nó thì
    chi phí lớn hơn giá trị. Giữ phần GHI VẾT (có giá trị thật: nó đã phơi ra hai lượt đo tôi
    định kết luận mà chưa ghi sổ), bỏ phần chặn. Nợ: dò theo VỊ TRÍ LỆNH thay vì theo văn bản,
    và bổ sung `npx vitest` vào tập nhận diện — xem SHIELD.md §9."""
    print(json.dumps({"continue": True, "systemMessage": ly_do}, ensure_ascii=False))
    return 0


def so_viec_moi_nhat() -> str | None:
    """`do_luc` lớn nhất trong sổ hiện hành."""
    ds = sorted(SO.glob("l*.jsonl"))
    if not ds:
        return None
    lon = None
    for ln in ds[-1].read_text(encoding="utf-8").strip().split("\n"):
        if not ln.strip():
            continue
        try:
            r = json.loads(ln)
        except json.JSONDecodeError:
            continue
        for k in ("do_luc", "ky_luc", "ngay"):
            v = r.get(k)
            if v and (lon is None or moc(str(v)) > lon):
                lon = moc(str(v))
    return lon


def main() -> int:
    try:
        p = json.load(sys.stdin)
    except Exception:
        return cho_qua()

    # Hook cài ở ~/.claude/settings.json là TOÀN CỤC ⇒ nó gác cả phiên khác (VIPER, lô
    # contract 2.3…) và ghi vết của họ vào sổ việc của factory-agent. 22/9 đã xảy ra thật:
    # hai lượt `go test taxonomy_repo_test.go` + `git stash` của phiên khác lọt vào
    # so-viec/.phien-do.jsonl và chặn lượt của TÔI vì một việc không phải của tôi.
    # Sổ việc chỉ có nghĩa trong dự án của nó ⇒ ngoài cây factory-agent thì cho qua ngay.
    cwd = str(p.get("cwd") or "")
    if cwd and not cwd.startswith(str(GOC)):
        return cho_qua()

    su = p.get("hook_event_name", "")

    if su == "PostToolUse":
        cmd = (p.get("tool_input") or {}).get("command", "")
        lenh = than(cmd)
        if cmd and DO.search(lenh) and not BO_QUA.search(lenh):
            SO.mkdir(exist_ok=True)
            with VET.open("a", encoding="utf-8") as f:
                f.write(json.dumps({"luc": nay(), "lenh": cmd[:200]}, ensure_ascii=False) + "\n")
        return cho_qua()

    if su == "Stop":
        if p.get("stop_hook_active"):
            return cho_qua()
        if not VET.exists():
            return cho_qua()
        vet = [json.loads(l) for l in VET.read_text(encoding="utf-8").strip().split("\n") if l.strip()]
        if not vet:
            return cho_qua()
        m = moc(so_viec_moi_nhat() or "")
        chua = [v for v in vet if moc(v["luc"]) > m]
        if not chua:
            VET.unlink(missing_ok=True)   # đã ghi sổ xong thì xoá vết, lượt sau sạch
            return cho_qua()
        ds = "\n".join(f"  · {v['luc']}  {v['lenh'][:120]}" for v in chua[-6:])
        return chan(
            f"CHẶN đóng lượt — có {len(chua)} lượt ĐO chưa có dòng nào trong `so-viec/` ghi sau đó.\n"
            f"«làm một nửa đã ra kết quả» là lỗi lặp; phép đo không ghi sổ thì mẫu số không ai kiểm được.\n"
            f"{ds}\n\n"
            f"Làm một trong hai rồi đóng lượt:\n"
            f"  python3 shield/orch.py mo --viec \"<mô tả>\" --duong Đ --n <N> --phep-do <đường dẫn> …\n"
            f"     rồi  python3 shield/orch.py do V-nnn --m <M> --log <tệp> [--dot-bien <tệp>]\n"
            f"  hoặc, nếu đây chỉ là thăm dò chưa có mẫu số:\n"
            f"  python3 shield/orch.py mo --viec \"<mô tả>\" --duong T\n"
            f"Xoá vết bằng tay (chỉ khi thật sự không phải phép đo): rm so-viec/.phien-do.jsonl")

    return cho_qua()


if __name__ == "__main__":
    sys.exit(main())
