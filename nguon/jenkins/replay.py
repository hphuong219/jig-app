"""Sửa mainScript cho Jenkins Replay (FR-182, FR-183, Q-G3, Q-M5; nguon/jenkins). Hàm thuần, không gọi mạng, không câu chữ giao diện.

Replay chạy lại build với đúng tham số cũ và một mainScript đã sửa: stage cần bỏ được gắn `when { expression { false } }` (Declarative Pipeline
bỏ qua stage, wfapi ghi NOT_EXECUTED). Stage đã có `when` thì thêm `expression { false }` vào đầu khối đó (các điều kiện của `when` là AND).
Stage có chỉ thị `input` (bước Approval) thì thêm `beforeInput true` để Jenkins không hỏi duyệt trước khi xét `when`.

Hàm công khai: find_stage(script, name), disable(script, names) → (script mới, dòng diff), digest(script).
Lỗi: StageMissing (mainScript không có stage đó, ví dụ pipeline nằm trong shared library), ScriptError (khối không đóng)."""

from __future__ import annotations

import hashlib
import re

WHEN_OFF = "when { expression { false } }"


class ScriptError(ValueError):
    pass


class StageMissing(ScriptError):
    def __init__(self, name: str):
        super().__init__(name)
        self.name = name


def digest(script: str) -> str:
    return hashlib.sha256(script.encode("utf-8")).hexdigest()


def _skip(s: str, i: int) -> int:
    """Từ vị trí i (đầu một chuỗi hay chú thích Groovy) tới ngay sau nó; không phải chuỗi hay chú thích thì trả i."""
    for q in ('"""', "'''"):
        if s.startswith(q, i):
            j = s.find(q, i + 3)
            if j < 0:
                raise ScriptError("unclosed string")
            return j + 3
    c = s[i]
    if c in "'\"":
        j = i + 1
        while j < len(s) and s[j] != c:
            if s[j] == "\\":
                j += 1
            elif s[j] == "\n":
                break
            j += 1
        return j + 1
    if s.startswith("//", i):
        j = s.find("\n", i)
        return len(s) if j < 0 else j
    if s.startswith("/*", i):
        j = s.find("*/", i + 2)
        if j < 0:
            raise ScriptError("unclosed comment")
        return j + 2
    return i


def _close(s: str, open_at: int) -> int:
    """Vị trí `}` đóng khối mở ở open_at (s[open_at] == '{'), bỏ qua chuỗi và chú thích."""
    depth, i = 0, open_at
    while i < len(s):
        j = _skip(s, i)
        if j != i:
            i = j
            continue
        if s[i] == "{":
            depth += 1
        elif s[i] == "}":
            depth -= 1
            if depth == 0:
                return i
        i += 1
    raise ScriptError("unclosed block")


def _code_positions(s: str):
    """Các vị trí không nằm trong chuỗi hay chú thích (để tìm `stage(...)` thật, không tìm trong chuỗi echo)."""
    i = 0
    while i < len(s):
        j = _skip(s, i)
        if j != i:
            i = j
            continue
        yield i
        i += 1


def find_stage(script: str, name: str) -> tuple[int, int, int]:
    """(đầu dòng của stage, vị trí `{` mở khối, vị trí `}` đóng khối) của stage tên `name`. Không có thì StageMissing."""
    pat = re.compile(r"stage\s*\(\s*(['\"])" + re.escape(name) + r"\1\s*\)\s*\{")
    code = set(_code_positions(script))
    for m in pat.finditer(script):
        if m.start() in code:
            open_at = m.end() - 1
            return script.rfind("\n", 0, m.start()) + 1, open_at, _close(script, open_at)
    raise StageMissing(name)


def _indent_of(line: str) -> str:
    return line[: len(line) - len(line.lstrip())]


def _first_token(script: str, start: int, end: int) -> int:
    """Vị trí ký tự mã đầu tiên trong [start, end), bỏ khoảng trắng và chú thích."""
    i = start
    while i < end:
        if script[i].isspace():
            i += 1
            continue
        j = _skip(script, i)
        if j != i and script[i] == "/":
            i = j
            continue
        return i
    return end


def _has_input(script: str, open_at: int, close_at: int) -> bool:
    """Stage có chỉ thị `input { … }` ở ngay cấp của nó (không tính bước input() trong steps)."""
    depth, i = 0, open_at
    while i < close_at:
        j = _skip(script, i)
        if j != i:
            i = j
            continue
        c = script[i]
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        elif depth == 1 and re.match(r"input\s*\{", script[i:i + 40]) and (i == 0 or not (script[i - 1].isalnum() or script[i - 1] == "_")):
            return True
        i += 1
    return False


def _disable_one(script: str, name: str) -> tuple[str, list[tuple[str, str]]]:
    line_at, open_at, close_at = find_stage(script, name)
    end_head = script.find("\n", line_at)
    head = script[line_at:end_head if end_head >= 0 else len(script)]
    before_input = _has_input(script, open_at, close_at)
    tok = _first_token(script, open_at + 1, close_at)
    m = re.match(r"when\s*\{", script[tok:close_at])
    if m:  # stage đã có when: thêm điều kiện false (và beforeInput) thành dòng riêng ở đầu khối when
        at = tok + m.end()
        inner = _indent_of(script[script.rfind("\n", 0, tok) + 1:tok]) + "    "
        lines = (["beforeInput true"] if before_input else []) + ["expression { false }"]
    else:
        at = open_at + 1
        tok_line = script.rfind("\n", 0, tok) + 1
        lead = script[tok_line:tok]
        inner = lead if tok < close_at and tok_line > open_at and not lead.strip() else _indent_of(head) + "    "
        lines = ["when { beforeInput true; expression { false } }" if before_input else WHEN_OFF]
    eol = script.find("\n", at)
    same_line = script[at:eol if eol >= 0 else len(script)].strip() != ""
    add = "".join("\n" + inner + x for x in lines) + ("\n" + inner if same_line else "")
    new = script[:at] + add + script[at:].lstrip(" \t") if same_line else script[:at] + add + script[at:]
    # diff ngắn cho người duyệt: dòng stage, các dòng thêm (dấu +), hai dòng sau. Chỉ dòng của mainScript mới.
    nl = new[line_at:].split("\n")
    plus = {i for i, x in enumerate(nl[:12]) if x.strip() in lines and x.startswith(inner)}
    last = max(plus) if plus else 0
    diff = [("+" if i in plus else " ", x.rstrip()) for i, x in enumerate(nl[:last + 3]) if x.strip()]
    return new, diff


def disable(script: str, names: list[str]) -> tuple[str, list[tuple[str, str]]]:
    """mainScript với mọi stage trong names bị tắt, kèm diff [(dấu, dòng)] theo thứ tự names. Một stage thiếu thì StageMissing (không sửa nửa chừng)."""
    if not names:
        raise ScriptError("no stage to disable")
    out, diff = script, []
    for n in names:
        out, d = _disable_one(out, n)
        diff += d
    return out, diff
