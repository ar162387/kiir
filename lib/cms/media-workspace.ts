import type {InternshipPeriod} from './internship-period.ts';

export type VideoKind='documentary'|'media-engagement';
export type MediaKind='album'|'photo'|VideoKind|'internship';
export type Season='winter'|'summer';
export type WorkspaceAsset={id:string;type:'image'|'video';url:string;alt:string;width:number;height:number;name:string};
export type YouTubeSource={id:string;ratio:'landscape'|'portrait'};
export type Participant={name:string;photo?:WorkspaceAsset|null};
export type MediaDetails=InternshipPeriod & {
  cover?:WorkspaceAsset|null;
  youtube?:YouTubeSource|null;
  season?:Season;
  participants?:Participant[];
};
export type MediaDraft={title:string;description:string;items:WorkspaceAsset[];details?:MediaDetails};
export type MediaRecord={id:string;kind:MediaKind;slug:string;draft:MediaDraft;version:number;updated_at:string};
export type PublishedMedia=MediaDraft&{id:string;kind:MediaKind;slug:string;published_at:string};

export const mediaPath={album:'/gallery',photo:'/gallery',documentary:'/documentaries','media-engagement':'/media-engagement',internship:'/internship-program'};
export const isVideoKind=(kind:MediaKind):kind is VideoKind=>kind==='documentary'||kind==='media-engagement';
export function wordCount(text:string){return text.trim().split(/\s+/u).filter(Boolean).length;}

export function parseYouTubeLink(value:string):YouTubeSource|null {
  try {
    const url=new URL(value.trim());
    if(url.protocol!=='https:'||url.username||url.password||url.port)return null;
    const [,route,id,extra]=url.pathname.split('/');
    let candidate:string|null=null;
    if(url.hostname==='youtu.be'&&route&&!id)candidate=route;
    if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com','youtube-nocookie.com'].includes(url.hostname)){
      if(route==='watch'&&!id&&!url.hostname.endsWith('nocookie.com'))candidate=url.searchParams.get('v');
      else if(['shorts','embed'].includes(route)&&!extra)candidate=id;
    }
    return candidate&&/^[\w-]{11}$/.test(candidate)?{id:candidate,ratio:route==='shorts'?'portrait':'landscape'}:null;
  }catch{return null;}
}

export function videoPoster(video:WorkspaceAsset) {
  const base=video.url.replace('/video/upload/','/video/upload/so_auto/c_limit,w_640,q_auto/');
  return base.replace(/\.mp4$/,'.jpg');
}

export function videoPresentation(item:Pick<MediaDraft,'items'|'details'>){
 const video=item.items.find(asset=>asset.type==='video');
 const youtube=item.details?.youtube;
 const cover=item.details?.cover;
 const portrait=youtube?.ratio==='portrait';
 const width=video?.width||(portrait?9:16);
 const height=video?.height||(portrait?16:9);
 const source=youtube?{youtube:youtube.id}:video?{url:video.url}:null;
 const poster=cover??{url:youtube?`https://i.ytimg.com/vi/${youtube.id}/hqdefault.jpg`:video?videoPoster(video):'',width,height};
 return {source,poster,width,height};
}
