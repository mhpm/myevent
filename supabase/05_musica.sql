-- Pega esto en Supabase > SQL Editor > New query > Run
-- Agrega música de fondo (.mp3) a los eventos.

alter table public.events add column if not exists music_url text;

-- Los invitados pueden leer la música (el admin_token sigue oculto)
grant select (id, title, description, event_date, location, image_url, lat, lng, music_url, created_at)
  on public.events to anon, authenticated;

-- La función de editar ahora también guarda la música
drop function if exists public.update_event(uuid, uuid, text, text, timestamptz, text, text, double precision, double precision);

create or replace function public.update_event(
  p_event_id    uuid,
  p_token       uuid,
  p_title       text,
  p_description text,
  p_event_date  timestamptz,
  p_location    text,
  p_image_url   text,
  p_lat         double precision default null,
  p_lng         double precision default null,
  p_music_url   text default null
)
returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if coalesce(trim(p_title), '') = '' then
    raise exception 'El nombre del evento es obligatorio';
  end if;

  update events set
    title       = trim(p_title),
    description = nullif(trim(p_description), ''),
    event_date  = p_event_date,
    location    = nullif(trim(p_location), ''),
    image_url   = p_image_url,
    lat         = p_lat,
    lng         = p_lng,
    music_url   = p_music_url
  where id = p_event_id and admin_token = p_token;

  return found;
end;
$$;

grant execute on function public.update_event(uuid, uuid, text, text, timestamptz, text, text, double precision, double precision, text)
  to anon, authenticated;
