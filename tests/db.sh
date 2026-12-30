#!/usr/bin/env bash
# Applies the migrations to a throwaway Postgres and checks the access rules.
set -euo pipefail
cd "$(dirname "$0")/.."
BIN=${PG_BIN:-$(ls -d /usr/lib/postgresql/*/bin | tail -1)}; D=$(mktemp -d); U=""
if [ "$(id -u)" = 0 ]; then chown postgres "$D"; U="runuser -u postgres --"; fi
$U "$BIN/initdb" -D "$D/db" -A trust -U postgres >/dev/null
$U "$BIN/pg_ctl" -D "$D/db" -o "-k $D -c listen_addresses=''" -l "$D/log" -w start >/dev/null
trap '$U "$BIN/pg_ctl" -D "$D/db" -m immediate stop >/dev/null; rm -rf "$D"' EXIT
Q="psql -h $D -U postgres -v ON_ERROR_STOP=1 -q"
$Q -f tests/supabase-stub.sql
for f in supabase/migrations/*.sql; do $Q -f "$f"; done
$Q -f tests/access.sql
echo "database tests passed"
