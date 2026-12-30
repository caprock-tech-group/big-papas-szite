import {test} from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {makeLead,parseInquiry,isCateringEvent,applyUpdate,summarize} from "../netlify/lib/catering.mts";
const form={"catering-lead-source":"catering-quote-v1","catering-environment":"production",name:"Example Test",email:"test@example.invalid",phone:"555-0100","event-date":"2027-01-15",location:"Amarillo",headcount:"45","menu-preferences":"Signature potatoes"};
test("only verified production catering marker is accepted; reject preview and trap",()=>{
  assert.equal(isCateringEvent(form),true);
  assert.equal(isCateringEvent({...form,"catering-environment":"preview"}),false);
  assert.equal(isCateringEvent({...form,"bot-field":"spam"}),false);
  assert.equal(isCateringEvent({name:"Other form"}),false);
});
test("new web inquiries are unread and retries are idempotent",()=>{
 const lead=makeLead(form,"website");assert.equal(lead.status,"new");assert.equal(lead.readAt,null);
 assert.equal(lead.id,makeLead(form,"website").id);
 assert.notEqual(lead.id,makeLead({...form,headcount:"46"},"website").id);
 assert.equal(summarize([lead]).unread,1);
});
test("quote, confirmed, completed and unread transitions retain original data",()=>{
 const lead=makeLead(form,"website");
 const quoted=applyUpdate(lead,{action:"update",status:"quoted",quoteAmount:"850.50",notes:"Sent proposal"});
 assert.equal(quoted.quoteAmount,850.5);assert.equal(quoted.email,lead.email);assert.ok(quoted.readAt);
 const confirmed=applyUpdate(quoted,{action:"update",status:"confirmed",quoteAmount:quoted.quoteAmount,notes:quoted.notes});
 const completed=applyUpdate(confirmed,{action:"update",status:"completed",quoteAmount:confirmed.quoteAmount,notes:confirmed.notes});
 assert.equal(summarize([completed]).completed,1);assert.equal(summarize([completed]).unread,0);
 assert.equal(summarize([applyUpdate(completed,{action:"unread"})]).unread,1);
});
test("invalid inputs rejected",()=>{
 for(const input of [{headcount:0},{"event-date":"2027-02-30"},{email:"bad"}])assert.throws(()=>parseInquiry({...form,...input}));
 assert.throws(()=>applyUpdate(makeLead(form,"website"),{action:"update",status:"fake",quoteAmount:0}));
});
test("preview is isolated and command auth remains enforced",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("netlify/functions/command-catering.mts"),/!demo.*hasValidSession/);
 assert.match(read("netlify/functions/command-catering.mts"),/input.action==="add"&&demo/);
 assert.match(read("netlify/lib/catering.mts"),/preview \? getDeployStore/);
 assert.match(read("netlify/functions/catering-intake.mts"),/formSubmitted/);
 assert.doesNotMatch(read("netlify/functions/catering-intake.mts"),/fetch\(/);
 assert.match(read("public/command/index.html"),/data-catering-alert/);
 assert.match(read("public/command/catering.js"),/45_000/);
});
