#!/bin/sh
# 十三段測試同時跑；有任何一段失敗就回傳失敗。先開 python3 -m http.server 8791
[ "$(uname)" = Darwin ] && caffeinate -i -w $$ &
cd "$(dirname "$0")/.." && mkdir -p shots; r=0; pids=""
for m in out hot hand hand2 smoke pc pc7 sit legs legs2 look gear jump; do python3 -u tools/shake_test.py shots $m > shots/$m.log 2>&1 & pids="$pids $!"; done
for p in $pids; do wait $p || r=1; done
for m in out hot hand hand2 smoke pc pc7 sit legs legs2 look gear jump; do echo "== $m"; cat shots/$m.log; done; exit $r
