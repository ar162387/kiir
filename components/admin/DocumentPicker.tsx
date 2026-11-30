'use client';
import {generatePdfCover} from '@/lib/cms/pdf-cover';
import type {MediaImage} from '@/lib/cms/program-types';
import {useRef,useState} from 'react';
import {optimizePdf,prepareDocument,transferDocument,type DocumentUpload} from '@/lib/cms/document-upload';
export default function DocumentPicker({label,id,onChange,onBusy,autoCover=false,hasGeneratedCover=false}:{label:string;id:string|null;autoCover?:boolean;hasGeneratedCover?:boolean;onChange:(id:string|null,cover?:{image:MediaImage;url:string})=>void;onBusy:(busy:boolean)=>void}){
 const source=useRef<File|null>(null);
 const resumable=useRef<{file:File;config:DocumentUpload}|null>(null);
 const [canResume,setCanResume]=useState(false);
 const input=useRef<HTMLInputElement>(null);const[busy,setBusy]=useState(false),[progress,setProgress]=useState(''),[error,setError]=useState(''),[name,setName]=useState(''),[pending,setPending]=useState<{id:string;filename:string}|null>(null);
 async function confirm(upload:{id:string;filename:string}){const response=await fetch('/api/documents/finalize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(upload)});const result=await response.json();if(!response.ok)throw Error(result.error??'The PDF could not be confirmed.');setName(result.name);setPending(null);
 let cover;
 if(autoCover&&source.current){
  setProgress('Creating a cover from page one…');
  try{
   const url=URL.createObjectURL(source.current);
   try{cover=await generatePdfCover(url,upload.filename);}finally{URL.revokeObjectURL(url);}
  }
  catch{setError('The PDF is ready. Choose a custom image if you would like a cover.');}
 }
 source.current=null;
 onChange(result.id,cover);setProgress('PDF uploaded and verified. Save to attach it.');}
 async function upload(file?:File){
  setBusy(true);onBusy(true);setError('');setPending(null);setCanResume(false);setProgress('Preparing PDF…');
  try {
   if(file){
    resumable.current=null;
    source.current=null;
    if(!file.name.toLowerCase().endsWith('.pdf')||file.size<5||!new TextDecoder().decode(await file.slice(0,5).arrayBuffer()).startsWith('%PDF-'))throw Error('Choose a valid PDF file.');
    source.current=file;
    const prepared=await optimizePdf(file);
    resumable.current={file:prepared,config:await prepareDocument(prepared)};
   }
   const transfer=resumable.current;
   if(!transfer)throw Error('Choose a PDF file.');
   await transferDocument(transfer.file,transfer.config,setProgress);
   resumable.current=null;
   const upload={id:transfer.config.id,filename:transfer.file.name.slice(0,255)};
   setPending(upload);setProgress('Verifying PDF…');await confirm(upload);
  }catch(error){
   setError(error instanceof Error?error.message:'PDF upload failed.');
   setCanResume(resumable.current?.config.provider==='supabase');setProgress('');
  }finally{setBusy(false);onBusy(false);if(input.current)input.current.value='';}
 }
 async function regenerate(){
  if(!id)return;
  setBusy(true);onBusy(true);setError('');setProgress('Creating a cover from page one…');
  try{
   onChange(id,await generatePdfCover(`/api/documents/${id}`,name||'Publication PDF'));
   setProgress('Cover ready. Save to keep it.');
  }catch{setError('The first page could not be rendered. You can choose a custom image.');setProgress('');}
  finally{setBusy(false);onBusy(false);}
 }
 return <div className="cms-panel cms-document-picker"><label>{label}<input ref={input} type="file" accept="application/pdf,.pdf" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)void upload(file);}}/></label>{id&&<p className="cms-help">{name||'PDF attached'} · <a href={`/api/documents/${id}`} target="_blank" rel="noopener noreferrer">Download</a> <button type="button" disabled={busy} onClick={()=>onChange(null)}>Remove PDF</button></p>}<p role="status" className="cms-help">{progress}</p>{error&&<p role="alert" className="cms-feedback cms-feedback-error">{error}</p>}{canResume&&!busy&&<button type="button" className="cms-secondary-button" onClick={()=>void upload()}>Resume PDF upload</button>}{pending&&!busy&&<button type="button" className="cms-secondary-button" onClick={async()=>{setBusy(true);onBusy(true);setError('');try{await confirm(pending);}catch(e){setError((e as Error).message);}finally{setBusy(false);onBusy(false);}}}>Retry PDF confirmation</button>}{id&&autoCover&&!hasGeneratedCover&&!busy&&<button className="cms-secondary-button" type="button" onClick={()=>void regenerate()}>Use the PDF’s first page as cover</button>}<p className="cms-help">PDFs are optimized when the original formatting and document integrity can be preserved.</p></div>;
}
