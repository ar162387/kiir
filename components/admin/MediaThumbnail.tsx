'use client';

import {useState} from 'react';
import Image from 'next/image';

export default function MediaThumbnail({url}:{url?:string}){
 const [failed,setFailed]=useState('');
 return <span className="cms-media-thumbnail" aria-hidden="true">
  {url&&failed!==url
   ?<Image src={url.replace('w_1600','w_320')} fill unoptimized alt="" sizes="80px" onError={()=>setFailed(url)}/>
   :<span>▶</span>}
 </span>;
}
