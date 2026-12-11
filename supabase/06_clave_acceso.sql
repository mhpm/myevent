-- Pega esto en Supabase > SQL Editor > New query
-- 1) Cambia  MI-CLAVE-SECRETA  (abajo, en el paso 4) por tu clave.  2) Dale Run.
-- Para cambiar la clave después, vuelve a correr solo el paso 4 con la nueva clave.

-- 1) Tabla privada donde vive la clave (solo su huella, no la clave en texto)
create table if not exists public.app_settings (
  id              int primary key default 1 check (id = 1),
  access_key_hash text not null
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;

create or replace function public.access_key_ok(p_key text)
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from app_settings
    where id = 1 and access_key_hash = encode(sha256(convert_to(coalesce(p_key, ''), 'UTF8')), 'hex')
  );
$$;
revoke execute on function public.access_key_ok(text) from public, anon, authenticated;

-- 2) La app pregunta si la clave es correcta
create or replace function public.check_access_key(p_key text)
returns boolean
language sql stable security definer set search_path = public as $$
  select access_key_ok(p_key);
$$;
grant execute on function public.check_access_key(text) to anon, authenticated;

-- 3) Crear eventos SOLO con la clave (ya no se puede insertar directo en la tabla)
drop policy if exists "crear eventos" on public.events;
revoke insert on public.events from anon, authenticated;

create or replace function public.create_event(
  p_key         text,
  p_id          uuid,
  p_admin_token uuid,
  p_title       text,
  p_description text,
  p_event_date  timestamptz,
  p_location    text,
  p_image_url   text,
  p_lat         double precision,
  p_lng         double precision,
  p_music_url   text
)
returns void
language plpgsql security definer set search_path = public as $$
begin
  if not access_key_ok(p_key) then
    raise exception 'Clave de acceso incorrecta';
  end if;
  if coalesce(trim(p_title), '') = '' then
    raise exception 'El nombre del evento es obligatorio';
  end if;

  insert into events (id, admin_token, title, description, event_date, location, image_url, lat, lng, music_url)
  values (p_id, p_admin_token, trim(p_title), nullif(trim(p_description), ''), p_event_date,
          nullif(trim(p_location), ''), p_image_url, p_lat, p_lng, p_music_url);
end;
$$;
grant execute on function public.create_event(text, uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text)
  to anon, authenticated;

-- 4) TU CLAVE: cámbiala aquí  👇
insert into public.app_settings (id, access_key_hash)
values (1, encode(sha256(convert_to('MI-CLAVE-SECRETA', 'UTF8')), 'hex'))
on conflict (id) do update set access_key_hash = excluded.access_key_hash;
