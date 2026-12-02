#!/bin/bash
# AC-107 — lăng kính trinh-duyet, lát C: phép đo thật trên Mac (C/chay.sh cd). 0 = bất biến giữ · 1 = bị phá · 3 = không đo được. Log: log/C/AC-107*.log
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
exec bash "$D/C/chay.sh" cd AC-107
