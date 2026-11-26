-- Añade el objetivo de peso declarado en el alta.
begin;

-- Nulo para quien ya tenía cuenta: el objetivo se declara, no se deduce.
alter table public.profiles
  add column objetivo_peso text
  constraint profiles_objetivo_peso_valido check (objetivo_peso in ('bajar', 'subir', 'mantener'));

comment on column public.profiles.objetivo_peso is
  'Objetivo de peso declarado al registrarse: bajar, subir o mantener. Nulo mientras no lo declare.';

commit;
