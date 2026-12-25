#!/usr/bin/env python3
"""xuat_chia_se.py — AC-777: nơi chia sẻ luôn khớp lựa chọn ở Setup › Sharing (cau/export.py, devops_xuat.py).

    python3 man/setup/tests/xuat_chia_se.py [gốc mã]

Chạy cầu qua export.setup_export và tiến trình devops_xuat.py thật; HOME, tệp cài đặt, nơi chia sẻ đều nằm trong thư mục tạm.
Lượt xuất không trọn được giả bằng trần cỡ tệp của riêng tiến trình con (kiểu «lỗi ghi» và kiểu «bị dừng»). Không đo giây, không mạng.
Thiếu test này thì mất: bỏ tick hay tắt là hết tên ở nơi chia sẻ, lượt thường hỏng không làm mất bản đang dùng, câu báo khớp đĩa.
Mỗi dòng in «ok» hay «SAI» kèm mã AC; thoát 1 khi có dòng SAI."""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
import tempfile
import types
from pathlib import Path

G = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else Path(__file__).resolve().parents[3]
T = Path(tempfile.mkdtemp(prefix="jig-xuat-chia-se-"))
OUT = T / "lan/web-client/devops/devops.json"
CFG = T / "cfg"
os.environ.pop("JIG_DU_AN", None)
os.environ.update(HOME=str(T / "nha"), DEVOPS_TOOL_HOME=str(T / "goc"), CAU_DEVOPS_RA=str(OUT), CAU_XUAT_TEP=str(CFG / "xuat.json"),
                  CAU_NHAT_KY=str(T / "nk.log"), CAU_THAO_TAC=str(T / "tt.jsonl"), CAU_MA_TEP=str(CFG / "ma.json"))
for d in ("nha", "goc", "cfg"):
    (T / d).mkdir()
sys.path.insert(0, str(G))

import devops_xuat as X  # noqa: E402
from cau import export as E  # noqa: E402

bad = 0
HET = 999999999  # pid không thể còn sống


def check(what: str, ok: object, extra: object = "") -> None:
    global bad
    bad += not ok
    print(("ok   " if ok else "SAI  ") + f"AC-777 {what}" + ("" if ok else f"  → {extra}"), flush=True)


def secret(ma: str) -> Path:
    return T / f"goc/resources/tag-{ma}/sit/aws_secrets_sit.json"


def ghi(ma: str, *field: str) -> None:
    """Tệp Secrets của một Project. vd: ("pay", "PAY_TOKEN") → một secret sit/pay/svc có field trống PAY_TOKEN"""
    secret(ma).parent.mkdir(parents=True, exist_ok=True)
    secret(ma).write_text(json.dumps([{"secret_key": f"sit/{ma}/svc", "secret_value": dict.fromkeys(field, "")}]))


def du_an(**tag: str) -> None:
    """Ghi danh sách Project của Jig, mỗi Project một tag AWS. vd: pay="tag-pay", vay="tag-pay" → Pay, Vay chung một tag"""
    (T / "goc/du-an.json").write_text(json.dumps({"dang": "pay", "ghi_de": {}, "ds": [
        {"ma": m, "ten": m.capitalize(), "sm_tag": t, "envs": ["SIT"], "gitlab_nhom": f"g/{m}",
         "repos": {"svc": {"nhom": "n", "jenkins": m + "/{env}/svc", "gitlab": f"g/{m}/svc"}}} for m, t in tag.items()]}))


def moi(chon=("pay", "vay"), **tag: str) -> None:
    """Dựng lại từ đầu, đang chia sẻ những Project trong chon; tag để trống thì có Pay, Vay, mỗi Project một tag."""
    E.sys = sys
    shutil.rmtree(OUT.parent, ignore_errors=True)
    shutil.rmtree(T / "goc/plans", ignore_errors=True)
    for f in CFG.iterdir():
        f.unlink()
    du_an(**(tag or {"pay": "tag-pay", "vay": "tag-vay"}))
    for m in ("pay", "vay", "ba"):
        ghi(m, f"{m.upper()}_TOKEN")
    r = E.setup_export(True, list(chon))
    assert r == {"ok": True}, r


def con(ten: str) -> list[str]:
    """Tệp ở nơi chia sẻ còn chứa tên này. vd: "VAY_TOKEN" → ["devops.json"]"""
    return sorted(p.name for p in OUT.parent.iterdir() if ten in p.read_text(errors="replace")) if OUT.parent.is_dir() else []


