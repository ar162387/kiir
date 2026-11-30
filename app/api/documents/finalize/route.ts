import {getStaffSession} from '@/lib/cms/session';
import {createAdminClient} from '@/lib/supabase/admin';
import {cloudinaryConfig,getCloudinaryAsset,signCloudinary} from '@/lib/cms/cloudinary';
import {isSameOriginRequest} from '@/lib/cms/request-origin';
import {DOCUMENT_BUCKET,documentObjectPath,isPdfResponse} from '@/lib/cms/document-storage';
import {validUUID} from '@/lib/cms/content-types';
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
export async function POST(request:Request){
 if(!isSameOriginRequest(request))return json({error:'Invalid upload origin.'},403);
 const{member}=await getStaffSession();if(!member||member.must_change_password)return json({error:'Staff sign-in required.'},403);
 if(Number(request.headers.get('content-length')??0)>2048)return json({error:'Invalid PDF confirmation.'},400);
 try{
 const{id,filename}=await request.json();if(typeof id!=='string'||!validUUID(id)||typeof filename!=='string'||filename.length>255)return json({error:'Invalid PDF confirmation.'},400);
 const admin=createAdminClient();const{data:asset}=await admin.from('media_assets').select('*').eq('id',id).eq('uploaded_by',member.user_id).eq('resource_type','raw').single();
 if(asset?.status==='ready')return json({id:asset.id,name:asset.original_filename});
 if(!asset||asset.status!=='pending'||Date.now()-Date.parse(asset.created_at)>7200000)return json({error:'This upload expired. Upload the PDF again.'},409);
 const{data:allowed,error:rateError}=await admin.rpc('cms_consume_rate_limit',{bucket:`pdf-finalize:${member.user_id}`,max_attempts:60,window_seconds:3600});if(rateError||!allowed)return json({error:'Too many upload confirmations. Try later.'},429);
 let bytes:number;
 let providerIdentity:Record<string,string|number>={};
 let download:string;
 if(asset.provider==='supabase'){
  if(asset.storage_path!==documentObjectPath(id))throw Error();
  const bucket=admin.storage.from(DOCUMENT_BUCKET);
  const [{data:info,error:infoError},{data:signed,error:signError}]=await Promise.all([
   bucket.info(asset.storage_path),bucket.createSignedUrl(asset.storage_path,60),
  ]);
  if(infoError||signError)throw Error();
  bytes=Number(info.size);
  download=signed.signedUrl;
 }else{
  const file=await getCloudinaryAsset(asset.public_id,'raw');
  if(file.public_id!==asset.public_id||file.resource_type!=='raw'||file.type!=='upload'||!file.asset_id||!Number.isSafeInteger(file.version))throw Error();
  bytes=file.bytes;
  providerIdentity={cloudinary_asset_id:file.asset_id,version:file.version};
  const config=cloudinaryConfig(),parameters={public_id:asset.public_id,format:'pdf',type:'upload',attachment:true,timestamp:Math.floor(Date.now()/1000),expires_at:Math.floor(Date.now()/1000)+60};
  const query=new URLSearchParams({...Object.fromEntries(Object.entries(parameters).map(([k,v])=>[k,String(v)])),api_key:config.key,signature:signCloudinary(parameters)});
  download=`https://api.cloudinary.com/v1_1/${config.cloud}/raw/download?${query}`;
 }
 if(!Number.isSafeInteger(bytes)||bytes<5)return json({error:'Choose a valid PDF.'},400);
 const response=await fetch(download,{cache:'no-store',headers:{Range:'bytes=0-7'},signal:AbortSignal.timeout(20000)});
 if(!await isPdfResponse(response))return json({error:'The uploaded file is not a PDF.'},400);
 const{data:ready,error}=await admin.from('media_assets').update({...providerIdentity,status:'ready',format:'pdf',bytes,
   original_filename:filename,finalized_at:new Date().toISOString()}).eq('id',id).eq('status','pending').select('id,original_filename').single();
 if(error||!ready)return json({error:'PDF confirmation could not be saved. Retry confirmation.'},409);
 return json({id:ready.id,name:ready.original_filename});
 }catch{return json({error:'The PDF could not be verified. Retry confirmation; abandoned uploads are cleaned up automatically.'},503);}
}
