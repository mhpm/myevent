-- Pega esto en Supabase > SQL Editor > New query > Run
-- Nombres de invitados: solo letras (con acentos y ñ) y espacios, de 2 a 20 caracteres.
-- "not valid" = no revisa las confirmaciones que ya existen, solo las nuevas.

alter table public.rsvps drop constraint if exists rsvps_name_check;
alter table public.rsvps drop constraint if exists rsvps_name_valido;

alter table public.rsvps add constraint rsvps_name_valido check (
  char_length(name) between 2 and 20
  and name ~ '^[A-Za-zÀ-ÖØ-öø-ÿ ]+$'
) not valid;
