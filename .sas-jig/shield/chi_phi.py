#!/usr/bin/env python3
"""chi_phi.py — đo chi phí và mức giữ luật điều phối (sas-jig/CLAUDE.md) từ transcript Claude Code. Chỉ đọc, chỉ in số đếm,
mã agent, mã đơn vị và tên model; không in nội dung tin nhắn hay lệnh.

    python3 sas-jig/shield/chi_phi.py ~/.claude/projects/<dự án>/            mọi phiên trong thư mục (kèm subagents/)
    python3 sas-jig/shield/chi_phi.py ~/.claude/projects/<dự án>/<phiên>.jsonl  một phiên (tự kèm <phiên>/subagents/)
    python3 sas-jig/shield/chi_phi.py … --json                                  cùng số liệu cho máy đọc

Khuôn transcript (Claude Code, đo ngày 01/12/2026):
- mỗi dòng một JSON; `type` = user | assistant | attachment | system | queue-operation | …;
- một lần gọi API ghi thành nhiều dòng assistant cùng `message.id`, mỗi dòng một khối nội dung, `usage` lặp nguyên văn
  → cộng token theo `message.id` một lần;
- subagent ghi ở `<phiên>/subagents/agent-<id>.jsonl` (`isSidechain: true`, `agentId`) kèm `agent-<id>.meta.json`
  (`agentType`, `model`); khuôn cũ để sidechain chung tệp phiên thì gom theo `agentId`;
- tin tới phiên chính là dòng user có `origin.kind` = human | peer (agent báo về) | task-notification (việc nền xong);
  tin tới giữa lượt là attachment `queued_command` có cùng `origin`.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from collections import Counter
from pathlib import Path

DON_VI = re.compile(r"\b(?:AC|FR|AD)-\d+\b")
TEP_DONG = re.compile(r"[\w./-]+\.[A-Za-z0-9]+:\d+")
LENH = {  # đếm số lệnh Bash khớp
    "e2e": re.compile(r"\bmac\.py\s+e2e\b"),
    "check": re.compile(r"\bshield\.py\s+check\b"),
    "make_check": re.compile(r"\bmake\b(?:\s+-\S+)*\s+check\b"),
}
DO = re.compile(r"^(?:grep|sed\s+-n|cat|ls|find)\b")  # dò mã: đầu một pipeline, không tính `… | grep` lọc đầu ra
GAN_BIEN = re.compile(r"^(?:\w+=\S*\s+)+")
NGUONG_NGU_CANH = 400_000  # một lượt nạp quá mức này là agent đã phình (18/11: 772K)
NGUONG_CHECK = 3           # luật: check một lần trước commit, đỏ thì sửa rồi chạy lại; tới 3 là vòng sửa-đo
NGUONG_BAO_CAO = 10        # luật: báo cáo cho team-lead tối đa 10 dòng
KHONG_PHAI_GIAO = ("<system-reminder", "<local-command", "<command-", "<task-notification")

KHONG_DO_DUOC = [
    "e2e chạy sau khi test đơn vị đã xanh: transcript không ghi kết quả test thành cấu trúc, chỉ có chữ đầu ra",
    "việc nào là việc cơ học (luật 4): chỉ in model từng agent, người đọc tự đối chiếu",
    "idle_notification: chỉ đếm tin có chữ `idle_notification`; khuôn agent team (.203) chưa có mẫu thật trên Mac này",
    "lời giao có đủ `tệp:dòng` cần thiết hay không: chỉ đếm số chỗ `tệp:dòng` có trong lời giao",
]


def dong_trong(p: Path):
    """Từng dòng JSON hợp lệ. Dòng hỏng (tệp đang ghi dở) bỏ qua, đếm vào `dong_hong`."""
    hong = 0
    with p.open(encoding="utf-8", errors="replace") as f:
        for d in f:
            d = d.strip()
            if not d:
                continue
            try:
                o = json.loads(d)
            except ValueError:
                hong += 1
                continue
            if isinstance(o, dict):
                yield o
    if hong:
        yield {"type": "_dong_hong", "so": hong}


def chu_cua(noi_dung) -> str:
    """Phần chữ của một tin user (không tính tool_result)."""
    if isinstance(noi_dung, str):
        return noi_dung
    if isinstance(noi_dung, list):
        return "\n".join(b.get("text", "") for b in noi_dung if isinstance(b, dict) and b.get("type") == "text")
    return ""


def la_tool_result(noi_dung) -> bool:
    return isinstance(noi_dung, list) and any(isinstance(b, dict) and b.get("type") == "tool_result" for b in noi_dung)


def loai_tin(o: dict, chu: str) -> str:
    og = o.get("origin")
    if isinstance(og, dict) and og.get("kind"):
        return str(og["kind"])
    if chu.lstrip().startswith("<teammate-message"):
        return "teammate"  # khuôn agent team: đoán theo thẻ, chưa có mẫu thật
    if chu.lstrip().startswith("<task-notification"):
        return "task-notification"
    return "meta" if o.get("isMeta") else "human"


def dem_dong(s: str) -> int:
    return sum(1 for d in s.splitlines() if d.strip())


def dau_pipeline(lenh: str) -> list[str]:
    ra = []
    for doan in re.split(r"&&|\|\||;|\n", lenh):
        dau = doan.split("|", 1)[0].strip().lstrip("({ ").strip()
        ra.append(GAN_BIEN.sub("", dau))
    return ra


def dong_moi(id_: str, loai: str) -> dict:
    return {"id": id_, "loai": loai, "kieu": "", "model": Counter(), "luot": 0, "input": 0, "cache_tao": 0, "cache_doc": 0,
            "output": 0, "tong": 0, "ctx_max": 0, "don_vi": set(), "loi_giao": 0, "tep_dong": 0,
            "bash": Counter(), "read": 0, "grep_glob": 0, "agent_mo": 0, "bao_cao_dong": None,
            "nhan_tin": {"luot_mo": Counter(), "goi_api": Counter(), "chen_giua_luot": Counter(), "lap_lai": 0,
                         "idle_notification": 0},
            "_msg": set(), "_tu": set(), "_bam": set(), "_luot": "human", "_bao_cao": None}


class Phien:
    def __init__(self, sid: str):
        self.sid = sid
        self.dong: dict[str, dict] = {}
        self.dong_hong = 0
        self.tep: list[str] = []

    def lay(self, khoa: str) -> dict:
        if khoa not in self.dong:
            self.dong[khoa] = dong_moi(khoa, "chinh" if khoa == "chinh" else "agent")
        return self.dong[khoa]

    def nap(self, p: Path, khoa_mac_dinh: str | None = None) -> None:
        self.tep.append(p.name)
        for o in dong_trong(p):
            if o.get("type") == "_dong_hong":
                self.dong_hong += o["so"]
                continue
            if o.get("type") not in ("user", "assistant", "attachment"):
                continue
            khoa = khoa_mac_dinh or (str(o.get("agentId") or "sidechain") if o.get("isSidechain") else "chinh")
            self.mot_muc(self.lay(khoa), o)

    def mot_muc(self, r: dict, o: dict) -> None:
        t = o["type"]
        m = o.get("message") if isinstance(o.get("message"), dict) else {}
        if t == "assistant":
            ma = m.get("id") or o.get("requestId") or o.get("uuid")
            u = m.get("usage")
            if ma not in r["_msg"] and isinstance(u, dict):
                r["_msg"].add(ma)
                vao = [int(u.get(k) or 0) for k in ("input_tokens", "cache_creation_input_tokens", "cache_read_input_tokens")]
                ra = int(u.get("output_tokens") or 0)
                r["luot"] += 1
                r["input"] += vao[0]
                r["cache_tao"] += vao[1]
                r["cache_doc"] += vao[2]
                r["output"] += ra
                r["ctx_max"] = max(r["ctx_max"], sum(vao))
                if m.get("model") and m["model"] != "<synthetic>":
                    r["model"][m["model"]] += 1
                r["nhan_tin"]["goi_api"][r["_luot"]] += 1
            for b in m.get("content") or []:
                if isinstance(b, dict) and b.get("type") == "tool_use" and b.get("id") not in r["_tu"]:
                    r["_tu"].add(b.get("id"))
                    self.cong_cu(r, b.get("name") or "", b.get("input") or {})
                elif isinstance(b, dict) and b.get("type") == "text" and b.get("text", "").strip():
                    r["_bao_cao_cuoi_chu"] = b["text"]
        elif t == "user":
            nd = m.get("content")
            if la_tool_result(nd):
                return
            chu = chu_cua(nd)
            loai = loai_tin(o, chu)
            r["_luot"] = loai
            r["nhan_tin"]["luot_mo"][loai] += 1
            self.nhan(r, o, loai, chu)
        elif t == "attachment":
            a = o.get("attachment") or {}
            if a.get("type") == "queued_command":
                og = a.get("origin") if isinstance(a.get("origin"), dict) else {}
                chu = a.get("prompt") if isinstance(a.get("prompt"), str) else chu_cua(a.get("prompt"))
                loai = str(og.get("kind") or ("meta" if a.get("isMeta") else "human"))
                r["nhan_tin"]["chen_giua_luot"][loai] += 1
                self.nhan(r, {"origin": og}, loai, chu)

    def nhan(self, r: dict, o: dict, loai: str, chu: str) -> None:
        nt = r["nhan_tin"]
        if loai in ("peer", "teammate", "task-notification"):
            og = o.get("origin") or {}
            bam = hashlib.sha1((str(og.get("from", "")) + "\0" + chu).encode()).hexdigest()
            if bam in r["_bam"]:
                nt["lap_lai"] += 1
            r["_bam"].add(bam)
            if "idle_notification" in chu:
                nt["idle_notification"] += 1
            if loai == "peer" and og.get("from") and isinstance(og.get("handbackReportText"), str):
                self.lay(str(og["from"]))["_bao_cao"] = og["handbackReportText"]
        if loai in ("task-notification", "meta") or chu.lstrip().startswith(KHONG_PHAI_GIAO):
            return
        r["don_vi"] |= set(DON_VI.findall(chu))  # phiên chính: cả mã trong báo cáo agent gửi về
        if loai == "peer" and r["loai"] == "chinh":
            return  # báo cáo agent gửi về không phải lời giao việc cho phiên chính
        r["loi_giao"] += 1
        r["tep_dong"] += len(TEP_DONG.findall(chu))

    def cong_cu(self, r: dict, ten: str, vao: dict) -> None:
        if ten == "Bash":
            lenh = str(vao.get("command") or "")
            for k, mau in LENH.items():
                n = len(mau.findall(lenh))
                r["bash"][k] += n
                if k == "e2e" and n and vao.get("run_in_background"):
                    r["bash"]["e2e_nen"] += n
            r["bash"]["do"] += sum(1 for d in dau_pipeline(lenh) if DO.match(d))
            r["bash"]["tong"] += 1
        elif ten == "Read":
            r["read"] += 1
        elif ten in ("Grep", "Glob"):
            r["grep_glob"] += 1
        elif ten in ("Agent", "Task"):
            r["agent_mo"] += 1
        elif ten in ("SubagentHandback", "SendMessage"):
            bc = vao.get("message", vao.get("content"))
            if isinstance(bc, str):
                r["_bao_cao"] = bc

    def xong(self) -> list[dict]:
        ds = []
        for r in self.dong.values():
            r["tong"] = r["input"] + r["cache_tao"] + r["cache_doc"] + r["output"]
            bc = r["_bao_cao"] if r["_bao_cao"] is not None else (r.get("_bao_cao_cuoi_chu") if r["loai"] == "agent" else None)
            r["bao_cao_dong"] = dem_dong(bc) if isinstance(bc, str) else None
            r["co"] = co_cua(r)
            ds.append(r)
        ds.sort(key=lambda r: (r["loai"] != "chinh", -r["tong"]))
        return ds


def co_cua(r: dict) -> list[str]:
    co = []
    dieu_phoi = r["agent_mo"] > 0
    if len(r["don_vi"]) > 1 and not dieu_phoi:
        co.append(f">1 đơn vị ({len(r['don_vi'])})")
    if r["ctx_max"] > NGUONG_NGU_CANH:
        co.append(f"phình {gon(r['ctx_max'])}/lượt")
    if r["bash"]["check"] >= NGUONG_CHECK:
        co.append(f"check×{r['bash']['check']}")
    if r["bash"]["e2e"] > r["bash"]["e2e_nen"]:
        co.append(f"e2e không nền×{r['bash']['e2e'] - r['bash']['e2e_nen']}")
    if r["loai"] == "agent" and (r["bao_cao_dong"] or 0) > NGUONG_BAO_CAO:
        co.append(f"báo cáo {r['bao_cao_dong']} dòng")
    if r["loai"] == "agent" and r["loi_giao"] > 1:
        co.append(f"giao tiếp×{r['loi_giao'] - 1}")
    if r["nhan_tin"]["lap_lai"]:
        co.append(f"tin lặp×{r['nhan_tin']['lap_lai']}")
    return co


def tim_tep(duong: list[Path]) -> list[Path]:
    ra: list[Path] = []
    for p in duong:
        if p.is_dir():
            ra += sorted(x for x in p.rglob("*.jsonl") if "tool-results" not in x.parts)
        elif p.is_file():
            ra.append(p)
            phu = p.with_suffix("") / "subagents"
            if phu.is_dir():
                ra += sorted(phu.glob("*.jsonl"))
    return list(dict.fromkeys(ra))


def sid_cua(p: Path) -> str:
    for o in dong_trong(p):
        if o.get("sessionId"):
            return str(o["sessionId"])
    return p.parent.parent.name if p.parent.name == "subagents" else p.stem


def do(duong: list[Path]) -> dict:
    phien: dict[str, Phien] = {}
    for p in tim_tep(duong):
        sid = sid_cua(p)
        ph = phien.setdefault(sid, Phien(sid))
        if p.name.startswith("agent-"):
            aid = p.stem[len("agent-"):]
            ph.nap(p, aid)
            meta = p.with_name(p.stem + ".meta.json")
            r = ph.lay(aid)
            if meta.is_file():
                try:
                    md = json.loads(meta.read_text(encoding="utf-8"))
                except ValueError:
                    md = {}
                r["kieu"] = str(md.get("agentType") or "")
                if not r["model"] and md.get("model"):
                    r["model"][str(md["model"])] += 0
        else:
            ph.nap(p)
    return tong_hop([(ph, ph.xong()) for ph in phien.values()])


def sach(r: dict) -> dict:
    """Bản in được: bỏ khoá nội bộ, set/Counter thành list/dict."""
    ra = {k: v for k, v in r.items() if not k.startswith("_")}
    ra["don_vi"] = sorted(r["don_vi"], key=khoa_don_vi)
    ra["model"] = dict(r["model"]) or {}
    ra["bash"] = {k: r["bash"].get(k, 0) for k in ("tong", "e2e", "e2e_nen", "check", "make_check", "do")}
    nt = r["nhan_tin"]
    ra["nhan_tin"] = {"luot_mo": dict(nt["luot_mo"]), "goi_api": dict(nt["goi_api"]), "chen_giua_luot": dict(nt["chen_giua_luot"]),
                      "lap_lai": nt["lap_lai"], "idle_notification": nt["idle_notification"]}
    return ra


def khoa_don_vi(u: str) -> tuple:
    a, b = u.split("-")
    return (a, int(b))


def tong_hop(ds: list[tuple[Phien, list[dict]]]) -> dict:
    phien, moi_dong = [], []
    for ph, dong in sorted(ds, key=lambda x: x[0].sid):
        dong = [sach(r) for r in dong]
        moi_dong += [(ph.sid, r) for r in dong]
        k = ("input", "cache_tao", "cache_doc", "output", "tong")
        phien.append({"sid": ph.sid, "tep": len(ph.tep), "dong_hong": ph.dong_hong, "so_agent": sum(r["loai"] == "agent" for r in dong),
                      **{x: sum(r[x] for r in dong) for x in k}, "dong": dong})
    don_vi = sorted({u for _, r in moi_dong for u in r["don_vi"]}, key=khoa_don_vi)
    tong = sum(p["tong"] for p in phien)
    dat = sorted((x for x in moi_dong if not x[1]["agent_mo"]), key=lambda x: -x[1]["tong"])[:3]
    return {
        "phien": phien,
        "tong": {"phien": len(phien), "agent": sum(p["so_agent"] for p in phien), "token": tong,
                 **{x: sum(p[x] for p in phien) for x in ("input", "cache_tao", "cache_doc", "output")},
                 "don_vi": don_vi, "token_moi_don_vi": (tong // len(don_vi)) if don_vi else None,
                 "dat_nhat": [{"sid": s, "id": r["id"], "tong": r["tong"]} for s, r in dat],
                 "co": [{"sid": s, "id": r["id"], "co": r["co"]} for s, r in moi_dong if r["co"]]},
        "khong_do_duoc": KHONG_DO_DUOC + ([] if don_vi else ["token mỗi đơn vị: không thấy mã AC-/FR-/AD- nào trong lời giao"]),
        "nguong": {"ngu_canh": NGUONG_NGU_CANH, "check": NGUONG_CHECK, "bao_cao": NGUONG_BAO_CAO},
    }


def gon(n: int | None) -> str:
    if n is None:
        return "-"
    if n < 1000:
        return str(n)
    if n < 1_000_000:
        return f"{n / 1000:.0f}K"
    return f"{n / 1_000_000:.1f}M"


def ten_model(r: dict) -> str:
    if not r["model"]:
        return "?"
    m = max(r["model"], key=r["model"].get).removeprefix("claude-")
    return m + (f"+{len(r['model']) - 1}" if len(r["model"]) > 1 else "")


def in_bang(kq: dict) -> None:
    cot = f"  {'agent':<10} {'model':<12} {'lượt':>5} {'tổng':>7} {'ctx_max':>7} {'đơn vị':<18} {'giao':>4} {'t:d':>4} " \
          f"{'e2e/nền':>7} {'check':>5} {'make':>4} {'dò':>4} {'Read':>4} {'b.cáo':>5}  cờ"
    for p in kq["phien"]:
        print(f"Phiên {p['sid'][:8]} · {p['so_agent']} agent · {gon(p['tong'])} token "
              f"(input {gon(p['input'])} · tạo cache {gon(p['cache_tao'])} · đọc cache {gon(p['cache_doc'])} · output {gon(p['output'])})"
              + (f" · {p['dong_hong']} dòng hỏng bỏ qua" if p["dong_hong"] else ""))
        print(cot)
        for r in p["dong"]:
            dv = r["don_vi"]
            dv_in = ",".join(dv[:2]) + (f" +{len(dv) - 2}" if len(dv) > 2 else "") if dv else "-"
            ten = "chính" if r["loai"] == "chinh" else r["id"][:10]
            co = ("điều phối, mở " + str(r["agent_mo"]) + " agent; " if r["agent_mo"] else "") + "; ".join(r["co"])
            b = r["bash"]
            print(f"  {ten:<10} {ten_model(r):<12} {r['luot']:>5} {gon(r['tong']):>7} {gon(r['ctx_max']):>7} {dv_in:<18} "
                  f"{r['loi_giao']:>4} {r['tep_dong']:>4} {str(b['e2e']) + '/' + str(b['e2e_nen']):>7} {b['check']:>5} "
                  f"{b['make_check']:>4} {b['do']:>4} {r['read']:>4} {gon(r['bao_cao_dong']):>5}  {co}")
        for r in p["dong"]:
            nt = r["nhan_tin"]
            if r["loai"] != "chinh" or not (nt["luot_mo"].get("peer") or nt["luot_mo"].get("teammate") or nt["luot_mo"].get("task-notification")):
                continue
            phan = [f"{nt['luot_mo'].get(k, 0)} lượt mở bởi {ten} → {nt['goi_api'].get(k, 0)} lần gọi API"
                    for k, ten in (("peer", "tin agent"), ("teammate", "tin teammate"), ("task-notification", "task-notification"),
                                   ("human", "người dùng")) if nt["luot_mo"].get(k)]
            chen = sum(v for k, v in nt["chen_giua_luot"].items() if k != "human")
            print(f"  Phiên chính nhận tin: {'; '.join(phan)}; {chen} tin agent chèn giữa lượt; "
                  f"{nt['lap_lai']} tin lặp nguyên văn; idle_notification {nt['idle_notification']}")
        print()
    t = kq["tong"]
    tmd = f"{gon(t['token_moi_don_vi'])} token/đơn vị" if t["token_moi_don_vi"] is not None else "«không đo được: không thấy mã đơn vị»"
    print(f"TỔNG: {t['phien']} phiên · {t['agent']} agent · {gon(t['token'])} token (input {gon(t['input'])} · tạo cache {gon(t['cache_tao'])} "
          f"· đọc cache {gon(t['cache_doc'])} · output {gon(t['output'])}) · {len(t['don_vi'])} đơn vị → {tmd}")
    print("Đắt nhất (không kể phiên điều phối): " + (", ".join(f"{d['sid'][:8]}/{d['id'][:10] if d['id'] != 'chinh' else 'chính'} {gon(d['tong'])}"
                                                             for d in t["dat_nhat"]) or "-"))
    vi = [c for c in t["co"] if any(x.startswith(">1 đơn vị") for x in c["co"])]
    print(f"Agent làm >1 đơn vị (luật «mỗi đơn vị một agent mới»): {len(vi)}" + (" — " + ", ".join(c["id"][:10] for c in vi) if vi else ""))
    for x in kq["khong_do_duoc"]:
        print(f"«không đo được: {x}»")


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description="Chi phí token và mức giữ luật điều phối từ transcript Claude Code (chỉ đọc).")
    ap.add_argument("duong", nargs="+", type=Path, help="tệp transcript .jsonl hoặc thư mục ~/.claude/projects/<dự án>")
    ap.add_argument("--json", action="store_true", help="in JSON cho máy đọc")
    a = ap.parse_args(argv)
    thieu = [str(p) for p in a.duong if not p.exists()]
    if thieu:
        print(f"✗ không thấy: {', '.join(thieu)}", file=sys.stderr)
        return 2
    kq = do(a.duong)
    if not kq["phien"]:
        print("✗ không có tệp .jsonl nào", file=sys.stderr)
        return 2
    if a.json:
        print(json.dumps(kq, ensure_ascii=False, indent=1))
    else:
        in_bang(kq)
    return 0


if __name__ == "__main__":
    sys.exit(main())
