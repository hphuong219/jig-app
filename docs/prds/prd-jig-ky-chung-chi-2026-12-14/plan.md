# Plan — Ký app Jig bằng chứng chỉ tự ký cố định

Ngày 2026-12-14 · Nhánh `v2.2.2` từ `refs/tags/v2.2.1` (f551223) · Nguồn: `xet/jig-svc-loi.md` mục 3-5.
Chỉ một chủ (`jig-svc-loi`; CONTRIBUTING, CHANGELOG, Read-first, build-app.sh, phat-hanh.sh đều thuộc loi theo `.shield/chu.toml:28-32`). `docs/stack.md` do lead sửa.

| Thứ tự | AC | Chủ | Phụ thuộc | Việc | Test / e2e |
|---|---|---|---|---|---|
| 1 | AC-628 (bước đo nhanh) | loi | — | Đo: codesign ký được bằng chứng chỉ tự ký chưa tin cậy trong keychain tạm; DR ra `certificate leaf`; TeamIdentifier=not set | khung ca mới trong `tests/e2e_capnhat_mang.sh` |
| 2 | AC-626 | loi | 1 | `build-app.sh:80` ký bằng `JIG_KY` / `~/.config/jig/ky-ten` (+`JIG_KY_KEYCHAIN`); bản phát hành thiếu identity thì exit≠0; `--kiem`/`--fork` ad-hoc trừ khi có JIG_KY; không runtime, không entitlements | `tests/bat_bien.py` |
| 3 | AC-628 + AC-625 | loi | 2 | e2e A (ad-hoc, worktree refs/tags/v2.2.0) → B (chứng chỉ thử, so 200) → B2 (so 300, `codesign -v -R=<DR B>`), ca âm khoá EdDSA k2; dọn keychain tạm | `tests/e2e_capnhat_mang.sh` (CA mới) |
| 4 | AC-627 | loi | 2 | `phat-hanh.sh:53` chặn app không mang leaf ghim (`app/ky-chung-chi.sha1`), có cdhash hay có Team ID; hỏi mật khẩu keychain jig-ky; báo rõ errSecInternalComponent qua SSH | `tests/bat_bien.py` |
| 5 | AC-629 | loi (+lead: docs/stack.md) | 2,4 | CONTRIBUTING §5 (lệnh tạo chứng chỉ thật, sao lưu .p12, khôi phục), CHANGELOG 2.2.2 (cấp quyền lần cuối, Gatekeeper, Chrome Safe Storage có thể hỏi mỗi bản — Q-7), app/Read-first.txt | `tests/bat_bien.py` (nếu có ca tài liệu) |

Đường găng: 1 → 2 → 3 → 4 → 5 (cùng chủ, chung tệp → tuần tự).
Sau cùng (Authority làm tay): tạo chứng chỉ thật theo CONTRIBUTING §5 trên Mac phát hành, ghi `app/ky-chung-chi.sha1` thật, phần tay của AC-628 (FDA còn sau B→B2), phát hành 2.2.2.
Chạm lõi: biên bản e2e mọi màn chạy lại khi phát hành.
