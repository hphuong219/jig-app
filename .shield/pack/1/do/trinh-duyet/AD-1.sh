#!/bin/bash
# Lát B trinh-duyet: AD-1 ở cả hai cờ terminal (pty mặc định, ttyd có tiến trình ttyd con).
exec bash "$(dirname "$0")/_B_gop.sh" AD-1 e2e e2e:ttyd
