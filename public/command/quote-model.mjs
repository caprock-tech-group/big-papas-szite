// Shared browser/server quote arithmetic. All calculated monetary values are integer cents.
export const MAX_LINES = 24;
export const serviceAreas = ["Amarillo", "Claude", "Canyon", "outside"];
export const DEFAULT_TRAVEL_RATE = 1;
const fail = () => { throw new Error("INVALID_QUOTE"); };
const clean = (v,max,required=false) => {
  if (typeof v !== "string") { if(required) fail(); return ""; }
  const s=v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g," ").trim();
  if(s.length>max || (required&&!s)) fail(); return s;
};
function number(v,min,max,decimals=2) {
  if((typeof v!=="string"&&typeof v!=="number") || String(v).trim()==="") fail();
  const n=Number(v), p=10**decimals;
  if(!Number.isFinite(n)||n<min||n>max||Math.abs(n*p-Math.round(n*p))>0.00001)fail();
  return Math.round(n*p)/p;
}
function date(v, required=false){const s=clean(v,10,required);if(!s)return "";if(!/^\d{4}-\d{2}-\d{2}$/.test(s)||!Number.isFinite(Date.parse(s))||new Date(s+"T12:00:00Z").toISOString().slice(0,10)!==s)fail();return s;}
export const money = cents => new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(cents/100);
export function inferArea(location){
  // Do not interpret street names or words such as Canyon Events as city matches.
  const value=String(location||"").replace(/\s+\(demo\)$/i,"").trim();
  return serviceAreas.slice(0,3).find(city=>new RegExp(`(?:^|,\\s*)${city}(?:\\s*,?\\s*(?:TX|Texas))?(?:\\s+\\d{5}(?:-\\d{4})?)?$`,"i").test(value)) || "outside";
}
export function draftFor(lead){return {customerName:lead.name,customerEmail:lead.email,customerPhone:lead.phone,eventDate:lead.eventDate,location:lead.location,headcount:lead.headcount,validUntil:"",items:[],travel:{area:inferArea(lead.location),origin:"",oneWayMiles:"",rate:DEFAULT_TRAVEL_RATE,taxable:true},discountType:"amount",discount:0,taxRate:"",deposit:0,terms:"Pricing is based on the event details and quantities shown. Please contact us to confirm availability and booking details."};}
export function calculateQuote(input){
  if(!input||typeof input!=="object"||!Array.isArray(input.items)||!input.items.length||input.items.length>MAX_LINES)fail();
  const items=input.items.map(item=>{
    if(!item||typeof item!=="object"||typeof item.taxable!=="boolean")fail();
    const description=clean(item.description,160,true), quantity=number(item.quantity,1,100000,0), unitPrice=number(item.unitPrice,0,100000), amountCents=Math.round(unitPrice*100)*quantity;
    if(amountCents>100000000)fail();return {description,quantity,unitPrice,taxable:item.taxable,amountCents};
  });
  const t=input.travel;if(!t||!serviceAreas.includes(t.area)||typeof t.taxable!=="boolean")fail();
  const local=t.area!=="outside", rate=local?DEFAULT_TRAVEL_RATE:number(t.rate,0,100), oneWayMiles=local?0:number(t.oneWayMiles,0,3000,1), roundTripMiles=Math.round(oneWayMiles*20)/10;
  const travelCents=local?0:Math.round(roundTripMiles*Math.round(rate*100));
  const itemCents=items.reduce((sum,x)=>sum+x.amountCents,0), subtotalCents=itemCents+travelCents;
  if(subtotalCents>100000000)fail();
  // Legacy quotes without a discount type retain their original dollar amount.
  const discountType=input.discountType??"amount";
  if(discountType!=="amount"&&discountType!=="percent")fail();
  const discount=number(input.discount??0,0,discountType==="percent"?100:subtotalCents/100);
  const discountCents=discountType==="percent"?Math.round(subtotalCents*Math.round(discount*100)/10000):Math.round(discount*100);
  const taxableBefore=items.reduce((sum,x)=>sum+(x.taxable?x.amountCents:0),0)+(t.taxable?travelCents:0);
  const netCents=subtotalCents-discountCents;
  const taxableCents=subtotalCents?Math.round(taxableBefore*netCents/subtotalCents):0;
  const taxRate=number(input.taxRate,0,20,3), taxCents=Math.round(taxableCents*taxRate/100), totalCents=netCents+taxCents;
  if(totalCents>100000000)fail();
  const deposit=number(input.deposit??0,0,totalCents/100),depositCents=Math.round(deposit*100);
  return {items,travel:{area:t.area,origin:clean(t.origin,200),oneWayMiles,rate,taxable:t.taxable,roundTripMiles,amountCents:travelCents},discountType,discount,taxRate,deposit,totals:{itemCents,travelCents,subtotalCents,discountCents,taxableCents,taxCents,totalCents,depositCents,balanceCents:totalCents-depositCents}};
}
export function normalizeQuote(input){
  const calculated=calculateQuote(input);
  const customerName=clean(input.customerName,120,true),customerEmail=clean(input.customerEmail,254,true),customerPhone=clean(input.customerPhone,45,true);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail))fail();
  return {customerName,customerEmail,customerPhone,eventDate:date(input.eventDate,true),location:clean(input.location,300,true),headcount:number(input.headcount,1,100000,0),validUntil:date(input.validUntil),terms:clean(input.terms,1600),...calculated};
}
