#!/usr/bin/env bash
# FaranLMS in one step: gets the university, starts it, opens a safe address and connects X-RAY.
#   curl -fsSL https://faranlms.vercel.app/install.sh | bash
#   ... | bash -s -- --local     only on this computer, no public address
#   ... | bash -s -- --always    also start after each sign-in
#   ... | bash -s -- --stop      stop and take the automatic start away
# Everything stays in ~/FaranLMS. No root is needed and nothing of the system is changed.
set -uo pipefail
HOME_DIR=${FARAN_HOME:-$HOME/FaranLMS}; APP=$HOME_DIR/app; TOOLS=$HOME_DIR/tools; LOG=$HOME_DIR/install.log
REPO=maddixmhn/faranlms; BRANCH=${FARAN_BRANCH:-master}; PORT=4600; XRAY=https://x-ray-eval.vercel.app/room/room.html
NODE_VERSION=v24.12.0; LOCAL=0; ALWAYS=0; STOP=0; ONCE=${FARAN_ONCE:-0}
for a in "$@"; do case $a in --local) LOCAL=1 ;; --always) ALWAYS=1 ;; --stop) STOP=1 ;; *) echo "unknown: $a"; exit 2 ;; esac; done
mkdir -p "$HOME_DIR" "$TOOLS"; case $(uname -s) in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Use install.ps1 on Windows"; exit 1 ;; esac
case $(uname -m) in x86_64|amd64) NA=x64; CA=amd64 ;; arm64|aarch64) NA=arm64; CA=arm64 ;; *) echo "This processor is not supported"; exit 1 ;; esac
say() { printf '%s  %s\n' "$(date +%H:%M:%S)" "$*" | tee -a "$LOG"; }
again() { local n=1; until "$@"; do [ $n -ge 4 ] && return 1; say "Did not work, trying again ($n of 3)"; sleep $((n*3)); n=$((n+1)); done; }
get() { curl -fsSL --connect-timeout 15 --retry 2 -o "$2" "$1"; }
sum() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
alive() { [ -f "$1" ] && kill -0 "$(cat "$1")" 2>/dev/null; }
end() { alive "$1" && kill "$(cat "$1")" 2>/dev/null; rm -f "$1"; }
UNIT=$HOME/.config/systemd/user/faranlms.service; PLIST=$HOME/Library/LaunchAgents/org.faranlms.campus.plist
stop_all() { end "$HOME_DIR/campus.pid"; end "$HOME_DIR/tunnel.pid"; }
if [ $STOP = 1 ]; then
  [ -f "$PLIST" ] && { launchctl unload "$PLIST" 2>/dev/null; rm -f "$PLIST"; }; [ -f "$UNIT" ] && { systemctl --user disable --now faranlms 2>/dev/null; rm -f "$UNIT"; }
  end "$HOME_DIR/guard.pid"; stop_all; say "Stopped. Your data is still in $HOME_DIR"; exit 0
fi

