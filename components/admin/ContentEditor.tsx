'use client';
import {useActionState,useEffect,useState} from 'react';
import Link from '@/components/AppLink';
import Image from 'next/image';
import EventDateInput from './EventDateInput';
import {saveContent} from '@/lib/cms/content-actions';
import {emptyDraft,pdfOnly,publicationLabels,pakistanDate,type ContentDraft,type ContentRecord,type PublicationCategory} from '@/lib/cms/content-types';
import {imageDeliveryUrl,type MediaImage} from '@/lib/cms/program-types';
import dynamic from 'next/dynamic';
import ProgramSelector from './ProgramSelector';

const RichTextEditor=dynamic(()=>import('./RichTextEditor'),{
 ssr:false,loading:()=> <p role="status" className="cms-help">Loading article editor…</p>,
});
import ImagePicker from './ImagePicker';
import BulkImageUpload,{insertUploadedPhoto} from './BulkImageUpload';
import ImageLibrary from './ImageLibrary';
import DocumentPicker from './DocumentPicker';
import AutoGrowTextarea from './AutoGrowTextarea';

export default function ContentEditor({record,programs,images=[],canDelete=false,liveDate}:{record?:ContentRecord;programs?:{id:string;name:string;is_active:boolean}[];images?:MediaImage[];canDelete?:boolean;liveDate?:string|null}){
 // Older records predate the date field: start from their live date so republishing keeps their place.
 const [d,setD]=useState<ContentDraft>({...emptyDraft(),...record?.draft,publication_date:record?.draft.publication_date??liveDate??pakistanDate()});const [state,action,pending]=useActionState(saveContent,{});
 const [eventErrors,setEventErrors]=useState({start:'',end:''});
 const [language,setLanguage]=useState<'en'|'ur'>('en');const [dirty,setDirty]=useState(false);const [uploads,setUploads]=useState<Record<string,boolean>>({});
 const busy=Object.values(uploads).some(Boolean);const update=(changes:Partial<ContentDraft>)=>{setD(p=>({...p,...changes}));setDirty(true);};
 useEffect(()=>{if(!dirty||pending)return;const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();};const navigate=(e:MouseEvent)=>{const anchor=(e.target as Element).closest('a');if(anchor&&!anchor.target&&!window.confirm('Leave this editor? Unsaved changes will be lost.'))e.preventDefault();};window.addEventListener('beforeunload',warn);document.addEventListener('click',navigate,true);return()=>{window.removeEventListener('beforeunload',warn);document.removeEventListener('click',navigate,true);};},[dirty,pending]);
 const input=(key:keyof ContentDraft,label:string,multiline=false,max=500)=>{const value=String(d[key]??'');return <label key={key}>{label}{multiline?<AutoGrowTextarea value={value} maxLength={max} rows={4} onChange={e=>update({[key]:e.target.value})}/>:<AutoGrowTextarea singleLine value={value} maxLength={max} onChange={e=>update({[key]:e.target.value})}/>}</label>;};
 const imageURL=(id:string|null)=>id?(d.asset_urls?.[id]??(images.find(i=>i.id===id)?imageDeliveryUrl(images.find(i=>i.id===id)!):null)):null;
 const storyCover=language==='en'?d.story_image_id??d.pdf_cover_id:d.story_image_ur_id??d.pdf_cover_ur_id;
 const autoCoverUrl=imageURL((d.publication_kind==='short-stories'?storyCover:d.pdf_cover_id)??null);
 const galleryImages=d.gallery.map(g=>({...g,url:imageURL(g.id)??'',caption:language==='ur'?g.caption_ur:g.caption}));
 const kind=d.publication_kind;
 const pdf=pdfOnly(d);
 const story=kind==='short-stories';
 const type=d.is_event?'event':kind??'article';
 const description=language==='en'?'body':'body_ur';
 const changeType=(value:string)=>update({is_event:value==='event',publication_kind:value==='event'||value==='article'?null:value as PublicationCategory,presentation:value==='research-papers'||value==='reports'?'pdf':'written'});
 return <form action={action} className="cms-form cms-content-form">
 <input type="hidden" name="id" value={record?.id??''}/><input type="hidden" name="version" value={record?.version??''}/><input type="hidden" name="payload" value={JSON.stringify(d)}/>
 <div className="cms-editor-status"><span className="cms-pill">{record?.status??'New draft'}</span><span role="status">{pending&&<><span className="kiir-spinner" aria-hidden="true"/> </>}{dirty?'Unsaved changes':'Working copy'} · {pending?'Saving…':'Draft edits do not change the live page.'}</span>{record&&<Link href={`/admin/content/${record.id}/preview`} target="_blank">Preview saved draft ↗</Link>}{record?.status==='published'&&<Link href={`/articles/${record.slug}`} target="_blank">View published article ↗</Link>}</div>
 {state.error&&<p role="alert" className="cms-feedback cms-feedback-error">{state.error}</p>}
 <section className="cms-panel cms-editor-essentials"><div className="cms-editor-type">
 <label>Content type<select value={type} disabled={busy} onChange={e=>changeType(e.target.value)}><option value="article">Article</option><option value="event">Event</option>{Object.entries(publicationLabels).map(([value,label])=><option value={value} key={value}>{label}</option>)}</select></label>
 {kind==='research-papers'&&<label>Publishing format<select value={d.presentation??'written'} disabled={busy} onChange={e=>update({presentation:e.target.value as 'pdf'|'written'})}><option value="pdf">Downloadable PDF</option><option value="written">Article with optional PDF</option></select></label>}
 </div>
 <div className="cms-tabs" role="group" aria-label="Content language">{(['en','ur'] as const).map(l=><button type="button" aria-pressed={language===l} key={l} onClick={()=>setLanguage(l)}>{l==='en'?'English':'اردو (optional)'}</button>)}</div>
 <div className="cms-field-stack" lang={language} dir={language==='ur'?'rtl':'ltr'}>
 {input(language==='en'?'title':'title_ur',language==='en'?'Title':'Urdu title',false,240)}
 {d.is_event?<label>{language==='en'?'Description (optional)':'Urdu description (optional)'}<AutoGrowTextarea value={d[description].content?.map(node=>node.content?.map(child=>child.text??'').join('')??'').join('\n')??''} maxLength={12000} onChange={e=>update({[description]:{type:'doc',content:e.target.value.split('\n').map(line=>({type:'paragraph',content:line?[{type:'text',text:line}]:[]}))}})}/></label>
 :!pdf&&<>{input(language==='en'?'excerpt':'excerpt_ur',story||kind==='opinion-articles'||language==='ur'?'Summary (optional)':'Summary',true,1200)}
 <RichTextEditor key={`${language}-${kind}`} variant={kind} assets={d.asset_urls} language={language} label={story?(language==='en'?'Story body (optional)':'Urdu story body (optional)'):(language==='en'?'Article body':'Urdu article body')} value={d[description]} onChange={body=>update({[description]:body})} images={galleryImages}/></>}
 </div>
 {kind&&(['en','ur'] as const).map(lang=>{
   const en=lang==='en';
   const documentKey=en?'document_id':'document_ur_id';
   const imageKey=en?'story_image_id':'story_image_ur_id';
   const coverKey=en?'pdf_cover_id':'pdf_cover_ur_id';
   return <div key={lang} hidden={language!==lang}>
     <DocumentPicker label={pdf?'PDF':'Publication PDF (optional)'} id={d[documentKey]}
       autoCover={en&&pdf||story} hasGeneratedCover={Boolean(d[coverKey])}
       onChange={(id,cover)=>update({[documentKey]:id,...(story&&id?{[imageKey]:null}:{}),
         ...(en||story?{[coverKey]:cover?.image.id??null}:{}),
         asset_urls:cover?{...d.asset_urls,[cover.image.id]:cover.url}:d.asset_urls})}
       onBusy={value=>setUploads(previous=>({...previous,[`pdf-${lang}`]:value}))}/>
     {story&&<section className="cms-panel"><h2>JPEG attachment (optional)</h2>
       <ImagePicker variant="jpeg" assetId={d[imageKey]??null} url={imageURL(d[imageKey]??null)} images={images}
         onChange={(id,url)=>update({[imageKey]:id,...(id?{[documentKey]:null,[coverKey]:null}:{}),
           asset_urls:id&&url?{...d.asset_urls,[id]:url}:d.asset_urls})}
         onBusy={value=>setUploads(previous=>({...previous,[`story-${lang}`]:value}))}/>
     </section>}
   </div>;
 })}
 <label className="cms-checkbox"><input type="checkbox" checked={d.ur_ready} onChange={e=>update({ur_ready:e.target.checked})}/>Publish Urdu translation when complete</label><p className="cms-help">Urdu drafts remain private until this is selected. Otherwise the complete English article appears in the Urdu site shell.</p></section>
 {!d.is_event&&<section className="cms-panel"><h2>Byline and details</h2><label>{kind?'Publication date':'Publication date (optional)'}<input type="date" value={d.publication_date??''} max={pakistanDate()} onChange={e=>update({publication_date:e.target.value||null})}/></label><p className="cms-help">Shown on the website. Publications are listed newest first by this date. Changes go live when you publish.</p>{input('authors',pdf||!kind||kind==='newsletters'?'Author / byline (optional)':'Author / byline',false,500)}
 {kind==='research-papers'&&!pdf&&<>{input('abstract','Abstract (required to publish)',true,8000)}{input('keywords','Keywords, separated by commas',false,1000)}{input('references','References — one entry per line',true,15000)}</>}
 {kind==='short-stories'&&input('epigraph','Epigraph (optional)',true,2000)}{kind==='newsletters'&&input('issue','Issue / edition (required to publish)',false,200)}
 </section>}
 {d.is_event&&<section className="cms-panel"><h2>Event details</h2><p className="cms-help">Dates and times use the selected event time zone.</p><EventDateInput key={`start-${d.event_zone}`} label="Start" instant={d.event_start} dateOnly={d.event_start_date_only} zone={d.event_zone} onChange={(event_start,event_start_date_only)=>update({event_start,event_start_date_only})} onError={message=>setEventErrors(previous=>({...previous,start:message}))}/>
 <EventDateInput key={`end-${d.event_zone}`} label="End" instant={d.event_end} dateOnly={d.event_end_date_only} zone={d.event_zone} end onChange={(event_end,event_end_date_only)=>update({event_end,event_end_date_only})} onError={message=>setEventErrors(previous=>({...previous,end:message}))}/>
 {Object.values(eventErrors).filter(Boolean).map(message=><p key={message} role="alert">{message}</p>)}{input('event_zone','Display time zone',false,100)}<label>Status<select value={d.event_status} onChange={e=>update({event_status:e.target.value})}><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option><option value="postponed">Postponed</option></select></label>{input('event_venue','Venue or online meeting details')}{input('event_url','Event information URL')}{input('registration_url','Registration URL')}</section>}
 <section className="cms-panel"><h2>Cover image</h2>{(pdf||story)&&autoCoverUrl&&!d.cover_id&&<div className="cms-field-stack">
  <p className="cms-help">Using the attachment as the cover. Choose another image to override it.</p>
  <Image unoptimized src={autoCoverUrl} alt="Automatic cover preview" width={240} height={180} className="h-auto max-h-44 w-auto object-contain"/>
 </div>}<ImagePicker assetId={d.cover_id} url={imageURL(d.cover_id)} images={images} onChange={(id,url,image)=>update({cover_id:id,pdf_cover_id:!id&&!d.cover_id?null:d.pdf_cover_id,cover_alt:image?.alt_text??'',asset_urls:id&&url?{...d.asset_urls,[id]:url}:d.asset_urls})} onBusy={b=>setUploads(p=>({...p,cover:b}))}/>{d.cover_id&&input('cover_alt','Cover image description (alt text)',false,500)}</section>
 {!pdf&&<section className="cms-panel"><h2>Images and captions</h2><p className="cms-help">Upload up to 30 images. Add descriptions for accessibility.</p><BulkImageUpload remaining={30-d.gallery.length} onBusy={value=>setUploads(previous=>({...previous,bulk:value}))}
 onPhoto={(image,following)=>{setDirty(true);setD(previous=>({...previous,gallery:insertUploadedPhoto(previous.gallery,{id:image.id,caption:'',caption_ur:'',alt:image.alt_text??''},following),
   asset_urls:{...previous.asset_urls,[image.id]:imageDeliveryUrl(image)}}));}}/>{d.gallery.map((g,n)=><div key={n} className="cms-panel"><h3>Image {n+1}</h3><ImagePicker assetId={g.id||null} url={imageURL(g.id)} images={images} onChange={(id,url,image)=>update({gallery:d.gallery.map((v,i)=>i===n?{...v,id:id??'',alt:image?.alt_text??''}:v),asset_urls:id&&url?{...d.asset_urls,[id]:url}:d.asset_urls})} onBusy={b=>setUploads(p=>({...p,[`gallery${n}`]:b}))}/><label>Alt text<AutoGrowTextarea singleLine value={g.alt} maxLength={500} onChange={e=>update({gallery:d.gallery.map((v,i)=>i===n?{...v,alt:e.target.value}:v)})}/></label><label>Caption<AutoGrowTextarea singleLine value={g.caption} maxLength={1000} onChange={e=>update({gallery:d.gallery.map((v,i)=>i===n?{...v,caption:e.target.value}:v)})}/></label><label>Urdu caption (optional)<AutoGrowTextarea singleLine dir="rtl" value={g.caption_ur} maxLength={1000} onChange={e=>update({gallery:d.gallery.map((v,i)=>i===n?{...v,caption_ur:e.target.value}:v)})}/></label><button className="cms-danger-button" type="button" onClick={()=>update({gallery:d.gallery.filter((_,i)=>i!==n)})}>Remove gallery image</button></div>)}<button className="cms-secondary-button" type="button" disabled={d.gallery.length>=30||busy} onClick={()=>update({gallery:[...d.gallery,{id:'',alt:'',caption:'',caption_ur:''}]})}>Add image +</button>
 {d.gallery.length<30&&<ImageLibrary multiple onSelect={selected=>{
  const additions=selected.filter(image=>!d.gallery.some(item=>item.id===image.id)).slice(0,30-d.gallery.length);
  update({gallery:[...d.gallery,...additions.map(image=>({id:image.id,alt:image.alt_text??'',caption:'',caption_ur:''}))],
   asset_urls:{...d.asset_urls,...Object.fromEntries(additions.map(image=>[image.id,imageDeliveryUrl(image)]))}});
 }}/>}
 </section>}
 <ProgramSelector initialPrograms={programs} selected={d.program_ids} onChange={program_ids=>update({program_ids})}/>
 <details className="cms-panel"><summary>Advanced publishing settings</summary>{input('slug','Page address (generated from title if blank)',false,100)}<p className="cms-help">Search title and description are optional. The article title and summary are used automatically when these are empty. Published articles enter the sitemap automatically; drafts stay private. Search engines decide indexing and rankings.</p><label className="cms-checkbox"><input type="checkbox" checked={d.is_featured} onChange={e=>update({is_featured:e.target.checked})}/>Feature on homepage</label><label>Feature order<input type="number" min={0} max={9999} value={d.feature_order} onChange={e=>update({feature_order:Number(e.target.value)})}/></label>{input('seo_title','Search title (optional)',false,240)}{input('seo_description','Search description (optional)',true,500)}</details>
 <div className="cms-publish-bar" aria-busy={pending}><button className="cms-secondary-button" name="operation" value="draft" disabled={busy||pending||d.is_event&&Object.values(eventErrors).some(Boolean)}>{pending?'Saving…':'Save draft'}</button><button className="cms-button" name="operation" value="publish" disabled={busy||pending||d.is_event&&Object.values(eventErrors).some(Boolean)}>{pending?'Working…':record?.status==='published'?'Publish changes':'Publish'}</button>{busy&&<span role="status">Finish uploads before saving.</span>}{record?.status==='published'&&<button name="operation" value="unpublish" disabled={busy||pending}>Unpublish</button>}{record&&<button name="operation" value="archive" disabled={busy||pending}>Archive</button>}</div>
 {record&&canDelete&&<details className="cms-panel cms-danger-zone"><summary>Permanent deletion</summary><p>This permanently removes the article and queues its unused files for deletion. Archive keeps it recoverable.</p><label className="cms-checkbox"><input name="confirm" type="checkbox"/>Permanently delete this article and its unused files</label><button name="operation" value="delete" className="cms-danger-button" disabled={busy||pending}>Delete permanently</button></details>}
 </form>;
}
