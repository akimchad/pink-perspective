#!/usr/bin/env bash
# Blocks API keys from reaching git or the mobile bundle.
#   --staged : scan files staged for commit (used by the pre-commit hook)
#   (default): scan all tracked files + the app source
# Checks known key formats AND the exact values currently in server/.env.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

PATTERN='(sk-proj-[A-Za-z0-9_-]{20,}|sk-tr-v1-[A-Za-z0-9_-]{20,}|ctxt_secret_[a-f0-9]{16,}|sk-[A-Za-z0-9]{32,})'

if [ "${1:-}" = "--staged" ]; then
  FILES=$(git diff --cached --name-only --diff-filter=ACM)
else
  FILES=$( (git ls-files; git ls-files --others --exclude-standard) | sort -u)
fi
[ -z "$FILES" ] && exit 0

# Values from server/.env (keys only, never printed).
VALUES=()
if [ -f server/.env ]; then
  while IFS='=' read -r k v; do
    case "$k" in *API_KEY*|*SECRET*|*TOKEN*) [ -n "${v:-}" ] && [ ${#v} -ge 12 ] && VALUES+=("$v");; esac
  done < <(grep -E '^[A-Z_]+=' server/.env)
fi

found=0
while IFS= read -r f; do
  [ -f "$f" ] || continue
  case "$f" in *.png|*.jpg|*.ttf|package-lock.json) continue;; esac
  if grep -IEq "$PATTERN" "$f"; then echo "✗ key-like value in: $f"; found=1; fi
  for v in "${VALUES[@]+"${VALUES[@]}"}"; do
    if grep -IqF -- "$v" "$f"; then echo "✗ a value from server/.env appears in: $f"; found=1; fi
  done
done <<< "$FILES"

if [ $found -ne 0 ]; then
  echo "Secrets must live only in server/.env (gitignored) or your host's env settings."
  exit 1
fi
echo "✓ no secrets found"
