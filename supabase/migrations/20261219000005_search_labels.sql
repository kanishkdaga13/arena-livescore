-- Search result labels: comma-separated instead of middle dots, and a 12-hour IST time.

create or replace function public.search_all(q text)
returns table (kind text, id uuid, title text, subtitle text, href text)
language sql stable set search_path = public as $$
  with term as (select '%' || replace(replace(trim(q), '%', ''), '_', '') || '%' as t)
  (select 'college', c.id, c.name, c.short_name || coalesce(', ' || c.city, ''), '/colleges/' || c.id
     from colleges c, term where c.name ilike term.t or c.short_name ilike term.t limit 8)
  union all
  (select 'team', t.id, t.name, s.name || ', ' || cat.name, '/teams/' || t.id
     from teams t join categories cat on cat.id = t.category_id join sports s on s.id = cat.sport_id, term
    where t.name ilike term.t limit 12)
  union all
  (select 'player', p.id, p.full_name, c.short_name, '/players/' || p.id
     from players p join colleges c on c.id = p.college_id, term
    where p.full_name ilike term.t limit 12)
  union all
  (select 'match', m.id,
          coalesce(h.name, 'TBD') || ' vs ' || coalesce(a.name, 'TBD'),
          s.name || ', ' || cat.name || ', ' || to_char(m.scheduled_at at time zone 'Asia/Kolkata', 'Dy DD Mon, FMHH12:MI am'),
          '/matches/' || m.id
     from matches m
     join categories cat on cat.id = m.category_id
     join sports s on s.id = cat.sport_id
     left join teams h on h.id = m.home_team_id
     left join teams a on a.id = m.away_team_id, term
    where h.name ilike term.t or a.name ilike term.t or m.title ilike term.t
    order by m.scheduled_at limit 12)
  union all
  (select 'sport', s.id, s.name, 'Sport', '/sports/' || s.slug
     from sports s, term where s.name ilike term.t limit 5);
$$;
