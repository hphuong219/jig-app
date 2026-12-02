#!/bin/bash
# Lát B trinh-duyet: AC-5 ở cả hai cờ terminal (pty mặc định, ttyd đường lui).
exec bash "$(dirname "$0")/_B_gop.sh" AC-5 e2e e2e:ttyd
