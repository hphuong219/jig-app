#!/bin/bash
# AC-119 — lăng kính trinh-duyet, lát C: phép đo thật trên Mac (C/chay.sh ssh). 0 = bất biến giữ · 1 = bị phá · 3 = không đo được. Log: log/C/AC-119*.log
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
kq=0
bash "$D/C/chay.sh" ssh AC-119 CAU_SSH_GIU=1; r=$?; cp "$D/log/C/AC-119.log" "$D/log/C/AC-119.giu1.log" 2>/dev/null; [ $r = 1 ] && kq=1; [ $r != 0 ] && [ $r != 1 ] && [ $kq = 0 ] && kq=3
bash "$D/C/chay.sh" ssh AC-119 CAU_SSH_GIU=0; r=$?; cp "$D/log/C/AC-119.log" "$D/log/C/AC-119.giu0.log" 2>/dev/null; [ $r = 1 ] && kq=1; [ $r != 0 ] && [ $r != 1 ] && [ $kq = 0 ] && kq=3
exit $kq
