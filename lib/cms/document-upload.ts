import {Upload} from 'tus-js-client';

type PdfFile={name:string;data:Uint8Array<ArrayBuffer>};
type QpdfRuntime={
  load():Promise<void>;
  exec(args:string[],options:{files:PdfFile[];outputs?:string[]}):Promise<{exitCode:number;stdout:string;files:PdfFile[]}>;
  dispose():void;
};
type QpdfApi={loadHosted(options:{baseUrl:string}):QpdfRuntime};
const pdfToolsPath='/api/pdf-tools/';
let qpdfScript:Promise<QpdfApi>|undefined;

function loadQpdf(){
  if(!qpdfScript){
    qpdfScript=new Promise<QpdfApi>((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=pdfToolsPath+'browser-qpdf.js';
      script.async=true;
      script.onload=()=>{
        script.remove();
        const api=(window as Window&{WasmZooQpdf?:QpdfApi}).WasmZooQpdf;
        if(api)resolve(api);
        else reject(Error('PDF optimizer unavailable.'));
      };
      script.onerror=()=>{script.remove();reject(Error('PDF optimizer unavailable.'));};
      document.head.append(script);
    }).catch(error=>{qpdfScript=undefined;throw error;});
  }
  return qpdfScript;
}

type CloudinaryUpload={id:string;cloud:string;apiKey:string;signature:string;parameters:Record<string,string|boolean|number>;provider:'cloudinary'};
type SupabaseUpload={id:string;endpoint:string;token:string;apiKey:string;bucket:string;path:string;provider:'supabase'};
export type DocumentUpload=CloudinaryUpload|SupabaseUpload;

export async function optimizePdf(file:File):Promise<File> {
  // The browser rewrite is optional because QPDF stages multiple copies in memory.
  if(file.size>32*1024*1024||typeof Worker==='undefined')return file;
  let timer:ReturnType<typeof setTimeout>|undefined;
  const runtime=loadQpdf().then(api=>api.loadHosted({baseUrl:new URL(pdfToolsPath,window.location.origin).href}));
  async function optimize(){
    const qpdf=await runtime;
    await qpdf.load();
    const source='/source.pdf';
    const destination='/optimized.pdf';
    const files=[{name:source,data:new Uint8Array(await file.arrayBuffer())}];
    const inspected=await qpdf.exec(['--json','--json-stream-data=none',source],{files});
    if(inspected.exitCode!==0)return file;
    const report=JSON.parse(inspected.stdout);
    if(report.encrypt?.encrypted!==false||/"\/(?:Sig|ByteRange|DocMDP|DSS)"/.test(inspected.stdout))return file;
    const result=await qpdf.exec(['--stream-data=compress','--recompress-flate','--object-streams=generate',source,destination],{files,outputs:[destination]});
    const candidate=result.files[0]?.data;
    if(result.exitCode!==0||!candidate?.byteLength||candidate.byteLength>=file.size)return file;
    const check=await qpdf.exec(['--check',destination],{files:[{name:destination,data:candidate}]});
    return check.exitCode===0?new File([candidate],file.name,{type:'application/pdf'}):file;
  }
  try{
    return await Promise.race([optimize(),new Promise<File>(resolve=>{timer=setTimeout(()=>resolve(file),10000);})]);
  }catch{return file;}
  finally{
    clearTimeout(timer);
    void runtime.then(qpdf=>qpdf.dispose()).catch(()=>{});
  }
}

export async function prepareDocument(file:File):Promise<DocumentUpload>{
  const response=await fetch('/api/documents/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({filename:file.name.slice(0,255),bytes:file.size})});
  const config=await response.json();
  if(!response.ok)throw Error(config.error??'The upload could not be started.');
  return config;
}

export async function transferDocument(file:File,config:DocumentUpload,progress:(text:string)=>void){
  if(config.provider==='supabase'){
    return new Promise<void>((resolve,reject)=>{
      const upload=new Upload(file,{
        endpoint:config.endpoint,
        headers:{'x-signature':config.token,apikey:config.apiKey},
        metadata:{bucketName:config.bucket,objectName:config.path,contentType:'application/pdf',cacheControl:'0'},
        uploadDataDuringCreation:true,removeFingerprintOnSuccess:true,chunkSize:6*1024*1024,
        fingerprint:async()=>`kiir-pdf-${config.id}`,
        retryDelays:[0,1000,3000,5000],
        onProgress:(uploaded,total)=>progress(`Uploading ${Math.round(uploaded/total*100)}%…`),
        onSuccess:()=>resolve(),
        onError:error=>{
          const status='originalResponse' in error?error.originalResponse?.getStatus():undefined;
          reject(Error(status===413?'This PDF exceeds the Supabase storage limit.':'The PDF upload was interrupted. Retry to resume it.'));
        },
      });
      void upload.findPreviousUploads().then(previous=>{
        if(previous[0])upload.resumeFromPreviousUpload(previous[0]);
        upload.start();
      }).catch(reject);
    });
  }
  const body=new FormData();
  body.set('file',file,file.name);
  for(const [key,value] of Object.entries({...config.parameters,api_key:config.apiKey,signature:config.signature}))body.set(key,String(value));
  await new Promise<void>((resolve,reject)=>{
    const xhr=new XMLHttpRequest();
    xhr.open('POST',`https://api.cloudinary.com/v1_1/${config.cloud}/raw/upload`);
    xhr.timeout=120000;
    xhr.upload.onprogress=event=>progress(event.lengthComputable?`Uploading ${Math.round(event.loaded/event.total*100)}%…`:'Uploading…');
    xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error('The upload did not complete. Try again.'));
    xhr.onerror=xhr.ontimeout=()=>reject(Error('The upload was interrupted. Try again.'));
    xhr.send(body);
  });
}
