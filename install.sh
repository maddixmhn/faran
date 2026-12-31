#!/usr/bin/env bash
# FaranLMS and X-RAY in one step: fetches Node.js and the university, then start.mjs asks, starts, repairs and connects.
#   curl -fsSL https://faranlms.vercel.app/install.sh | bash
#   ... | bash -s -- --github | --docker | --local | --stop
# Everything stays in ~/FaranLMS. No root is needed.
set -uo pipefail
ROOT=${FARAN_HOME:-$HOME/FaranLMS}; APP=$ROOT/app; NODE_VERSION=v26.15.1; BRANCH=${FARAN_BRANCH:-master}
mkdir -p "$ROOT/tools"; case $(uname -s) in Darwin) OS=darwin ;; Linux) OS=linux ;; *) echo "Use install.ps1 on Windows"; exit 1 ;; esac
case $(uname -m) in x86_64|amd64) A=x64 ;; arm64|aarch64) A=arm64 ;; *) echo "This processor is not supported"; exit 1 ;; esac
say() { printf '%s  %s\n' "$(date +%H:%M:%S)" "$*" | tee -a "$ROOT/install.log"; }
again() { local n=1; until "$@"; do [ $n -ge 4 ] && return 1; say "Did not work, trying again ($n of 3)"; sleep $((n*3)); n=$((n+1)); done; }
get() { curl -fsSL --connect-timeout 15 --retry 2 -o "$2" "$1"; }
sum() { if command -v sha256sum >/dev/null; then sha256sum "$1"; else shasum -a 256 "$1"; fi | cut -d' ' -f1; }
find_node() { NODE=$(command -v node || true); [ -n "$NODE" ] && [ "$("$NODE" -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)" -ge 22 ] && return; NODE=$ROOT/tools/node/bin/node; [ -x "$NODE" ] && "$NODE" -v >/dev/null 2>&1; }
get_node() {
  local f=node-$NODE_VERSION-$OS-$A.tar.gz t; t=$(mktemp -d)
  get "https://nodejs.org/dist/$NODE_VERSION/$f" "$t/$f" && get "https://nodejs.org/dist/$NODE_VERSION/SHASUMS256.txt" "$t/sums" || return 1
  [ "$(sum "$t/$f")" = "$(awk -v f="$f" '$2==f{print $1}' "$t/sums")" ] || { say "The Node.js file is damaged"; return 1; }
  rm -rf "$ROOT/tools/node"; mkdir -p "$ROOT/tools/node" && tar -xzf "$t/$f" -C "$ROOT/tools/node" --strip-components 1; }
get_app() {
  local t; t=$(mktemp -d); get "https://codeload.github.com/maddixmhn/faranlms/tar.gz/refs/heads/$BRANCH" "$t/app.tgz" && mkdir "$t/new" && tar -xzf "$t/app.tgz" -C "$t/new" --strip-components 1 && [ -f "$t/new/start.mjs" ] || return 1
  [ -d "$APP/campus/data" ] && cp -R "$APP/campus/data" "$t/new/campus/"; rm -rf "$APP.old"; [ -d "$APP" ] && mv "$APP" "$APP.old"; mv "$t/new" "$APP"; }
find_node || { say "Fetching Node.js"; again get_node && find_node; } || { say "Node.js could not be fetched. Check the internet and start again."; exit 1; }
case " $* " in *" --stop "*) ;; *) [ -f "$APP/start.mjs" ] && "$NODE" "$APP/start.mjs" --stop >/dev/null 2>&1
  say "Fetching the university"; again get_app || { [ -f "$APP/start.mjs" ] || { say "The university could not be fetched"; exit 1; }; say "No new version reachable, using the one here"; } ;; esac
export FARAN_HOME=$ROOT
# In "curl | bash" the pipe is the input; the questions need the keyboard.
if [ ! -t 0 ] && [ -t 1 ] && (exec </dev/tty) 2>/dev/null; then exec "$NODE" "$APP/start.mjs" "$@" </dev/tty; else exec "$NODE" "$APP/start.mjs" "$@"; fi
