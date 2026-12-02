cd /workspace/fpv-gps-game/tools/shotkit
export NODE_PATH=$PWD/node_modules
for n in 6 9 12 15 17 18 19 20 21 22 23 24 25 26 27 28 29 30 31 32 33; do
  timeout 400 node smoke$n.js > /tmp/smk_$n.log 2>&1; echo "smoke$n exit=$? $(grep -cE '^ ?PASS' /tmp/smk_$n.log) pass $(grep -cE '^ ?FAIL' /tmp/smk_$n.log) fail" >> /tmp/smk_summary.log
done
echo DONE >> /tmp/smk_summary.log
