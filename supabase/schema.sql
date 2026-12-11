-- Pega todo esto en Supabase > SQL Editor > New query > Run

-- 1) Tablas
create table if not exists public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  event_date  timestamptz,
  location    text,
  image_url   text,
  lat         double precision,
  lng         double precision,
  music_url   text,
  accent_color text check (accent_color is null or accent_color ~ '^#[0-9a-fA-F]{6}$'),
  admin_token uuid not null default gen_random_uuid(),
  created_at  timestamptz not null default now()
);

create table if not exists public.rsvps (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references public.events(id) on delete cascade,
  name       text not null constraint rsvps_name_valido
               check (char_length(name) between 2 and 20 and name ~ '^[A-Za-zÀ-ÖØ-öø-ÿ ]+$'),
  created_at timestamptz not null default now()
);

grant usage on schema public to anon, authenticated;
grant insert on public.events, public.rsvps to anon, authenticated;

alter table public.events enable row level security;
alter table public.rsvps  enable row level security;

-- 2) Permisos de eventos: cualquiera puede crear y ver un evento,
--    pero NADIE puede leer el admin_token (es la "llave" del organizador).
drop policy if exists "crear eventos" on public.events;
create policy "crear eventos" on public.events for insert to anon, authenticated with check (true);

drop policy if exists "ver eventos" on public.events;
create policy "ver eventos" on public.events for select to anon, authenticated using (true);

revoke select on public.events from anon, authenticated;
grant select (id, title, description, event_date, location, image_url, lat, lng, music_url, accent_color, created_at)
  on public.events to anon, authenticated;

-- 3) Permisos de confirmaciones: cualquiera puede confirmar,
--    pero la lista solo la ve quien tenga el admin_token (via funciones de abajo).
drop policy if exists "confirmar asistencia" on public.rsvps;
create policy "confirmar asistencia" on public.rsvps for insert to anon, authenticated with check (true);

-- 4) Funciones para el organizador
create or replace function public.get_rsvps(p_event_id uuid, p_token uuid)
returns setof public.rsvps
language sql security definer set search_path = public as $$
  select r.* from rsvps r
  join events e on e.id = r.event_id
  where e.id = p_event_id and e.admin_token = p_token
  order by r.created_at;
$$;

create or replace function public.delete_rsvp(p_rsvp_id uuid, p_token uuid)
returns void
language sql security definer set search_path = public as $$
  delete from rsvps r using events e
  where r.id = p_rsvp_id and e.id = r.event_id and e.admin_token = p_token;
$$;

create or replace function public.delete_event(p_event_id uuid, p_token uuid)
returns void
language sql security definer set search_path = public as $$
  delete from events where id = p_event_id and admin_token = p_token;
$$;

grant execute on function public.get_rsvps(uuid, uuid)    to anon, authenticated;
grant execute on function public.delete_rsvp(uuid, uuid)  to anon, authenticated;
grant execute on function public.delete_event(uuid, uuid) to anon, authenticated;

-- 5) Imágenes de invitación (bucket público)
insert into storage.buckets (id, name, public)
values ('invitaciones', 'invitaciones', true)
on conflict (id) do nothing;

drop policy if exists "subir invitaciones" on storage.objects;
create policy "subir invitaciones" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'invitaciones');

-- 6) Editar evento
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

-- 7) Clave de acceso para crear eventos (cambia MI-CLAVE-SECRETA al final)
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

-- Lista de eventos para quien tiene la clave
create or replace function public.list_events(p_key text)
returns table (
  id          uuid,
  title       text,
  event_date  timestamptz,
  admin_token uuid,
  rsvp_count  bigint,
  created_at  timestamptz
)
language plpgsql stable security definer set search_path = public as $$
begin
  if not access_key_ok(p_key) then
    raise exception 'Clave de acceso incorrecta';
  end if;

  return query
    select e.id, e.title, e.event_date, e.admin_token,
           (select count(*) from rsvps r where r.event_id = e.id) as rsvp_count,
           e.created_at
    from events e
    order by e.created_at desc;
end;
$$;

grant execute on function public.list_events(text) to anon, authenticated;

-- 4) TU CLAVE: cámbiala aquí  👇
insert into public.app_settings (id, access_key_hash)
values (1, encode(sha256(convert_to('MI-CLAVE-SECRETA', 'UTF8')), 'hex'))
on conflict (id) do update set access_key_hash = excluded.access_key_hash;
