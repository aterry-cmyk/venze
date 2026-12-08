#!/bin/bash
# Run the migrations and the rules tests against a throwaway local Postgres.
set -e
DIR=$(cd "$(dirname "$0")" && pwd)
PGDIR=/tmp/venze-pg
export LC_ALL=C.UTF-8
sudo_pg() { su postgres -c "$*"; }
if [ ! -d $PGDIR ]; then mkdir -p $PGDIR && chown postgres $PGDIR && sudo_pg "/usr/lib/postgresql/16/bin/initdb -D $PGDIR -A trust >/dev/null"; fi
sudo_pg "/usr/lib/postgresql/16/bin/pg_ctl -D $PGDIR -o '-p 5499 -k /tmp' -l $PGDIR/log status >/dev/null" || sudo_pg "/usr/lib/postgresql/16/bin/pg_ctl -D $PGDIR -o '-p 5499 -k /tmp' -l $PGDIR/log start -w >/dev/null"
P="psql -h /tmp -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists venze_test" -c "create database venze_test"
$P -d venze_test -f $DIR/supabase/tests/stubs.sql
for f in $DIR/supabase/migrations/*.sql; do $P -d venze_test -f $f; done
$P -d venze_test -c "grant select, insert, update, delete on all tables in schema public to authenticated; grant usage, select on all sequences in schema public to authenticated; grant select, insert, delete on storage.objects to authenticated;"
$P -d venze_test -f $DIR/supabase/tests/rules.sql
