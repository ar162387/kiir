import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const assets=new Map([
  ['browser-qpdf.js','text/javascript; charset=utf-8'],
  ['qpdf-core.js','text/javascript; charset=utf-8'],
  ['qpdf-core.wasm','application/wasm'],
]);

export async function GET(_request:Request,{params}:{params:Promise<{asset:string}>}){
  const {asset}=await params;
  const type=assets.get(asset);
  if(!type)return new Response('Not found',{status:404});
  const bytes=await readFile(join(process.cwd(),'node_modules','@wasm-zoo','qpdf',asset));
  return new Response(new Uint8Array(bytes),{headers:{
    'Content-Type':type,'Cache-Control':'public, max-age=86400',
  }});
}
