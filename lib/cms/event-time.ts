export function eventLocal(instant:string|null,zone:string){if(!instant)return '';try{const f=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});const p=Object.fromEntries(f.formatToParts(new Date(instant)).map(v=>[v.type,v.value]));return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;}catch{return '';}}
export function eventInstant(local:string,zone:string):string|null {if(!local)return null;const target=Date.parse(local+'Z');if(Number.isNaN(target))throw Error('Choose a valid date and time.');let guess=target;for(let i=0;i<3;i++){const offset=Date.parse(eventLocal(new Date(guess).toISOString(),zone)+'Z')-guess;guess=target-offset;}const instant=new Date(guess).toISOString();if(eventLocal(instant,zone)!==local)throw Error('This local time does not exist in the selected time zone.');return instant;}

export type EventPeriod = {month?:number;year?:number};

export function eventPeriod(month?:string,year?:string):EventPeriod {
  return {
    month:month&&/^(0?[1-9]|1[0-2])$/.test(month)?Number(month):undefined,
    year:year&&/^\d{1,4}$/.test(year)&&Number(year)>0?Number(year):undefined,
  };
}

export function eventPeriodBounds({month,year}:EventPeriod) {
  if(!year)return null;
  const startMonth=month??1;
  const endMonth=month??12;
  const leap=year%4===0&&(year%100!==0||year%400===0);
  const last=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][endMonth-1];
  const prefix=String(year).padStart(4,'0');
  return {
    start:`${prefix}-${String(startMonth).padStart(2,'0')}-01`,
    end:`${prefix}-${String(endMonth).padStart(2,'0')}-${last}`,
  };
}