have_node() { NODE=$(command -v node || true); [ -n "$NODE" ] && [ "$("$NODE" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 20 ] && return; NODE=$TOOLS/node/bin/node; [ -x "$NODE" ]; }
get_node() {
  local f=node-$NODE_VERSION-$OS-$NA.tar.gz t; t=$(mktemp -d)
  get "https://nodejs.org/dist/$NODE_VERSION/$f" "$t/$f" && get "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" "$t/sums" || return 1
  [ "$(sum "$t/$f")" = "$(awk -v f="$f" '$2==f{print $1}' "$t/sums")" ] || { say "The Node.js file is damaged"; return 1; }
  rm -rf "$TOOLS/node"; mkdir -p "$TOOLS/node" && tar -xzf "$t/$f" -C "$TOOLS/node" --strip-components 1; }
get_app() {
  local t; t=$(mktemp -d); get "https://codeload.github.com/$REPO/tar.gz/refs/heads/$BRANCH" "$t/app.tgz" && mkdir "$t/new" && tar -xzf "$t/app.tgz" -C "$t/new" --strip-components 1 && [ -f "$t/new/campus/server.mjs" ] || return 1
  [ -d "$APP/campus/data" ] && cp -R "$APP/campus/data" "$t/new/campus/"; rm -rf "$APP.old"; [ -d "$APP" ] && mv "$APP" "$APP.old"; mv "$t/new" "$APP"; }
get_tunnel() {
  local v=https://github.com/cloudflare/cloudflared/releases/latest/download t; t=$(mktemp -d)
  if [ $OS = darwin ]; then get "$v/cloudflared-darwin-$CA.tgz" "$t/c.tgz" && tar -xzf "$t/c.tgz" -C "$TOOLS"; else get "$v/cloudflared-linux-$CA" "$TOOLS/cloudflared"; fi && chmod +x "$TOOLS/cloudflared"; }
up() { curl -fs -m 3 "http://127.0.0.1:$PORT/api/health" 2>/dev/null | grep -q faran-campus; }
start_campus() {
  up && return 0; end "$HOME_DIR/campus.pid"
  (cd "$APP" && exec nohup "$NODE" campus/server.mjs >"$HOME_DIR/campus.log" 2>&1 </dev/null) & echo $! >"$HOME_DIR/campus.pid"
  for _ in $(seq 30); do up && return 0; sleep 1; done
  if grep -q EADDRINUSE "$HOME_DIR/campus.log"; then say "Another program uses port $PORT. Close it and start again."; else tail -5 "$HOME_DIR/campus.log" | tee -a "$LOG"; fi; return 1; }
open_tunnel() {
  end "$HOME_DIR/tunnel.pid"; : >"$HOME_DIR/tunnel.log"
  nohup "$TUNNEL" tunnel --no-autoupdate --url "http://127.0.0.1:$PORT" >"$HOME_DIR/tunnel.log" 2>&1 </dev/null & echo $! >"$HOME_DIR/tunnel.pid"
  for _ in $(seq 40); do ADDRESS=$(grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' "$HOME_DIR/tunnel.log" | head -1); [ -n "$ADDRESS" ] && break; sleep 1; done
  [ -n "${ADDRESS:-}" ] || return 1; for _ in $(seq 30); do curl -fs -m 5 "$ADDRESS/api/health" 2>/dev/null | grep -q faran-campus && return 0; sleep 2; done; return 1; }
connect() {
  local key; key=$("$NODE" -p 'JSON.parse(require("fs").readFileSync(process.argv[1])).monitor' "$APP/campus/data/keys.json") || return 1
  # The part after # never leaves the browser. The monitor key can only read.
  LINK="$XRAY#connect=$ADDRESS&key=$key"; (umask 077; echo "$LINK" >"$HOME_DIR/xray-link.txt")
  if [ "$ONCE" = 0 ]; then { [ $OS = darwin ] && open "$LINK"; } || xdg-open "$LINK" 2>/dev/null || true; fi; say "X-RAY is connected. The link is in $HOME_DIR/xray-link.txt"; }

say "1/5 Node.js"; have_node || { again get_node && have_node; } || { say "Node.js could not be fetched. Check the internet and start again."; exit 1; }
say "2/5 University"; again get_app || { [ -f "$APP/campus/server.mjs" ] || { say "The university could not be fetched"; exit 1; }; say "No new version reachable, using the one here"; }
say "3/5 Start"; stop_all; start_campus || exit 1; ADDRESS=http://127.0.0.1:$PORT
if [ $LOCAL = 0 ]; then
  say "4/5 Safe address"; TUNNEL=$(command -v cloudflared || true); [ -n "$TUNNEL" ] || { TUNNEL=$TOOLS/cloudflared; [ -x "$TUNNEL" ] || again get_tunnel || { say "The tunnel could not be fetched"; exit 1; }; }
  again open_tunnel || { say "No public address. Run again with --local to use it on this computer."; exit 1; }
  say "5/5 X-RAY"; connect || exit 1
else say "Ready: $ADDRESS"; [ "$ONCE" = 0 ] && { [ $OS = darwin ] && open "$ADDRESS" || xdg-open "$ADDRESS" 2>/dev/null || true; }; fi
if [ $ALWAYS = 1 ]; then
  cp "$APP/install.sh" "$HOME_DIR/install.sh"; flags=$([ $LOCAL = 1 ] && echo --local)
  if [ $OS = darwin ]; then mkdir -p "$(dirname "$PLIST")"; printf '<?xml version="1.0"?><plist version="1.0"><dict><key>Label</key><string>org.faranlms.campus</string><key>ProgramArguments</key><array><string>/bin/bash</string><string>%s</string>%s</array><key>RunAtLoad</key><true/></dict></plist>' "$HOME_DIR/install.sh" "${flags:+<string>$flags</string>}" >"$PLIST"
  else mkdir -p "$(dirname "$UNIT")"; printf '[Service]\nExecStart=/bin/bash %s %s\n[Install]\nWantedBy=default.target\n' "$HOME_DIR/install.sh" "$flags" >"$UNIT"; systemctl --user enable faranlms 2>/dev/null; fi; say "Starts by itself after each sign-in"
fi
[ "$ONCE" = 1 ] && exit 0
echo $$ >"$HOME_DIR/guard.pid"; trap 'stop_all; rm -f "$HOME_DIR/guard.pid"; exit 0' INT TERM
say "Watching. Leave this window open; Ctrl+C stops everything."
bad=0; while sleep 15; do
  up || { say "The university stopped, starting it again"; start_campus || sleep 30; }
  if [ $LOCAL = 0 ]; then if curl -fs -m 8 "$ADDRESS/api/health" >/dev/null 2>&1; then bad=0; else bad=$((bad+1)); fi
    [ $bad -ge 3 ] && { say "The address is gone, opening a new one"; open_tunnel && connect; bad=0; }; fi
done
