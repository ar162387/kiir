import {notFound} from 'next/navigation';
import MediaArchive from '@/components/gallery/MediaArchive';
import PageHero from '@/components/PageHero';
import {getMediaArchiveItems,getPublishedMedia} from '@/lib/cms/media-public';
import {getLocale} from '@/lib/locale';
import {pageMetadata} from '@/lib/seo';
import {archivePage,paginatedPath} from '@/lib/seo-content';

const titles={
 winter:{en:'Winter Program',ur:'سرمائی پروگرام'},
 summer:{en:'Summer Program',ur:'گرمائی پروگرام'},
};

function findSeason(season:string){
 if(season!=='winter'&&season!=='summer')notFound();
 return season;
}

export async function generateMetadata({params,searchParams}:{params:Promise<{season:string}>;searchParams:Promise<{page?:string}>}){
 const season=findSeason((await params).season);
 return pageMetadata(paginatedPath('/internship-program/'+season,(await searchParams).page),titles[season].en,titles[season].ur,'Explore KIIR internship batches.');
}

export default async function InternshipSeason({params,searchParams}:{params:Promise<{season:string}>;searchParams:Promise<{page?:string}>}){
 const season=findSeason((await params).season);
 const page=archivePage((await searchParams).page);
 const [language,result]=await Promise.all([getLocale(),getPublishedMedia('internship',page,season)]);
 if(page>1&&!result.items.length)notFound();
 const ur=language==='ur';
 const path='/internship-program/'+season;
 return <>
  <PageHero><div className="mx-auto max-w-[1520px] px-4 py-10 sm:px-6">
   <h1 className="font-serif text-4xl text-navy">{titles[season][language]}</h1>
  </div></PageHero>
  <section className="mx-auto max-w-[1520px] px-4 py-8 sm:px-6">
   {!result.items.length&&<p>{ur?'ابھی کوئی بیچ شائع نہیں ہوا۔':'No batches have been published yet.'}</p>}
   <MediaArchive key={season+':'+page} kind="internship" season={season} seasonLabel={titles[season][language]} path={path} page={page} more={result.more} ur={ur} initial={getMediaArchiveItems(result.items)}/>

  </section>
 </>;
}
