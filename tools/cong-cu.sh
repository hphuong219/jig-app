#!/bin/sh
# Công cụ của người làm (FR-72, ADR-5): Biome định dạng JS, esbuild chứng minh định dạng chỉ đổi khoảng trắng.
# App không cần hai thứ này. Tải bản chạy một tệp từ npm registry, kiểm sha512 đã ghim, đặt vào $JIG_CONG_CU
# (mặc định ~/.local/bin) với tên có phiên bản: biome-2.6.4, esbuild-0.28.2. Chạy lại khi đã có thì không tải nữa.
#   sh tools/cong-cu.sh          tải nếu thiếu
#   sh tools/cong-cu.sh in       in đường của hai bản chạy (Makefile dùng)
set -eu
BIOME=2.6.4
ESBUILD=0.28.2
DICH=${JIG_CONG_CU:-$HOME/.local/bin}

case "$(uname -s)-$(uname -m)" in
  Linux-x86_64) NEN=linux-x64
    BIOME_SHA=sha512-tbFZMdL6dP/ws4edXxYG9WhvaVa1ZDzL4G5DzahnWW7Psib9H+VTdyU4XXVxpJk5j/nYZroSbvSNyYlpW3yCIw==
    ESBUILD_SHA=sha512-4xTZr1FUmSoQW4XIWmit3tzQrUTZM+N3P0XV8xROKYF50XfI7xeO90+1bZvNwxIufQ9hDQVRJH5YhgPVF8A/HQ== ;;
  Darwin-arm64) NEN=darwin-arm64
    BIOME_SHA=sha512-0VvcUz46wbg59Q4TZ59KkIjDJrxEyu4Eoe79+F4SChxoWe+W7AEyIp6F5r72C9+p6MsB6dIovnZt1D30lGM3XA==
    ESBUILD_SHA=sha512-n4KqkOQrraxHJcgjM1RvwbigfQKIKJVpM7xp+KsxiyUSrRdIXnt73VhrPAx0fV44hgfmIVKjxMN9J1t5jySVkw== ;;
  Darwin-x86_64) NEN=darwin-x64
    BIOME_SHA=sha512-fxmvkF81srlS3DiMyfm+aG3J0eG+6/BjaxRyjy57KbLSafnq0PO+hHfVWmtH2ty0S7nm6yDXBRwySfFeaRJKRQ==
    ESBUILD_SHA=sha512-uq6suIWYP37qzGddBKPw5QEQPi6HiLGsO7UmkpfyaYNQ3D+rN6w6WfwH+nuqcGXWvawGwxOEroO4YGnFh95azw== ;;
  *) echo "tools/cong-cu.sh: chưa ghim bản cho $(uname -s)-$(uname -m)" >&2; exit 1 ;;
esac

if [ "${1:-}" = in ]; then echo "$DICH/biome-$BIOME $DICH/esbuild-$ESBUILD"; exit 0; fi

tai() {  # tai <tên ra> <url tgz> <sha512 đã ghim> <đường trong gói>
  [ -x "$DICH/$1" ] && return 0
  TAM=$(mktemp -d); trap 'rm -rf "$TAM"' EXIT
  curl -fsSL -o "$TAM/g.tgz" "$2"
  CO="sha512-$(openssl dgst -sha512 -binary "$TAM/g.tgz" | base64 | tr -d '\n')"
  if [ "$CO" != "$3" ]; then echo "tools/cong-cu.sh: $1 sai sha512 ($CO), không cài" >&2; exit 1; fi
  mkdir -p "$TAM/x" "$DICH"; tar xzf "$TAM/g.tgz" -C "$TAM/x"
  install -m 755 "$TAM/x/package/$4" "$DICH/$1"; rm -rf "$TAM"; trap - EXIT
  echo "đã cài $DICH/$1"
}
tai "biome-$BIOME" "https://registry.npmjs.org/@biomejs/cli-$NEN/-/cli-$NEN-$BIOME.tgz" "$BIOME_SHA" biome
tai "esbuild-$ESBUILD" "https://registry.npmjs.org/@esbuild/$NEN/-/$NEN-$ESBUILD.tgz" "$ESBUILD_SHA" bin/esbuild
