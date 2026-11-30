import {createAdminClient} from '@/lib/supabase/admin';
import {getStaffSession} from '@/lib/cms/session';
import {cloudinaryConfig,signCloudinary} from '@/lib/cms/cloudinary';
import {DOCUMENT_BUCKET,documentObjectPath} from '@/lib/cms/document-storage';
import {validUUID} from '@/lib/cms/content-types';
export const maxDuration=180;
export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
 const {id}=await params;if(!validUUID(id))return new Response('Not found',{status:404});
 const admin=createAdminClient();
 // A file must be referenced by a live snapshot; unpublished files require staff.
 const {data:refs}=await admin.from('media_references').select('content_id').eq('asset_id',id).eq('slot','published');
 const ids=refs?.map(r=>r.content_id)??[];let publicFile=false;
 if(ids.length){const{data:live}=await admin.from('content_live').select('id').in('id',ids).limit(1);publicFile=Boolean(live?.length);}
 if(!publicFile){const{member}=await getStaffSession();if(!member||member.must_change_password)return new Response('Not found',{status:404});}
 const {data:a}=await admin.from('media_assets').select('*').eq('id',id).eq('resource_type','raw').eq('status','ready').single();if(!a)return new Response('Not found',{status:404});
 try{
 let download:string;
 if(a.provider==='supabase'){
  if(a.storage_path!==documentObjectPath(id))throw Error();
  const {data,error}=await admin.storage.from(DOCUMENT_BUCKET).createSignedUrl(a.storage_path,60);
  if(error)throw error;
  download=data.signedUrl;
 }else{
  const config=cloudinaryConfig();const parameters={public_id:a.public_id,format:'pdf',type:'upload',attachment:true,timestamp:Math.floor(Date.now()/1000),expires_at:Math.floor(Date.now()/1000)+60};
  const query=new URLSearchParams({...Object.fromEntries(Object.entries(parameters).map(([k,v])=>[k,String(v)])),api_key:config.key,signature:signCloudinary(parameters)});
  download=`https://api.cloudinary.com/v1_1/${config.cloud}/raw/download?${query}`;
 }
 const range=request.headers.get('range');
 const response=await fetch(download,{cache:'no-store',headers:range?{Range:range}:{},signal:AbortSignal.timeout(120000)});
 if(!response.ok&&response.status!==416)return new Response('Document delivery is temporarily unavailable. Please try again.',{status:503});
 const headers=new Headers({'Content-Type':'application/pdf','Content-Disposition':`attachment; filename="${a.original_filename.replace(/[^a-zA-Z0-9._-]/g,'_')}"`,'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex'});
 for(const name of ['accept-ranges','content-range','content-length']){
  const value=response.headers.get(name);
  if(value&&(!response.headers.has('content-encoding')||name!=='content-length'))headers.set(name,value);
 }
 return new Response(response.body,{status:response.status,headers});
 }catch{return new Response('Document delivery is temporarily unavailable.',{status:503});}
}
