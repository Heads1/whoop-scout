#!/bin/bash
# usage: run_set.sh out.log smokeA.js smokeB.js ...
cd /workspace/fpv-gps-game/tools/shotkit
out=$1; shift
for f in "$@"; do
  r=$(NODE_PATH=$PWD/node_modules timeout 900 node $f 2>&1)
  echo "== $f exit=$? $(echo "$r" | rg -c '^FAIL') FAIL lines; $(echo "$r" | rg -i 'passed' | tail -1)" >> $out
  echo "$r" | rg '^FAIL' >> $out
done
echo DONE >> $out
