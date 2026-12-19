#!/usr/bin/env bash
# Sends every KEY="value" line of a local env file to the Vercel project's
# Production settings as a secret, with the Vercel CLI. The values go from the
# file on this Mac straight to Vercel: never printed, typed or pasted anywhere.
#
#   npx vercel login                              (once)
#   bash scripts/vercel-env-push.sh .env.vercel
#
# Running it again overwrites the values (that is how a secret is rotated).
# A new value works from the next deploy. See DEPLOY.md.
set -euo pipefail

file="${1:?Usage: bash scripts/vercel-env-push.sh <env file>}"
project="${VERCEL_PROJECT:-agency-workspace}"
scope="${VERCEL_SCOPE:-haneeshbyreddy-7584s-projects}"

while IFS= read -r line || [[ -n "$line" ]]; do
  [[ -z "${line// /}" || "$line" == \#* ]] && continue
  key="${line%%=*}"
  value="${line#*=}"
  value="${value%\"}"
  value="${value#\"}"
  printf '%s' "$value" | npx --yes vercel@latest env add "$key" \
    --environment production --project "$project" --scope "$scope" \
    --sensitive --force --yes >/dev/null
  echo "Set $key for Production."
done < "$file"
