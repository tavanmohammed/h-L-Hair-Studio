import test from "node:test";
import assert from "node:assert/strict";
import {availableSlots,individualSchedule,reservationKeys,bookingStylistId} from "../lib/availability.js";
const schedule={open:"11:00",close:"13:00",closed:false,rules:[]};
const end=b=>b.endTime;
test("legacy regular appointments block main stylist only",()=>{
  const bookings=[{bookingType:"regular",time:"11:00",endTime:"11:30",status:"confirmed"}];
  assert.equal(bookingStylistId(bookings[0]),"main");
  assert(!availableSlots(schedule,30,"main",bookings,end).includes("11:00"));
  assert(availableSlots(schedule,30,"other",bookings,end).includes("11:00"));
});
test("legacy nail appointments remain assigned to nail technician",()=>{
  const bookings=[{bookingType:"nails",time:"11:00",endTime:"11:45"}];
  assert(!availableSlots(schedule,30,"nails",bookings,end).includes("11:15"));
  assert(availableSlots(schedule,30,"main",bookings,end).includes("11:15"));
});
test("cancelled bookings release availability; touching bookings are allowed",()=>{
  const bookings=[{stylistId:"s",time:"11:15",endTime:"11:45",status:"cancelled"},{stylistId:"s",time:"12:00",endTime:"12:30",status:"confirmed"}];
  const result=availableSlots(schedule,30,"s",bookings,end);
  assert(result.includes("11:30"));
  assert(!result.includes("11:45"));
  assert(result.includes("12:30"));
});
test("individual hours, dates off and salon closures respected",()=>{
  const hours=Array.from({length:7},()=>({open:"10:00",close:"18:00"}));
  hours[1]={open:"",close:""};
  const s={weeklyHours:hours,daysOff:["2027-01-06"]};
  assert(individualSchedule("2027-01-04",s,schedule).closed);
  assert(individualSchedule("2027-01-06",s,schedule).closed);
  assert.equal(individualSchedule("2027-01-05",s,schedule).open,"10:00");
  assert(individualSchedule("2027-01-05",s,{...schedule,rules:[{kind:"closed"}]}).closed);
  const special=individualSchedule("2027-01-05",s,{...schedule,rules:[{kind:"hours",open:"12:00",close:"16:00"}]});
  assert.equal(special.open,"12:00");assert.equal(special.close,"16:00");
});
test("salon block excludes overlapping services",()=>{
  assert.deepEqual(availableSlots({...schedule,blockRule:{blocks:[{start:"11:30",end:"12:30"}]}},30,"s",[],end),["11:00","12:30"]);
});
test("reservation keys overlap only for the same stylist, day and occupied minute",()=>{
  const a=new Set(reservationKeys("s","2027-01-05","11:00",20));
  assert(reservationKeys("s","2027-01-05","11:15",30).some(k=>a.has(k)));
  assert(!reservationKeys("other","2027-01-05","11:15",30).some(k=>a.has(k)));
  assert(!reservationKeys("s","2027-01-05","11:20",30).some(k=>a.has(k)));
  assert(!reservationKeys("s","2027-01-06","11:15",30).some(k=>a.has(k)));
});
