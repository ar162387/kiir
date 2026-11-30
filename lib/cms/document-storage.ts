import 'server-only';

import {getSupabaseConfig} from '@/lib/supabase/config';

export const DOCUMENT_BUCKET='kiir-documents';
export const CLOUDINARY_RAW_LIMIT=10_000_000;

export function documentObjectPath(id:string){return `${id}.pdf`;}

export function documentUploadEndpoint(){
  const url=new URL(getSupabaseConfig()!.url);
  if(url.hostname.endsWith('.supabase.co'))url.hostname=url.hostname.replace('.supabase.co','.storage.supabase.co');
  url.pathname='/storage/v1/upload/resumable/sign';
  return url.toString();
}

export async function isPdfResponse(response:Response){
  if(!response.ok||!response.body)return false;
  const reader=response.body.getReader();
  let header='';
  try{
    while(header.length<5){
      const {done,value}=await reader.read();
      if(done)break;
      header+=new TextDecoder().decode(value.slice(0,5-header.length));
    }
  }finally{
    await reader.cancel();
  }
  return header.startsWith('%PDF-');
}
