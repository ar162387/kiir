import type {MediaImage} from './program-types';

export async function confirmImage(upload:{id:string;filename:string;alt:string}):Promise<{image:MediaImage;url:string}> {
 const response=await fetch('/api/media/finalize',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(upload)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error??'The image could not be confirmed.');
 return result;
}

export async function uploadImage(file:File,alt:string,progress:(message:string)=>void){
 const response=await fetch('/api/media/sign',{method:'POST'});
 const config=await response.json();
 if(!response.ok)throw Error(config.error??'The upload could not be started.');
 const body=new FormData();
 body.set('file',file,file.name);
 for(const [key,value] of Object.entries({...config.parameters,api_key:config.apiKey,signature:config.signature}))body.set(key,String(value));
 await new Promise<void>((resolve,reject)=>{
  const xhr=new XMLHttpRequest();
  xhr.open('POST',`https://api.cloudinary.com/v1_1/${config.cloud}/image/upload`);
  xhr.timeout=120000;
  xhr.upload.onprogress=e=>progress(e.lengthComputable?`Uploading ${Math.round(e.loaded/e.total*100)}%…`:'Uploading…');
  xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve():reject(Error('The image could not be uploaded. Please retry.'));
  xhr.onerror=xhr.ontimeout=()=>reject(Error('The upload was interrupted. Please retry.'));
  xhr.send(body);
 });
 return {id:config.id as string,filename:file.name.slice(0,255),alt};
}

export async function optimizeImage(file:File) {
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG, or WebP image.');
  const bitmap=await createImageBitmap(file,{imageOrientation:'from-image'});
  try {
    const scale=Math.min(1,2400/Math.max(bitmap.width,bitmap.height));
    const canvas=document.createElement('canvas');
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    const context=canvas.getContext('2d');
    if(!context) throw new Error('Your browser could not prepare this image.');
    context.drawImage(bitmap,0,0,canvas.width,canvas.height);
    for(const quality of [0.86,0.78,0.68]){
      const type=file.type==='image/png'&&quality<0.86?'image/webp':file.type;
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,type,quality));
      if(blob&&blob.size<=10_000_000)return blob;
    }
    throw new Error('The optimized image exceeds Cloudinary’s 10 MB allowance.');
  } finally {bitmap.close();}
}
