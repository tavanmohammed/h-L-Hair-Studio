export const legacyStylistId = type => type==="nails"?"nails":"main";
export const bookingStylistId = booking => booking.stylistId||legacyStylistId(booking.bookingType);
export const bookingStylistName = booking => booking.stylistName||(bookingStylistId(booking)==="nails"?"Nail technician":"Heshw");
export const toMinute = time => {const [h,m]=time.split(":").map(Number);return h*60+m;};
export const clock = minutes => String(Math.floor(minutes/60)).padStart(2,"0")+":"+String(minutes%60).padStart(2,"0");
export const overlaps = (a,b,c,d) => toMinute(a)<toMinute(d)&&toMinute(c)<toMinute(b);
export function individualSchedule(date,stylist,salon) {
  if(stylist.daysOff?.includes(date)||salon.rules.some(r=>r.kind==="closed"))return {closed:true};
  if(stylist.inheritSalonHours)return salon;
  const hours=stylist.weeklyHours?.[new Date(date+"T12:00:00Z").getUTCDay()];
  if(!hours?.open||!hours?.close)return {closed:true};
  const special=salon.rules.find(r=>r.kind==="hours");
  const open=special?.open&&special.open>hours.open?special.open:hours.open;
  const close=special?.close&&special.close<hours.close?special.close:hours.close;
  return {open,close,closed:open>=close,blockRule:salon.blockRule};
}
export function availableSlots(schedule,duration,stylistId,bookings,endTimeOf) {
  if(schedule.closed)return [];
  const busy=bookings.filter(b=>bookingStylistId(b)===stylistId&&b.status!=="cancelled");
  const result=[];
  for(let minute=toMinute(schedule.open);minute+duration<=toMinute(schedule.close);minute+=15){
    const start=clock(minute),end=clock(minute+duration);
    if(!schedule.blockRule?.blocks?.some(b=>overlaps(start,end,b.start,b.end))&&!busy.some(b=>overlaps(start,end,b.time,endTimeOf(b))))result.push(start);
  }
  return result;
}
export function reservationKeys(stylistId,date,time,duration){
  return Array.from({length:duration},(_,i)=>stylistId+":"+date+":"+(toMinute(time)+i));
}
