#!/bin/sh
# Starts a throwaway PostgreSQL, loads demo data, then starts TrackBoost.
set -e
PGBIN=$(ls -d /usr/lib/postgresql/*/bin | head -1)
PGDATA=/tmp/pgdata
mkdir -p "$PGDATA" /tmp/pgsock && chown -R postgres:postgres "$PGDATA" /tmp/pgsock
su postgres -c "$PGBIN/initdb -D $PGDATA -A trust -U postgres >/dev/null"
# Small memory footprint for a 512 MB instance.
su postgres -c "$PGBIN/pg_ctl -D $PGDATA -o \"-c listen_addresses=127.0.0.1 -c unix_socket_directories=/tmp/pgsock -c shared_buffers=32MB -c max_connections=30 -c work_mem=2MB -c fsync=off\" -w start >/dev/null"
su postgres -c "$PGBIN/psql -h /tmp/pgsock -q -c \"CREATE USER trackboost WITH PASSWORD 'trackboost'\" -c \"CREATE DATABASE trackboost OWNER trackboost\""

npx tsx scripts/migrate.ts
npx tsx scripts/seed.ts
npx tsx scripts/seed-demo.ts

# Run Next directly (not via npx) to save memory on small instances.
exec node node_modules/next/dist/bin/next start -p "${PORT:-10000}"
