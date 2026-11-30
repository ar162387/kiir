'use client';

import { useState } from 'react';
import { eventInstant, eventLocal } from '@/lib/cms/event-time';

export default function EventDateInput({label,instant,dateOnly,zone,end=false,onChange,onError}:{
  label:string;instant:string|null;dateOnly?:boolean;zone:string;end?:boolean;
  onChange:(instant:string|null,dateOnly:boolean)=>void;onError:(message:string)=>void;
}) {
  const local=eventLocal(instant,zone);
  const [date,setDate]=useState(local.slice(0,10));
  const [time,setTime]=useState(dateOnly?'':local.slice(11));

  function update(nextDate:string,nextTime:string) {
    setDate(nextDate);
    setTime(nextTime);
    try {
      if(!nextDate&&nextTime)throw Error('Choose a date for the event time.');
      const value=nextDate?eventInstant(`${nextDate}T${nextTime||(end?'23:59':'00:00')}`,zone):null;
      onChange(value,!nextTime);
      onError('');
    } catch(error) {
      onError((error as Error).message);
    }
  }

  return <div className="cms-inline-fields">
    <label>{label} date (optional)<input type="date" value={date} onChange={event=>update(event.target.value,time)}/></label>
    <label>{label} time (optional)<input type="time" value={time} onChange={event=>update(date,event.target.value)}/></label>
  </div>;
}
