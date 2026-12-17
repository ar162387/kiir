'use client';

import MoodboardGrid from './MoodboardGrid';
import Image from 'next/image';
import Link from '@/components/LocalizedLink';
import FieldText from '@/components/FieldText';
import {useLanguage} from '@/components/LanguageProvider';
import {contentHref} from '@/lib/content-link';
import {formatDate} from '@/lib/format';
import {publicationLabels} from '@/lib/cms/content-types';
import {TYPE_LABEL,type ContentItem} from '@/lib/types';

export default function ContentMoodboard({items}:{items:ContentItem[]}){
 const {isUr}=useLanguage();
 return <MoodboardGrid>{items.map(item=>{
 const href=contentHref(item,isUr?'ur':'en');
  const download=href!==`/articles/${item.slug}`;
  const imageDownload=(isUr&&item.download_ur_url?item.download_ur_kind:item.download_kind)==='image';
  const action=imageDownload?(isUr?'مکمل تصویر دیکھیں':'View full image'):(isUr?'پی ڈی ایف ڈاؤن لوڈ کریں':'Download PDF');
  const thumbnail=(isUr?item.story_cover_ur_url:undefined)||item.thumbnail_url;
  const title=<FieldText en={item.title} ur={item.title_ur} serif/>;
  const author=item.publication_kind&&item.authors?.trim();
  return <div key={item.slug} className={item.cover_width&&item.cover_height&&item.cover_width/item.cover_height>1.75?'kiir-wide-card':undefined}>
   <Link href={href} prefetch={false} className="kiir-moodboard-card">
    {thumbnail&&<div className="kiir-moodboard-cover">
     <Image unoptimized src={thumbnail} alt={item.cover_alt??''} width={item.cover_width??640} height={item.cover_height??420}/>
     {download&&<div className="kiir-download-title">{title}{author&&<span className="text-sm" dir="auto">{author}</span>}<small>{action}</small></div>}
    </div>}
    {(!download||!thumbnail)&&<>
     <h2 className={isUr?'font-urdu':'font-serif'}>{title}</h2>
     {author&&<p className="text-sm text-slate" dir="auto">{author}</p>}
     <p className="kiir-moodboard-meta">{(isUr?null:item.publication_kind&&publicationLabels[item.publication_kind])??TYPE_LABEL[item.type][isUr?'ur':'en']}{!item.undated&&` · ${formatDate(item.item_date,isUr?'ur':'en')}`}{download&&` · ${action}`}</p>
     {item.short_description&&<div className="line-clamp-3 text-sm text-slate"><FieldText en={item.short_description} ur={item.short_description_ur}/></div>}
     {!download&&(item.short_description||item.publication_kind==='short-stories')&&<span className="text-sm font-semibold text-teal underline underline-offset-2">{isUr?'مزید پڑھیں…':'Read more…'}</span>}
    </>}
   </Link>
  </div>;
 })}</MoodboardGrid>;
}
