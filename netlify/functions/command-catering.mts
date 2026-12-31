import type { Config } from "@netlify/functions";
import { hasValidSession, isPasswordConfigured, isSameOrigin, json } from "../lib/location.mjs";
import { appendLead, makeLead, readCatering, summarize, updateLead } from "../lib/catering.mjs";

import { createCateringQuotePdf } from "../lib/catering-quote-pdf.mjs";

const isDemo = (request:Request) => process.env.CONTEXT==="deploy-preview" || process.env.CONTEXT==="branch-deploy" || new URL(request.url).hostname.includes("--");
export default async function handler(request:Request) {
  const demo=isDemo(request);
  if(!demo && (!isPasswordConfigured() || !hasValidSession(request)))return json({message:"Sign in to Command Center first."},401);
  if(request.method!=="GET" && request.method!=="POST")return json({message:"Method not allowed."},405,{Allow:"GET, POST"});
  if(request.method==="POST"&&!isSameOrigin(request))return json({message:"Request not accepted."},403);
  try {
    if(request.method==="GET"){
      const state=await readCatering(demo);
      const pdfId=new URL(request.url).searchParams.get("quotePdf");
      if(pdfId){
        const lead=state.leads.find(l=>l.id===pdfId);
        if(!lead?.quote || (demo&&lead.source!=="demo"))return json({message:"Saved quote not found."},404);
        const pdf=createCateringQuotePdf(lead.quote,demo);
        return new Response(new Uint8Array(pdf),{headers:{"Content-Type":"application/pdf","Content-Disposition":`attachment; filename="${demo?"DEMO-":""}Big-Papas-${lead.quote.number}-R${lead.quote.revision}.pdf"`,"Cache-Control":"private, no-store, max-age=0","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; frame-ancestors 'none'","Referrer-Policy":"no-referrer"}});
      }
      return json({demo,counts:summarize(state.leads),...(new URL(request.url).searchParams.get("summary")==="1"?{}:{leads:state.leads})});
    }
    if(Number(request.headers.get("content-length")||0)>32000)return json({message:"Request too large."},413);
    const raw=await request.text();
    if(raw.length>32000)return json({message:"Request too large."},413);
    let input:Record<string,unknown>;
    try{input=JSON.parse(raw);if(!input||typeof input!=="object"||Array.isArray(input))throw Error();}catch{return json({message:"Invalid request."},400);}
    if(input.action==="add"&&demo)return json({message:"Demo only. Real customer information is never accepted in a public preview."},403);
    const state=input.action==="add"?await appendLead(makeLead(input,"manual")):await updateLead(input,demo);
    return json({demo,counts:summarize(state.leads),leads:state.leads});
  }catch(err){
    const code=err instanceof Error?err.message:"UNKNOWN";
    if(code==="INVALID_QUOTE")return json({message:"Check quote details, line items, mileage, rate, taxes, discount and deposit."},422);
    if(code==="INVALID_INQUIRY"||code==="INVALID_UPDATE")return json({message:"Check the contact information, date, headcount or quote amount."},422);
    if(code==="LEAD_CHANGED")return json({message:"Another staff member updated this inquiry. Refresh before saving."},409);
    if(code==="NOT_FOUND")return json({message:"Inquiry not found."},404);
    if(code==="DEMO_ONLY")return json({message:"Only demo information is available in this preview."},403);
    console.error("Catering workflow error:",code);
    return json({message:"Catering inquiries are temporarily unavailable. Netlify Forms still retains the submissions."},503);
  }
}
export const config = {path:"/api/command/catering",method:["GET","POST"],rateLimit:{action:"rate_limit",aggregateBy:"ip",windowSize:60,windowLimit:50}} satisfies Config;
