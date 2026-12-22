import {useEffect,useState} from "react";
import {Link,useNavigate} from "react-router-dom";
import {API,categoryLabels} from "../hooks/useCatalog";
const cats=Object.keys(categoryLabels);
const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
const hours=days.map((_,i)=>i===1?{open:"",close:""}:{open:"11:00",close:i===0?"17:00":"19:00"});
const emptyService=()=>({name:"",category:"women",price:"",durationMinutes:30,description:"",image:"",active:true});
const emptyStylist=()=>({name:"",image:"",serviceCategories:["women","men","coloring"],serviceIds:[],weeklyHours:hours.map(d=>({...d})),daysOff:[],inheritSalonHours:false,active:true});
const field="border border-gray-300 rounded-lg p-2 w-full mt-1";
const action="border rounded-lg px-3 py-2 bg-white";
export default function AdminCatalog(){
  const navigate=useNavigate();
  const [kind,setKind]=useState("stylists");
  const [rows,setRows]=useState([]);
  const [serviceOptions,setServiceOptions]=useState([]);
  const [form,setForm]=useState(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [showInactive,setShowInactive]=useState(false);
  async function request(path,options={}){
    const r=await fetch(API+path,{...options,headers:{"Content-Type":"application/json",Authorization:"Bearer "+localStorage.getItem("admintoken")}});
    if(r.status===401){localStorage.removeItem("admintoken");navigate("/admin-login");throw new Error("Please sign in again");}
    const data=await r.json();if(!r.ok)throw new Error(data.error||"Request failed");return data;
  }
  const endpoint="/api/admin/"+kind;
  async function load(){
    setError("");setLoading(true);
    try{setRows(await request(endpoint));}catch(e){setError(e.message);}finally{setLoading(false);}
  }
  useEffect(()=>{let live=true;setLoading(true);setRows([]);setForm(null);setError("");setNotice("");
    if(kind==="stylists") request("/api/admin/services").then(data=>{if(live)setServiceOptions(data);}).catch(e=>{if(live)setError(e.message);});
    request(endpoint).then(data=>{if(live)setRows(data);}).catch(e=>{if(live)setError(e.message);}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[kind]);
  function edit(row){
    setNotice("");setError("");
    setForm(kind==="stylists"?{...emptyStylist(),...row,weeklyHours:row.weeklyHours?.length===7?row.weeklyHours:hours.map(d=>({...d})),daysOff:row.daysOff||[],serviceIds:row.serviceIds||[]}: {...emptyService(),...row});
  }
  function update(key,value){setForm(f=>({...f,[key]:value}));}
  async function submit(e){
    e.preventDefault();setBusy(true);setError("");setNotice("");
    try{await request(endpoint+(form.id?"/"+encodeURIComponent(form.id):""),{method:form.id?"PUT":"POST",body:JSON.stringify(form)});setForm(null);setNotice("Changes saved.");await load();}
    catch(e){setError(e.message);}finally{setBusy(false);}
  }
  async function deactivate(row){
    if(!window.confirm("Remove "+row.name+" from new bookings? Existing appointments will remain."))return;
    setBusy(true);setError("");try{await request(endpoint+"/"+encodeURIComponent(row.id),{method:"DELETE"});setNotice("Removed from new bookings.");await load();}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <main className="min-h-dvh bg-gray-50">
    <div className="max-w-screen-xl mx-auto px-4 py-6 space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3"><div><Link to="/admin" className="text-sm underline">Back to bookings</Link><h1 className="text-xl font-bold mt-2">Salon management</h1></div><button disabled={busy||loading} className="rounded-lg bg-black text-white px-4 py-2" onClick={()=>edit({})}>Add {kind==="stylists"?"stylist":"service"}</button></header>
      <div className="flex gap-2">{["stylists","services"].map(k=><button key={k} disabled={busy} onClick={()=>setKind(k)} className={action+" "+(kind===k?"!bg-black !text-white":"")}>{k==="stylists"?"Stylists":"Services"}</button>)}</div>
      {error&&<p role="alert" className="text-red-700">{error}</p>}{notice&&<p role="status" className="text-green-700">{notice}</p>}
      {form&&<form onSubmit={submit} className="bg-white rounded-xl shadow p-5 space-y-4">
        <h2 className="font-semibold">{form.id?"Edit":"Add"} {kind==="stylists"?"stylist":"service"}</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          <label>Name<input required maxLength={120} className={field} value={form.name} onChange={e=>update("name",e.target.value)}/></label>
          <label>Image URL (optional)<input type="url" className={field} value={form.image||""} onChange={e=>update("image",e.target.value)} placeholder="https://"/></label>
          {kind==="services"?<>
            <label>Category<select className={field} value={form.category} onChange={e=>update("category",e.target.value)}>{cats.map(c=><option key={c} value={c}>{categoryLabels[c]}</option>)}</select></label>
            <label>Displayed price (CAD)<input required maxLength={80} className={field} value={form.price} onChange={e=>update("price",e.target.value)} placeholder="$45 or $45 and up"/></label>
            <label>Duration (minutes)<input required className={field} type="number" min="5" max="720" value={form.durationMinutes} onChange={e=>update("durationMinutes",e.target.value)}/></label>
            <label>Description (optional)<textarea className={field} value={form.description||""} onChange={e=>update("description",e.target.value)}/></label>
          </>:<div className="sm:col-span-2 space-y-3">
            <fieldset><legend className="font-medium">Services offered (categories)</legend><div className="flex flex-wrap gap-4 mt-2">{cats.map(c=><label key={c} className="flex items-center gap-2"><input type="checkbox" checked={form.serviceCategories.includes(c)} onChange={e=>{const selected=e.target.checked?[...form.serviceCategories,c]:form.serviceCategories.filter(x=>x!==c);setForm(f=>({...f,serviceCategories:selected,serviceIds:f.serviceIds.filter(id=>serviceOptions.some(s=>s.id===id&&selected.includes(s.category)))}));}}/>{categoryLabels[c]}</label>)}</div></fieldset>
            <fieldset><legend className="font-medium">Specific service assignments (optional)</legend><p className="text-sm text-gray-600 mb-2">With none selected, this stylist offers all services in their selected categories.</p><div className="max-h-48 overflow-y-auto grid sm:grid-cols-2 gap-2">{serviceOptions.filter(s=>form.serviceCategories.includes(s.category)).map(s=><label key={s.id} className="flex gap-2 text-sm"><input type="checkbox" checked={form.serviceIds.includes(s.id)} onChange={e=>update("serviceIds",e.target.checked?[...form.serviceIds,s.id]:form.serviceIds.filter(id=>id!==s.id))}/>{s.name} ({categoryLabels[s.category]}){!s.active?" — inactive":""}</label>)}</div></fieldset>
            {["main","nails"].includes(form.id)&&<label className="flex gap-2 items-center"><input type="checkbox" checked={form.inheritSalonHours} onChange={e=>update("inheritSalonHours",e.target.checked)}/>Use existing salon hours</label>}
            {!form.inheritSalonHours&&<fieldset><legend className="font-medium">Individual weekly working hours</legend><p className="text-sm text-gray-600 mb-3">Leave both times blank for closed days.</p><div className="space-y-2">{days.map((day,i)=><div key={day} className="grid grid-cols-3 gap-2 items-center"><span>{day}</span>{["open","close"].map(k=><input aria-label={day+" "+k} key={k} type="time" className={field} value={form.weeklyHours[i][k]} onChange={e=>update("weeklyHours",form.weeklyHours.map((v,j)=>i===j?{...v,[k]:e.target.value}:v))}/>)}</div>)}</div></fieldset>}
            <label className="block">Additional days off (one date per line, YYYY-MM-DD)<textarea className={field} defaultValue={(form.daysOff||[]).join("\n")} onChange={e=>update("daysOff",e.target.value.split("\n").map(x=>x.trim()).filter(Boolean))}/></label>
          </div>}
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={form.active} onChange={e=>update("active",e.target.checked)}/>Available for new bookings</label>
        <div className="flex gap-2"><button disabled={busy} className="bg-black text-white px-4 py-2 rounded-lg">{busy?"Saving…":"Save changes"}</button><button type="button" disabled={busy} className={action} onClick={()=>setForm(null)}>Cancel</button></div>
      </form>}
      <label className="flex items-center gap-2"><input type="checkbox" checked={showInactive} onChange={e=>setShowInactive(e.target.checked)}/>Show inactive {kind}</label>
      <section className="rounded-xl bg-white shadow divide-y">
        {loading?<p className="p-5">Loading…</p>:rows.filter(r=>showInactive||r.active).length===0?<p className="p-5">No {kind} found.</p>:rows.filter(r=>showInactive||r.active).map(row=><div key={row.id} className="p-4 flex flex-wrap items-center gap-4">
          {row.image&&<img src={row.image} alt="" className="w-12 h-12 rounded-lg object-cover"/>}
          <div className="flex-1 min-w-36"><h3 className="font-medium">{row.name}</h3><p className="text-sm text-gray-600">{kind==="services"?categoryLabels[row.category]+" · "+row.price+" · "+row.durationMinutes+" min":row.serviceCategories.map(c=>categoryLabels[c]||c).join(", ")}</p><p className="text-xs text-gray-500">{row.active?"Active":"Inactive"}{row.id==="main"?" · Main stylist":""}</p></div>
          <button className={action} disabled={busy} onClick={()=>edit(row)}>Edit</button>{row.active&&<button className={action+" text-red-700"} disabled={busy} onClick={()=>deactivate(row)}>Remove</button>}
        </div>)}
      </section>
    </div>
  </main>;
}
