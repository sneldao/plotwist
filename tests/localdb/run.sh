#!/usr/bin/env bash
# Validate the plotwist migration on a throwaway local PostgreSQL 17 cluster.
# Exits nonzero if any check regresses or an expected refusal stops erroring.
# Usage: tests/localdb/run.sh   (uses initdb/pg_ctl/psql on PATH)
set -euo pipefail

root="$(cd "$(dirname "$0")" && pwd)"
data="$(mktemp -d /tmp/plotwist-pg.XXXXXX)"
port=55439
trap 'pg_ctl -D "$data" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$data"' EXIT

initdb -D "$data" -U postgres >/dev/null
# No TCP listener at all: socket inside the throwaway datadir only.
pg_ctl -D "$data" -l "$data/log" -w start >/dev/null \
	-o "-p $port -k $data -c listen_addresses='' -c wal_level=logical"

output="$(psql -h "$data" -p "$port" -U postgres -d postgres -X -A -v ON_ERROR_STOP=1 -q \
	-f "$root/fixture.sql" \
	-f "$root/../../supabase/migrations/20261210190000_plotwist.sql" \
	-f "$root/../../supabase/migrations/20261210200300_sales.sql" \
	-f "$root/../../supabase/migrations/20261211122000_sales_showrunner.sql" \
	-f "$root/../../supabase/migrations/20261213160000_sales_twist_counts.sql" \
	-f "$root/../../supabase/migrations/20261214093000_sales_fiber_payments.sql" \
	-f "$root/checks.sql" \
	-f "$root/sales.sql")"
printf '%s\n' "$output"

fail=0
need() { # exact line match
	if ! grep -Fxq "$1" <<<"$output"; then
		echo "MISSING: $1" >&2
		fail=1
	fi
}
need_re() { # regex match
	if ! grep -Eq "$1" <<<"$output"; then
		echo "MISSING: /$1/" >&2
		fail=1
	fi
}

need 'CHECK outsider sees rooms: 0'
need 'CHECK outsider vote refused: Not a member of this room'
need 'CHECK outsider sees ballots: 0'
need 'CHECK member reveal refused: Host only'
need 'CHECK winner (tie): news'
need 'CHECK late vote refused: Voting is not open'
need 'CHECK replay phase: join'
need 'CHECK fresh round: true'
need 'CHECK stale round refused: Room or round has changed'
need 'CHECK switch leaves one ballot: 1 choice wildlife'
need 'CHECK round2 winner: wildlife'
need 'CHECK members stored: 3'
need 'CHECK round1 total ballots stored: 2'
need 'CHECK round2 total ballots stored: 1'
need 'CHECK bad prop refused: Bad prop path'
need_re 'CHECK member prop insert refused: new row violates row-level security policy'
need_re 'CHECK archive: news prop [A-Z0-9]+/[0-9a-f-]{36}/prop\.png'
need 'CHECKS DONE'

need 'CHECK sales initial: ready sold 0'
need 'CHECK sales m2 sees own membership: 1'
need 'CHECK sales outsider state: null'
need 'CHECK sales outsider act refused: Not a sales room member'
need_re 'CHECK sales outsider write refused: permission denied'
need 'CHECK sales member start refused: Host only'
need 'CHECK sales host buy refused: Host cannot buy'
need 'CHECK sales early buy refused: Pitch is not live'
need 'CHECK showscript initially absent: true'
need 'CHECK member set showscript refused: Host only'
need 'CHECK bad twist ids refused: Bad twist ids'
need 'CHECK showscript stored: true'
need 'CHECK outsider twist vote refused: Not a sales room member'
need 'CHECK unknown twist refused: Unknown twist'
need 'CHECK m1 twist vote: crime'
need 'CHECK m2 twist vote: ex'
need 'CHECK m1 switched twist: ex'
need 'CHECK reveal before start hidden: false'
need 'CHECK sales started phase: live'
need 'CHECK showscript twist revealed: true winner ex'
need 'CHECK late twist vote refused: Twist is fixed'
need 'CHECK sales window ~30s: true'
need 'CHECK sales after m1 buy: 1'
need 'CHECK sales dup same buyer: 1'
need 'CHECK sales m1 receipts: 1'
need 'CHECK sales m2 sees m1 receipt: 0'
need 'CHECK sales after m2 buy: 2'
need 'CHECK fiber outsider request refused: Not a sales room member'
need 'CHECK fiber host request refused: Host cannot applaud'
need 'CHECK fiber retry same active request: true'
need 'CHECK fiber my payment initial: requested amount 1000000'
need 'CHECK fiber buyer queue empty: []'
need 'CHECK fiber premature paid refused: Payment cannot be paid before invoice creation'
need 'CHECK fiber host queue count: 1'
need 'CHECK fiber bad hash refused: Bad payment hash'
need 'CHECK fiber member attach refused: Host only'
need 'CHECK fiber my payment invoice: invoice_created hash 0xaaaa'
need 'CHECK fiber m1 own payment row: 1'
need 'CHECK fiber m2 sees m1 payment row: 0'
need 'CHECK fiber applause after paid: 1 total 1000000 room 1 total 1000000'
need 'CHECK fiber rewrite final refused: Payment request is already final'
need 'CHECK fiber repeat after final is new: true'
need 'CHECK fiber expired not counted: 1 total 1000000 room 1 total 1000000'
need 'CHECK fiber member configure refused: Host only'
need 'CHECK fiber configured price: 2000000 Fibt'
need 'CHECK sales early next refused: Pitch has not ended'
need 'CHECK sales late buy refused: Pitch is not live'
need 'CHECK fiber late request refused: Pitch is not live'
need 'CHECK sales count still: 2'
need 'CHECK sales next number: 2 sold 0 phase ready'
need 'CHECK sales fresh pitch: true'
need 'CHECK fiber room applause carried: 0 pitch / 1 room total 1000000'
need 'CHECK showscript fresh pitch absent: true'
need 'CHECK sales stale pitch refused: Pitch has changed'
need 'CHECK sales third pitch: 3 sold 0'
need 'CHECK sales members stored: 4'
need 'CHECK sales pitch2 stored sold: 0'
need 'CHECK sales pitch1 receipts stored: 2'
need 'SALES CHECKS DONE'

if grep -Fq 'NO ERROR' <<<"$output"; then
	echo "FAIL: an expected refusal did not error" >&2
	fail=1
fi
[[ $fail -eq 0 ]] && echo "ALL CHECKS PASSED" || exit 1
