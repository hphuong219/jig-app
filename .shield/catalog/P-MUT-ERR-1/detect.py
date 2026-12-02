#!/usr/bin/env python3
"""MUT-ERR-1 — `useMutation` gọi mà KHÔNG có đường lỗi: mutation hỏng thành «im lặng thành công».

`useQuery` hỏng thì màn trống, người dùng thấy. `useMutation` hỏng mà không ai bắt thì màn hình
giữ nguyên, toast «đã lưu» vẫn chạy ở nhánh sau, và người dùng đi tiếp với niềm tin là đã ghi —
đúng lớp lỗi mà `QUERY-ERR-1` không đụng tới, trên 362 file TSX chỉ có một bộ dò soi.

Bộ dò PHẢI đi theo đường vòng, nếu không nó báo oan gần hết. Ở dự án này mọi trang đều bọc
mutation trong một hàm trợ giúp cục bộ (`act`, `luu`, `xuLy`) có `try/catch`; đếm thô «callsite
không nằm trong try» ra 14 chỗ thì 14 chỗ đều đã được xử. Ba đường vòng phải cởi:

  1. callsite nằm trong `try { … }` — trực tiếp.
  2. callsite có `.catch(` ngay sau.
  3. callsite nằm trong DANH SÁCH THAM SỐ của một hàm bọc cục bộ mà thân hàm ấy có `try/catch`
     — `void act(() => remove({…}), 'Đã xoá.')`. Đây là dạng phổ biến nhất, và là dạng mà bản
     đếm thô hiểu sai.

Cùng bài học với `fitness/envvars.py`: bộ dò mù một tầng gián tiếp thì phần lớn phát hiện là oan,
và một bộ dò báo oan bị tắt sau hai ngày.

vd: `const [x] = useMutation(M)` rồi `await x({…})` trần trong handler → phát hiện
    `const [x] = useMutation(M)` rồi `act(() => x({…}), 'ok')` với `act` có try/catch → sạch
    `const [x, { error }] = useMutation(M)` hoặc `useMutation(M, { onError })` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

MUTATION = re.compile(r"const\s*\[\s*([A-Za-z_$][\w$]*)\s*(?:,\s*\{([^}]*)\})?\s*\]\s*=\s*useMutation\s*\(")
# Hàm cục bộ: `function ten(`, `const ten = (…) =>`, `const ten = async (…) =>`
FUNC_DECL = re.compile(r"(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(|"
                       r"const\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:\([^)]*\)|[A-Za-z_$][\w$]*)\s*=>")
TRY = re.compile(r"\btry\s*\{")


def _khop(text: str, i: int, mo: str = "(", dong: str = ")") -> int:
    """Vị trí dấu đóng cân bằng với dấu mở tại/từ i. Trả -1 nếu không cân.
    vd: _khop("f(a(b))c", 1) → 6
    """
    d = 0
    while i < len(text):
        if text[i] == mo:
            d += 1
        elif text[i] == dong:
            d -= 1
            if d == 0:
                return i
        i += 1
    return -1


def _than_ham(text: str, sau: int) -> tuple[int, int] | None:
    """Thân `{…}` của một hàm bắt đầu tìm từ vị trí `sau`. vd: → (mở, đóng)"""
    i = text.find("{", sau)
    if i < 0:
        return None
    j = _khop(text, i, "{", "}")
    return (i, j) if j > 0 else None


def bao_boc(text: str) -> list[tuple[int, int]]:
    """Mọi khoảng «đã có đường lỗi»: thân mỗi `try{}`, và danh sách tham số của mỗi lời gọi
    tới hàm bọc cục bộ có try/catch.

    vd: `async function act(fn){try{await fn()}catch(e){}}` + `act(() => x())`
        → khoảng của `try{…}` và khoảng `(() => x())`
    """
    khoang: list[tuple[int, int]] = []
    for m in TRY.finditer(text):
        j = _khop(text, m.end() - 1, "{", "}")
        if j > 0:
            khoang.append((m.end(), j))

    boc: set[str] = set()
    for m in FUNC_DECL.finditer(text):
        ten = m.group(1) or m.group(2)
        span = _than_ham(text, m.end())
        if not ten or not span:
            continue
        than = text[span[0]:span[1]]
        if "try" in than and "catch" in than:
            boc.add(ten)
    for ten in boc:
        for c in re.finditer(r"\b" + re.escape(ten) + r"\s*\(", text):
            j = _khop(text, c.end() - 1)
            if j > 0:
                khoang.append((c.end(), j))
    return khoang


def scan(path: str, text: str) -> list[Finding]:
    khoang = bao_boc(text)
    lines = text.splitlines()
    out: list[Finding] = []
    for m in MUTATION.finditer(text):
        ten, destr = m.group(1), m.group(2) or ""
        j = _khop(text, m.end() - 1)
        opts = text[m.end() - 1:j + 1] if j > 0 else ""
        if "onError" in opts or re.search(r"\berror\b", destr):
            continue
        for c in re.finditer(r"\b" + re.escape(ten) + r"\s*\(", text):
            if c.start() <= m.end():
                continue
            if any(a <= c.start() <= b for a, b in khoang):
                continue
            k = _khop(text, c.end() - 1)
            if k > 0 and text[k + 1:k + 8].lstrip().startswith(".catch"):
                continue
            ln = text[:c.start()].count("\n") + 1
            out.append(Finding(path, ln, lines[ln - 1] if ln <= len(lines) else "",
                               f"`{ten}` từ useMutation gọi ngoài mọi đường lỗi: mutation hỏng thì màn hình im lặng"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "MUT-ERR-1", "title": "useMutation gọi ngoài mọi đường lỗi", "suffixes": (".ts", ".tsx"),
               "fix": "bọc lời gọi trong try/catch (hoặc hàm trợ giúp có try/catch), hoặc khai `onError` "
                      "ở useMutation, hoặc bóc `error` và render khuôn lỗi"})
