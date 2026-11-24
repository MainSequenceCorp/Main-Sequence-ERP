#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../../.."
project_root="$(pwd -P)"
unit="main-sequence-erp-local.service"

stack_is_running() {
  systemctl --user is-active --quiet "$unit"
}

require_current_checkout() {
  local checkout
  checkout="$(systemctl --user show "$unit" --property=WorkingDirectory --value)"
  if [ "$checkout" != "$project_root" ]; then
    printf 'The local ERP service belongs to %s. Stop it from that checkout first.\n' "$checkout" >&2
    exit 1
  fi
}

if command -v systemd-run >/dev/null && command -v journalctl >/dev/null &&
   systemctl --user show-environment >/dev/null 2>&1; then
  use_user_service=true
else
  use_user_service=false
fi

if [ "${1:-}" = stop ]; then
  if [ "$use_user_service" = true ] && stack_is_running; then
    require_current_checkout
    systemctl --user stop "$unit"
    printf 'Stopped the local ERP stack.\n'
  else
    printf 'No ERP user service is running. For a foreground launch, press Ctrl+C in its launch terminal.\n'
  fi
  exit 0
fi

erp_node="${ERP_LOCAL_NODE:-$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin/node}"
if [ ! -x "$erp_node" ]; then erp_node="$(command -v node)"; fi
launcher="$project_root/scripts/erp/crm/dev-stack.mjs"

if [ "$use_user_service" = false ]; then
  exec "$erp_node" "$launcher"
fi

if stack_is_running; then
  require_current_checkout
  printf 'The local ERP stack is already running. Showing its startup status and logs.\n'
elif ! systemd-run --user --unit="$unit" --collect --working-directory="$project_root" \
  --description='Main Sequence ERP local development stack' "$erp_node" "$launcher"; then
  stack_is_running || exit 1
  require_current_checkout
fi

invocation="$(systemctl --user show "$unit" --property=InvocationID --value)"
journalctl --user --unit="$unit" "_SYSTEMD_INVOCATION_ID=$invocation" \
  --no-pager --output=cat --lines=1 \
  --grep='^ERP local stack is ready:|^ERP frontend remains available:' || true
printf 'Ctrl+C closes this log view. Use Stop local ERP to stop the stack.\n'
exec journalctl --user --unit="$unit" "_SYSTEMD_INVOCATION_ID=$invocation" \
  --follow --lines=35 --output=cat
