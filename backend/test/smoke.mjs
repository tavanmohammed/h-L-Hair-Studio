// Run after npm install: node test/smoke.mjs (uses a temporary memory-only server)
import {spawn} from "node:child_process";
import assert from "node:assert/strict";
import {once} from "node:events";
const port=45829,api="http://127.0.0.1:"+port;
const server=spawn(process.execPath,["server.js"],{env:{...process.env,PORT:String(port),MONGO_URI:"",ADMIN_PASSWORD:"test-only-password",JWT_SECRET:"test-only-signing-key-not-for-deployment",SMTP_USER:"",SMTP_PASS:""},stdio:"inherit"});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function call(path,method="GET",body,token){
  const r=await fetch(api+path,{method,headers:{"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
  return {status:r.status,data:await r.json()};
}
try{
  let ready=false;
  for(let i=0;i<100;i++){try{ready=(await call("/health")).status===200;if(ready)break;}catch{}await pause(100);}
  assert(ready,"server should start");
  assert.equal((await call("/api/admin/services")).status,401);
  const auth=await call("/api/auth/login","POST",{password:"test-only-password"});
  assert.equal(auth.status,200);
  const token=auth.data.token;
  const catalog=(await call("/api/catalog")).data;
  assert(catalog.services.length>0);
  const service=(await call("/api/admin/services","POST",{name:"Test haircut",category:"women",price:"$42",durationMinutes:30},token)).data;
  assert.equal(service.price,"$42");
  const availableDay=Array.from({length:7},()=>({open:"11:00",close:"13:00"}));
  const stylist=(await call("/api/admin/stylists","POST",{name:"Test stylist",serviceCategories:["women"],weeklyHours:availableDay,daysOff:[]},token)).data;
  const date="2027-01-05";
  const appointment={name:"Test Customer",phone:"555-0100",serviceId:service.id,date,time:"11:00",stylistId:stylist.id};
  const first=await call("/api/admin/bookings","POST",appointment,token);
  assert.equal(first.status,201);
  assert.equal(first.data.booking.priceAtBooking,"$42");
  assert.equal((await call("/api/admin/bookings","POST",appointment,token)).status,409);
  assert.equal((await call("/api/admin/bookings","POST",{...appointment,stylistId:"main"},token)).status,201);
  await call("/api/admin/services/"+service.id,"PUT",{...service,price:"$60"},token);
  const bookings=(await call("/api/admin/bookings","GET",null,token)).data;
  assert.equal(bookings.find(b=>b._id===first.data.booking._id).priceAtBooking,"$42");
  await call("/api/admin/bookings/"+first.data.booking._id+"/cancel","PATCH",{},token);
  assert.equal((await call("/api/admin/bookings","POST",appointment,token)).status,201);
  assert.equal((await call("/api/admin/services/"+service.id,"DELETE",null,token)).status,200);
  assert(!(await call("/api/catalog")).data.services.some(s=>s.id===service.id));
  console.log("PASS: authentication, catalog CRUD, shared pricing, simultaneous stylists, collision, cancellation and historical pricing");
}finally{
  server.kill();await once(server,"exit").catch(()=>{});
}
