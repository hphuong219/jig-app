#!/usr/bin/env python3
"""Shim tên cũ: lệnh lưu trong sổ (chỉ ghi thêm) còn gọi core/bmv.py. CLI thật là core/shield.py."""
import runpy
from pathlib import Path
runpy.run_path(str(Path(__file__).with_name("shield.py")), run_name="__main__")
