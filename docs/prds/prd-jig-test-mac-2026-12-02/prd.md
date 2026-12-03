---
title: "Jig: make check chạy được trên Mac"
status: duyệt làn nhanh 2026-12-02
created: 2026-12-02
---
# PRD (làn nhanh): test không phụ thuộc máy

Authority 02/12: «đẩy các việc như chạy test về máy mac đi», rồi «oke sửa luôn do_may.py».

**Mã:** FR-220, AC-335 (jig-svc-setup; `tests/do_may.py` mồ côi, gần màn Setup › Tools AWS, AC-170).

## Nguyên nhân (XÉT của jig-svc-setup, 02/12)
`tests/do_may.py:225-226` (ca AC-170 «không có brew»): gọi `install_aws()` thật khi `has_boto3()` là False. Trên .203 python có boto3 nên ca xanh nhờ dict giả, `install_aws` không được đo. Trên Mac (python Homebrew không boto3) `install_aws` chạy thật; `aws` ở `T/sh/aws` (`:223`) nên `aws_cli()` khác None, `cai_dat.py:218-221` bỏ nhánh brew, `_start_install` chạy pip thật → không có «Homebrew not found» → hỏng; make check trên Mac dừng ở đây.

## FR-220: test không phụ thuộc máy, make check chạy được trên Mac

| AC | Điều phải đúng | Falsifier |
|---|---|---|
| AC-335 | Ca «không có brew» đo đúng nhánh brew trên mọi máy: `fresh` với thư mục không có `aws` (aws_cli() None), giả `cai_dat.has_boto3` và `cai_dat._start_install`; test không cài gì thật, không đụng ~/.config thật | Chạy `tests/do_may.py` trên Mac (Homebrew, không boto3) mà ca hỏng hay có tiến trình pip thật; trên .203 (có boto3) ca xanh mà `install_aws` không được gọi; `make check` trên Mac còn dừng ở do_may.py |
