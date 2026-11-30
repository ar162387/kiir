import {randomUUID} from 'node:crypto';
import {notFound} from 'next/navigation';
import Link from '@/components/LocalizedLink';
import PageHero from '@/components/PageHero';
import {getLocale} from '@/lib/locale';
import {getGalleryPhotos,getMediaArchiveItems,getMediaBySlug,getPublishedMedia} from '@/lib/cms/media-public';
import {archivePage} from '@/lib/seo-content';
import PhotoCollage from './PhotoCollage';
import PhotoViewer from './PhotoViewer';
import MediaArchive from './MediaArchive';
import VideoDisplay from './VideoDisplay';
import {isVideoKind,videoPresentation,type VideoKind} from '@/lib/cms/media-workspace';

const labels={album:{en:'Photo Gallery',ur:'تصویری گیلری',path:'/gallery'},documentary:{en:'Documentaries',ur:'دستاویزی فلمیں',path:'/documentaries'},'media-engagement':{en:'Media Engagement',ur:'میڈیا میں شرکت',path:'/media-engagement'}};

export async function PublicMediaIndex({kind,pageParam}:{kind:'album'|VideoKind;pageParam?:string}){
 const lang=await getLocale();
 const ur=lang==='ur';
 const page=archivePage(pageParam);
 const pivot=randomUUID();
 const [result,initial]=await Promise.all([getPublishedMedia(kind,page),kind==='album'?getGalleryPhotos(pivot):null]);
 if(page>1&&!result.items.length)notFound();
 const label=labels[kind];
 return <>
  <PageHero><div className="mx-auto max-w-[1520px] px-4 py-10 sm:px-6"><h1 className="font-serif text-4xl text-navy">{label[lang]}</h1>{initial?.photos.length&&result.items.length?<a href="#albums" className="mt-3 inline-block font-semibold text-teal">{ur?'البمز دیکھیں':'Browse albums'} ↓</a>:null}</div></PageHero>
  {initial&&<PhotoCollage key={pivot} initial={initial} pivot={pivot} ur={ur}/>}
  <section className="mx-auto max-w-[1520px] px-4 py-8 sm:px-6">
   {kind==='album'&&<h2 id="albums" className="mb-6 scroll-mt-36 font-serif text-3xl text-navy">{ur?'البمز':'Albums'}</h2>}
   {!result.items.length&&<p>{ur?'ابھی کوئی مواد شائع نہیں ہوا۔':'Nothing has been published here yet.'}</p>}
   <MediaArchive key={kind+':'+page} kind={kind} path={label.path} page={page} more={result.more} ur={ur} initial={getMediaArchiveItems(result.items)}/>

  </section>
 </>;
}

export async function PublicMediaDetail({kind,slug}:{kind:'album'|VideoKind;slug:string}){
 const [item,lang]=await Promise.all([getMediaBySlug(kind,slug),getLocale()]);
 if(!item)notFound();
 const ur=lang==='ur';
 const label=labels[kind];
 const photos=item.items.filter(media=>media.type==='image');
 const {source,poster,width,height}=videoPresentation(item);
 return <article className="mx-auto max-w-[1520px] space-y-6 px-4 py-9 sm:px-6">
  <Link href={label.path} className="text-sm font-semibold text-teal">← {label[lang]}</Link>
  <h1 className="font-serif text-4xl text-navy" dir="auto">{item.title}</h1>
  {item.description&&<p className="max-w-[70ch] whitespace-pre-line text-slate" dir="auto">{item.description}</p>}
  {kind==='album'&&<PhotoViewer photos={photos} items={item.items} ur={ur}/>}
  {isVideoKind(kind)&&source&&<VideoDisplay source={source} poster={poster} width={width} height={height} title={item.title} ur={ur}/>}

 </article>;
}
