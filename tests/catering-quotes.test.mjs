import {test} from "node:test";
import assert from "node:assert/strict";
import {writeFileSync} from "node:fs";
import {draftFor,calculateQuote,normalizeQuote,inferArea} from "../public/command/quote-model.mjs";
import {makeLead,applyUpdate} from "../netlify/lib/catering.mts";
import {createCateringQuotePdf} from "../netlify/lib/catering-quote-pdf.mts";
const lead=makeLead({name:"Example Client",email:"demo@example.invalid",phone:"000-000-0000","event-date":"2027-02-15",location:"Vega, TX",headcount:"50"},"website","2026-12-30T17:00:00.000Z");
const input={...draftFor(lead),items:[{description:"Loaded potato buffet",quantity:50,unitPrice:15,taxable:true},{description:"Service",quantity:1,unitPrice:100,taxable:false}],travel:{area:"outside",origin:"Amarillo, TX",oneWayMiles:40.5,rate:1,taxable:true},discount:31,taxRate:8,deposit:200,terms:"Sample only. This is not an actual booking."};
test("outside travel is round trip at editable rate, local areas free",()=>{
 assert.equal(inferArea("House of Furniture, 716 I-40 West, Amarillo, TX 79102"),"Amarillo");
 for(const city of ["Claude","Canyon","Amarillo"]) {
  assert.equal(inferArea(city+", TX"),city);
  assert.equal(calculateQuote({...input,travel:{...input.travel,area:city}}).travel.amountCents,0);
 }
 assert.equal(inferArea("Canyon Events, Vega, TX"),"outside");
 const q=calculateQuote(input);
 assert.equal(q.travel.roundTripMiles,81);assert.equal(q.travel.amountCents,8100);
 assert.equal(calculateQuote({...input,travel:{...input.travel,rate:1.5}}).travel.amountCents,12150);
 assert.equal(q.totals.subtotalCents,93100);assert.equal(q.totals.discountCents,3100);
 assert.equal(q.totals.taxCents,6427);assert.equal(q.totals.totalCents,96427);assert.equal(q.totals.balanceCents,76427);
});
test("invalid or forged quote totals cannot be saved",()=>{
 for(const changed of [{taxRate:""},{deposit:10000},{discount:100000},{travel:{...input.travel,oneWayMiles:""}},{items:[{...input.items[0],quantity:-1}]},{items:[{...input.items[0],unitPrice:0.001}]}])assert.throws(()=>normalizeQuote({...input,...changed}),/INVALID_QUOTE/);
 const q=normalizeQuote({...input,totals:{totalCents:1},items:input.items.map(i=>({...i,amountCents:1}))});assert.equal(q.totals.totalCents,96427);
});
test("saving and revising a quote preserves inquiry and does not claim it was sent",()=>{
 const saved=applyUpdate(lead,{action:"save-quote",quote:input},"2026-12-30T17:10:00.000Z");
 assert.equal(saved.status,"new");assert.equal(saved.quoteAmount,964.27);assert.equal(saved.quote.revision,1);
 const update=applyUpdate(saved,{action:"update",status:"quoted",quoteAmount:1,notes:"Internal only"});assert.equal(update.quoteAmount,964.27);
 const revised=applyUpdate(update,{action:"save-quote",quote:{...input,deposit:300}});assert.equal(revised.quote.number,saved.quote.number);assert.equal(revised.quote.revision,2);assert.equal(revised.status,"quoted");
});
test("PDF has proper page references, customer detail, totals and no internal notes",()=>{
 const saved=applyUpdate({...lead,notes:"PRIVATE INTERNAL NOTE"},{action:"save-quote",quote:input});
 const pdf=createCateringQuotePdf(saved.quote);
 assert.ok(pdf.toString().startsWith("%PDF-1.4"));assert.match(pdf.toString(),/964\.27/);assert.match(pdf.toString(),/Loaded potato buffet/);assert.doesNotMatch(pdf.toString(),/PRIVATE INTERNAL NOTE/);
 const demo=createCateringQuotePdf(saved.quote,true);assert.match(demo.toString(),/DEMO - NOT A REAL QUOTE/);
 const many=applyUpdate(lead,{action:"save-quote",quote:{...input,items:Array.from({length:24},(_,i)=>({description:"Custom catering item "+(i+1)+" "+ "A full menu item description for our event. ".repeat(2),quantity:50,unitPrice:10,taxable:true})),terms:"Terms for the catering event. ".repeat(40)}});
 const multi=createCateringQuotePdf(many.quote,true);assert.match(multi.toString(),/\/Count [2-9]/);
 if(process.env.QUOTE_PDF_TEST_PATH)writeFileSync(process.env.QUOTE_PDF_TEST_PATH,pdf);
 if(process.env.QUOTE_PDF_MULTIPAGE_PATH)writeFileSync(process.env.QUOTE_PDF_MULTIPAGE_PATH,multi);
});

test("percentage discounts use full subtotal before tax; fixed discounts remain backward-compatible",()=>{
 const legacy=calculateQuote(input);
 assert.equal(legacy.discountType,"amount");
 assert.equal(legacy.totals.discountCents,3100);
 const percent=calculateQuote({...input,discountType:"percent",discount:10});
 assert.equal(percent.discountType,"percent");
 assert.equal(percent.discount,10);
 assert.equal(percent.totals.discountCents,9310);
 assert.equal(percent.totals.taxableCents,74790);
 assert.equal(percent.totals.taxCents,5983);
 assert.equal(percent.totals.totalCents,89773);
 assert.equal(percent.totals.balanceCents,69773);
 assert.equal(calculateQuote({...input,discountType:"percent",discount:12.34}).totals.discountCents,11489);
 assert.equal(calculateQuote({...input,discountType:"percent",discount:100,deposit:0}).totals.totalCents,0);
 for(const invalid of [{discountType:"other"},{discountType:"percent",discount:100.01},{discountType:"percent",discount:-1},{discountType:"percent",discount:0.001}])assert.throws(()=>normalizeQuote({...input,...invalid}),/INVALID_QUOTE/);
 const saved=applyUpdate(lead,{action:"save-quote",quote:{...input,discountType:"percent",discount:10}});
 const pdf=createCateringQuotePdf(saved.quote);
 assert.match(pdf.toString(),/Discount \\\(10%\\\)/);
 assert.match(pdf.toString(),/93\.10/);
 assert.match(pdf.toString(),/897\.73/);
});
