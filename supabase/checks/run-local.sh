#!/usr/bin/env bash
# Applica migrazioni + seed in un database temporaneo e lancia i controlli.
# Uso: PGHOST=... PGPORT=... PGUSER=postgres ./checks/run-local.sh
set -euo pipefail
cd "$(dirname "$0")/.."
DB="ora_checks_$$"
createdb "$DB"
trap 'dropdb --if-exists "$DB"' EXIT
run() { psql -X -q -v ON_ERROR_STOP=1 -d "$DB" "$@"; }
run -f checks/00_local_auth_stub.sql
for f in migrations/*.sql; do run -f "$f"; done
run -f seed.sql
run -f checks/authz_checks.sql 2>&1 | sed -e 's/^psql:[^:]*:[0-9]*: NOTICE:  //'
