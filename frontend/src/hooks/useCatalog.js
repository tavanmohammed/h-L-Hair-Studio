import { useEffect, useState } from "react";
import { servicesData } from "../data/servicesData";

export const API = import.meta.env.VITE_API_URL?.replace(/\/$/, "") || "http://localhost:4000";
const originals = Object.entries(servicesData).flatMap(([category, list]) => list.map(s=>({...s,category,id:s.name==="Keratin"?"c7-keratin":s.id})));
const grouped = Object.fromEntries(Object.entries(servicesData).map(([k,v])=>[k,v[0]?.img]));
export const categoryLabels={women:"Women's Services",men:"Men's Services",waxing:"Waxing Services",coloring:"Hair Coloring & Treatments",nails:"Nail Services",aesthetic:"Aesthetic Services"};
export function offersService(stylist,service) { return !!service && stylist.serviceCategories.includes(service.category) && (!stylist.serviceIds?.length || stylist.serviceIds.includes(service.id)); }
export function useCatalog() {
  const [catalog,setCatalog]=useState({services:[],stylists:[]});
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  useEffect(()=>{
    const controller=new AbortController();
    fetch(API+"/api/catalog",{signal:controller.signal}).then(async r=>{
      const data=await r.json();
      if(!r.ok) throw new Error(data.error||"Unable to load services");
      const services=data.services.map(s=>{
        const image=s.image||originals.find(o=>o.id===s.id)?.img||grouped[s.category];
        return {...s,img:image,image,duration:s.durationMinutes+" min"};
      });
      setCatalog({services,stylists:data.stylists});
    }).catch(e=>{if(e.name!=="AbortError")setError(e.message);}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
    return ()=>controller.abort();
  },[]);
  return {...catalog,loading,error};
}
