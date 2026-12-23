#!/usr/bin/env bash
# Starts the packaged app and waits until its web view shows the bundled web app, so a release never
# carries an app that cannot start (docs/desktop.md §5). The release run calls it per system:
#   desktop/scripts/smoke-test.sh <executable> [arguments]
set -u
QTWEBENGINE_REMOTE_DEBUGGING=127.0.0.1:9222 "$@" &
app=$!
for _ in $(seq 90); do
  if curl -fs http://127.0.0.1:9222/json | grep -q 'app://jellymorph/'; then
    echo 'The app shows the web app.'
    kill "$app"
    exit 0
  fi
  if ! kill -0 "$app" 2>/dev/null; then
    echo 'The app exited before showing the web app.' >&2
    exit 1
  fi
  sleep 1
done
echo 'The web app did not appear within 90 s.' >&2
kill "$app"
exit 1
