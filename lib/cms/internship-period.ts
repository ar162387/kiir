export type InternshipPeriod = {
 start_month?:number|null;
 start_year?:number|null;
 end_month?:number|null;
 end_year?:number|null;
};

export function internshipPeriodError({start_month,start_year,end_month,end_year}:InternshipPeriod) {
 const valid=(value:number|null|undefined,min:number,max:number)=>
  value==null||Number.isInteger(value)&&value>=min&&value<=max;
 if(!valid(start_month,1,12)||!valid(end_month,1,12))return 'Choose a valid month.';
 if(!valid(start_year,1000,9999)||!valid(end_year,1000,9999))return 'Enter a four-digit year.';
 if(start_year!=null&&end_year!=null&&(
  end_year<start_year||end_year===start_year&&start_month!=null&&end_month!=null&&end_month<start_month
 ))return 'The end date must be on or after the start date.';
 return null;
}

export function internshipMonth(month:number,language:'en'|'ur'='en') {
 return new Intl.DateTimeFormat(language==='ur'?'ur-PK':'en-GB',{month:'long',timeZone:'UTC'})
  .format(new Date(Date.UTC(2000,month-1,1)));
}

export function internshipPeriodLabel(period:InternshipPeriod={},language:'en'|'ur'='en') {
 const {start_month,start_year,end_month,end_year}=period;
 const label=(month?:number|null,year?:number|null)=>[month?internshipMonth(month,language):null,year].filter(Boolean).join(' ');
 const start=label(start_month,start_year);
 const end=label(end_month,end_year);
 const ongoing=Boolean(start_month&&!end);
 let dates=start||end;
 if(start&&end&&start!==end)dates=start+(start_month||end_month?' – ':'–')+end;
 if(!start&&end)dates=language==='ur'?`${end} تک`:`Until ${end}`;
 return {dates,ongoing};
}
