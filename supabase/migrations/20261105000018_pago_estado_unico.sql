-- Un solo estado de pago válido, en cualquier base.
--
-- El proyecto hospedado arrastraba dos restricciones sobre `pagos.estado`: `pagos_estado_check`
-- con el vocabulario viejo (`completado`) y `pagos_estado_valido` que ya acepta los dos. El
-- cobro escribe `confirmado`, así que la restricción vieja lo rechazaba.
--
-- Queda una única restricción que acepta `confirmado` y `completado`, para que una misma función
-- funcione en local y en el hospedado sin adivinar el vocabulario.
begin;

alter table public.pagos drop constraint if exists pagos_estado_check;
alter table public.pagos drop constraint if exists pagos_estado_valido;

alter table public.pagos
  add constraint pagos_estado_valido
  check (estado in ('confirmado', 'completado', 'pendiente', 'fallido', 'reembolsado'));

commit;
