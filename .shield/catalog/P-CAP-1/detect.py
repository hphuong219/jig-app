#!/usr/bin/env python3
"""CAP-1 — đếm trên danh sách đã bị `limit` hằng số cắt, rồi trình bày như TỔNG.

`useQuery(Q, { variables: { limit: 500 } })` trả về tối đa 500 dòng. Lấy `items.filter(...).length`
làm con số hiển thị là đúng cho tới đúng dòng thứ 501, rồi sai vĩnh viễn — và sai KHÔNG BÁO:
không có lỗi, không có ô trống, chỉ có một con số nhỏ hơn sự thật mà không ai đối chiếu được.
Truy vấn thường trả sẵn `total`; chỗ hỏng là không ai so `items.length` với nó.

Sinh từ `admin-console-web/src/pages/ServiceListPage.tsx:124,134`: truy vấn `limit: 500`, comment
ngay trên đầu ghi «Ba thẻ đếm đếm TOÀN danh mục», và `all.services.total` có trong kiểu trả về
nhưng không chỗ nào đọc.

Không cắn phép kiểm rỗng (`.length === 0`, `> 0`): hỏi «có dòng nào không» thì trần luôn đúng,
cắt hay không cắt cũng vậy. Chỉ cắn con số ĐEM RA DÙNG.

vd: `const xs = d?.services.items ?? []` + `value={xs.filter(f).length}` với `limit: 500` → phát hiện
    thêm `if (d.services.total > xs.length) …` ở cùng file → sạch
    `xs.length === 0 ? <Empty/> : …` → sạch
"""
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from _common import Finding, run  # noqa: E402

QUERY = re.compile(r"const\s*\{([^}]*)\}\s*=\s*useQuery\s*(?:<[^>]*>)?\s*\(")
LIMIT = re.compile(r"\blimit:\s*(\d+)\b")
DATA_NAME = re.compile(r"\bdata\s*(?::\s*([A-Za-z_$][\w$]*))?")
# `.length` đứng cạnh phép so với 0/1 là hỏi rỗng, không phải đếm.
HOI_RONG = re.compile(r"^\s*(?:===|!==|==|!=|>|<|>=|<=)\s*[01]\b")


def _khop(text: str, i: int, mo: str = "(", dong: str = ")") -> int:
    """Vị trí dấu đóng cân bằng. vd: _khop("f(a(b))", 1) → 6"""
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


def scan(path: str, text: str) -> list[Finding]:
    lines = text.splitlines()
    out: list[Finding] = []
    for m in QUERY.finditer(text):
        j = _khop(text, m.end() - 1)
        if j < 0:
            continue
        lim = LIMIT.search(text[m.end() - 1:j + 1])
        if not lim:
            continue
        dm = DATA_NAME.search(m.group(1))
        if not dm:
            continue
        ten = dm.group(1) or "data"
        # File đã tự phát hiện cắt (đọc `total` và so với độ dài) thì thôi.
        if re.search(r"\btotal\b[^\n]*\.length|\.length[^\n]*\btotal\b", text):
            continue
        for am in re.finditer(r"const\s+([A-Za-z_$][\w$]*)\s*=\s*" + re.escape(ten) + r"\??[.\w?]*\bitems\b", text):
            alias = am.group(1)
            for um in re.finditer(r"\b" + re.escape(alias) + r"(?:\.filter\((?:[^()]|\([^()]*\))*\))?\.length\b", text):
                if HOI_RONG.match(text[um.end():um.end() + 12]):
                    continue
                ln = text[:um.start()].count("\n") + 1
                out.append(Finding(path, ln, lines[ln - 1] if ln <= len(lines) else "",
                                   f"đếm trên `{alias}` đã bị limit {lim.group(1)} cắt, không so với `total`: "
                                   f"quá {lim.group(1)} dòng là con số sai mà không báo"))
    return out


if __name__ == "__main__":
    run(scan, {"id": "CAP-1", "title": "đếm trên danh sách bị limit cắt, trình bày như tổng",
               "suffixes": (".ts", ".tsx"),
               "fix": "đếm bằng `total` truy vấn trả về, hoặc so `items.length` với `total` rồi hiện «≥ N» "
                      "khi bị cắt — đừng để con số im lặng nhỏ đi"})
