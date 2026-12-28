#!/usr/bin/env bash
# campus/campus.sh start | tunnel | tailscale | keys | stop
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd); data=$here/data; url=http://127.0.0.1:4600
need() { command -v "$1" >/dev/null || { echo "$1 is not installed. $2" >&2; exit 1; }; }
up() { curl -fs -m 2 "$url/api/health" 2>/dev/null | grep -q faran-campus; }
run() {
  up && return; need node "https://nodejs.org (version 20 or newer)"; mkdir -p "$data"
  nohup node "$here/server.mjs" >"$data/out.log" 2>"$data/error.log" & echo $! >"$data/campus.pid"
  for _ in $(seq 20); do up && return; sleep 0.5; done; echo "The campus did not start. See $data/error.log" >&2; exit 1
}
case ${1:-start} in
  start) run; echo "Campus: $url" ;;
  tunnel) need cloudflared "https://github.com/cloudflare/cloudflared"; run; echo "Give Sievert the https address below and the monitor key. Ctrl+C closes the tunnel."; cloudflared tunnel --url "$url" ;;
  tailscale) need tailscale "https://tailscale.com/download"; run; tailscale serve --bg 4600; tailscale serve status ;;
  keys) run; cat "$data/keys.json"; echo ;;
  stop) [ -f "$data/campus.pid" ] && pid=$(cat "$data/campus.pid") && ps -p "$pid" -o command= | grep -q server.mjs && kill "$pid"; rm -f "$data/campus.pid"; echo Stopped. ;;
  *) echo "start | tunnel | tailscale | keys | stop" >&2; exit 2 ;;
esac
