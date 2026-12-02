#!/bin/bash
# AC-115 — lăng kính trinh-duyet, lát C: phép đo thật trên Mac (C/chay.sh tinh). 0 = bất biến giữ · 1 = bị phá · 3 = không đo được. Log: log/C/AC-115*.log
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
exec bash "$D/C/chay.sh" tinh AC-115
