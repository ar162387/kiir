import {notFound} from 'next/navigation';
import Image from 'next/image';
import Link from '@/components/LocalizedLink';
import PhotoViewer from '@/components/gallery/PhotoViewer';
import {getMediaBySlug} from '@/lib/cms/media-public';
import {internshipPeriodLabel} from '@/lib/cms/internship-period';
import {getLocale} from '@/lib/locale';
import {pageMetadata} from '@/lib/seo';

export async function generateMetadata({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const batch=await getMediaBySlug('internship',slug);
 return batch?pageMetadata('/internship-program/batches/'+slug,batch.title,batch.title,batch.description):{robots:{index:false,follow:false}};
}

export default async function InternshipBatch({params}:{params:Promise<{slug:string}>}){
 const {slug}=await params;
 const [batch,language]=await Promise.all([getMediaBySlug('internship',slug),getLocale()]);
 if(!batch||!batch.details?.season)notFound();
 const ur=language==='ur';
 const season=batch.details.season==='winter'?(ur?'سرمائی پروگرام':'Winter Program'):(ur?'گرمائی پروگرام':'Summer Program');
 const {participants}=batch.details;
 const {dates,ongoing}=internshipPeriodLabel(batch.details,language);
 return <article className="mx-auto max-w-[1520px] space-y-7 px-4 py-9 sm:px-6">
  <Link href={'/internship-program/'+batch.details.season} className="text-sm font-semibold text-teal">← {season}</Link>
  <h1 className="font-serif text-4xl text-navy">{season}{dates&&` · ${dates}`}</h1>
  {ongoing&&<span className="inline-block bg-tint px-2 py-1 text-sm font-semibold text-teal">{ur?'جاری':'Ongoing'}</span>}
  {batch.description&&<p dir="auto" className="max-w-[72ch] whitespace-pre-line text-slate">{batch.description}</p>}
  {batch.items.length>0&&<PhotoViewer photos={batch.items} items={batch.items} ur={ur}/>}
  {!!participants?.length&&<section className="border-t border-line pt-6">
   <h2 className="mb-4 font-serif text-2xl text-navy">{ur?'شرکاء':'Participants'}</h2>
   <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{participants.map((person,i)=><li key={i} className="space-y-2 border border-line bg-surface p-3">
    {person.photo&&<div className="relative aspect-square bg-tint"><Image unoptimized src={person.photo.url.replace('w_1600','w_640')} fill alt={person.photo.alt} className="object-cover"/></div>}
    <p dir="auto" className="font-semibold text-navy">{person.name}</p>
   </li>)}</ul>
  </section>}
 </article>;
}
