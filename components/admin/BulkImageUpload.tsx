'use client';

import { useRef, useState } from 'react';
import { confirmImage, optimizeImage, uploadImage } from '@/lib/cms/image-upload';
import type { MediaImage } from '@/lib/cms/program-types';

type Upload = {
  file?: File;
  filename: string;
  key: number;
  status: string;
  image?: MediaImage;
  pending?: Awaited<ReturnType<typeof uploadImage>>;
  failed?: boolean;
};

export function insertUploadedPhoto<T extends {id:string}>(items:T[], photo:T, following:string[]) {
  if(items.some(item=>item.id===photo.id))return items;
  const index=items.findIndex(item=>following.includes(item.id));
  return index<0?[...items,photo]:[...items.slice(0,index),photo,...items.slice(index)];
}

export default function BulkImageUpload({onPhoto,onBusy,remaining}:{onPhoto:(photo:MediaImage,following:string[])=>void;onBusy:(busy:boolean)=>void;remaining?:number}) {
  const [entries,setEntries]=useState<Upload[]>([]);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const cursor=useRef(0);
  const queue=useRef<Upload[]>([]);

  function change(entry:Upload, patch:Partial<Upload>) {
    Object.assign(entry,patch);
    setEntries(queue.current.map(item=>({...item})));
  }

  async function run(entries:Upload[]) {
    setBusy(true);
    onBusy(true);
    try {
      for(const entry of entries){
        change(entry,{status:'Optimizing…',failed:false});
        try {
          if(!entry.pending){
            if(!entry.file)continue;
            const image=await optimizeImage(entry.file);
            const name=image.type===entry.file.type?entry.filename:entry.filename.replace(/\.[^.]+$/,'.webp');
            entry.pending=await uploadImage(new File([image],name,{type:image.type}),'',status=>change(entry,{status}));
          }
          change(entry,{status:'Verifying…'});
          const {image}=await confirmImage(entry.pending);
          const following=queue.current.filter(item=>item.key>entry.key&&item.image).map(item=>item.image!.id);
          onPhoto(image,following);
          change(entry,{image,status:'Ready',pending:undefined,file:undefined});
        }catch(error){
          change(entry,{status:error instanceof Error?error.message:'Upload failed.',failed:true});
        }
      }
    }finally{
      setBusy(false);
      onBusy(false);
    }
  }

  return <div className="cms-field-stack">
    <label>Upload photos<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy||remaining===0} onChange={event=>{
      const files=Array.from(event.target.files??[]);
      event.target.value='';
      const selected=(remaining===undefined?files:files.slice(0,remaining)).map(file=>({file,filename:file.name,key:cursor.current++,status:'Waiting…'}));
      setNotice(selected.length<files.length?'The remaining gallery slots have been filled.':'');
      queue.current=[...queue.current,...selected];
      if(selected.length)void run(selected);
    }}/></label>
    {notice&&<p role="status">{notice}</p>}
    {entries.length>0&&<ul className="cms-help" aria-live="polite">
      {entries.map(entry=><li key={entry.key}>{entry.filename} · {entry.status} {entry.failed&&<button type="button" disabled={busy||remaining===0} onClick={()=>void run([queue.current.find(item=>item.key===entry.key)!])}>Retry</button>}</li>)}
    </ul>}
  </div>;
}
