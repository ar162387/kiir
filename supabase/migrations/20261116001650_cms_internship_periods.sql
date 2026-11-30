begin;
create or replace function cms_private.save_media_entry(target uuid,entry_kind text,payload jsonb,expected_version int,operation text)
returns uuid language plpgsql security definer set search_path='' as $$
declare
 previous public.media_entries; asset public.media_assets; items jsonb:='[]';
 ids uuid[]; aid uuid; old_assets uuid[]; url text; photo_count int:=0;
 title text:=trim(coalesce(payload->>'title','')); description text:=trim(coalesce(payload->>'description',''));
 entry_slug text:=payload->>'slug';
 video_entry boolean:=entry_kind in('documentary','media-engagement');
 cover_id uuid; participants jsonb:='[]'; person jsonb; person_photo jsonb;
 youtube jsonb; details jsonb:='{}'; resolved jsonb:='{}'; all_ids uuid[];
 season text; start_year int; end_year int; start_month int; end_month int; photo_id uuid; item jsonb; stamp timestamptz;
begin
 if not cms_private.has_permission('content.edit') then raise exception 'Staff permission required.' using errcode='42501';end if;
 if operation not in('draft','publish','unpublish','delete') or entry_kind not in('album','photo','documentary','media-engagement','internship') then
  raise exception 'Choose a valid operation and media type.' using errcode='23514';
 end if;
 if operation='delete' and not cms_private.has_permission('content.delete') then raise exception 'Admin permission required.' using errcode='42501';end if;
 if operation in('publish','unpublish') and not cms_private.has_permission('content.publish') then raise exception 'Publishing permission required.' using errcode='42501';end if;
 perform pg_catalog.pg_advisory_xact_lock(724991247);
 if target is not null then
  select * into previous from public.media_entries where id=target for update;
  if not found or previous.version is distinct from expected_version or previous.kind<>entry_kind then raise exception 'This entry changed. Reload before saving.' using errcode='PT409';end if;
  entry_slug:=previous.slug;
 elsif operation in('unpublish','delete') then
  raise exception 'Choose an existing entry.' using errcode='23514';
 end if;
 select array_agg(distinct asset_id order by asset_id) into old_assets from public.media_references where media_entry_id=target;
 if operation='delete' then
  delete from public.media_entries where id=target;
 elsif operation='unpublish' then
  delete from public.media_entries_live where id=target;
  delete from public.media_references where media_entry_id=target and slot='published';
  update public.media_entries set version=version+1,updated_at=now() where id=target;
 else
  if length(title)>240 or (entry_kind<>'photo' and length(title)=0) or length(description)>12000
   or (entry_kind='album' and cardinality(regexp_split_to_array(description,'[[:space:]]+'))>100)
   or coalesce(entry_slug,'') !~ '^[a-z0-9]+(-[a-z0-9]+)*$' or length(entry_slug)>100
   or jsonb_typeof(payload->'asset_ids') is distinct from 'array' or octet_length(payload::text)>200000 then
   raise exception 'Check the title, description, and selected files.' using errcode='23514';
  end if;
  select coalesce(array_agg(value::uuid order by ord),'{}') into ids
   from jsonb_array_elements_text(payload->'asset_ids') with ordinality as selected(value,ord);
  if (select count(distinct v) from unnest(ids) v)<>cardinality(ids) or (entry_kind not in('album','internship') and cardinality(ids)>1) then
   raise exception 'Choose distinct media files.' using errcode='23514';
  end if;
  if video_entry then
   cover_id:=nullif(payload->>'cover_id','')::uuid;
   youtube:=nullif(payload->'youtube','null'::jsonb);
   if youtube is not null and (jsonb_typeof(youtube)<>'object' or coalesce(youtube->>'id','') !~ '^[a-zA-Z0-9_-]{11}$'
     or coalesce(youtube->>'ratio','') not in('portrait','landscape') or cardinality(ids)>0) then
    raise exception 'Choose one valid video source.' using errcode='23514';
   end if;
   if cover_id=any(ids) then raise exception 'Choose an image for the video cover.' using errcode='23514';end if;
  elsif entry_kind='internship' then
   season:=payload->>'season';
   if coalesce(season,'') not in('winter','summer')
     or coalesce(payload->>'start_year','') !~ '^([1-9][0-9]{3})?$'
     or coalesce(payload->>'end_year','') !~ '^([1-9][0-9]{3})?$'
     or coalesce(payload->>'start_month','') !~ '^([1-9]|1[0-2])?$'
     or coalesce(payload->>'end_month','') !~ '^([1-9]|1[0-2])?$' then
    raise exception 'Choose a season and valid start and end months or years.' using errcode='23514';
   end if;
   start_year:=nullif(payload->>'start_year','')::int;
   end_year:=nullif(payload->>'end_year','')::int;
   start_month:=nullif(payload->>'start_month','')::int;
   end_month:=nullif(payload->>'end_month','')::int;
   if end_year<start_year or (end_year=start_year and end_month<start_month) then
    raise exception 'The end date must be on or after the start date.' using errcode='23514';
   end if;
   participants:=coalesce(payload->'participants','[]'::jsonb);
   if jsonb_typeof(participants) is distinct from 'array' then
    raise exception 'Choose a valid participant list.' using errcode='23514';
   end if;
   for person in select value from jsonb_array_elements(participants) loop
    if length(trim(coalesce(person->>'name',''))) not between 1 and 160 then
     raise exception 'Enter a name for each participant.' using errcode='23514';
    end if;
   end loop;
   details:=jsonb_build_object('season',season,'start_year',start_year,'end_year',end_year,
     'start_month',start_month,'end_month',end_month);
  end if;
  select coalesce(array_agg(distinct id order by id),'{}') into all_ids
   from (select unnest(ids) as id union all select cover_id
     union all select nullif(value->>'photo_id','')::uuid from jsonb_array_elements(participants)) selected where id is not null;
  if target is null then
   insert into public.media_entries(kind,slug,draft) values(entry_kind,entry_slug,'{}') returning id into target;
  end if;
  delete from public.media_references where media_entry_id=target and slot='draft';
  perform 1 from public.media_assets where id=any(all_ids) order by id for update;
  foreach aid in array all_ids loop
   select * into asset from public.media_assets where id=aid;
   if not found or asset.status<>'ready' or asset.resource_type not in('image','video')
     or (entry_kind in('photo','internship') and asset.resource_type<>'image')
     or (video_entry and ((aid=any(ids) and asset.resource_type<>'video') or (aid=cover_id and asset.resource_type<>'image'))) then
    raise exception 'Choose ready media of the appropriate type.' using errcode='23514';
   end if;
   if asset.resource_type='video' then
    if exists(select 1 from public.media_references where asset_id=aid and media_entry_id is distinct from target) then
     raise exception 'Upload a separate video for this entry.' using errcode='23514';
    end if;
    url:='https://res.cloudinary.com/'||asset.cloud_name||'/video/upload/v'||asset.version||'/'||asset.public_id||'.mp4';
   else
    if aid=any(ids) then photo_count:=photo_count+1;end if;
    url:='https://res.cloudinary.com/'||asset.cloud_name||'/image/upload/f_auto,q_auto,w_1600,c_limit/v'||asset.version||'/'||asset.public_id;
   end if;
   item:=jsonb_build_object('id',aid,'type',asset.resource_type,'url',url,
    'alt',asset.alt_text,'width',asset.width,'height',asset.height,'name',asset.original_filename);
   resolved:=resolved||jsonb_build_object(aid::text,item);
   insert into public.media_references(asset_id,media_entry_id,slot) values(aid,target,'draft');
   update public.media_jobs set status='cancelled',last_error=null where asset_id=aid and status in('queued','failed');
  end loop;
  select coalesce(jsonb_agg(resolved->(id::text) order by ord),'[]') into items from unnest(ids) with ordinality selected(id,ord);
  if video_entry then
   details:=jsonb_build_object('cover',resolved->(cover_id::text),'youtube',youtube);
  elsif entry_kind='internship' then
   select coalesce(jsonb_agg(jsonb_build_object('name',trim(value->>'name'),'photo',resolved->(value->>'photo_id')) order by ord),'[]')
    into participants from jsonb_array_elements(participants) with ordinality as people(value,ord);
   details:=details||jsonb_build_object('participants',participants);
  end if;
  update public.media_entries set draft=jsonb_build_object('title',title,'description',description,'items',items,'details',details),updated_at=now(),
   version=case when previous.id is null then 1 else version+1 end where id=target;
  if operation='publish' then
   if (entry_kind='album' and photo_count<2) or (entry_kind='photo' and photo_count<>1)
    or (video_entry and (description='' or (youtube is null and cardinality(ids)<>1))) then
    raise exception 'Complete the required description and media before publishing.' using errcode='23514';
   end if;
   select published_at into stamp from public.media_entries_live where id=target;
   insert into public.media_entries_live(id,kind,slug,title,description,items,published_at,details)
   values(target,entry_kind,entry_slug,title,description,items,coalesce(stamp,now()),details)
   on conflict(id) do update set title=excluded.title,description=excluded.description,items=excluded.items,details=excluded.details;
   delete from public.media_references where media_entry_id=target and slot='published';
   insert into public.media_references(asset_id,media_entry_id,slot)
    select asset_id,target,'published' from public.media_references where media_entry_id=target and slot='draft';
  end if;
 end if;
 foreach aid in array coalesce(old_assets,'{}'::uuid[]) loop perform cms_private.queue_unused_asset(aid);end loop;
 insert into public.cms_audit_logs(actor_id,action,entity_id,summary)
 values(auth.uid(),entry_kind||'.'||operation,target,jsonb_build_object('name',coalesce(nullif(title,''),previous.draft->>'title')));
 return target;
end;
$$;
revoke all on function cms_private.save_media_entry(uuid,text,jsonb,int,text) from public,anon;
grant execute on function cms_private.save_media_entry(uuid,text,jsonb,int,text) to authenticated;
notify pgrst,'reload schema';
commit;
