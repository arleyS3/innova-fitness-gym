begin;

select plan(3);

select is(
  (
    select count(*)::integer from pg_constraint
    where conrelid = 'public.pagos'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%estado%'
  ),
  1,
  'queda una sola restricción de estado'
);

select lives_ok(
  $$insert into public.pagos (membresia_id, monto, moneda, metodo, registrado_por, estado)
    select m.id, 1, 'PEN', 'efectivo', m.user_id, 'confirmado' from public.membresias m limit 1$$,
  'el estado confirmado se acepta'
);

select lives_ok(
  $$insert into public.pagos (membresia_id, monto, moneda, metodo, registrado_por, estado)
    select m.id, 1, 'PEN', 'efectivo', m.user_id, 'completado' from public.membresias m limit 1$$,
  'el estado completado también se acepta'
);

select * from finish();

rollback;
