-- Pega esto en Supabase > SQL Editor > New query > Run
-- Permite al organizador (con su llave) editar el evento.

create or replace function public.update_event(
  p_event_id    uuid,
  p_token       uuid,
  p_title       text,
  p_description text,
  p_event_date  timestamptz,
  p_location    text,
  p_image_url   text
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
    image_url   = p_image_url
  where id = p_event_id and admin_token = p_token;

  return found;
end;
$$;

grant execute on function public.update_event(uuid, uuid, text, text, timestamptz, text, text)
  to anon, authenticated;
