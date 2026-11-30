begin;
alter table public.media_assets
 drop constraint if exists media_assets_bytes_check,
 drop constraint if exists media_assets_check,
 alter column cloud_name drop not null,
 add column provider text not null default 'cloudinary',
 add column storage_path text,
 add constraint media_assets_positive_bytes check(bytes>0),
 add constraint media_assets_provider_identity check(
  (provider='cloudinary' and cloud_name is not null and storage_path is null) or
  (provider='supabase' and resource_type='raw' and cloud_name is null
    and storage_path is not null and storage_path=id::text||'.pdf'
    and public_id='kiir-cms/documents/'||storage_path)
 );
insert into storage.buckets(id,name,public,allowed_mime_types)
 values('kiir-documents','kiir-documents',false,array['application/pdf'])
 on conflict(id) do update set public=false,allowed_mime_types=excluded.allowed_mime_types;
create policy "kiir documents require signed access" on storage.objects as restrictive
 for all to anon,authenticated using (bucket_id<>'kiir-documents') with check (bucket_id<>'kiir-documents');

create or replace function cms_private.process_media_cleanup()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  job record; response record; asset public.media_assets; config jsonb; storage_config jsonb; result jsonb; stamp bigint;
  request bigint; signature text; done_count int:=0; queued_count int:=0;
begin
  if not pg_catalog.pg_try_advisory_xact_lock(724991245) then return '{"busy":true}'::jsonb;end if;
  -- Abandoned uploads/drafts must not accumulate indefinitely.
  insert into public.media_jobs(asset_id)
    select a.id from public.media_assets a where a.status in('pending','ready')
      and a.created_at<now()-interval '24 hours'
      and not exists(select 1 from public.media_references r where r.asset_id=a.id)
      and not exists(select 1 from public.media_jobs j where j.asset_id=a.id)
    order by a.created_at limit 100 on conflict do nothing;

  for job in select j.* from public.media_jobs j where j.status='processing' order by j.id limit 20 for update skip locked loop
    select * into response from net._http_response where id=job.request_id;
    if not found and job.started_at>now()-interval '2 minutes' then continue;end if;
    result:=null;
    if response.content is not null then
      begin result:=response.content::jsonb;exception when others then result:=null;end;
    end if;
    select * into asset from public.media_assets where id=job.asset_id;
    if (asset.provider='cloudinary' and response.status_code between 200 and 299 and result->>'result' in('ok','not found'))
       or (asset.provider='supabase' and (response.status_code between 200 and 299
          or (response.status_code in(400,404) and (result->>'message'='Object not found' or result->>'code'='NoSuchKey')))) then
      update public.media_assets set status='deleted' where id=job.asset_id;
      update public.media_jobs set status='complete',completed_at=now(),last_error=null where id=job.id;
      done_count:=done_count+1;
    else
      update public.media_jobs set status=case when attempts>=8 then 'failed' else 'queued' end,
        not_before=now()+make_interval(secs=>least(3600,30*power(2,least(attempts,7))::int)),
        last_error=case when response.status_code is null then 'Storage provider did not respond; retry scheduled.'
          else 'Storage provider deletion returned HTTP '||response.status_code end,
        request_id=null,started_at=null where id=job.id;
    end if;
  end loop;

  select decrypted_secret::jsonb into config from vault.decrypted_secrets where name='kiir_cloudinary_cleanup';
  select decrypted_secret::jsonb into storage_config from vault.decrypted_secrets where name='kiir_document_cleanup';
  if config is null and storage_config is null then return jsonb_build_object('completed',done_count,'configured',false);end if;
  for job in select j.* from public.media_jobs j where j.status='queued' and j.not_before<=now()
    order by j.not_before,j.id limit 5 for update skip locked loop
    -- The same row lock is held by program attachments. Deleting assets cannot be reattached.
    select * into asset from public.media_assets where id=job.asset_id for update;
    if exists(select 1 from public.media_references where asset_id=job.asset_id) then
      update public.media_jobs set status='cancelled',last_error=null where id=job.id;
      continue;
    end if;
    if asset.provider='supabase' then
      if storage_config is null then
        update public.media_jobs set not_before=now()+interval '10 minutes',
          last_error='Supabase document cleanup credentials are missing.' where id=job.id;
        continue;
      end if;
      select net.http_delete(
        url:=(storage_config->>'url')||'/storage/v1/object/kiir-documents/'||asset.storage_path,
        headers:=jsonb_build_object('apikey',storage_config->>'key','Authorization','Bearer '||(storage_config->>'key')),
        timeout_milliseconds:=10000
      ) into request;
      update public.media_assets set status='deleting' where id=job.asset_id;
      update public.media_jobs set status='processing',attempts=attempts+1,request_id=request,started_at=now() where id=job.id;
      queued_count:=queued_count+1;
      continue;
    end if;
    if config is null then
      update public.media_jobs set not_before=now()+interval '10 minutes',
        last_error='Cloudinary cleanup credentials are missing.' where id=job.id;
      continue;
    end if;
    if not exists(select 1 from public.media_assets where id=job.asset_id
      and public_id like (config->>'prefix')||'%' and cloud_name=config->>'cloud_name'
      and resource_type in('image','raw','video') and delivery_type='upload') then
      update public.media_jobs set status='failed',last_error='Asset is outside the managed account/prefix.' where id=job.id;
      continue;
    end if;
    stamp:=floor(extract(epoch from clock_timestamp()))::bigint;
    select encode(extensions.digest('invalidate=true&public_id='||a.public_id||'&timestamp='||stamp||(config->>'api_secret'),'sha1'),'hex')
      into signature from public.media_assets a where a.id=job.asset_id;
    select net.http_post(
      url:='https://api.cloudinary.com/v1_1/'||(config->>'cloud_name')||'/'||a.resource_type||'/destroy',
      headers:='{"Content-Type":"application/json"}'::jsonb,
      body:=jsonb_build_object('public_id',a.public_id,'invalidate',true,'timestamp',stamp,
        'api_key',config->>'api_key','signature',signature),timeout_milliseconds:=10000)
      into request from public.media_assets a where a.id=job.asset_id;
    update public.media_assets set status='deleting' where id=job.asset_id;
    update public.media_jobs set status='processing',attempts=attempts+1,request_id=request,started_at=now(),last_error=null where id=job.id;
    queued_count:=queued_count+1;
  end loop;
  return jsonb_build_object('completed',done_count,'dispatched',queued_count,'configured',true);
end;
$$;
revoke all on function cms_private.process_media_cleanup() from public,anon,authenticated;
grant execute on function cms_private.process_media_cleanup() to service_role;


notify pgrst,'reload schema';
commit;
