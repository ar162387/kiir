'use client';

import {useActionState,useState} from 'react';
import Image from 'next/image';
import {saveMediaEntry} from '@/lib/cms/media-workspace-actions';
import {isVideoKind,parseYouTubeLink,videoPresentation,wordCount,type MediaKind,type MediaRecord,type Participant,type WorkspaceAsset} from '@/lib/cms/media-workspace';
import {imageDeliveryUrl,type MediaImage} from '@/lib/cms/program-types';
import ImageLibrary from './ImageLibrary';
import ImagePicker from './ImagePicker';
import VideoPicker from './VideoPicker';
import MediaThumbnail from './MediaThumbnail';
import {internshipMonth} from '@/lib/cms/internship-period';
import BulkImageUpload,{insertUploadedPhoto} from './BulkImageUpload';

function photo(image:MediaImage):WorkspaceAsset{
 return {id:image.id,type:'image',url:imageDeliveryUrl(image),alt:image.alt_text??'',width:image.width,height:image.height,name:image.original_filename};
}

export default function MediaWorkspaceEditor({kind,record,live,canDelete}:{kind:MediaKind;record?:MediaRecord;live:boolean;canDelete:boolean}){
 const [items,setItems]=useState<WorkspaceAsset[]>(record?.draft.items??[]);
 const [title,setTitle]=useState(record?.draft.title??'');
 const [description,setDescription]=useState(record?.draft.description??'');
 const details=record?.draft.details;
 const [season,setSeason]=useState(details?.season??'winter');
 const [period,setPeriod]=useState({
  start_month:String(details?.start_month??''),start_year:String(details?.start_year??''),
  end_month:String(details?.end_month??''),end_year:String(details?.end_year??''),
 });
 const videoEntry=isVideoKind(kind);
 const internship=kind==='internship';
 const [source,setSource]=useState(details?.youtube?'youtube':'upload');
 const [youtubeUrl,setYouTubeUrl]=useState(details?.youtube?`https://www.youtube.com/watch?v=${details.youtube.id}`:'');
 const [ratio,setRatio]=useState(details?.youtube?.ratio??'auto');
 const [cover,setCover]=useState(details?.cover??null);
 const [participants,setParticipants]=useState<Participant[]>(details?.participants??[]);
 const [participantUploads,setParticipantUploads]=useState<Record<number,boolean>>({});
 const [bulk,setBulk]=useState(false);
 const [uploadingImage,setUploadingImage]=useState(false);
 const [uploadingVideo,setUploadingVideo]=useState(false);
 const [state,action,pending]=useActionState(saveMediaEntry,{});
 const busy=uploadingImage||uploadingVideo||bulk||pending||Object.values(participantUploads).some(Boolean);
 const multi=kind==='album'||internship;
 const youtube=source==='youtube'?parseYouTubeLink(youtubeUrl):null;
 if(youtube&&(ratio==='landscape'||ratio==='portrait'))youtube.ratio=ratio;
 const preview=videoEntry?videoPresentation({items:source==='upload'?items:[],details:{cover,youtube}}):null;
 function add(incoming:WorkspaceAsset[]){
  setItems(current=>multi?[...current,...incoming.filter(item=>!current.some(existing=>existing.id===item.id))]:incoming);
 }
 function move(index:number,offset:number){
  setItems(current=>{
   const next=current.slice();
   [next[index],next[index+offset]]=[next[index+offset],next[index]];
   return next;
  });
 }
 return <form action={action} className="cms-form">
  <input type="hidden" name="id" value={record?.id??''}/><input type="hidden" name="kind" value={kind}/><input type="hidden" name="version" value={record?.version??''}/>
  <input type="hidden" name="cover_id" value={cover?.id??''}/>
  <input type="hidden" name="source" value={source}/>
  {internship&&<input type="hidden" name="participants" value={JSON.stringify(participants.map(person=>({name:person.name,photo_id:person.photo?.id??null})))}/>}
  {(!videoEntry||source==='upload')&&items.map(item=><div hidden key={item.id}><input type="hidden" name="asset" value={item.id}/><input type="hidden" name={item.type} value={item.id}/></div>)}
  <div className="cms-panel cms-field-stack">
   <p className="cms-help">{live?'Published · Draft edits leave the public version visible.':'Draft · Publish when ready.'}</p>
   {internship&&<>
    <label>Season<select name="season" value={season} onChange={event=>setSeason(event.target.value as typeof season)}><option value="winter">Winter</option><option value="summer">Summer</option></select></label>
    <div className="cms-inline-fields">{(['start','end'] as const).map(side=>{
     const label=side==='start'?'Start':'End';
     const monthKey=`${side}_month` as const;
     const yearKey=`${side}_year` as const;
     return <fieldset className="cms-internship-period" key={side}>
      <legend>{label} (optional)</legend>
      <label>{label} month<select name={monthKey} value={period[monthKey]} onChange={event=>setPeriod(current=>({...current,[monthKey]:event.target.value}))}>
       <option value="">Choose a month</option>
       {Array.from({length:12},(_,index)=><option key={index} value={index+1}>{internshipMonth(index+1)}</option>)}
      </select></label>
      <label>{label} year<input name={yearKey} type="number" min="1000" max="9999" placeholder="YYYY" value={period[yearKey]} onChange={event=>setPeriod(current=>({...current,[yearKey]:event.target.value}))}/></label>
     </fieldset>;
    })}</div>
    <p className="cms-help">Enter a start month and leave the end blank to show this batch as ongoing.</p>
   </>}
   {kind!=='photo'&&<>
    {!internship&&<label>Title<input name="title" value={title} onChange={e=>setTitle(e.target.value)} maxLength={240}/></label>}
    <label>Description {multi?'(optional)':''}<textarea name="description" rows={4} value={description} maxLength={12000} onChange={e=>setDescription(e.target.value)}/></label>
    {kind==='album'&&<p className="cms-help">{wordCount(description)} / 100 words</p>}
   </>}
   {kind==='photo'&&<ImagePicker assetId={null} url={null} images={[]} onChange={(_,__,image)=>{if(image)add([photo(image)]);}} onBusy={setUploadingImage}/>}
   {multi&&<>
    <BulkImageUpload onBusy={setBulk} onPhoto={(image,following)=>setItems(current=>insertUploadedPhoto(current,photo(image),following))}/>
    <ImageLibrary multiple onSelect={images=>add(images.map(photo))}/>
   </>}
   {videoEntry&&<>
    <label>Video source<select value={source} disabled={busy} onChange={event=>setSource(event.target.value)}><option value="upload">Upload a video</option><option value="youtube">YouTube link</option></select></label>
    {source==='youtube'&&<>
     <label>YouTube link<input name="youtube_url" type="url" value={youtubeUrl} onChange={event=>{setYouTubeUrl(event.target.value);setRatio('auto');}}/></label>
     <label>Player orientation<select name="ratio" value={ratio} onChange={event=>setRatio(event.target.value)}>
      <option value="auto">Automatic ({parseYouTubeLink(youtubeUrl)?.ratio??'landscape'})</option>
      <option value="landscape">Landscape (16:9)</option><option value="portrait">Portrait (9:16)</option>
     </select></label>
    </>}
    <h2>Custom cover (optional)</h2>
    <p className="cms-help">Without a custom cover, the website uses a video frame or the YouTube thumbnail.</p>
    {!cover&&preview?.poster.url&&<div className="cms-video-auto-preview">
     <MediaThumbnail url={preview.poster.url}/>
     <span className="cms-help">Automatic thumbnail</span>
    </div>}
    <div className="cms-video-cover-picker"><ImagePicker assetId={cover?.id??null} url={cover?.url??null} images={[]}
      onChange={(_,__,image)=>setCover(image?photo(image):null)} onBusy={setUploadingImage}/></div>
   </>}
   {(kind==='album'||videoEntry&&source==='upload')&&<VideoPicker onReady={item=>add([item])} onBusy={setUploadingVideo}/>}

  </div>
  {items.length>0&&(!videoEntry||source==='upload')&&<section className="cms-panel"><h2>{multi?'Gallery media':'Selected media'}</h2>
   <div className={videoEntry?'cms-card-grid cms-video-selection':'cms-card-grid'}>{items.map((item,index)=><div key={item.id} className="cms-panel">
    {item.type==='image'?<Image unoptimized src={item.url} alt={item.alt} width={item.width} height={item.height}/>:<video controls preload="none" aria-label={item.name} src={item.url} className="w-full"/>}
    <p>{item.alt||item.name}</p>
    <div className="cms-media-tools">
     {multi&&<><button type="button" disabled={index===0||busy} onClick={()=>move(index,-1)} aria-label={`Move item ${index+1} earlier`}>← Earlier</button><button type="button" disabled={index===items.length-1||busy} onClick={()=>move(index,1)} aria-label={`Move item ${index+1} later`}>Later →</button></>}
     <button type="button" disabled={busy} onClick={()=>setItems(current=>current.filter(asset=>asset.id!==item.id))}>Remove</button>
    </div>
   </div>)}</div>
  </section>}
  {internship&&<section className="cms-panel cms-form">
   <h2>Participants (optional)</h2>
   {participants.map((person,index)=><div className="cms-panel cms-form" key={index}>
    <label>Participant name<input maxLength={160} value={person.name} onChange={event=>{
     const name=event.target.value;
     setParticipants(current=>current.map((entry,i)=>i===index?{...entry,name}:entry));
    }}/></label>
    <ImagePicker assetId={person.photo?.id??null} url={person.photo?.url??null} images={[]}
     onChange={(_,__,image)=>setParticipants(current=>current.map((entry,i)=>i===index?{...entry,photo:image?photo(image):null}:entry))}
     onBusy={value=>setParticipantUploads(current=>({...current,[index]:value}))}/>
    <button type="button" disabled={busy} onClick={()=>setParticipants(current=>current.filter((_,i)=>i!==index))}>Remove participant</button>
   </div>)}
   <button type="button" className="cms-secondary-button" disabled={busy} onClick={()=>setParticipants(current=>[...current,{name:''}])}>Add participant</button>
  </section>}
  {state.error&&<p className="cms-feedback cms-feedback-error" role="alert">{state.error}</p>}
  <div className="cms-publish-bar">
   <button className="cms-secondary-button" name="operation" value="draft" disabled={busy}>Save draft</button>
   <button className="cms-button" name="operation" value="publish" disabled={busy}>{live?'Publish changes':'Publish'}</button>
   {live&&<button className="cms-secondary-button" name="operation" value="unpublish" disabled={busy}>Unpublish</button>}
  </div>
  {record&&canDelete&&<details className="cms-panel"><summary>Permanent deletion</summary><label className="cms-checkbox"><input name="confirm" type="checkbox"/>Permanently delete this entry and queue unused media for removal</label><button name="operation" value="delete" className="cms-danger-button" disabled={busy}>Delete permanently</button></details>}
 </form>;
}
