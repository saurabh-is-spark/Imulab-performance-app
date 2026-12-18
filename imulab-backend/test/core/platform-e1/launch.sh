#!/bin/sh
exec /usr/bin/env -i PATH=/usr/bin:/bin /bin/sh -c '
set -eu
fail() { printf "%s\n" "E1 launcher blocked: $1" >&2; exit 2; }
umask 077
ulimit -S -c 0 || fail CORE_DUMP_LIMIT_REQUIRED
ulimit -H -c 0 || fail CORE_DUMP_LIMIT_REQUIRED
[ "$(ulimit -S -c)" = 0 ] && [ "$(ulimit -H -c)" = 0 ] || fail CORE_DUMP_LIMIT_REQUIRED
[ "$#" -ge 3 ] || fail NODE_PATH_DIGEST_AND_COMMAND_REQUIRED
case "$0" in /*) ;; *) fail ABSOLUTE_LAUNCHER_PATH_REQUIRED ;; esac
case "$1" in /*) ;; *) fail ABSOLUTE_NODE_PATH_REQUIRED ;; esac
node=$1
expected=$2
shift 2
case "$expected" in *[!0-9a-f]*|"") fail NODE_DIGEST_REQUIRED ;; esac
[ "${#expected}" -eq 64 ] || fail NODE_DIGEST_REQUIRED
[ -f "$node" ] && [ -x "$node" ] || fail TRUSTED_NODE_REQUIRED
[ -x /usr/bin/shasum ] || fail SHA256_TOOL_REQUIRED
actual=$(/usr/bin/shasum -a 256 "$node") || fail NODE_DIGEST_UNAVAILABLE
actual=${actual%% *}
[ "$actual" = "$expected" ] || fail NODE_DIGEST_MISMATCH
exec "$node" "${0%/*}/launcher.mjs" "$@"
' "$0" "$@"
