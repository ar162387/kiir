'use client';

import {useEffect,useRef,type ReactNode} from 'react';

export default function MoodboardGrid({children}:{children:ReactNode}) {
 const grid=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  if(!grid.current||!('ResizeObserver' in window))return;
  const element=grid.current;
  const cards=element.querySelectorAll('.kiir-moodboard-card');
  function measure(target:Element) {
   const card=target.parentElement;
   if(card)card.style.gridRowEnd=`span ${Math.ceil(target.getBoundingClientRect().height/8)+2}`;
  }
  // Set row spans before enabling the compact grid so the archive sentinel
  // does not briefly jump into view during hydration.
  cards.forEach(measure);
  element.dataset.measured='true';
  const observer=new ResizeObserver(entries=>entries.forEach(({target})=>measure(target)));
  cards.forEach(card=>observer.observe(card));
  return ()=>observer.disconnect();
 },[children]);
 return <div className="kiir-moodboard" ref={grid}>{children}</div>;
}
