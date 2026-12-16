#!/bin/bash
set -e
echo "===================================================="
echo "  Kairo Browser - Dong goi bo cai dat macOS (.dmg)"
echo "===================================================="
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
cd "$SCRIPT_DIR/.."
npm install --legacy-peer-deps
npm run build
cd "$SCRIPT_DIR"
npm install --legacy-peer-deps
npm run build:mac
echo ""
echo "[THANH CONG] File cai dat .dmg da nam trong: $SCRIPT_DIR/release/"
open "$SCRIPT_DIR/release"
