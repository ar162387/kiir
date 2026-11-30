import {getItemsByProgram,getItemsByType} from '@/lib/queries';
import {getPublishedMedia,getMediaArchiveItems} from '@/lib/cms/media-public';
import {eventPeriod} from '@/lib/cms/event-time';
import {archivePage} from '@/lib/seo-content';

export async function GET(request:Request) {
 const params=new URL(request.url).searchParams;
 const section=params.get('section');
 const page=archivePage(params.get('page')??undefined);
 const read=(key:string)=>params.get(key)?.slice(0,100)||undefined;

 try {
  if(section==='gallery'||section==='documentaries'||section==='media-engagement'||section==='internships'){
   const season=read('season');
   if(section==='internships'&&season!=='winter'&&season!=='summer')return new Response(null,{status:400});
   const kind=section==='gallery'?'album':section==='documentaries'?'documentary':section==='internships'?'internship':'media-engagement';
   const result=await getPublishedMedia(kind,page,kind==='internship'&&(season==='summer'||season==='winter')?season:undefined);
   return Response.json({items:getMediaArchiveItems(result.items),more:result.more});
  }

  const type=read('type');
  const slug=read('slug');
  const result=section==='program'&&slug&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
   ?await getItemsByProgram(slug,{type:type==='event'||type==='news_publication'?type:'all',page,pageSize:9})
   :section==='events'
   ?await getItemsByType('event',{category:read('category'),eventPeriod:eventPeriod(read('month'),read('year')),page,pageSize:9})
   :section==='publications'
   ?await getItemsByType(['news_publication','publication'],{kind:read('kind'),date:read('date'),page,pageSize:9})
   :null;
  if(!result)return new Response(null,{status:400});
  return Response.json({items:result.items,more:page<result.pageCount});
 } catch {
  return new Response(null,{status:503});
 }
}
