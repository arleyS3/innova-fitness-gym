begin;

select plan(15);

select has_table('public', 'profiles', 'la tabla de perfiles existe');
select has_table('public', 'planes_membresia', 'el catálogo de planes existe');
select has_table('public', 'membresias', 'el historial de membresías existe');
select has_table('public', 'pagos', 'el historial de pagos existe');
select has_table('public', 'roles_personal', 'los roles de personal existen');

select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.profiles')), false),
  'RLS protege profiles'
);
select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.planes_membresia')), false),
  'RLS protege planes_membresia'
);
select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.roles_personal')), false),
  'RLS protege roles_personal'
);
select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.membresias')), false),
  'RLS protege membresias'
);
select ok(
  coalesce((select relrowsecurity from pg_class where oid = to_regclass('public.pagos')), false),
  'RLS protege pagos'
);
select ok(
  to_regprocedure('public.registrar_membresia_y_pago(uuid,uuid,numeric,text,text)') is not null,
  'existe la operación atómica de pago y membresía'
);
select ok(
  exists (select 1 from storage.buckets where id = 'profile-avatars' and public = false),
  'el bucket de avatares es privado'
);
select ok(
  not has_table_privilege('authenticated', 'public.membresias', 'INSERT')
  and not has_table_privilege('authenticated', 'public.membresias', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.membresias', 'DELETE')
  and not has_table_privilege('anon', 'public.membresias', 'INSERT')
  and not has_table_privilege('anon', 'public.membresias', 'UPDATE')
  and not has_table_privilege('anon', 'public.membresias', 'DELETE'),
  'anon y authenticated no tienen privilegios de escritura directa en membresias'
);
select ok(
  not has_table_privilege('authenticated', 'public.pagos', 'INSERT')
  and not has_table_privilege('authenticated', 'public.pagos', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.pagos', 'DELETE')
  and not has_table_privilege('anon', 'public.pagos', 'INSERT')
  and not has_table_privilege('anon', 'public.pagos', 'UPDATE')
  and not has_table_privilege('anon', 'public.pagos', 'DELETE'),
  'anon y authenticated no tienen privilegios de escritura directa en pagos'
);
select ok(
  not has_table_privilege('authenticated', 'public.roles_personal', 'INSERT')
  and not has_table_privilege('authenticated', 'public.roles_personal', 'UPDATE')
  and not has_table_privilege('authenticated', 'public.roles_personal', 'DELETE')
  and not has_table_privilege('anon', 'public.roles_personal', 'INSERT')
  and not has_table_privilege('anon', 'public.roles_personal', 'UPDATE')
  and not has_table_privilege('anon', 'public.roles_personal', 'DELETE'),
  'anon y authenticated no pueden asignar ni modificar roles'
);

select * from finish();
rollback;
