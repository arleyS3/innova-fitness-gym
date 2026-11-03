-- El upsert del avatar se compila como INSERT ... ON CONFLICT DO UPDATE, que
-- exige privilegio de INSERT además del de UPDATE. La migración original solo
-- otorgó select y update, así que PostgREST respondía
-- "permission denied for table profiles".
-- La política profiles_insert_own ya limita la fila al propio usuario.
begin;

grant insert on public.profiles to authenticated;

commit;
