-- List publications without a publication date after all dated content, and
-- expose the chosen date so cards can omit a date nobody has confirmed.
begin;
create or replace view public.content_catalog with(security_invoker=true) as
select l.id,l.slug,l.title,l.title_ur,l.short_description,l.short_description_ur,
 l.is_activity,l.is_event,l.publication_kind,l.event_start,l.event_end,l.event_status,
 l.published_at,l.is_featured,l.feature_order,
 (l.snapshot->>'ur_ready')::boolean ur_ready,l.snapshot->>'event_zone' event_zone,
 coalesce(l.snapshot->>'resolved_cover_id',l.snapshot->>'cover_id') cover_id,
 coalesce((select jsonb_object_agg(key,value) from jsonb_each(l.snapshot->'asset_urls')
   where key in(coalesce(l.snapshot->>'resolved_cover_id',l.snapshot->>'cover_id'),l.snapshot->>'story_image_id',l.snapshot->>'story_image_ur_id',l.snapshot->>'pdf_cover_ur_id')),'{}') asset_urls,
 array(select p.slug from public.content_programs cp join public.programs p on p.id=cp.program_id
   where cp.content_id=l.id and cp.slot='published' and p.is_active order by p.sort_order,p.id) categories,case when l.is_featured then l.feature_order else 0 end feature_rank,
 l.snapshot->>'presentation' presentation, l.snapshot->>'authors' authors,
 l.snapshot->>'cover_alt' cover_alt, (l.snapshot->>'cover_width')::int cover_width, (l.snapshot->>'cover_height')::int cover_height,
 case when l.publication_kind='reports' or (l.publication_kind='research-papers' and l.snapshot->>'presentation'='pdf') then l.snapshot->>'document_id' end document_id,
 case when l.publication_kind='reports' or (l.publication_kind='research-papers' and l.snapshot->>'presentation'='pdf') then l.snapshot->>'document_ur_id' end document_ur_id,
 case when l.publication_kind='short-stories' then l.snapshot->>'document_id' end story_pdf_id,
 case when l.publication_kind='short-stories' then l.snapshot->>'document_ur_id' end story_pdf_ur_id,
 l.snapshot->>'story_image_id' story_image_id, l.snapshot->>'story_image_ur_id' story_image_ur_id,
 l.snapshot->>'pdf_cover_ur_id' pdf_cover_ur_id, l.snapshot->>'cover_id' custom_cover_id,
 case when coalesce(l.snapshot->>'body_text','')<>'' then 'present' else '' end body_text,
 case when coalesce(l.snapshot->>'body_text_ur','')<>'' then 'present' else '' end body_text_ur,
 coalesce((l.snapshot->>'event_start_date_only')::boolean,false) event_start_date_only,
 coalesce((l.snapshot->>'event_end_date_only')::boolean,false) event_end_date_only,
 dates.start_date event_local_start, dates.end_date event_local_end,
 case when dates.start_date is not null then array(
   select extract(month from dates.start_date + make_interval(months=>offset_month))::int
   from generate_series(0, least(11,(extract(year from dates.end_date)::int-extract(year from dates.start_date)::int)*12+
     extract(month from dates.end_date)::int-extract(month from dates.start_date)::int)) offset_month
 ) end event_months,
 -- Appended columns (a replaced view may only add columns at the end).
 nullif(l.snapshot->>'publication_date','') publication_date,
 -- Publications nobody has dated yet are listed after every dated item.
 (l.publication_kind is not null and nullif(l.snapshot->>'publication_date','') is null) undated
from public.content_live l
cross join lateral (select coalesce((select name from pg_catalog.pg_timezone_names where name=l.snapshot->>'event_zone'),'Asia/Karachi') zone) tz
cross join lateral (select (l.event_start at time zone tz.zone)::date start_date,
  (coalesce(l.event_end,l.event_start) at time zone tz.zone)::date end_date) dates;
revoke all on public.content_catalog from public,anon,authenticated;
grant select on public.content_catalog to anon,authenticated,service_role;

notify pgrst,'reload schema';
commit;
