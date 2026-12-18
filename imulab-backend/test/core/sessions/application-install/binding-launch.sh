#!/bin/sh
exec /usr/bin/env -i PATH=/usr/bin:/bin /bin/sh -c '
set -eu
fail() { printf "%s\n" "Application binding blocked" >&2; exit 2; }
umask 077
ulimit -S -c 0 || fail
ulimit -H -c 0 || fail
[ "$(ulimit -S -c)" = 0 ] && [ "$(ulimit -H -c)" = 0 ] || fail
[ "$#" -ge 3 ] || fail
case "$0:$1" in /*:/*) ;; *) fail ;; esac
node=$1
expected=$2
shift 2
case "$expected" in *[!0-9a-f]*|"") fail ;; esac
[ "${#expected}" -eq 64 ] && [ -f "$node" ] && [ -x "$node" ] || fail
actual=$(/usr/bin/shasum -a 256 "$node") || fail
[ "${actual%% *}" = "$expected" ] || fail
exec "$node" "${0%/*}/application-binding.mjs" "$@"
' "$0" "$@"
