#!/bin/sh
# run-gate.sh — SOCCER run-gate, exactly as the grader does.
# Extracts the committed tree (git archive HEAD) to a read-only cwd,
# runs `node main.ts` TWICE as user `nobody` with MAKEFUN_OUTPUT_DIR
# pointed at two staging dirs, and requires the two output trees to
# be byte-identical. Exits 0 only on PASS.
set -e
ROOT="$HOME/workspace/soccer-entry-v1"
WORK="/tmp/rg-soccer"
rm -rf "$WORK"
mkdir -p "$WORK/cwd" "$WORK/out1" "$WORK/out2"
cd "$ROOT" && git archive HEAD | tar -x -C "$WORK/cwd"
chmod 755 "$WORK" "$WORK/cwd" "$WORK/out1" "$WORK/out2"
chmod -R a+rX "$WORK/cwd"
chmod -R a-w "$WORK/cwd"
chmod 777 "$WORK/out1" "$WORK/out2"
NODE="$(command -v node)"
runuser -u nobody -- env MAKEFUN_OUTPUT_DIR="$WORK/out1" "$NODE" "$WORK/cwd/main.ts"
runuser -u nobody -- env MAKEFUN_OUTPUT_DIR="$WORK/out2" "$NODE" "$WORK/cwd/main.ts"
if diff -r "$WORK/out1" "$WORK/out2" > /tmp/rg-soccer-diff.txt 2>&1; then
  echo "RUN-GATE PASS: two nobody runs byte-identical"
  echo "dossier: $(sha256sum "$WORK/out1/dossier.json" | cut -d' ' -f1) $(stat -c%s "$WORK/out1/dossier.json") bytes"
  cp "$WORK/out1/dossier.json" "$ROOT/out-dossier.json"
else
  echo "RUN-GATE FAIL: outputs differ"
  cat /tmp/rg-soccer-diff.txt
  exit 1
fi
