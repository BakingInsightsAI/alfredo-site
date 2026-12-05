#!/bin/bash
# Make sure the three preview servers are listening. Safe to run any number
# of times: it starts one only when the port does not answer.
#
#   8806  the built site, served the way Pages serves it, under a folder
#         named after the repository so every BASE stays /alfredo-site-staging/
#   8810  the same tree, a second port some checks compare against
#   8817  the production shaped copy over HTTP/1.1 with gzip, which is the
#         only honest place to measure first paint
#
# Paths are worked out from this file, so the suite runs from a fresh clone
# with no machine specific setup.
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
W="$HERE/.work"
mkdir -p "$W/out"
up() {
  local port=$1 dir=$2 path=$3
  if curl -s -o /dev/null --max-time 3 --noproxy 127.0.0.1 "http://127.0.0.1:$port/$path"; then
    echo "  $port already up"
  else
    (cd "$dir" && nohup /usr/local/bin/python3.13 -m http.server "$port" --bind 127.0.0.1 >"$W/out/serve$port.log" 2>&1 &)
    local start=$(date +%s)
    until curl -s -o /dev/null --max-time 2 --noproxy 127.0.0.1 "http://127.0.0.1:$port/$path" || [ $(( $(date +%s) - start )) -ge 15 ]; do sleep 1; done
    echo "  $port started: $(curl -s -o /dev/null -w '%{http_code}' --noproxy 127.0.0.1 http://127.0.0.1:$port/$path)"
  fi
}
up 8806 "$W/pagesroot" "alfredo-site-staging/index.html"
up 8810 "$W/pagesroot/alfredo-site-staging" "index.html"

# 8817 is the realistic one: HTTP/1.1 with gzip, which is what two of the
# checks read. It was not started once, and a suite run that outlived it
# failed two checks on a refused connection rather than on anything the
# site did.
if curl -s -o /dev/null --max-time 3 --noproxy 127.0.0.1 "http://127.0.0.1:8817/alfredo-site-staging/index.html"; then
  echo "  8817 already up"
else
  (cd "$W" && nohup /usr/local/bin/python3.13 "$HERE/servegz.py" pagesroot 8817 >"$W/out/serve8817.log" 2>&1 &)
  start=$(date +%s)
  until curl -s -o /dev/null --max-time 2 --noproxy 127.0.0.1 "http://127.0.0.1:8817/alfredo-site-staging/index.html" || [ $(( $(date +%s) - start )) -ge 15 ]; do sleep 1; done
  echo "  8817 started: $(curl -s -o /dev/null -w '%{http_code}' --noproxy 127.0.0.1 http://127.0.0.1:8817/alfredo-site-staging/index.html)"
fi
