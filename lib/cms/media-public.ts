import 'server-only';

import {getSupabase} from '@/lib/supabase/server';
import {isVideoKind} from './media-workspace';
import type {PublishedMedia,Season,VideoKind,WorkspaceAsset} from './media-workspace';

export async function getPublishedMedia(kind:'album'|VideoKind|'internship',page=1,season?:Season){
 const client=getSupabase();
 if(!client)return {items:[],more:false};
 let query=client.from('media_entries_live').select('*').eq('kind',kind);
 if(season)query=query.eq('details->>season',season).order('details->>start_year',{ascending:false,nullsFirst:false}).order('details->start_month',{ascending:false,nullsFirst:false});
 const {data,error}=await query.order('published_at',{ascending:false}).order('id').range((page-1)*12,page*12);
 if(error?.code==='PGRST103')return {items:[],more:false};
 if(error)throw Error('Published media is temporarily unavailable.');
 return {items:data.slice(0,12) as PublishedMedia[],more:data.length>12};
}

export function getMediaArchiveItems(items:PublishedMedia[]){
 return items.map(item=>{
  if(item.kind==='internship')return {...item,description:'',items:item.items.slice(0,4),details:{season:item.details?.season,start_year:item.details?.start_year,start_month:item.details?.start_month,end_year:item.details?.end_year,end_month:item.details?.end_month}};
  if(item.kind==='album')return {...item,items:item.items.filter(asset=>asset.type==='image').slice(0,1)};
  return isVideoKind(item.kind)?{...item,items:item.items.filter(asset=>asset.type==='video').slice(0,1)}:item;
 });
}

export async function getMediaBySlug(kind:'album'|VideoKind|'internship',slug:string){
 const client=getSupabase();
 if(!client)return null;
 const {data,error}=await client.from('media_entries_live').select('*').eq('kind',kind).eq('slug',slug).maybeSingle();
 if(error)throw Error('Published media is temporarily unavailable.');
 return data as PublishedMedia|null;
}

export type GalleryBatch={photos:WorkspaceAsset[];cursor:string|null};
export async function getGalleryPhotos(pivot:string,cursor?:string):Promise<GalleryBatch>{
 const client=getSupabase();
 if(!client)return {photos:[],cursor:null};
 const [after,wrapped]=cursor?.split(':')??[];
 async function read(wrap:boolean,lower:string|undefined,size:number){
  let query=client!.from('gallery_photos').select('id,item').order('id').limit(size);
  if(wrap)query=query.lt('id',pivot);
  else query=query.gte('id',pivot);
  if(lower)query=query.gt('id',lower);
  const {data,error}=await query;
  if(error)throw Error('Gallery photos could not be loaded.');
  return data as {id:string;item:WorkspaceAsset}[];
 }
 let rows=await read(wrapped==='1',after,25);
 let wrap=wrapped==='1';
 const leading=rows.length;
 if(!wrap&&rows.length<25){
  rows=[...rows,...await read(true,undefined,25-rows.length)];
  wrap=leading<24;
 }
 const batch=rows.slice(0,24);
 return {photos:batch.map(row=>row.item),cursor:rows.length>24?`${batch[23].id}:${wrap?'1':'0'}`:null};
}
