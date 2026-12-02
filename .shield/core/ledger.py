"""ledger.py: khẳng định, đúc biên lai, ký, đọc có vết, sự kiện nợ (SPEC §4, §5, §7).

Chỉ file này được ghi vào .shield/receipts/ và .shield/debt.jsonl.
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path

from . import model, util

SEED_MARKERS = ("deployment/local/seed", "seed.sh", "storefront-seed")


# ---------- đường dẫn ----------

def claims_dir(root: Path, rnd: int) -> Path:
    return util.shield_dir(root) / "claims" / str(rnd)


def receipts_dir(root: Path, rnd: int) -> Path:
    return util.shield_dir(root) / "receipts" / str(rnd)


def receipt_files(root: Path) -> list[Path]:
    base = util.shield_dir(root) / "receipts"
    if not base.is_dir():
        return []
    return sorted(p for p in base.rglob("*.jsonl"))


def all_receipts(root: Path, upto: int | None = None) -> list[dict]:
    """Mọi biên lai đã đúc (mọi vòng ≤ upto), MỘT khẳng định chỉ tính MỘT lần.

    vd: all_receipts(root, 5) → [ {...R-4-1}, {...R-5-1} ]

    Một khẳng định đúc hai lần là MỘT bằng chứng, không phải hai. Sổ thì không sửa được — chuỗi
    hash là cố ý — nên chỗ phải sửa là chỗ ĐẾM. Bản trùng giữ cái đúc SAU (`R-<vòng>-<n>` lớn hơn):
    nó chạy trên cây mã mới hơn.

    Vòng 6 ghi 402 biên lai cho 204 khẳng định vì `.minted.json` chỉ được ghi ở cuối lượt đúc;
    `_minted_index` nay đọc từ chính biên lai nên chuyện ấy không tái diễn, nhưng sổ cũ vẫn còn
    bản trùng và mọi phép đếm trên nó phải đúng.
    """
    out: list[dict] = []
    for p in receipt_files(root):
        rnd = int(p.parent.name)
        if upto is not None and rnd > upto:
            continue
        out += util.read_jsonl(p)
    giu_lai: dict[tuple, dict] = {}
    ra: list[dict] = []
    for r in out:
        ref = r.get("claim_ref")
        if not ref:                       # biên lai KÝ không đi kèm khẳng định nào
            ra.append(r)
            continue
        khoa = (int(r.get("round", 0)), str(ref))
        cu = giu_lai.get(khoa)
        if cu is None or _thu_tu_bl(r) > _thu_tu_bl(cu):
            giu_lai[khoa] = r
    return ra + [giu_lai[k] for k in sorted(giu_lai)]


def _thu_tu_bl(r: dict) -> int:
    """Số thứ tự trong mã biên lai `R-<vòng>-<n>`.  vd: "R-7-012" → 12"""
    try:
        return int(str(r.get("id", "R-0-0")).rsplit("-", 1)[-1])
    except ValueError:
        return 0


def _next_receipt_id(root: Path, rnd: int) -> str:
    n = sum(len(util.read_jsonl(p)) for p in receipts_dir(root, rnd).glob("*.jsonl")) if receipts_dir(root, rnd).is_dir() else 0
    return f"R-{rnd}-{n + 1:03d}"


# ---------- khẳng định ----------

def lap_ung_vien(root: Path, rnd: int, claim: dict) -> dict:
    """Lập một đơn vị ỨNG VIÊN từ khẳng định của lăng kính săn, ghi vào .shield/units.candidate.toml.

    Thợ săn tìm ra thứ chưa ai viết thành đơn vị thì phải có chỗ CẤT. Không có chỗ, nó chỉ còn hai
    đường và cả hai làm hỏng sổ: ghi `BAC` lên một đơn vị thật ra không sai, hoặc ghi `GIU` rồi
    giấu phát hiện vào chữ. Brief cũ hứa dùng `X-san`, mà `X-san` không có trong `units.toml` nên
    `claim add` từ chối — lối thoát ấy không tồn tại.

    Ứng viên mang `candidate = true` nên gate KHÔNG đếm: nó có ID, đúc biên lai được, và chờ người
    ký gỡ cờ ở thì B (SPEC §1). Đó đúng là ngữ nghĩa cần — một phát hiện ngoài bảng chưa phải là
    một cam kết của dự án.
    vd: claim {"unit":"X-san.nul-byte-loc","claim":"…","reproduce":"bash x.sh"} → unit type X
    """
    uid = str(claim.get("unit"))
    # `invariant` — câu «bất biến phải giữ» — là tiêu đề của đơn vị mới, không phải câu khẳng định.
    # Câu khẳng định tả cái agent THẤY («7 nút chỉ hiện "sắp có"»); bất biến tả cái PHẢI ĐÚNG
    # («nút mời bấm thì phải làm việc nó hứa»). Đơn vị mang cái thứ hai, và `reproduce` thoát 1
    # khi cái thứ hai bị phá — chiều ấy là thứ vòng 7 đo được agent hay lộn.
    bat_bien = str(claim.get("invariant") or "").strip()
    u = {"id": uid, "type": uid.split("-", 1)[0], "round_born": max(1, int(rnd)), "candidate": True,
         "title": (bat_bien or str(claim.get("claim", uid)))[:150],
         "scope": [claim["loc"].split(":")[0]] if claim.get("loc") else [],
         "receipt_cmd": str(claim.get("reproduce") or "").strip()
                        or f"# chưa có lệnh tái hiện — lăng kính {claim.get('lens')} nộp ở vòng {rnd}",
         "needs": [], "touches": [],
         "source": f"lăng kính săn {claim.get('lens')} vòng {rnd}"}
    if bat_bien:
        u["invariant"] = bat_bien
    if u["type"] in ("AD", "L"):
        u["falsifier"] = str(claim.get("falsifier_tried") or "chưa viết phản chứng")
    errs = model.validate_unit(u)
    if errs:
        raise util.BmvError("[ERR] không lập được đơn vị ứng viên:\n  " + "\n  ".join(errs), 3)
    p = util.shield_dir(root) / model.CANDIDATE_FILE
    dau = "" if p.exists() and p.stat().st_size else (
        "# units.candidate.toml — đơn vị ỨNG VIÊN do lăng kính SĂN lập giữa vòng.\n"
        "# Gate KHÔNG đếm chúng (candidate = true). Thì B của vòng sau: người ký đọc, cái nào\n"
        "# đáng thành cam kết thì chuyển sang units.toml và bỏ cờ; cái nào không thì xoá.\n"
        "# KHÔNG sửa tay file này giữa vòng — `shield claim add` ghi.\n")
    def kv(k, v):
        if isinstance(v, bool):
            return f"{k} = {str(v).lower()}"
        if isinstance(v, int):
            return f"{k} = {v}"
        if isinstance(v, list):
            return f"{k} = [" + ", ".join(_toml_str(x) for x in v) + "]"
        return f"{k} = {_toml_str(v)}"
    than = "\n".join(["[[unit]]"] + [kv(k, v) for k, v in u.items()])
    with p.open("a", encoding="utf-8") as fh:
        fh.write(dau + ("\n" if p.stat().st_size else "") + than + "\n")
    return u


def _toml_str(s) -> str:
    return '"' + str(s).replace("\\", "\\\\").replace('"', '\\"').replace("\n", " ") + '"'


def claim_add(root: Path, rnd: int, lens: str, obj: dict) -> dict:
    """Ghi một khẳng định sau khi validate.  vd: claim_add(root, 4, "state", {...}) → obj

    `unit` bắt đầu bằng `X-` mà chưa có trong sổ thì đơn vị ỨNG VIÊN được lập tự động (xem
    `lap_ung_vien`). Id không bắt đầu bằng `X-` vẫn báo lỗi: gõ nhầm tên một đơn vị thật không
    được âm thầm đẻ ra rác.

    MỌI lăng kính đều lập được, không riêng lăng kính săn. Bản đầu chỉ mở cho `san` với lý do
    «bảng của lăng kính phủ là thứ nó phải trả lời» — sai: gate đã đòi phủ 100% ở phép 3, nên
    chặn thêm ở đây không giữ được gì mà chỉ làm mất phát hiện. Vòng 7 gặp ngay: lăng kính `arch`
    tìm ra bộ sinh PACK tách đối số nhiều dòng thành root field (16 «đơn vị» không tồn tại), bị
    `claim add` từ chối lối `X-`, đành nhét vào một ô trong bảng kèm `CHUA_RO`.
    """
    units = model.load_units(root)
    lenses = model.load_lenses(root)
    obj = dict(obj)
    obj.setdefault("lens", lens)
    uid = str(obj.get("unit", ""))
    if uid.startswith("X-") and uid not in units:
        # Kiểm phần không phụ thuộc đơn vị TRƯỚC khi lập ứng viên: một khẳng định hỏng (thiếu
        # invariant, mang verdict) mà đã đẻ ra đơn vị thì sổ có rác không ai xin.
        tam = [e for e in model.validate_claim(obj, {uid: {"id": uid, "type": "X"}}, lenses,
                                               lens_file=lens, nhan_may=True)]
        if tam:
            raise util.BmvError("[ERR] khẳng định không hợp lệ:\n  " + "\n  ".join(tam), 3)
        lap_ung_vien(root, rnd, obj)
        units = model.load_units(root)
    errs = model.validate_claim(obj, units, lenses, lens_file=lens, nhan_may=True)
    if errs:
        raise util.BmvError("[ERR] khẳng định không hợp lệ:\n  " + "\n  ".join(errs), 3)
    obj.setdefault("ts", util.now_iso())
    util.append_jsonl(claims_dir(root, rnd) / f"{lens}.jsonl", obj, chained=False)
    return obj


def retracted_path(root: Path, rnd: int) -> Path:
    return claims_dir(root, rnd) / ".retracted.jsonl"


def claim_retract(root: Path, rnd: int, lens: str, line: int, reason: str, by: str) -> dict:
    """Thu hồi một dòng khẳng định đã nộp. Không xoá — ghi thêm một dòng thu hồi có chuỗi hash.

    Sổ khẳng định là append-only, nên nộp sai nhãn thì trước đây KHÔNG có đường sửa. Vòng 7 gặp
    thật: `authz` nộp hai phát hiện dưới nhãn `GIU` vì chưa có chỗ cất đơn vị ngoài bảng; sau khi
    có chỗ, nó nộp lại đúng nhãn nhưng hai dòng cũ vẫn nằm đó, câu chữ vẫn đọc như một phát hiện
    còn nhãn vẫn nói «sạch».

    Thu hồi KHÔNG sửa dòng cũ: dòng cũ ở nguyên, thêm một dòng nói vì sao nó bị rút và ai rút.
    `receipt_mint` bỏ qua dòng đã thu hồi. Ai đọc lại sổ vẫn thấy cả lời khai lẫn lời rút — đó
    là điểm của sổ, không phải phiền toái.
    vd: claim_retract(root, 7, "authz", 2, "nhãn sai, đã nộp lại ở X-san.*", "nguoi:phuong")
    """
    p = claims_dir(root, rnd) / f"{lens}.jsonl"
    n = len(util.read_jsonl(p))
    if not 1 <= line <= n:
        raise util.BmvError(f"[ERR] claims/{rnd}/{lens}.jsonl chỉ có {n} dòng, không có dòng {line}", 3)
    if not str(reason).strip():
        raise util.BmvError("[ERR] thu hồi phải nói LÝ DO", 3)
    if not model.BY_RE.match(str(by)):
        raise util.BmvError("[ERR] --by phải là agent:<tên>@<run> hoặc nguoi:<tên>", 3)
    return util.append_jsonl(retracted_path(root, rnd),
                             {"lens": lens, "line": int(line), "reason": str(reason),
                              "by": by, "ts": util.now_iso(), "round": rnd})


def retracted_lines(root: Path, rnd: int, lens: str) -> set[int]:
    """Chỉ số dòng (1-based) đã thu hồi của một lăng kính.  vd: → {2, 3}"""
    return {int(r["line"]) for r in util.read_jsonl(retracted_path(root, rnd))
            if r.get("lens") == lens and isinstance(r.get("line"), int)}


def _minted_index(root: Path, rnd: int) -> dict[str, list[int]]:
    """Khẳng định nào đã đúc rồi, theo chỉ số dòng 0-based của từng lăng kính.

    Lấy từ CHÍNH BIÊN LAI đã ghi (`claim_ref` = "<lens>:<dòng 1-based>"), hợp với tệp
    `.minted.json`. Biên lai mới là sự thật; tệp chỉ số chỉ là bản chép nhanh.

    Bản cũ chỉ đọc `.minted.json`, mà tệp ấy được ghi ở CUỐI lượt đúc — một lượt bị cắt giữa
    chừng để lại biên lai trên đĩa nhưng không dấu vết nào nói chúng đã đúc, nên lượt sau đúc
    lại từ đầu. Đó là gốc của 402 biên lai cho 204 khẳng định ở vòng 6.
    """
    p = claims_dir(root, rnd) / ".minted.json"
    idx: dict[str, list[int]] = {}
    if p.exists():
        try:
            idx = {k: list(v) for k, v in json.loads(p.read_text(encoding="utf-8")).items()}
        except (json.JSONDecodeError, AttributeError):
            idx = {}
    for rp in sorted(receipts_dir(root, rnd).glob("*.jsonl")) if receipts_dir(root, rnd).is_dir() else []:
        for r in util.read_jsonl(rp):
            ref = str(r.get("claim_ref", ""))
            lid, _, so = ref.partition(":")
            if lid and so.isdigit():
                idx.setdefault(lid, [])
                if int(so) - 1 not in idx[lid]:
                    idx[lid].append(int(so) - 1)
    return idx


def _save_minted_index(root: Path, rnd: int, idx: dict[str, list[int]]) -> None:
    p = claims_dir(root, rnd) / ".minted.json"
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_text(json.dumps(idx, ensure_ascii=False, indent=1), encoding="utf-8")


# ---------- đúc ----------

_HE_DO_NHO: dict[str, str] = {}


def he_do_hien_tai(timeout: int = 60) -> str | None:
    """Danh tính hệ được đo = nhãn khai (`SHIELD_TARGET`) + VÂN TAY đo được (`SHIELD_TARGET_CMD`).

    Nhãn tĩnh không đủ: 2026-09-11 cụm Mac được deploy Loop-6 giữa vòng — Go services đổi, còn
    `marketplace-web` giữ image cũ vì build hỏng — mà nhãn `mac:cfm-bmv` vẫn y nguyên. Hai biên lai
    cùng nhãn đo hai hệ khác nhau. Nên `he_do` phải có phần do máy lấy từ hệ sống: `SHIELD_TARGET_CMD`
    là lệnh in vân tay (vd hash danh sách image đang chạy); mint chạy nó MỘT lần mỗi lượt và ghép
    `<nhãn>@<vân tay>`. Lệnh hỏng thì `@?` — vẫn ghi, nhưng ai đọc cũng thấy là chưa xác minh.
    vd: SHIELD_TARGET=mac:cfm-bmv, cmd in "a1b2c3" → "mac:cfm-bmv@a1b2c3"
    """
    nhan = os.environ.get("SHIELD_TARGET") or ""
    if not nhan:
        return None
    cmd = os.environ.get("SHIELD_TARGET_CMD") or ""
    if not cmd:
        return nhan
    if cmd not in _HE_DO_NHO:
        try:
            p = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=timeout,
                               stdin=subprocess.DEVNULL)
            van = p.stdout.strip().splitlines()[-1].strip() if p.returncode == 0 and p.stdout.strip() else "?"
        except (subprocess.TimeoutExpired, OSError):
            van = "?"
        _HE_DO_NHO[cmd] = van[:40] or "?"
    return f"{nhan}@{_HE_DO_NHO[cmd]}"


def _fixture_origin(root: Path, claim: dict) -> tuple[str, str | None]:
    """Xuất xứ fixture theo SPEC §5.  vd: fixture có PROVENANCE khác tác giả → ("ngoai", path)"""
    name = claim.get("fixture")
    repro = str(claim.get("reproduce", ""))
    if name:
        fdir = util.shield_dir(root) / "fixtures" / "external" / str(name)
        prov = util.read_toml(fdir / "PROVENANCE.toml") if fdir.is_dir() else {}
        if prov:
            same_author = str(prov.get("created_by", "")) == str(claim.get("by", ""))
            digest_ok = prov.get("sha256") == util.sha256_dir(fdir, exclude={"PROVENANCE.toml"})
            if digest_ok and not same_author:
                return "ngoai", str(fdir)
        return "tu-viet", str(fdir)
    if any(m in repro for m in SEED_MARKERS):
        return "tu-viet", None
    return "khong-dung", None


def _check_doc(root: Path, claim: dict) -> tuple[bool, str]:
    """Kiểm loc + quote của DOC.  vd: loc 'a.go:3', quote có ở dòng 3 → (True, "ok")"""
    try:
        path, a, b = util.parse_loc(str(claim.get("loc")))
    except util.BmvError as e:
        return False, str(e)
    f = root / path
    if not f.is_file():
        return False, f"file không tồn tại: {path}"
    lines = f.read_text(encoding="utf-8", errors="replace").splitlines()
    if a < 1 or b > len(lines) or a > b:
        return False, f"dòng {a}-{b} ngoài phạm vi file {path} ({len(lines)} dòng)"
    seg = "\n".join(lines[a - 1:b])
    if str(claim.get("quote", "")) not in seg:
        return False, f"quote không có trong {path}:{a}-{b}"
    return True, "ok"


def _run_reproduce(root: Path, claim: dict, rnd: int, fixture_dir: str | None, timeout: int,
                   log: Path | None = None) -> tuple[int | None, int]:
    """Chạy lệnh tái hiện trong context sạch. Trả (exit, ms); exit None nếu timeout/lỗi.

    `log`: ghi lệnh + mã thoát + stdout/stderr vào tệp ấy. Nhãn CHƯA RÕ do máy suy phải trỏ được
    tới một log máy — `chuaro_reason` xưa nay đòi thế với người, giờ máy tự trỏ.
    """
    # Context sạch: chỉ biến hệ thống + biến dự án KHAI TƯỜNG MINH ở `.shield/env` (util.load_env
    # liệt kê chúng trong SHIELD_ENV_KEYS). Không có lối này thì `.shield/env` vô nghĩa, và tệ hơn:
    # `${SHIELD_DSN:?}` thiếu biến làm bash thoát mã 1 — mint đọc thành BÁC, tức CHƯA CẤU HÌNH
    # bị ghi vào sổ như "bất biến bị vi phạm".
    cho_qua = {"PATH", "HOME", "LANG", "LC_ALL", "TMPDIR", "TERM"} | set(os.environ.get("SHIELD_ENV_KEYS", "").split())
    env = {k: v for k, v in os.environ.items() if k in cho_qua}
    env.update({"SHIELD_ROOT": str(root), "SHIELD_ROUND": str(rnd), "SHIELD_LENS": str(claim.get("lens", ""))})
    if fixture_dir:
        env["SHIELD_FIXTURE"] = fixture_dir
    import time
    t0 = time.monotonic()
    try:
        # stdin=DEVNULL: lệnh tái hiện KHÔNG được ăn stdin của người gọi. Probe của `dig` gọi
        # `psql`, mà psql (hay vỏ bọc docker `-i`) hút sạch stdin — mint trong vòng lặp sẽ nuốt
        # mất danh sách đơn vị và chỉ chạy được đúng một cái.
        p = subprocess.run(str(claim["reproduce"]), shell=True, cwd=str(root), env=env,
                           stdin=subprocess.DEVNULL, capture_output=True, text=True, timeout=timeout)
        code: int | None = p.returncode
        out, err = p.stdout, p.stderr
    except subprocess.TimeoutExpired:
        code, out, err = None, "", f"timeout {timeout}s"
    except OSError as e:
        code, out, err = None, "", str(e)
    ms = int((time.monotonic() - t0) * 1000)
    if log is not None:
        log.parent.mkdir(parents=True, exist_ok=True)
        log.write_text(f"$ {claim['reproduce']}\nexit {code} · {ms} ms\n--- stdout ---\n{out[-8000:]}"
                       f"\n--- stderr ---\n{err[-8000:]}\n", encoding="utf-8")
    return code, ms


def receipt_mint(root: Path, rnd: int, lens: str | None = None, timeout: int = 600) -> list[dict]:
    """Đúc biên lai từ mọi khẳng định chưa đúc của vòng.

    vd: claim DO verdict BAC, reproduce exit 1 → biên lai BAC mint "reproduced"
        claim DO verdict GIU, reproduce exit 1 → verdict MAU_THUAN mint "contradicted"
    """
    units = model.load_units(root)
    lenses = model.load_lenses(root)
    cdir = claims_dir(root, rnd)
    if not cdir.is_dir():
        return []
    idx = _minted_index(root, rnd)
    minted: list[dict] = []
    # Nhớ kết quả theo LỆNH trong một lượt đúc: 359 đơn vị AC của dự án dùng chung 175 lệnh
    # (`go test ./db` phủ cả bốn tệp test trong gói). Chạy lại lệnh giống hệt trên cùng cây mã,
    # cùng môi trường, trong cùng một lượt thì không thêm thông tin — chỉ thêm phút.
    # `tests_old.py` đã gom theo lệnh từ lâu; `receipt_mint` thì chưa.
    nho: dict[str, tuple[int | None, int]] = {}
    hyp = util.round_dir(root, rnd) / "hypotheses.md"
    # `.retracted.jsonl` là sổ thu hồi, không phải sổ khẳng định — glob nuốt nó thì mint sẽ
    # coi mỗi dòng thu hồi là một khẳng định hỏng schema và chết cả lượt.
    files = ([f for f in sorted(cdir.glob("*.jsonl")) if not f.name.startswith(".")]
             if lens is None else [cdir / f"{lens}.jsonl"])
    for cf in files:
        if not cf.exists():
            continue
        lid = cf.stem
        done = set(idx.get(lid, []))
        thu_hoi = retracted_lines(root, rnd, lid)
        for i, claim in enumerate(util.read_jsonl(cf)):
            if i in done:
                continue
            # Xét THU HỒI trước khi validate: dòng đã rút thường rút vì chính nó không còn hợp lệ
            # (mã đơn vị biến mất sau một lượt sửa bộ trích). Validate trước thì một dòng đã rút
            # vẫn giết cả lượt đúc — nghĩa là thu hồi không thu hồi được gì.
            if (i + 1) in thu_hoi:
                done.add(i)
                continue
            errs = model.validate_claim(claim, units, lenses, lens_file=lid)
            if errs:
                raise util.BmvError(f"[ERR] {cf.name} dòng {i + 1}: " + "; ".join(errs), 3)
            kind = claim["kind"]
            if kind == "SUY":
                with hyp.open("a", encoding="utf-8") as f:
                    f.write(f"- [SUY] {claim['unit']}: {claim['claim']} ({claim['by']}, lens {lid})\n")
                done.add(i)
                continue
            unit = units[claim["unit"]]
            lz = lenses[lid]
            fixture_origin, fdir = _fixture_origin(root, claim)
            verdict, mint, code, ms = claim.get("verdict"), "reproduced", None, 0
            chuaro_reason = claim.get("chuaro_reason")
            if kind == "DO" and "verdict" not in claim:
                # NHÃN DO MÁY SUY. Agent chỉ nộp lệnh; sổ chạy lệnh rồi đặt tên cho kết quả.
                # 0 → GIỮ · 1 → BÁC · khác (3, None, 137…) → CHƯA RÕ kèm log máy. Không có
                # `contradicted` ở nhánh này: không có lời khai nào để mà mâu thuẫn.
                log = util.round_dir(root, rnd) / "mint-log" / f"{lid}-{i + 1}.log"
                khoa = f"{fdir or ''}\x00{claim['reproduce']}"
                if khoa in nho:
                    code, ms = nho[khoa]
                else:
                    code, ms = _run_reproduce(root, claim, rnd, fdir, timeout, log=log)
                    nho[khoa] = (code, ms)
                if code == 0:
                    verdict = "GIU"
                elif code == 1:
                    verdict = "BAC"
                else:
                    verdict, mint = "CHUA_RO", "failed"
                    chuaro_reason = str(log.relative_to(root))
            elif claim.get("verdict") == "CHUA_RO":
                reason = root / str(claim.get("chuaro_reason", ""))
                mint = "reproduced" if reason.is_file() else "failed"
            elif kind == "DOC":
                ok, _msg = _check_doc(root, claim)
                if not ok:
                    verdict, mint = "CHUA_RO", "failed"
            else:
                # Đường CŨ: khẳng định DO còn mang verdict (sổ các vòng trước). Giữ để đúc lại được.
                khoa = f"{fdir or ''}\x00{claim['reproduce']}"
                if khoa in nho:
                    code, ms = nho[khoa]
                else:
                    code, ms = _run_reproduce(root, claim, rnd, fdir, timeout)
                    nho[khoa] = (code, ms)
                expected = 0 if claim["verdict"] == "GIU" else 1
                if code is None or code not in (0, 1):
                    verdict, mint = "CHUA_RO", "failed"
                elif code != expected:
                    verdict, mint = "MAU_THUAN", "contradicted"
            rec = {
                "id": _next_receipt_id(root, rnd), "unit": claim["unit"], "claim": claim["claim"],
                "kind": kind, "verdict": verdict, "lens": lid, "sources": list(lz["sources"]),
                "fixture_origin": fixture_origin, "by": claim["by"], "snapshot": claim["snapshot"],
                "reproduce": claim.get("reproduce"), "evidence": claim.get("evidence"),
                "loc": claim.get("loc"), "quote": claim.get("quote"),
                "falsifier_tried": claim.get("falsifier_tried"), "pattern": claim.get("pattern"),
                "invariant": claim.get("invariant"), "chuaro_reason": chuaro_reason,
                "nhan": "may" if (kind == "DO" and "verdict" not in claim) else "khai",
                # Danh tính hệ được đo, khai ở `.shield/env` (`SHIELD_TARGET`). Chỉ DO mới «đo» một hệ.
                "he_do": he_do_hien_tai() if kind == "DO" else None,
                "claim_ref": f"{lid}:{i + 1}", "minted_at": util.now_iso(), "mint": mint,
                "exit": code, "duration_ms": ms, "round": rnd,
                "scope_hash": util.scope_hash(root, unit.get("scope", [])),
            }
            minted.append(util.append_jsonl(receipts_dir(root, rnd) / f"{lid}.jsonl", rec))
            done.add(i)
        idx[lid] = sorted(done)
    _save_minted_index(root, rnd, idx)
    return minted


def receipt_tai_do(root: Path, rnd: int, timeout: int = 600, vong_truoc: bool = True,
                   chua_ro: bool = True) -> list[dict]:
    """SỔ TỰ ĐO LẠI — không agent, không brief, không ai phải nhớ nộp lại.

    Chạy lại lệnh tái hiện của (a) mọi biên lai `DO` BÁC của vòng N-1, và (b) mọi biên lai `DO`
    CHƯA RÕ do máy suy (`nhan = "may"`, `mint = "failed"`) của chính vòng N — rồi đúc biên lai mới
    ở vòng N với `by = "so:tai-do@rN"`, nhãn suy từ mã thoát.

    Vì sao: `DO` bậc 1 hết hạn ngay vòng sau (`state.is_valid`), và không bước nào chạy lại BÁC cũ —
    một phát hiện vòng 6 không ai nộp lại ở vòng 7 lặng lẽ thành «chưa có bằng chứng». Sổ QC của
    dự án đo được hệ quả ở mức lớn: 184 dòng, chưa dòng nào đóng. Lỗi chỉ ĐÓNG bằng một cách: chính
    lệnh của nó thôi thoát 1 — và người quyết điều đó là sổ, không phải người nhớ.

    (b) là ca của 2026-09-11: 16 kịch bản thoát 3 vì cụm Mac đang dựng lại; cụm lên thì sổ đo lại,
    không cần ai nộp lại 16 khẳng định.

    Mỗi (đơn vị, lệnh) chỉ chạy một lần; đã tái đo (có `claim_ref = "tai-do:<id gốc>"`) thì bỏ qua.
    vd: tai_do(root, 8) → [R-8-001 … ] cho từng BÁC của vòng 7
    """
    lenses = model.load_lenses(root)
    units = model.load_units(root)
    da_co = {r.get("claim_ref") for r in all_receipts(root, upto=rnd)
             if int(r.get("round", 0)) == rnd and str(r.get("claim_ref", "")).startswith("tai-do:")}
    goc: list[dict] = []
    for r in all_receipts(root, upto=rnd):
        if r.get("kind") != "DO" or not r.get("reproduce"):
            continue
        rr = int(r.get("round", 0))
        if vong_truoc and rr == rnd - 1 and r.get("verdict") == "BAC":
            goc.append(r)
        elif chua_ro and rr == rnd and r.get("verdict") == "CHUA_RO" and r.get("nhan") == "may" \
                and r.get("mint") == "failed":
            goc.append(r)
    da_chay: set[tuple[str, str]] = set()
    nho: dict[str, tuple[int | None, int]] = {}
    out: list[dict] = []
    for r in goc:
        khoa = (r["unit"], str(r["reproduce"]))
        if f"tai-do:{r['id']}" in da_co or khoa in da_chay or r["unit"] not in units or r.get("lens") not in lenses:
            continue
        # Đơn vị đã NGHỈ HƯU (`retired`) thì không tái đo: BÁC của nó là lý do nó nghỉ hưu.
        if units[r["unit"]].get("retired"):
            continue
        da_chay.add(khoa)
        lz = lenses[r["lens"]]
        claim = {"unit": r["unit"], "reproduce": r["reproduce"], "lens": r["lens"], "by": r["by"],
                 "fixture": r.get("fixture")}
        fixture_origin, fdir = _fixture_origin(root, claim)
        log = util.round_dir(root, rnd) / "mint-log" / f"tai-do-{r['id']}.log"
        k2 = f"{fdir or ''}\x00{r['reproduce']}"
        if k2 in nho:
            code, ms = nho[k2]
        else:
            code, ms = _run_reproduce(root, claim, rnd, fdir, timeout, log=log)
            nho[k2] = (code, ms)
        if code == 0:
            verdict, mint, reason = "GIU", "reproduced", None
        elif code == 1:
            verdict, mint, reason = "BAC", "reproduced", None
        else:
            verdict, mint, reason = "CHUA_RO", "failed", str(log.relative_to(root))
        rec = {
            "id": _next_receipt_id(root, rnd), "unit": r["unit"], "claim": "tái đo: " + str(r.get("claim") or ""),
            "kind": "DO", "verdict": verdict, "lens": r["lens"], "sources": list(lz["sources"]),
            "fixture_origin": fixture_origin, "by": f"so:tai-do@r{rnd}", "snapshot": util.git_sha(root),
            "reproduce": r["reproduce"], "evidence": r.get("evidence"), "loc": None, "quote": None,
            "falsifier_tried": r.get("falsifier_tried"), "pattern": r.get("pattern"),
            "invariant": r.get("invariant"), "chuaro_reason": reason, "nhan": "may",
            "he_do": he_do_hien_tai(),
            "claim_ref": f"tai-do:{r['id']}", "minted_at": util.now_iso(), "mint": mint,
            "exit": code, "duration_ms": ms, "round": rnd,
            "scope_hash": util.scope_hash(root, units[r["unit"]].get("scope", [])),
        }
        out.append(util.append_jsonl(receipts_dir(root, rnd) / f"{r['lens']}.jsonl", rec))
    return out


def catalog_draft(root: Path, unit: str, rnd: int) -> Path:
    """Dựng KHUNG một mục catalog `P-*` từ chính biên lai BÁC của đơn vị: README có bất biến, câu
    khẳng định, lệnh tái hiện; `detect.py` là stub tự đỏ («chưa viết»); `samples/positive/` chép
    evidence nếu là tệp. Người/agent chỉ còn phải viết phép dò.

    Vì sao dựng từ biên lai: bộ dò phải bắt đúng cơ chế đã đo được, không phải cơ chế ai đó nhớ.
    README nhắc id đơn vị ở phần «Sinh từ» — đó là cách gate (`_co_bo_do`) biết đơn vị đã có bộ dò.
    vd: catalog_draft(root, "X-san.channel-id-khong-loc-ky-tu-dieu-khien", 7)
        → .shield/catalog/P-CHANNEL-ID-KHONG-LOC-KY-TU-1/
    """
    units = model.load_units(root)
    if unit not in units:
        raise util.BmvError(f"[ERR] đơn vị {unit} không tồn tại", 3)
    bac = [r for r in all_receipts(root, upto=rnd) if r.get("unit") == unit and r.get("verdict") == "BAC"]
    if not bac:
        raise util.BmvError(f"[ERR] {unit} chưa có biên lai BÁC nào — bộ dò chỉ sinh từ phát hiện đã đo", 3)
    r = max(bac, key=lambda x: (int(x.get("round", 0)), x.get("id", "")))
    slug = re.sub(r"[^A-Za-z0-9]+", "-", unit.split(".", 1)[-1]).strip("-").upper()[:24].rstrip("-")
    pid = f"P-{slug}-1"
    d = util.shield_dir(root) / "catalog" / pid
    if d.exists():
        raise util.BmvError(f"[ERR] {d} đã có — không đè khung lên bộ dò đang viết", 3)
    (d / "samples" / "positive").mkdir(parents=True)
    (d / "samples" / "negative").mkdir(parents=True)
    ev = root / str(r.get("evidence") or "")
    if r.get("evidence") and ev.is_file():
        shutil.copy2(ev, d / "samples" / "positive" / ev.name)
    bat_bien = r.get("invariant") or units[unit].get("invariant") or units[unit].get("title", "")
    readme = "\n".join([
        f"# {pid} — {units[unit].get('title', unit)[:90]}", "",
        f"**Luật.** {bat_bien}", "",
        "**Mức.** (điền: nặng/vừa/nhẹ) · mode `warn` (ứng viên, thăng lên `block` khi bắt được BÁC thật hai vòng).", "",
        f"**Sinh từ.** đơn vị `{unit}` — biên lai {r.get('id')} (vòng {r.get('round')}, lăng kính {r.get('lens')}).",
        f"Câu khẳng định: {str(r.get('claim') or '')[:300]}", "",
        f"**Tái hiện.** `{r.get('reproduce')}`", "",
        "**Không cắn.** (điền: ca trông giống nhưng không phải lỗi)", "",
        "**Sửa.** (điền)", ""])
    (d / "README.md").write_text(readme, encoding="utf-8")
    TQ = '"' * 3   # ba nháy kép của docstring trong stub, tránh cắt chuỗi ở đây
    stub = "\n".join([
        "#!/usr/bin/env python3",
        TQ + f"{pid} — KHUNG do `shield catalog draft` dựng từ {r.get('id')}. Chưa có phép dò.", "",
        f"Bất biến: {bat_bien}", f"Lệnh đã đo: {r.get('reproduce')}", "",
        "Viết phép dò ở `check()`, đặt mẫu dương vào samples/positive/, mẫu âm vào samples/negative/,",
        "rồi `shield catalog selfcheck`. Chừng nào chưa viết, stub này THOÁT 2 để không ai tưởng đã có bộ dò.",
        TQ, "import sys", "from pathlib import Path", "",
        "# Chốt «chưa viết» đứng TRƯỚC mọi import: thiếu _common hay thiếu gì cũng vẫn thoát 2 có lời.",
        "CHUA_VIET = True",
        "if CHUA_VIET:",
        f"    print(\"{pid}: chưa viết phép dò — xem README.md\", file=sys.stderr)",
        "    sys.exit(2)", "",
        "sys.path.insert(0, str(Path(__file__).resolve().parents[1]))",
        "from _common import Finding, run  # noqa: E402", "", "",
        "def check(root: Path, args) -> list[Finding]:",
        "    return []   # viết phép dò ở đây, rồi đặt CHUA_VIET = False", "", "",
        "if __name__ == \"__main__\":", f"    run(check, \"{pid}\")", ""])
    (d / "detect.py").write_text(stub, encoding="utf-8")
    return d


def receipt_sign(root: Path, rnd: int, unit: str, by: str, claim: str = "ký", debt: str | None = None,
                 tier: int | None = None, kernel: bool = False, snapshot: str | None = None) -> dict:
    """Biên lai KÝ của người có thẩm quyền.  vd: sign(root,5,"AD-7","nguoi:An",debt="D-07") → R-5-00x"""
    units = model.load_units(root)
    if unit not in units:
        raise util.BmvError(f"[ERR] đơn vị {unit} không tồn tại", 3)
    if not by.startswith("nguoi:"):
        raise util.BmvError("[ERR] biên lai KÝ phải do nguoi:<tên> phát", 3)
    rec = {
        "id": _next_receipt_id(root, rnd), "unit": unit, "claim": claim, "kind": "KY", "verdict": "GIU",
        "lens": "human", "sources": ["nguoi-ky"], "fixture_origin": "khong-dung", "by": by,
        "snapshot": snapshot or util.git_sha(root), "reproduce": None, "evidence": None, "loc": None,
        "quote": None, "falsifier_tried": None, "pattern": None, "claim_ref": None,
        "minted_at": util.now_iso(), "mint": "signed", "exit": None, "duration_ms": 0, "round": rnd,
        "scope_hash": util.scope_hash(root, units[unit].get("scope", [])),
        "debt": debt, "tier": tier, "kernel": kernel,
    }
    return util.append_jsonl(receipts_dir(root, rnd) / "human.jsonl", rec)


def receipt_waive(root: Path, rnd: int, unit: str, by: str, reason: str) -> dict:
    """Biên lai MIỄN: người có thẩm quyền cho một dòng đỏ của gate đi qua vòng này, có tên, có lý do.

    Vì sao phải là biên lai: 2026-09-11 gate vòng 7 có 37 dòng đỏ `BI_BAC chưa có dòng nợ`, người
    vận hành bỏ qua bằng lời «không nợ gì cả», và `loosening` vẫn = 0 — cái nới đi vòng qua số đo
    của chính nó. VIPER chết không phải vì nới, mà vì nới không ai đếm. Miễn bằng biên lai thì gate
    đếm được (`loosening`), ai đọc sổ cũng thấy ai miễn, vì sao, ở vòng nào.

    Miễn KHÔNG đổi trạng thái đơn vị: BI_BAC vẫn là BI_BAC. Nó chỉ tắt dòng đỏ phép 5 của vòng ấy.
    vd: waive(root, 7, "C-gql.bff-portal.issueAssetGrant", "nguoi:phuong", "vòng này không mở nợ, xử ở vòng 8")
    """
    units = model.load_units(root)
    if unit not in units:
        raise util.BmvError(f"[ERR] đơn vị {unit} không tồn tại", 3)
    if not by.startswith("nguoi:"):
        raise util.BmvError("[ERR] miễn là quyết định của người có thẩm quyền — --by phải là nguoi:<tên>", 3)
    if not str(reason).strip():
        raise util.BmvError("[ERR] miễn phải nói LÝ DO", 3)
    rec = {
        "id": _next_receipt_id(root, rnd), "unit": unit, "claim": f"miễn: {reason}", "kind": "KY",
        "verdict": "GIU", "lens": "human", "sources": ["nguoi-ky"], "fixture_origin": "khong-dung",
        "by": by, "snapshot": util.git_sha(root), "reproduce": None, "evidence": None, "loc": None,
        "quote": None, "falsifier_tried": None, "pattern": None, "claim_ref": None,
        "minted_at": util.now_iso(), "mint": "signed", "exit": None, "duration_ms": 0, "round": rnd,
        "scope_hash": util.scope_hash(root, units[unit].get("scope", [])),
        "debt": None, "tier": None, "kernel": False, "waive": str(reason).strip(),
    }
    return util.append_jsonl(receipts_dir(root, rnd) / "human.jsonl", rec)


def receipts_for_unit(root: Path, unit: str, rnd: int, reader: str | None = None) -> list[dict]:
    """Đọc biên lai của một đơn vị và ghi vết đọc (nhiễm) vào pack/<vòng>/READS.jsonl."""
    rows = [r for r in all_receipts(root) if r.get("unit") == unit]
    util.append_jsonl(util.round_dir(root, rnd) / "READS.jsonl",
                      {"ts": util.now_iso(), "unit": unit, "by": reader or os.environ.get("SHIELD_LENS", "?"),
                       "receipts": [r["id"] for r in rows]}, chained=False)
    return rows


# ---------- nợ ----------

def debt_path(root: Path) -> Path:
    return util.shield_dir(root) / "debt.jsonl"


def _debt_append(root: Path, ev: dict) -> dict:
    errs = model.validate_debt_event(ev)
    if errs:
        raise util.BmvError("[ERR] sự kiện nợ không hợp lệ: " + "; ".join(errs), 3)
    ev.setdefault("ts", util.now_iso())
    return util.append_jsonl(debt_path(root), ev, chained=True)


def debt_open(root: Path, did: str, unit: str, rnd: int, target: int, owner: str) -> dict:
    units = model.load_units(root)
    if unit not in units:
        raise util.BmvError(f"[ERR] đơn vị {unit} không tồn tại", 3)
    if did in debt_state(root, rnd):
        raise util.BmvError(f"[ERR] nợ {did} đã tồn tại", 3)
    return _debt_append(root, {"op": "open", "id": did, "unit": unit, "round": rnd, "target": target, "owner": owner})


def debt_move(root: Path, did: str, target: int, rnd: int, sign: str | None = None) -> dict:
    st = debt_state(root, rnd)
    if did not in st or not st[did]["open"]:
        raise util.BmvError(f"[ERR] nợ {did} không mở", 3)
    if sign and not any(r.get("id") == sign and r.get("kind") == "KY" for r in all_receipts(root)):
        raise util.BmvError(f"[ERR] biên lai KÝ {sign} không tồn tại", 3)
    return _debt_append(root, {"op": "move", "id": did, "target": target, "round": rnd, "sign": sign})


def debt_close(root: Path, did: str, receipt: str, rnd: int) -> dict:
    st = debt_state(root, rnd)
    if did not in st or not st[did]["open"]:
        raise util.BmvError(f"[ERR] nợ {did} không mở", 3)
    rec = next((r for r in all_receipts(root) if r.get("id") == receipt), None)
    if rec is None or rec.get("unit") != st[did]["unit"] or rec.get("verdict") != "GIU" or rec.get("kind") == "KY":
        raise util.BmvError(f"[ERR] đóng nợ cần biên lai GIỮ (ĐO/ĐỌC) của đơn vị {st[did]['unit']}", 3)
    return _debt_append(root, {"op": "close", "id": did, "receipt": receipt, "round": rnd})


def debt_state(root: Path, round_now: int) -> dict[str, dict]:
    """Trạng thái nợ dẫn xuất từ sự kiện.

    vd: open D-07 vòng 4 target 5, move vòng 5 target 6 → {"D-07": {"open":True,"moves":1,"age":1,...}}
    """
    out: dict[str, dict] = {}
    for ev in util.read_jsonl(debt_path(root)):
        did = ev["id"]
        if ev["op"] == "open":
            out[did] = {"id": did, "unit": ev["unit"], "round": ev["round"], "target": ev["target"],
                        "owner": ev["owner"], "open": True, "moves": 0, "unsigned_moves": 0,
                        "signed_moves": 0, "closed_by": None, "closed_round": None}
        elif did in out and ev["op"] == "move":
            out[did]["target"] = ev["target"]
            out[did]["moves"] += 1
            if ev.get("sign"):
                out[did]["signed_moves"] += 1
            else:
                out[did]["unsigned_moves"] += 1
        elif did in out and ev["op"] == "close":
            out[did]["open"] = False
            out[did]["closed_by"] = ev["receipt"]
            out[did]["closed_round"] = ev["round"]
    for d in out.values():
        d["age"] = max(0, round_now - int(d["round"]))
    return out