def lan() -> list[str]:
    return sorted(os.listdir(OUT.parent))


def tam(noi: Path) -> list[str]:
    return sorted(p.name for p in noi.glob("*.tmp"))


def tran(n: int, dung: bool) -> None:
    """Tiến trình xuất kế tiếp chỉ ghi được n byte một tệp; dung=True thì nó bị hệ điều hành dừng hẳn ở đó, False thì nhận lỗi ghi."""
    w = T / "py-tran"
    w.write_text(f"""#!{sys.executable}
import resource, runpy, signal, sys
resource.setrlimit(resource.RLIMIT_CORE, (0, 0))
resource.setrlimit(resource.RLIMIT_FSIZE, ({n}, resource.RLIM_INFINITY))
signal.signal(signal.SIGXFSZ, signal.{'SIG_DFL' if dung else 'SIG_IGN'})
sys.argv = sys.argv[1:]
sys.path.insert(0, sys.argv[0].rsplit("/", 1)[0])
runpy.run_path(sys.argv[0], run_name="__main__")
""")
    w.chmod(0o755)
    E.sys = types.SimpleNamespace(executable=str(w))


def khoa(d: Path, viec):
    """Chạy viec lúc thư mục d chỉ đọc; lỗi ném ra thành chuỗi."""
    d.chmod(0o555)
    try:
        return viec()
    except Exception as e:  # noqa: BLE001 — ném lỗi là hành vi sai, để check in ra
        return f"ném {type(e).__name__}"
    finally:
        d.chmod(0o755)


LUOT_KHAC = """import sys
from pathlib import Path
sys.path.insert(0, sys.argv[1])
import devops_xuat as X
doc, thay, da = X.read_env, Path.replace, []
def hen():
    if not da:
        da.append(1)
        print("HEN", flush=True)
        sys.stdin.readline()
def doc_moi(directory, du_an):
    e = doc(directory, du_an)
    if sys.argv[2] == "doc" and du_an == "tag-vay":
        hen()
    return e
def thay_moi(self, dich):
    if sys.argv[2] == "thay" and Path(dich) == X.OUT:
        hen()
    return thay(self, dich)
X.read_env, Path.replace = doc_moi, thay_moi
X.main(X.tag_allowed_export(X.read_settings()))
"""


