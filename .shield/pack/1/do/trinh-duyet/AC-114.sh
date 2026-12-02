#!/bin/bash
# AC-114 — lăng kính trinh-duyet, lát C: phép đo thật trên Mac (C/chay.sh ssh). 0 = bất biến giữ · 1 = bị phá · 3 = không đo được. Log: log/C/AC-114*.log
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
kq=0
bash "$D/C/chay.sh" ssh AC-114 CAU_SSH_GIU=1; r=$?; cp "$D/log/C/AC-114.log" "$D/log/C/AC-114.giu1.log" 2>/dev/null; [ $r = 1 ] && kq=1; [ $r != 0 ] && [ $r != 1 ] && [ $kq = 0 ] && kq=3
exit $kq
