-- Pega esto en Supabase > SQL Editor > New query > Run
-- Agrega el color de los botones de la invitación.

alter table public.events add column if not exists accent_color text;
alter table public.events drop constraint if exists events_accent_color_hex;
alter table public.events add constraint events_accent_color_hex
  check (accent_color is null or accent_color ~ '^#[0-9a-fA-F]{6}$');

-- Los invitados pueden leer el color (el admin_token sigue oculto)
grant select (id, title, description, event_date, location, image_url, lat, lng, music_url, accent_color, created_at)
  on public.events to anon, authenticated;

-- Editar evento: ahora también guarda el color
drop function if exists public.update_event(uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text);

create or replace function public.update_event(
  p_event_id     uuid,
  p_token        uuid,
  p_title        text,
  p_description  text,
  p_event_date   timestamptz,
  p_location     text,
  p_image_url    text,
  p_lat          double precision default null,
  p_lng          double precision default null,
  p_music_url    text default null,
  p_accent_color text default null
)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_title), '') = '' then
    raise exception 'El nombre del evento es obligatorio';
  end if;

  update events set
    title        = trim(p_title),
    description  = nullif(trim(p_description), ''),
    event_date   = p_event_date,
    location     = nullif(trim(p_location), ''),
    image_url    = p_image_url,
    lat          = p_lat,
    lng          = p_lng,
    music_url    = p_music_url,
    accent_color = p_accent_color
  where id = p_event_id and admin_token = p_token;

  return found;
end;
$$;

grant execute on function public.update_event(uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text, text)
  to anon, authenticated;

-- Crear evento (con clave): ahora también guarda el color
drop function if exists public.create_event(text, uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text);

create or replace function public.create_event(
  p_key          text,
  p_id           uuid,
  p_admin_token  uuid,
  p_title        text,
  p_description  text,
  p_event_date   timestamptz,
  p_location     text,
  p_image_url    text,
  p_lat          double precision,
  p_lng          double precision,
  p_music_url    text,
  p_accent_color text default null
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

  insert into events (id, admin_token, title, description, event_date, location, image_url, lat, lng, music_url, accent_color)
  values (p_id, p_admin_token, trim(p_title), nullif(trim(p_description), ''), p_event_date,
          nullif(trim(p_location), ''), p_image_url, p_lat, p_lng, p_music_url, p_accent_color);
end;
$$;

grant execute on function public.create_event(text, uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text, text)
  to anon, authenticated;
