'use client';

import {useState} from 'react';
import Image from 'next/image';

export type VideoDisplaySource = {youtube:string}|{url:string};
export type Poster = {url:string;width:number;height:number};

export function VideoCover({poster,portrait}:{poster:Poster;portrait:boolean}) {
 const [failed,setFailed]=useState('');
 const ratio=poster.width>0&&poster.height>0?`${poster.width}/${poster.height}`:(portrait?'9/16':'16/9');
 return <div className={`relative mx-auto w-full overflow-hidden bg-navy ${portrait?'max-w-64':''}`} style={{aspectRatio:ratio}}>
  {poster.url&&failed!==poster.url&&<Image unoptimized src={poster.url} fill alt="" className="object-contain" onError={()=>setFailed(poster.url)}/>}
  <span aria-hidden className="pointer-events-none absolute inset-0 grid place-items-center">
   <span className="grid size-12 place-items-center rounded-full bg-navy/85 text-white">▶</span>
  </span>
 </div>;
}

export default function VideoDisplay({source,poster,width,height,title,ur}:{source:VideoDisplaySource;poster:Poster;width:number;height:number;title:string;ur:boolean}) {
 const [playing,setPlaying]=useState(false);
 const [failed,setFailed]=useState(false);
 const portrait=height>width;
 const ratio=width>0&&height>0?`${width}/${height}`:'16/9';
 const caption=ur?`ویڈیو چلائیں: ${title}`:`Play ${title}`;
 const frameClass=portrait?'max-w-80':'max-w-4xl';
 return <div className={`mx-auto w-full ${frameClass}`}>
  {!playing?<button type="button" aria-label={caption} className="block w-full bg-navy focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-teal" onClick={()=>setPlaying(true)}>
   <VideoCover poster={poster} portrait={poster.height>poster.width}/>
  </button>:<div className="relative w-full min-h-[200px] bg-navy" style={{aspectRatio:ratio}}>
   {'youtube' in source?
    <iframe title={title} className="absolute inset-0 size-full border-0" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen
     referrerPolicy="strict-origin-when-cross-origin" src={`https://www.youtube-nocookie.com/embed/${source.youtube}?playsinline=1&autoplay=1`}/>:
    <video controls playsInline autoPlay preload="metadata" src={source.url} aria-label={title} onError={()=>setFailed(true)} className="absolute inset-0 size-full object-contain"/>}
  </div>}
  {failed&&<p className="mt-2 text-slate" role="status">{ur?'یہ ویڈیو نہیں چل سکی۔':'This video could not be played.'}</p>}
 </div>;
}
