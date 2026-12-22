import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import initialServices from "./initialServices.js";

export {legacyStylistId,bookingStylistId,bookingStylistName} from "./availability.js";
export const isTime = (value) => typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
export const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
const categories = ["women", "men", "waxing", "coloring", "nails", "aesthetic"];
const text = (value, max) => typeof value === "string" && value.trim().length <= max ? value.trim() : "";
const fail = (message) => { throw Object.assign(new Error(message), {status:400}); };
const daySchema = new mongoose.Schema({open:String, close:String},{_id:false});
const stylistSchema = new mongoose.Schema({
  id:{type:String,unique:true,required:true}, name:{type:String,required:true}, active:{type:Boolean,default:true},
  serviceCategories:[String], serviceIds:[String], image:{type:String,default:""}, weeklyHours:{type:[daySchema],default:undefined},
  daysOff:[String], inheritSalonHours:{type:Boolean,default:false},
},{timestamps:true});
const serviceSchema = new mongoose.Schema({
  id:{type:String,unique:true,required:true}, name:{type:String,required:true}, price:{type:String,required:true},
  category:{type:String,enum:categories,required:true}, bookingType:{type:String,enum:["regular","nails"],required:true},
  durationMinutes:{type:Number,required:true}, active:{type:Boolean,default:true},
  description:{type:String,default:""}, image:{type:String,default:""},
},{timestamps:true});
const Stylist = mongoose.model("Stylist",stylistSchema);
const Service = mongoose.model("SalonService",serviceSchema);
const defaults = [
  {id:"main",name:"Heshw",active:true, serviceCategories:categories.filter(c=>c!=="nails"), inheritSalonHours:true,daysOff:[]},
  {id:"nails",name:"Nail technician",active:true,serviceCategories:["nails"],inheritSalonHours:true,daysOff:[]}
];
const memory = {stylists:structuredClone(defaults),services:structuredClone(initialServices)};
const connected = () => mongoose.connection.readyState === 1;
function databaseRequiredIfConfigured() {
  if (process.env.MONGO_URI && !connected()) throw Object.assign(new Error("Catalog database unavailable"),{status:503});
}
export async function initCatalog() {
  if (!connected()) return;
  await Promise.all([Stylist.init(), Service.init()]);
  const seed = (model,rows) => model.bulkWrite(rows.map(row=>({updateOne:{filter:{id:row.id},update:{$setOnInsert:row},upsert:true}})));
  await Promise.all([seed(Stylist,defaults),seed(Service,initialServices)]);
}
async function all(kind, activeOnly=false) {
  databaseRequiredIfConfigured();
  const rows = connected() ? await (kind==="stylists"?Stylist:Service).find(activeOnly?{active:true}:{}).sort({createdAt:1,id:1}).select("-_id -__v").lean() : memory[kind];
  return rows.filter(row=>!activeOnly || row.active);
}
export const getStylists = (activeOnly=true) => all("stylists",activeOnly);
export const getServices = (activeOnly=true) => all("services",activeOnly);
export async function getService(id) { return (await getServices()).find(s=>s.id===id); }
export function eligible(stylist, service) { return stylist.active && stylist.serviceCategories.includes(service.category) && (!stylist.serviceIds?.length || stylist.serviceIds.includes(service.id)); }
function validImage(value) {
  if (!value) return "";
  const url=text(value,2048);
  if (!/^https:\/\//i.test(url)) fail("Image URL must use HTTPS");
  return url;
}
function validateService(input) {
  const name=text(input.name,120),price=text(input.price,80),category=input.category;
  const durationMinutes=Number(input.durationMinutes);
  if (!name || !price || !categories.includes(category) || !Number.isInteger(durationMinutes) || durationMinutes<5 || durationMinutes>720) fail("Enter a service name, price, category and duration (5–720 minutes)");
  return {name,price,category,bookingType:category==="nails"?"nails":"regular",durationMinutes,description:text(input.description,1000),image:validImage(input.image),active:input.active!==false};
}
function validateStylist(input, id) {
  const name=text(input.name,100), serviceCategories=input.serviceCategories;
  if (!name || !Array.isArray(serviceCategories) || !serviceCategories.length || serviceCategories.some(c=>!categories.includes(c))) fail("Enter a name and select service categories");
  const inheritSalonHours=(id==="main" || id==="nails") && input.inheritSalonHours===true;
  const weeklyHours=input.weeklyHours;
  if (!inheritSalonHours && (!Array.isArray(weeklyHours)||weeklyHours.length!==7||weeklyHours.some(day=>!day||!((day.open===""&&day.close==="")||(isTime(day.open)&&isTime(day.close)&&day.open<day.close))))) fail("Provide seven valid daily schedules; leave both times blank for days off");
  const serviceIds=input.serviceIds??[];
  if(!Array.isArray(serviceIds)||serviceIds.length>500||serviceIds.some(id=>typeof id!=="string"||id.length>120)) fail("Invalid service assignments");
  const daysOff=input.daysOff??[];
  if (!Array.isArray(daysOff)||daysOff.length>366||daysOff.some(d=>!isDate(d))) fail("Days off must be valid dates");
  return {name,serviceCategories:[...new Set(serviceCategories)],serviceIds:[...new Set(serviceIds)],weeklyHours:inheritSalonHours?[]:weeklyHours.map(({open,close})=>({open,close})),inheritSalonHours,daysOff:[...new Set(daysOff)],image:validImage(input.image),active:input.active!==false};
}
async function save(kind,id,input) {
  databaseRequiredIfConfigured();
  const existing=id && (await all(kind)).find(row=>row.id===id);
  if (id && !existing) throw Object.assign(new Error("Not found"),{status:404});
  id=id||randomUUID();
  const data=kind==="services"?validateService(input):validateStylist(input,id);
  const row={id,...data};
  if (connected()) {
    const Model=kind==="stylists"?Stylist:Service;
    return Model.findOneAndUpdate({id},{$set:row},{upsert:true,new:true,runValidators:true}).select("-_id -__v").lean();
  }
  const idx=memory[kind].findIndex(r=>r.id===id);
  if(idx===-1) memory[kind].push(row); else memory[kind][idx]=row;
  return row;
}
async function deactivate(kind,id) {
  const existing=(await all(kind)).find(row=>row.id===id);
  if(!existing) throw Object.assign(new Error("Not found"),{status:404});
  if(connected()) await (kind==="stylists"?Stylist:Service).updateOne({id},{$set:{active:false}});
  else existing.active=false;
}
export function mountCatalog(app, requireAdmin) {
  const handler=fn=>async(req,res)=>{try{await fn(req,res);}catch(error){res.status(error.status||500).json({error:error.status?error.message:"Catalog operation failed"});}};
  app.get("/api/catalog",handler(async(_,res)=>{
    const [services,stylists]=await Promise.all([getServices(),getStylists()]);
    res.json({services,stylists:stylists.map(({id,name,image,serviceCategories,serviceIds})=>({id,name,image,serviceCategories,serviceIds}))});
  }));
  for(const kind of ["services","stylists"]) {
    app.get("/api/admin/"+kind,requireAdmin,handler(async(_,res)=>res.json(await all(kind))));
    app.post("/api/admin/"+kind,requireAdmin,handler(async(req,res)=>res.status(201).json(await save(kind,null,req.body||{}))));
    app.put("/api/admin/"+kind+"/:id",requireAdmin,handler(async(req,res)=>res.json(await save(kind,req.params.id,req.body||{}))));
    app.delete("/api/admin/"+kind+"/:id",requireAdmin,handler(async(req,res)=>{await deactivate(kind,req.params.id);res.json({success:true});}));
  }
}
