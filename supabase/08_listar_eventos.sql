-- Pega esto en Supabase > SQL Editor > New query > Run
-- Permite ver "Mis eventos" en cualquier dispositivo, solo con la clave de acceso.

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
