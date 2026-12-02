#!/bin/bash
# Lát B: chạy một phép đo qua nhiều lượt (vd hai cờ terminal) và gộp mã: có lượt 1 thì 1, không thì có lượt khác 0 thì 3, tất cả 0 thì 0.
D=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd); U=$1; shift; ma=0
for luot in "$@"; do bash "$D/_B_run.sh" "$U" ${luot//:/ }; rc=$?; echo "== $U [$luot] rc=$rc"; if [ $rc = 1 ]; then ma=1; elif [ $rc != 0 ] && [ $ma = 0 ]; then ma=3; fi; done
exit $ma
