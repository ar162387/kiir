'use server';

import {randomUUID} from 'node:crypto';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {requireStaff} from './session';
import {createStaffClient} from '@/lib/supabase/auth';
import {validUUID} from './content-types';
import {internshipPeriodError,internshipPeriodLabel} from './internship-period';
import {slugifyProgram} from './program-types';
import {isVideoKind,mediaPath,parseYouTubeLink,wordCount,type MediaKind} from './media-workspace';

export async function saveMediaEntry(_: {error?:string},form:FormData):Promise<{error?:string}>{
 await requireStaff('content.edit');
 const operation=String(form.get('operation'));
 const kind=String(form.get('kind')) as MediaKind;
 if(!Object.keys(mediaPath).includes(kind))return {error:'Choose a media type.'};
 if(operation==='delete'){await requireStaff('content.delete');if(form.get('confirm')!=='on')return {error:'Confirm permanent deletion first.'};}
 if(operation==='publish'||operation==='unpublish')await requireStaff('content.publish');
 const save=operation==='draft'||operation==='publish';
 const season=String(form.get('season')??'');
 const number=(key:string)=>{
  const value=String(form.get(key)??'').trim();
  return value?Number(value):null;
 };
 const period={
  start_month:number('start_month'),start_year:number('start_year'),
  end_month:number('end_month'),end_year:number('end_year'),
 };
 let title=String(form.get('title')??'').trim();
 if(kind==='internship'&&save){
  if(season!=='winter'&&season!=='summer')return {error:'Choose an internship season.'};
  const error=internshipPeriodError(period);
  if(error)return {error};
  const {dates}=internshipPeriodLabel(period);
  title=[season==='winter'?'Winter':'Summer',dates].filter(Boolean).join(' ');
 }
 const cover_id=String(form.get('cover_id')??'')||null;
 if(cover_id&&!validUUID(cover_id))return {error:'Choose a valid cover image.'};
 const youtubeMode=isVideoKind(kind)&&form.get('source')==='youtube';
 const url=String(form.get('youtube_url')??'').trim();
 const youtube=youtubeMode&&url?parseYouTubeLink(url):null;
 if(save&&youtubeMode&&url&&!youtube)return {error:'Enter a valid YouTube video or Shorts link.'};
 if(youtube&&['portrait','landscape'].includes(String(form.get('ratio'))))youtube.ratio=form.get('ratio') as typeof youtube.ratio;
 let participants:{name:string;photo_id:string|null}[]=[];
 if(kind==='internship'&&save){
  try{
   participants=JSON.parse(String(form.get('participants')??'[]'));
   if(!Array.isArray(participants)||participants.some(person=>typeof person.name!=='string'||!person.name.trim()||person.name.length>160||person.photo_id&&!validUUID(person.photo_id)))throw Error();
   participants=participants.map(person=>({name:person.name.trim(),photo_id:person.photo_id||null}));
  }catch{return {error:'Enter a name and choose a valid photo for each participant.'};}
 }
 const description=String(form.get('description')??'').trim();
 const images=form.getAll('image').map(String);
 const videos=form.getAll('video').map(String);
 const asset_ids=form.getAll('asset').map(String);
 if(!asset_ids.every(validUUID))return {error:'Choose valid uploaded media.'};
 if(operation==='draft'||operation==='publish'){
  if(kind!=='photo'&&!title)return {error:'Enter a title.'};
  if(kind==='album'&&wordCount(description)>100)return {error:'Use 100 words or fewer for the album description.'};
  if(operation==='publish'){
   if(kind==='album'&&images.length<2)return {error:'Add at least two photos to publish this album.'};
   if(kind==='photo'&&images.length!==1)return {error:'Choose a photo before publishing.'};
   if(isVideoKind(kind)&&(!description||(youtubeMode?!youtube:videos.length!==1)))return {error:'Add a description and a video before publishing.'};
  }
 }
 const prefix=slugifyProgram(title).slice(0,85).replace(/-+$/,'')||kind;
 const client=await createStaffClient();
 const {data,error}=await client.rpc('cms_save_media_entry',{
  target:String(form.get('id')??'')||null,entry_kind:kind,
  payload:{title,description,asset_ids,cover_id,youtube,season,...period,participants,slug:`${prefix}-${randomUUID().slice(0,8)}`},
  expected_version:Number(form.get('version'))||null,operation
 });
 if(error)return {error:error.code==='PT409'?'This entry changed in another session. Reload before saving.':error.code==='23514'?error.message:'Your changes could not be saved. Try again.'};
 revalidatePath('/','layout');
 const path='/admin'+(kind==='internship'?'/internships':mediaPath[kind]);
 redirect(operation==='delete'?`${path}?notice=deleted`:`${path}/${data}?notice=${operation}`);
}
