'use client';

import Image from 'next/image';
import Link from '@/components/LocalizedLink';
import MoodboardGrid from '@/components/MoodboardGrid';
import ScrollArchive,{archiveEndpoint} from '@/components/ScrollArchive';
import {isVideoKind,videoPresentation,type PublishedMedia,type Season,type VideoKind} from '@/lib/cms/media-workspace';
import {internshipPeriodLabel} from '@/lib/cms/internship-period';
import {VideoCover} from './VideoDisplay';

type MediaArchiveProps={
 initial:PublishedMedia[];kind:'album'|'internship'|VideoKind;page:number;more:boolean;ur:boolean;path:string;
 season?:Season;seasonLabel?:string;
};

export default function MediaArchive({initial,kind,page,more,ur,path,season,seasonLabel}:MediaArchiveProps) {
 const section=kind==='internship'?'internships':kind==='album'?'gallery':kind==='documentary'?'documentaries':'media-engagement';
 return <ScrollArchive initial={initial} page={page} more={more} ur={ur}
  endpoint={archiveEndpoint(section,path,season?{season}:{})}
  render={items=>items.length>0&&(
   isVideoKind(kind)?<MoodboardGrid>{items.map(item=>{
    const {poster}=videoPresentation(item);
    const portrait=poster.height>poster.width;
    return <div key={item.id} className={portrait?undefined:'kiir-wide-card'}>
     <Link href={path+'/'+item.slug} prefetch={false} className="kiir-moodboard-card">
      <VideoCover poster={poster} portrait={portrait}/>
      <h2 className="font-serif text-xl text-navy" dir="auto">{item.title}</h2>
      {item.description&&<p className="line-clamp-3 text-sm text-slate" dir="auto">{item.description}</p>}
      <span className="text-sm font-semibold text-teal">{ur?'دیکھیں':'Watch video'} →</span>
     </Link>
    </div>;
   })}</MoodboardGrid>:<div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=>{
    if(kind==='internship'){
     const {dates,ongoing}=internshipPeriodLabel(item.details,ur?'ur':'en');
     return <Link key={item.id} href={'/internship-program/batches/'+item.slug} prefetch={false} className="space-y-3 border border-line bg-surface p-4 hover:border-cyan">
     {item.items.length>0&&<div className={item.items.length>1?'grid grid-cols-2 gap-2':''}>
      {item.items.map(photo=><div key={photo.id} className="relative aspect-[4/3] bg-tint">
       <Image unoptimized src={photo.url.replace('w_1600','w_640')} alt={photo.alt} fill className="object-cover"/>
      </div>)}
     </div>}
     <h2 className="font-serif text-xl text-navy">{seasonLabel}{dates&&` · ${dates}`}</h2>
     {ongoing&&<span className="inline-block bg-tint px-2 py-1 text-sm font-semibold text-teal">{ur?'جاری':'Ongoing'}</span>}
    </Link>;
    }
    return <Link key={item.id} href={path+'/'+item.slug} prefetch={false} className="grid content-start gap-2 border border-line bg-surface p-4 hover:border-cyan">
     {item.items[0]&&<Image unoptimized src={item.items[0].url.replace('w_1600','w_800')} width={item.items[0].width} height={item.items[0].height} alt={item.items[0].alt} className="h-auto w-full"/>}
     <h2 className="font-serif text-xl text-navy" dir="auto">{item.title}</h2>
     {item.description&&<p className="line-clamp-3 text-sm text-slate" dir="auto">{item.description}</p>}
    </Link>;
   })}</div>
  )}
  fallback={(page>1||more)&&<nav className="mt-6 flex gap-4" aria-label={ur?'صفحات':'Pages'}>
   {page>1&&<Link href={path+(page>2?'?page='+(page-1):'')} prefetch={false}>{ur?'پچھلا صفحہ':'Previous page'}</Link>}
   {more&&<Link href={path+'?page='+(page+1)} prefetch={false}>{ur?'اگلا صفحہ':'Next page'}</Link>}
  </nav>}/>
}
