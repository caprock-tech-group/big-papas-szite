import { createHash, randomUUID } from "node:crypto";
import { getDeployStore, getStore } from "@netlify/blobs";
import { normalizeQuote } from "../../public/command/quote-model.mjs";
import type { StoredQuote } from "./catering-quote-pdf.mjs";
export const stages = ["new","quoted","confirmed","completed","declined"] as const;
export type Stage = typeof stages[number];
export type Lead = {
  id: string; source: "website" | "manual" | "demo"; name: string; email: string; phone: string;
  eventDate: string; location: string; headcount: number; preferences: string; status: Stage;
  receivedAt: string; updatedAt: string; readAt: string | null; notes: string; quoteAmount: number | null; quote?: StoredQuote;
};
type Ledger = { version: 1; leads: Lead[] };
const STORE = "big-papas-catering-v1";
const KEY = "ledger";
const text = (v: unknown, max: number) => typeof v === "string" ? v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g," ").trim().slice(0,max) : "";
function dateOnly(value: unknown) {
  const s = text(value,10);
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s+"T12:00:00Z").toISOString().slice(0,10) === s ? s : "";
}
export function parseInquiry(input: Record<string,unknown>) {
  const name=text(input.name,120), email=text(input.email,254), phone=text(input.phone,45),
    eventDate=dateOnly(input["event-date"]), location=text(input.location,300),
    headcount=Number(input.headcount), preferences=text(input["menu-preferences"],2500);
  if(!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !phone || !eventDate || !location || !Number.isSafeInteger(headcount) || headcount<1 || headcount>100000)
    throw Error("INVALID_INQUIRY");
  return {name,email,phone,eventDate,location,headcount,preferences};
}
export function makeLead(input:Record<string,unknown>, source:Lead["source"], now=new Date().toISOString()): Lead {
  const data=parseInquiry(input);
  // Verified event retries must not overwrite workflow state or create duplicates.
  const id=source==="website" ? createHash("sha256").update(JSON.stringify(data)).digest("hex") : randomUUID();
  return {id,source,...data,status:"new",receivedAt:now,updatedAt:now,readAt:null,notes:"",quoteAmount:null};
}
export function isCateringEvent(data:Record<string,unknown>) {
  return data["catering-lead-source"]==="catering-quote-v1" && data["catering-environment"]==="production" && !data["bot-field"];
}
export function summarize(leads: Lead[]) {
  const counts={new:0,quoted:0,confirmed:0,completed:0,declined:0,unread:0,total:leads.length};
  for (const lead of leads) {counts[lead.status]++;if(!lead.readAt)counts.unread++;}
  return counts;
}
function demoLedger(): Ledger {
  const demo = (id:string,name:string, status:Stage, headcount:number, city:string,offset:number):Lead => {
    const day=new Date(Date.now()+offset*86400000).toISOString().slice(0,10);
    const lead=makeLead({name,email:"demo@example.invalid",phone:"000-000-0000","event-date":day,location:city,headcount,"menu-preferences":"Example inquiry only — no real customer details."},"demo",new Date().toISOString().slice(0,10)+"T00:00:00.000Z");
    return {...lead,id,status,readAt:status==="new"?null:lead.receivedAt,quoteAmount:status==="quoted"?850:null};
  };
  return {version:1,leads:[demo("demo-1","Example workplace lunch","new",45,"Amarillo (demo)",8),demo("demo-2","Example private party","quoted",65,"Claude (demo)",17),demo("demo-3","Example community event","confirmed",100,"Vega (demo)",30)]};
}
function store(preview:boolean) {
  return preview ? getDeployStore({name:STORE,consistency:"strong"}) : getStore({name:STORE,consistency:"strong"});
}
function ledger(value:unknown, preview:boolean):Ledger {
  if(value && typeof value==="object" && (value as Ledger).version===1 && Array.isArray((value as Ledger).leads))return value as Ledger;
  return preview?demoLedger():{version:1,leads:[]};
}
export async function readCatering(preview=false):Promise<Ledger>{
  return ledger(await store(preview).get(KEY,{type:"json",consistency:"strong"}),preview);
}
async function change(preview:boolean, mutate:(state:Ledger)=>Ledger):Promise<Ledger>{
  const db=store(preview);
  for(let i=0;i<8;i++){
    const entry=await db.getWithMetadata(KEY,{type:"json",consistency:"strong"});
    const before=ledger(entry?.data,preview), after=mutate(before);
    if(after===before)return before;
    const result=await db.setJSON(KEY,after,entry?{onlyIfMatch:entry.etag}:{onlyIfNew:true});
    if(result.modified)return after;
  }
  throw Error("CATERING_BUSY");
}
export async function appendLead(lead:Lead,preview=false){
  if(preview&&lead.source!=="demo")throw Error("DEMO_ONLY");
  return change(preview,state=>state.leads.some(l=>l.id===lead.id)?state:{...state,leads:[lead,...state.leads]});
}
export function applyUpdate(lead: Lead, input: Record<string,unknown>, now=new Date().toISOString()): Lead {
  if(input.action==="read") return {...lead,readAt:now,updatedAt:now};
  if(input.action==="unread") return {...lead,readAt:null,updatedAt:now};
  if(input.action==="save-quote") {
    const draft = input.quote as Record<string,unknown>;
    const quote = {...normalizeQuote(lead.source==="demo" ? {...draft,customerName:lead.name,customerEmail:lead.email,customerPhone:lead.phone,eventDate:lead.eventDate,location:lead.location,headcount:lead.headcount} : draft), number:lead.quote?.number || "BP-"+createHash("sha256").update(lead.id).digest("hex").slice(0,10).toUpperCase(), revision:(lead.quote?.revision||0)+1, issuedAt:now};
    return {...lead,quote,quoteAmount:quote.totals.totalCents/100,readAt:lead.readAt||now,updatedAt:now};
  }
  if(input.action!=="update" || !stages.includes(input.status as Stage))throw Error("INVALID_UPDATE");
  const amount=input.quoteAmount===null||input.quoteAmount===""?null:Number(input.quoteAmount);
  if(amount!==null&&(!Number.isFinite(amount)||amount<0||amount>1000000))throw Error("INVALID_UPDATE");
  return {...lead,status:input.status as Stage,notes:text(input.notes,3000),
    quoteAmount:lead.quote?lead.quote.totals.totalCents/100:amount===null?null:Math.round(amount*100)/100,readAt:lead.readAt||now,updatedAt:now};
}
export async function updateLead(input:Record<string,unknown>,preview=false){
  const id=text(input.id,100);
  return change(preview,state=>{
    const found=state.leads.find(l=>l.id===id);
    if(!found)throw Error("NOT_FOUND");
    if(preview&&found.source!=="demo")throw Error("DEMO_ONLY");
    // Quoting/status edits are optimistic; a second employee must not overwrite a newer change.
    if((input.action==="update" || input.action==="save-quote") && input.updatedAt!==found.updatedAt)throw Error("LEAD_CHANGED");
    return {...state,leads:state.leads.map(l=>l.id===id?applyUpdate(l,input):l)};
  });
}
