-- Top scorers for a sport, added up in the database. Counting in the app stopped at the API's 1000-row limit.
create or replace function public.top_performers(p_sport uuid, p_type text, p_limit int default 8)
returns table (player_id uuid, full_name text, college_short_name text, college_color text, value numeric)
language sql stable set search_path = public as $$
  select p.id, p.full_name, c.short_name, c.color,
         sum(case when p_type = 'goal' then 1 else coalesce((e.payload->>'value')::numeric, 1) end) as value
    from match_events e
    join matches m on m.id = e.match_id
    join categories k on k.id = m.category_id
    join players p on p.id = e.player_id
    join colleges c on c.id = p.college_id
   where k.sport_id = p_sport and e.type = p_type and not e.undone
     and coalesce(e.payload->>'kind', '') <> 'own_goal'
   group by p.id, p.full_name, c.short_name, c.color
   order by value desc, p.full_name
   limit least(greatest(p_limit, 1), 50);
$$;
grant execute on function public.top_performers(uuid, text, int) to anon, authenticated;
