#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
preview_port=${PREVIEW_PORT:-18420}
dev_port=${DEV_PORT:-18421}
preview="http://127.0.0.1:$preview_port"
dev="http://127.0.0.1:$dev_port"
pids=()
cleanup() {
  for pid in "${pids[@]}"; do kill "$pid" 2>/dev/null || true; done
  wait || true
}
trap cleanup EXIT
wait_for_server() {
  for _ in {1..100}; do
    kill -0 "$1" || return 1
    if curl -fs "$2" > /dev/null; then return 0; fi
    sleep .2
  done
  echo "Timed out waiting for $2" >&2
  return 1
}

# The production preview must be built without Clerk keys.
(cd apps/web && exec node node_modules/vite/bin/vite.js preview --port "$preview_port" --strictPort) &
pids+=("$!")
wait_for_server "${pids[0]}" "$preview"
node scripts/smoke.cjs "$preview"

# Only the fixture browser intercepts the identity module and API.
export VITE_CLERK_PUBLISHABLE_KEY=pk_test_ZXhhbXBsZS5jb20k
(cd apps/web && exec node node_modules/vite/bin/vite.js --port "$dev_port" --strictPort) &
pids+=("$!")
wait_for_server "${pids[1]}" "$dev"
for test in scripts/*-smoke.cjs; do
  node "$test" "$dev"
done
