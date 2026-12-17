#!/usr/bin/env bash
# Prueba las migraciones en un PostgreSQL local y desechable (no toca Supabase).
# Uso: bash scripts/db/test-local.sh
# Requiere PostgreSQL 15+ instalado (initdb, pg_ctl, psql).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)}"
PORT="${PGPORT_TEST:-54329}"
DATA="$(mktemp -d)"
# initdb no se ejecuta como root: en contenedores se usa el usuario "postgres".
RUN=()
if [ "$(id -u)" = "0" ]; then chown postgres "$DATA"; RUN=(runuser -u postgres --); fi
LOG="$DATA/server.log"

cleanup() { "${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -m immediate stop >/dev/null 2>&1 || true; rm -rf "$DATA"; }
trap cleanup EXIT

"${RUN[@]}" "$PGBIN/initdb" -D "$DATA" -U postgres --auth=trust >/dev/null
"${RUN[@]}" "$PGBIN/pg_ctl" -D "$DATA" -o "-p $PORT -k $DATA -c listen_addresses=''" -l "$LOG" -w start >/dev/null

PSQL=(psql -h "$DATA" -p "$PORT" -U postgres -d postgres -v ON_ERROR_STOP=1 -q -X)

"${PSQL[@]}" -f "$ROOT/supabase/tests/support/supabase-stub.sql"
for f in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migración $(basename "$f")"
  "${PSQL[@]}" -f "$f"
done
for f in "$ROOT"/supabase/tests/*.sql; do
  echo "→ prueba $(basename "$f")"
  "${PSQL[@]}" -o /dev/null -f "$f"
done

# Carrera: dos vendedores intentan vender al mismo tiempo la última unidad.
echo "→ prueba de concurrencia (dos ventas simultáneas de la última unidad)"
RACE_SQL="begin;
set role authenticated;
select set_config('request.jwt.claims', '{\"sub\":\"00000000-0000-0000-0000-0000000000cc\"}', true);
select public.create_sale(s.id, jsonb_build_array(jsonb_build_object('variant_id', v.id, 'quantity', 1)), 'cash')
  from public.stores s join public.product_variants v on v.store_id = s.id where s.slug = 'tienda-c';
select pg_sleep(1);
commit;"
OK=0
for i in 1 2; do ( "${PSQL[@]}" -o /dev/null -c "$RACE_SQL" 2>>"$DATA/race.err" >/dev/null && echo ok >> "$DATA/race" || echo fail >> "$DATA/race" ) & done
wait
OK=$(grep -c '^ok$' "$DATA/race" || true)
STOCK=$("${PSQL[@]}" -At -c "select v.stock from public.product_variants v where v.sku = 'ULT-U'")
SALES=$("${PSQL[@]}" -At -c "select count(*) from public.sales s join public.stores t on t.id = s.store_id where t.slug = 'tienda-c'")
if [ "$OK" != "1" ] || [ "$STOCK" != "0" ] || [ "$SALES" != "1" ]; then
  echo "FALLO: ventas exitosas=$OK, stock=$STOCK, ventas=$SALES (se esperaba 1, 0, 1)"; exit 1
fi
echo "  ✓ solo una venta se completó; stock final 0 ($(grep -o "Sin existencias[^.]*" "$DATA/race.err" | head -1))"
echo "✓ Migraciones y pruebas correctas"
