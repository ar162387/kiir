begin;
create function public.cms_event_years()
returns table(year int) language sql stable security invoker set search_path='' as $$
  select distinct years.y as year from public.content_catalog c
  cross join lateral pg_catalog.generate_series(extract(year from c.event_local_start)::int,
    extract(year from c.event_local_end)::int) years(y)
  where c.is_event and years.y between 1 and 9999 order by year desc
$$;
revoke all on function public.cms_event_years() from public;
grant execute on function public.cms_event_years() to anon,authenticated,service_role;
notify pgrst,'reload schema';
commit;
