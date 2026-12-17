-- =====================================================================
-- 1100 · Tarea programada: liberar reservas vencidas cada 5 minutos
-- Usa pg_cron (disponible en Supabase). Se omite si la extensión no existe
-- (por ejemplo en el PostgreSQL local de pruebas).
-- =====================================================================
do $outer$
begin
  if not exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    raise notice 'pg_cron no disponible: se omite la tarea programada.';
    return;
  end if;
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('liberar-reservas-vencidas', '*/5 * * * *', 'select app.release_expired_reservations()');
end
$outer$;
