#!/bin/bash
#
# Deploys the committed master branch to the live site on this machine.
#
#   ./deploy.sh            build, check, and deploy
#   ./deploy.sh rollback   swap back to the previous deploy
#
# Everything is built and tested before the live files are touched, so a
# failure up to that point leaves the site as it was. If the new version
# doesn't come up after the swap, the previous one is put back.

set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_DIR="/var/www/skin-anvil"
PORT=3220
SITE_URL="https://skinanvil.mrspinn.ca"

# These sit next to the live folders so that swapping them is only a rename
NEXT="$APP_DIR/.next"
PREVIOUS="$APP_DIR/.previous"

BUILD_DIR=""
TRIAL_PID=""

step() { echo; echo "==> $*"; }
fail() {
  echo "ERROR: $*" >&2
  exit 1
}

# shellcheck disable=SC2317 # called by the trap below
cleanup() {
  if [ -n "$TRIAL_PID" ]; then kill "$TRIAL_PID" 2>/dev/null || true; fi
  if [ -n "$BUILD_DIR" ]; then rm -rf "$BUILD_DIR"; fi
}
trap cleanup EXIT

# Waits up to 10 seconds for the server on the given port to report healthy
wait_until_healthy() {
  local _
  for _ in {1..20}; do
    if curl -fs --max-time 2 "http://localhost:$1/api/health" >/dev/null; then
      return 0
    fi
    sleep 0.5
  done
  return 1
}

restart_live() {
  pm2 startOrRestart "$APP_DIR/ecosystem.config.js" && wait_until_healthy "$PORT"
}

# Deploys made by the old version of this script left files owned by root
remove_dir() {
  rm -rf "$1" 2>/dev/null || sudo rm -rf "$1"
}

has_previous() {
  [ -d "$PREVIOUS/client" ] && [ -d "$PREVIOUS/server" ]
}

# Exchanges the live and previous versions, so running it twice undoes it
swap_with_previous() {
  local part
  for part in client server; do
    mv "$APP_DIR/$part" "$PREVIOUS/$part.live"
    mv "$PREVIOUS/$part" "$APP_DIR/$part"
    mv "$PREVIOUS/$part.live" "$PREVIOUS/$part"
  done
}

rollback() {
  has_previous || fail "There is no previous deploy to go back to."
  step "Switching back to the previous deploy"
  swap_with_previous
  restart_live || fail "The previous version isn't healthy either. Check: pm2 logs SkinAnvil"
  step "Rolled back. Run './deploy.sh rollback' again to undo."
}

deploy() {
  step "Checking the repo"
  cd "$REPO"
  [ -z "$(git status --porcelain)" ] ||
    fail "There are uncommitted changes. Commit or stash them first."
  git checkout master
  git pull --ff-only origin master
  git --no-pager log -1 --format='Deploying %h: %s'

  # Building from a copy of the commit leaves the repo's node_modules alone,
  # so a running dev server isn't broken by the install
  BUILD_DIR="$(mktemp -d)"
  git archive HEAD client server | tar -x -C "$BUILD_DIR"

  step "Installing dependencies"
  npm ci --prefix "$BUILD_DIR/client"
  npm ci --prefix "$BUILD_DIR/server"

  step "Linting and testing"
  npm run lint --prefix "$BUILD_DIR/client"
  npm run lint --prefix "$BUILD_DIR/server"
  npm test --prefix "$BUILD_DIR/client"

  step "Building"
  npm run build --prefix "$BUILD_DIR/client"
  npm run build --prefix "$BUILD_DIR/server"

  step "Preparing the new version in $NEXT"
  remove_dir "$NEXT"
  mkdir -p "$NEXT/client" "$NEXT/server"
  cp -r "$BUILD_DIR/client/build/." "$NEXT/client/"
  cp -r "$BUILD_DIR/server/dist/." "$NEXT/server/"
  cp "$BUILD_DIR/server/package.json" "$BUILD_DIR/server/package-lock.json" "$NEXT/server/"
  npm ci --omit=dev --prefix "$NEXT/server"

  step "Trying out the new server on a spare port"
  local trial_port
  trial_port="$(node -e 'const s = require("net").createServer().listen(0, () => { console.log(s.address().port); s.close(); })')"
  NODE_ENV=production PORT="$trial_port" node "$NEXT/server/server.mjs" &
  TRIAL_PID=$!
  wait_until_healthy "$trial_port" ||
    fail "The new server didn't start. The live site hasn't been changed."
  kill "$TRIAL_PID"
  wait "$TRIAL_PID" 2>/dev/null || true
  TRIAL_PID=""

  step "Going live"
  remove_dir "$PREVIOUS"
  mv "$NEXT" "$PREVIOUS"
  swap_with_previous

  if ! restart_live; then
    echo "The new version isn't healthy, so the previous one is being restored." >&2
    swap_with_previous
    # Keep the broken version for debugging, but where rollback won't use it
    mv "$PREVIOUS" "$NEXT"
    restart_live || fail "The previous version isn't healthy either. Check: pm2 logs SkinAnvil"
    fail "Deploy failed. The previous version is live again. The broken one is in $NEXT"
  fi

  step "Deployed to $SITE_URL"
  echo "To undo: ./deploy.sh rollback"
}

# Bash reads scripts as it runs them. Keeping the work in functions and exiting
# here means a git pull that changes this file can't affect the current run.
case "${1:-}" in
  "") deploy ;;
  rollback) rollback ;;
  *) fail "Usage: ./deploy.sh [rollback]" ;;
esac
exit