def giua_luot(luc: str, viec):
    """Một lượt xuất ở tiến trình khác dừng chờ ở luc ("doc": vừa đọc xong Vay; "thay": sắp thay tệp ra), gọi viec, rồi cho lượt đó chạy hết. Trả kết quả của viec."""
    p = subprocess.Popen([sys.executable, "-c", LUOT_KHAC, str(G), luc], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
    toi = p.stdout.readline() == "HEN\n"
    r = viec()
    p.communicate("\n", timeout=60)
    return r if toi else {"loi": "lượt kia không tới điểm hẹn"}


def loi(r: object) -> str:
    return r.get("loi", "") if isinstance(r, dict) else ""


try:
    # ── Bỏ tick một Project ──
    moi()
    r = E.setup_export(True, ["pay"])
    check("bỏ tick Vay: hết tên của Vay, còn tên của Pay", r == {"ok": True} and not con("VAY_TOKEN") and con("PAY_TOKEN"), (r, lan()))
    for ten, noi_dung in (("không đọc được", "[{,"), ("thiếu trường", '[{"secret_value": {}}]')):
        moi()
        secret("pay").write_text(noi_dung)
        r = E.setup_export(True, ["pay"])
        check(f"bỏ tick Vay lúc dữ liệu của Pay {ten}: hết tên của Vay, có báo", not con("VAY_TOKEN") and loi(r), (r, con("VAY_TOKEN")))
    for ten, dung in (("lỗi ghi", False), ("bị dừng", True)):
        moi()
        tran(300, dung)
        r = E.setup_export(True, ["pay"])
        check(f"bỏ tick Vay mà lượt xuất {ten}: hết tên của Vay, không tệp tạm ở nơi chia sẻ, có báo", not con("VAY_TOKEN") and loi(r) and not tam(OUT.parent), (r, lan()))
    moi()
    (T / "goc/plans").mkdir()
    (T / "goc/plans/upload_plan.json").write_text("{")
    r = E.setup_export(True, ["pay"])
    check("bỏ tick Vay mà cả lượt xuất hỏng: hết tên của Vay, có báo", not con("VAY_TOKEN") and loi(r), (r, lan()))

    # Một lượt khác (sync.sh) giữ lựa chọn cũ, Setup đổi lựa chọn giữa chừng: lượt cũ xong sau không đưa phần đã bỏ trở lại
    for luc, chu in (("doc", "đang đọc"), ("thay", "sắp thay tệp")):
        for ten, on, chon in (("bỏ tick Vay", True, ["pay"]), ("tắt", False, [])):
            moi()
            r = giua_luot(luc, lambda: E.setup_export(on, chon))  # noqa: B023 — gọi ngay trong vòng
            check(f"Setup {ten} lúc một lượt khác {chu}: lượt đó xong sau, phần đã bỏ không trở lại", r.get("ok") and not con("VAY_TOKEN") and bool(con("PAY_TOKEN")) is on, (r, lan()))

    # ── Lượt xuất thường, không đổi lựa chọn ──
    for ten, dung in (("lỗi ghi", False), ("bị dừng", True)):
        moi()
        cu = OUT.read_bytes()
        ghi("pay", "PAY_TOKEN", "PAY_MOI_TOKEN")
        tran(300, dung)
        r = E.run_export()
        check(f"lượt thường {ten}: bản đang chia sẻ còn nguyên từng byte, nơi chia sẻ không có tệp nào khác", r and OUT.is_file() and OUT.read_bytes() == cu and lan() == ["devops.json"], (r, lan()))
        E.sys = sys
        r = E.run_export()
        check(f"sau lượt {ten}, lượt kế ghi bản mới và không còn tệp tạm ở cả hai nơi", r == "" and con("PAY_MOI_TOKEN") and not tam(CFG) and not tam(OUT.parent), (r, tam(CFG), lan()))
    moi()
    cu = OUT.read_bytes()
    (T / "goc/plans").mkdir()
    (T / "goc/plans/upload_plan.json").write_text("{")
    r = E.run_export()
    check("lượt thường hỏng cả lượt: bản đang chia sẻ còn nguyên từng byte", r and OUT.is_file() and OUT.read_bytes() == cu, (r, lan()))
    r = E.setup_export(True, ["pay", "vay"])
    check("Save mà không đổi Project nào, cả lượt hỏng: có báo, bản đang chia sẻ còn nguyên từng byte", loi(r) and OUT.is_file() and OUT.read_bytes() == cu, (r, lan()))

    # Một Project hỏng không chặn Project khác, và không mất phần đang chia sẻ của chính nó
    moi()
    secret("pay").write_text("[{,")
    ghi("vay", "VAY_TOKEN", "VAY_MOI_TOKEN")
    r = E.run_export()
    check("dữ liệu của Pay hỏng: Vay vẫn được ghi mới", con("VAY_MOI_TOKEN"), (r, con("VAY_TOKEN")))
    check("dữ liệu của Pay hỏng: phần đang chia sẻ của Pay còn nguyên", con("PAY_TOKEN"), (r, lan()))
    check("dữ liệu của Pay hỏng: kết quả lượt nền nêu Pay, không nêu Vay, không nêu tên secret", "Pay" in r and "Vay" not in r and "TOKEN" not in r, r)
    r = E.setup_export(True, ["pay", "vay"])
    check("dữ liệu của Pay hỏng: Setup nêu tên Pay (SIT)", "Pay (SIT)" in loi(r) and "Vay" not in loi(r), r)

    # ── Tệp tạm bỏ lại ──
    moi()
    (OUT.parent / f"devops.{HET}.tmp").write_text('{"VAY_TOKEN"')
    r = E.setup_export(True, ["pay"])
    check("tệp tạm của lượt đã hết: lượt xuất tốt sau dọn nó", r == {"ok": True} and lan() == ["devops.json"], (r, lan()))
    moi()
    (OUT.parent / f"devops.{HET}.tmp").write_text('{"VAY_TOKEN"')
    r = E.setup_export(False, [])
    check("tắt chia sẻ: gỡ cả tệp ra và tệp tạm bỏ lại", r == {"ok": True, "da_xoa": True} and lan() == [], (r, lan()))
    moi()
    p = subprocess.Popen([sys.executable, "-c", "input()"], stdin=subprocess.PIPE)
    f = OUT.parent / f"devops.{p.pid}.tmp"
    f.write_text("dang ghi")
    E.setup_export(True, ["pay"])
    check("tệp tạm của lượt đang chạy thì để yên (AC-715)", f.exists(), lan())
    p.communicate(b"\n")
    moi()
    for ten in ("khac.json", "khac.tmp", "devops.cua-toi.tmp"):
        (OUT.parent / ten).write_text("x")
    E.setup_export(True, ["pay"])
    E.setup_export(False, [])
    check("tệp không do Jig sinh thì để yên", lan() == ["devops.cua-toi.tmp", "khac.json", "khac.tmp"], lan())

    # ── Tắt chia sẻ, và câu báo khớp với đĩa ──
    moi()
    secret("pay").write_text("[{,")
    r = E.setup_export(False, [])
    check("tắt lúc dữ liệu của Pay hỏng: vẫn gỡ", r == {"ok": True, "da_xoa": True} and lan() == [], (r, lan()))
    for ten, on, chon in (("tắt", False, []), ("bỏ tick Vay", True, ["pay"])):
        moi()
        r = khoa(OUT.parent, lambda: E.setup_export(on, chon))  # noqa: B023 — gọi ngay trong vòng
        check(f"{ten} mà nơi chia sẻ không cho ghi: báo tệp nào còn đó, không báo xong hay đã gỡ",
              str(OUT) in loi(r) and "ok" not in r and "da_xoa" not in r and "No longer" not in loi(r) and "removed" not in loi(r), r)
        check(f"{ten} mà nơi chia sẻ không cho ghi: ảnh của Setup vẫn nêu tệp còn sót", E.export_view().get("sot") == [str(OUT)], E.export_view())
        r = E.setup_export(on, chon)
        check(f"{ten} lần nữa khi đã ghi được: sạch, hết cảnh báo", r.get("ok") and not con("VAY_TOKEN") and E.export_view().get("sot") == [], (r, lan()))

    # ── Câu «No longer in the shared file» chỉ nêu Project mà tên đã rời tệp; tệp ra xếp theo tag AWS ──
    chung = {"pay": "tag-pay", "vay": "tag-pay", "ba": "tag-ba"}  # Pay, Vay chung một tag
    for ten, tag, chon, neu, het, giu in (
            ("Vay, Pay chung tag còn tick", chung, ["pay", "ba"], "", (), ("PAY_TOKEN",)),
            ("cả Pay, Vay chung tag", chung, ["ba"], "No longer in the shared file: Pay, Vay.", ("PAY_TOKEN",), ()),
            ("Vay có tag riêng", {**chung, "vay": "tag-vay"}, ["pay", "ba"], "No longer in the shared file: Vay.", ("VAY_TOKEN",), ("PAY_TOKEN",))):
        moi(("pay", "vay", "ba"), **tag)
        secret("ba").write_text("[{,")
        r = E.setup_export(True, chon)
        cau = loi(r)
        check(f"bỏ tick {ten}: {neu or 'không nêu Project nào đã rời tệp'}", "Ba (SIT)" in cau and (cau.endswith(neu) if neu else "No longer" not in cau) and not any(map(con, het)) and all(map(con, giu)), (r, lan()))
    moi(("pay", "vay", "ba"), **chung)
    r = khoa(OUT.parent, lambda: E.setup_export(True, ["ba"]))
    check("bỏ tick cả Pay, Vay chung tag mà nơi chia sẻ không cho ghi: báo tệp còn đó, không nói đã rời", str(OUT) in loi(r) and "No longer" not in loi(r) and con("PAY_TOKEN"), r)
    moi(("pay", "vay", "ba"), pay="tag-pay", vay="tag-vay", ba="tag-ba")
    du_an(pay="tag-pay", ba="tag-ba")
    secret("ba").write_text("[{,")
    r = E.setup_export(True, ["pay", "ba"])
    check("Save sau khi Vay đã xoá khỏi Jig: tên của Vay rời tệp, câu báo không nêu mã nội bộ của nó", "Ba (SIT)" in loi(r) and "vay" not in loi(r).lower() and not con("VAY_TOKEN") and con("PAY_TOKEN"), (r, lan()))

    moi()
    cu = OUT.read_bytes()
    r = khoa(CFG, lambda: E.setup_export(False, []))
    check("không lưu được cài đặt: báo lỗi, cài đặt và bản đang chia sẻ như cũ", loi(r) and X.read_settings() == {"bat": True, "du_an": ["pay", "vay"]} and OUT.read_bytes() == cu, (r, X.read_settings()))
finally:
    shutil.rmtree(T, ignore_errors=True)
print(("✓" if not bad else "✗") + f" xuat_chia_se: {bad} sai")
sys.exit(1 if bad else 0)
