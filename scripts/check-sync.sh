#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
mkdir -p .build
swiftc -parse-as-library -target "$(uname -m)-apple-macosx14.0" -module-cache-path "$PWD/.build/cache" \
  Setline/Core/*.swift scripts/CheckSync.swift -o .build/check-sync
node server/check-sync.js "$PWD/.build/check-sync"
