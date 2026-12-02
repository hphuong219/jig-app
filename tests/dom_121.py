#!/usr/bin/env python3
"""SM-WC1 của tests/e2e_ws_wk.sh từ 1.21.1: bỏ khỏi cây DOM (KB.chupDom, mỗi mức thụt một dấu cách) đúng những phần mà FR-159 đến FR-166 cố ý đổi
cho mọi người — thanh env dùng chung ở Jenkins Status và Argo, bảng một env, ngăn Why?, Trigger dùng thanh env chung thay nút env riêng
(Phương chốt 30/11 «giữ trigger dùng chung»). Mọi phần khác của Khung và tám màn vẫn phải giống 1.17 từng dòng.
Dùng: python3 tests/dom_121.py <vào> <ra>. Lọc cả hai cây bằng cùng một bộ luật; luật không khớp ở cây 1.17 thì không làm gì."""
import re
import sys

# Gốc của cây con mới, bỏ cả cây con
DROP = [re.compile(p) for p in (
    r"^div aria-label=Environment class=j-env id=env-chung ", r"^span class=env-o( |$)", r"^span class=tom( |$)", r" id=bang-song( |$)", r" id=bang-toi( |$)",
    r" id=bang-so( |$)", r"^div class=ds-hop$", r"^div class=hang am-chan-hang$", r" id=bang-noi( |$)", r" id=ar-so( |$)", r" id=ar-mot-rong( |$)",
    r" id=ar-mot$", r"^select hidden= id=ar-env$", r" id=ar-vs-che$", r" id=ar-vs role=dialog$", r" id=ar-toast role=status$",
)]
# Vỏ mới bọc phần cũ: bỏ dòng vỏ, kéo con lên một mức
UNWRAP = [re.compile(p) for p in (r"^div id=ar-mt-rong$", r"^div id=ar-mt$")]
# Phần cũ nay ẩn đi (vẫn còn trong DOM): bỏ thuộc tính hidden để so phần còn lại
UNHIDE = [re.compile(p) for p in (r" id=bang-goi$", r"^span class=nhan", r" id=env-seg$", r" id=bang-chon ", r"^div hidden= style=overflow-x:auto$")]
# Nút env riêng của Trigger: thanh chung thay, nên bỏ con của #env-seg ở cả hai cây
EMPTY = [re.compile(r" id=env-seg$")]


def loc(lines: list[str]) -> list[str]:
    out, i = [], 0
    while i < len(lines):
        raw = lines[i].rstrip("\n")
        sau = len(raw) - len(raw.lstrip(" "))
        than = raw[sau:]
        het = i + 1
        while het < len(lines) and len(lines[het]) - len(lines[het].lstrip(" ")) > sau and lines[het].strip():
            het += 1
        if any(p.search(than) for p in DROP):
            i = het
            continue
        if any(p.search(than) for p in UNWRAP):
            out += loc([x[1:] if x.startswith(" " * (sau + 1)) else x for x in lines[i + 1:het]])
            i = het
            continue
        if any(p.search(than) for p in UNHIDE):
            than = than.replace(" hidden=", "").replace("div hidden= ", "div ")
        out.append(" " * sau + than)
        if any(p.search(than) for p in EMPTY):
            i = het
            continue
        i += 1
    return out


MAN = ("# jk /jenkins", "# ar /argo")  # chỉ màn Jenkins và Argo; Secrets, API và các màn khác có thanh env từ trước nên so nguyên


def loc_man(lines: list[str]) -> list[str]:
    """Cây chia theo dòng «# <màn> <đường>»: luật chỉ áp cho phần của màn Jenkins và màn Argo, phần khác giữ nguyên."""
    out, phan, dang = [], [], False
    for x in lines + ["# het"]:
        if x.startswith("# "):
            out += loc(phan) if dang else [y.rstrip("\n") for y in phan]
            phan, dang = [], x.rstrip("\n").startswith(MAN)
            if x != "# het":
                out.append(x.rstrip("\n"))
            continue
        phan.append(x)
    return out


if __name__ == "__main__":
    with open(sys.argv[1], encoding="utf-8") as f:
        dong = f.readlines()
    with open(sys.argv[2], "w", encoding="utf-8") as f:
        f.write("\n".join(loc_man(dong)) + "\n")
