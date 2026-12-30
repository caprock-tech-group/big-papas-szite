import type { Config } from "@netlify/functions";
import { hasValidSession, isPasswordConfigured, isSameOrigin, json } from "../lib/location.mjs";
import { appendLead, makeLead, readCatering, summarize, updateLead } from "../lib/catering.mjs";

const isDemo = (request:Request) => process.env.CONTEXT==="deploy-preview" || process.env.CONTEXT==="branch-deploy" || new URL(request.url).hostname.includes("--");
export default async function handler(request:Request) {
  const demo=isDemo(request);
  if(!demo && (!isPasswordConfigured() || !hasValidSession(request)))return json({message:"Sign in to Command Center first."},401);
  if(request.method!=="GET" && request.method!=="POST")return json({message:"Method not allowed."},405,{Allow:"GET, POST"});
  if(request.method==="POST"&&!isSameOrigin(request))return json({message:"Request not accepted."},403);
  try {
    if(request.method==="GET"){
      const state=await readCatering(demo);
      return json({demo,counts:summarize(state.leads),...(new URL(request.url).searchParams.get("summary")==="1"?{}:{leads:state.leads})});
    }
    if(Number(request.headers.get("content-length")||0)>14000)return json({message:"Request too large."},413);
    const raw=await request.text();
    if(raw.length>14000)return json({message:"Request too large."},413);
    let input:Record<string,unknown>;
    try{input=JSON.parse(raw);if(!input||typeof input!=="object"||Array.isArray(input))throw Error();}catch{return json({message:"Invalid request."},400);}
    if(input.action==="add"&&demo)return json({message:"Demo only. Real customer information is never accepted in a public preview."},403);
    const state=input.action==="add"?await appendLead(makeLead(input,"manual")):await updateLead(input,demo);
    return json({demo,counts:summarize(state.leads),leads:state.leads});
  }catch(err){
    const code=err instanceof Error?err.message:"UNKNOWN";
    if(code==="INVALID_INQUIRY"||code==="INVALID_UPDATE")return json({message:"Check the contact information, date, headcount or quote amount."},422);
    if(code==="LEAD_CHANGED")return json({message:"Another staff member updated this inquiry. Refresh before saving."},409);
    if(code==="NOT_FOUND")return json({message:"Inquiry not found."},404);
    if(code==="DEMO_ONLY")return json({message:"Only demo information is available in this preview."},403);
    console.error("Catering workflow error:",code);
    return json({message:"Catering inquiries are temporarily unavailable. Netlify Forms still retains the submissions."},503);
  }
}
export const config = {path:"/api/command/catering",method:["GET","POST"],rateLimit:{action:"rate_limit",aggregateBy:"ip",windowSize:60,windowLimit:50}} satisfies Config;
