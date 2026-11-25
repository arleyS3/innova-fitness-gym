-- Añade la talla declarada en el alta, necesaria para calcular el IMC junto con el peso.
begin;

alter table public.profiles
  add column talla_cm integer
  constraint profiles_talla_cm_rango check (talla_cm between 100 and 250);

comment on column public.profiles.talla_cm is
  'Talla en centímetros declarada por el socio. Nula mientras no la declare.';

commit;
