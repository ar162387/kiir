'use client';

import {useCallback,useEffect,useRef,useState,useSyncExternalStore,type ReactNode} from 'react';

const subscribe=()=>()=>{};
const browserSupportsObserver=()=>typeof IntersectionObserver!=='undefined';

export function useScrollLoading(more:boolean,busy:boolean,failed:boolean,load:()=>void) {
 const supported=useSyncExternalStore(subscribe,browserSupportsObserver,()=>false);
 const marker=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  const target=marker.current;
  if(!supported||!target||!more||busy||failed)return;
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting))load();
  },{rootMargin:'320px 0px'});
  observer.observe(target);
  return ()=>observer.disconnect();
 },[supported,more,busy,failed,load]);
 return {marker,supported};
}

export function archiveEndpoint(section:string,nextPageHref:string,extras:Record<string,string>={}) {
 const query=new URLSearchParams(nextPageHref.split('?')[1]??'');
 query.set('section',section);
 for(const [key,value] of Object.entries(extras))query.set(key,value);
 return '/api/archive?'+query.toString();
}

export default function ScrollArchive<T extends {slug:string}>({initial,page,more,endpoint,ur,fallback,render}:{
 initial:T[];page:number;more:boolean;endpoint:string;ur:boolean;fallback:ReactNode;render:(items:T[])=>ReactNode;
}) {
 const [items,setItems]=useState(initial);
 const [next,setNext]=useState(page+1);
 const [hasMore,setHasMore]=useState(more);
 const [busy,setBusy]=useState(false);
 const [failed,setFailed]=useState(false);
 const request=useRef<AbortController|null>(null);

 useEffect(()=>()=>request.current?.abort(),[]);

 const load=useCallback(async()=>{
  if(request.current||!hasMore)return;
  const controller=new AbortController();
  request.current=controller;
  setBusy(true);
  setFailed(false);

  try{
   const url=new URL(endpoint,location.origin);
   url.searchParams.set('page',String(next));
   const response=await fetch(url,{signal:controller.signal});
   if(!response.ok)throw Error();
   const batch:{items:T[];more:boolean}=await response.json();
   if(controller.signal.aborted)return;
   setItems(previous=>{
    const seen=new Set(previous.map(item=>item.slug));
    return [...previous,...batch.items.filter(item=>{
     if(seen.has(item.slug))return false;
     seen.add(item.slug);
     return true;
    })];
   });
   setNext(value=>value+1);
   setHasMore(batch.more&&batch.items.length>0&&next<10000);
  }catch{
   if(!controller.signal.aborted)setFailed(true);
  }finally{
   request.current=null;
   if(!controller.signal.aborted)setBusy(false);
  }
 },[endpoint,hasMore,next]);

 const {marker,supported}=useScrollLoading(hasMore,busy,failed,load);
 return <>
  {render(items)}
  {hasMore&&<div ref={marker} className="min-h-px text-center">
   {busy&&<p className="py-4 text-sm text-muted" role="status">{ur?'مزید مواد لوڈ ہو رہا ہے…':'Loading more…'}</p>}
   {failed&&<div className="py-4">
    <p className="text-sm text-muted" role="alert">{ur?'مزید مواد لوڈ نہیں ہو سکا۔':'More items could not be loaded.'}</p>
    <button type="button" className="mt-2 border border-line px-4 py-2 text-navy" onClick={()=>void load()}>{ur?'دوبارہ کوشش کریں':'Retry'}</button>
   </div>}
  </div>}
  <div hidden={supported&&!failed}>{fallback}</div>
 </>;
}
