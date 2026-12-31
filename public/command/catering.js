(() => {
  "use strict";
  const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
  const list=$("[data-catering-list]");
  if(!list)return;
  const section=$('[data-view="catering"]'), filter=$("[data-catering-filter]"), manual=$("[data-catering-manual]"), manualForm=$("[data-catering-add]");
  const label={new:"New inquiry",quoted:"Quote sent",confirmed:"Confirmed booking",completed:"Completed",declined:"Declined / canceled"};
  let signedIn=false, active=false, timer=null, inFlight=false, actionBusy=false, generation=0, leads=[], hasLoaded=false;
  const dom=(tag,text="",cls="")=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
  const dateFormat=(value,dateOnly=false)=>{
    const d=new Date(dateOnly?value+"T12:00:00Z":value);
    return Number.isNaN(+d)?"Date unavailable":new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric",...(!dateOnly?{hour:"numeric",minute:"2-digit"}:{})}).format(d);
  };
  const setMessage=(text,error=false)=>{const n=$("[data-catering-message]");n.textContent=text;n.classList.toggle("is-error",error);};
  function editInProgress(){return Boolean(list.querySelector("details[data-lead-details][open]")||manual.open);}
  async function api(body=null,summary=false){
    const response=await fetch("/api/command/catering"+(summary?"?summary=1":""),{
      method:body?"POST":"GET",cache:"no-store",credentials:"same-origin",
      headers:{Accept:"application/json",...(body?{"Content-Type":"application/json"}:{})},
      ...(body?{body:JSON.stringify(body)}:{})
    });
    let data={};try{data=await response.json();}catch{}
    if(!response.ok){
      if(response.status===401){signedIn=false;clearInterval(timer);clearPrivate();}
      throw Error(data.message||"Unable to load catering inquiries.");
    }
    return data;
  }
  function clearPrivate(){
    leads=[];hasLoaded=false;list.replaceChildren(dom("p","Sign in to view catering inquiries.","empty-state"));
    $$("[data-catering-badge]").forEach(n=>{n.hidden=true;n.textContent="0";});
    $$("[data-catering-stat]").forEach(n=>n.textContent="—");
    $("[data-catering-alert]").hidden=true;manual.hidden=true;manual.open=false;manualForm.reset();
    $("[data-catering-today]").textContent="Check inquiries";
  }
  function updateCounts(data){
    const counts=data.counts||{};
    $$("[data-catering-stat]").forEach(n=>n.textContent=String(counts[n.dataset.cateringStat]??0));
    const unread=Number(counts.unread)||0;
    for(const badge of $$("[data-catering-badge]")){badge.hidden=!unread;badge.textContent=String(unread);}
    const alert=$("[data-catering-alert]"); alert.hidden=!unread;
    $("[data-catering-alert-count]").textContent=unread+" unread";
    $("[data-catering-today]").textContent=unread?unread+" unread requests":(counts.new||0)+" new inquiries";
    $("[data-catering-demo]").hidden=!data.demo;manual.hidden=data.demo===true;
  }
  function link(text,href){
    const a=dom("a",text);a.href=href;return a;
  }
  function card(lead){
    const article=dom("article","","catering-card"+(!lead.readAt?" is-unread":""));
    const header=dom("div","","catering-card-head"), info=dom("div");
    info.append(dom("h3",lead.name),dom("small",dateFormat(lead.receivedAt)+" · "+(lead.source==="website"?"Website":lead.source==="manual"?"Staff-added":"Demo")));
    const badges=dom("div","","catering-actions");
    if(!lead.readAt)badges.append(dom("span","UNREAD","catering-chip is-unread"));
    badges.append(dom("span",label[lead.status]||lead.status,"catering-chip"));
    header.append(info,badges);article.append(header);
    const event=dom("p");event.append(dom("strong",dateFormat(lead.eventDate,true)+" · "+lead.headcount+" guests"),document.createTextNode(" — "+lead.location));article.append(event);
    const contacts=dom("div","","catering-contact");
    if(lead.source==="demo"){contacts.append(dom("span","Sample contact (disabled)"));}
    else{
      const safePhone=String(lead.phone||"").replace(/[^0-9+]/g,"");
      contacts.append(link(lead.email,"mailto:"+encodeURIComponent(lead.email)),safePhone?link(lead.phone,"tel:"+safePhone):dom("span",lead.phone));
    }
    article.append(contacts);
    if(lead.preferences)article.append(dom("p","Menu preferences: "+lead.preferences));
    if(lead.quoteAmount!==null&&lead.quoteAmount!==undefined)article.append(dom("p","Quote amount: "+new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(lead.quoteAmount)));
    const read=dom("button",lead.readAt?"Mark unread":"Mark read");read.type="button";read.addEventListener("click",()=>void submit({action:lead.readAt?"unread":"read",id:lead.id},read));
    article.append(read);
    const quoteDetails=dom("details");quoteDetails.dataset.leadDetails="";
    quoteDetails.append(dom("summary",lead.quote?"Revise itemized quote":"Build itemized quote"));
    if(lead.quote){
      const saved=dom("div","","quote-saved"),pdf=link("Download saved PDF — Rev. "+lead.quote.revision,"/api/command/catering?quotePdf="+encodeURIComponent(lead.id));
      pdf.className="outline-link";pdf.setAttribute("download","");saved.append(dom("span",lead.quote.number+" · Revision "+lead.quote.revision),pdf);article.append(saved);
    }
    const quoteBody=dom("div","Open to build a quote.","quote-body");quoteDetails.append(quoteBody);
    quoteDetails.addEventListener("toggle",async()=>{
      if(!quoteDetails.open||quoteDetails.dataset.mounted)return;
      quoteDetails.dataset.mounted="1";quoteBody.textContent="Loading quote builder…";
      try{
        const {mountQuoteBuilder}=await import("/command/quote-builder.mjs?v=1");
        if(!quoteBody.isConnected)return;
        mountQuoteBuilder(quoteBody,lead,(quote,button)=>void submit({action:"save-quote",id:lead.id,updatedAt:lead.updatedAt,quote},button));
      }catch{quoteBody.textContent="Unable to load quote builder. Close and reopen to retry.";delete quoteDetails.dataset.mounted;}
    });
    article.append(quoteDetails);
    const details=dom("details");details.dataset.leadDetails="";details.append(dom("summary","Manage quote & status"));
    const form=dom("form"), fields=dom("div","","catering-edit-grid");
    const statusLabel=dom("label","Status"), status=dom("select");
    for(const [value,txt] of Object.entries(label)){const option=dom("option",txt);option.value=value;option.selected=lead.status===value;status.append(option);}
    statusLabel.append(status);
    const amountLabel=dom("label","Quote amount ($, optional)"), amount=dom("input");amount.type="number";amount.min="0";amount.max="1000000";amount.step=".01";amount.value=lead.quoteAmount??"";amount.readOnly=Boolean(lead.quote);if(lead.quote)amountLabel.firstChild.textContent="Saved itemized quote total ($)";amountLabel.append(amount);
    const notesLabel=dom("label","Internal notes","catering-full"), notes=dom("textarea");notes.rows=3;notes.maxLength=3000;notes.value=lead.notes||"";notesLabel.append(notes);
    fields.append(statusLabel,amountLabel,notesLabel);
    const save=dom("button","Save inquiry");save.type="submit";form.append(fields,save);details.append(form);
    form.addEventListener("submit",e=>{e.preventDefault();void submit({action:"update",id:lead.id,updatedAt:lead.updatedAt,status:status.value,quoteAmount:amount.value,notes:notes.value},save);});
    article.append(details);
    return article;
  }
  function render(){
    if(!hasLoaded)return;
    const value=filter.value, matching=leads.filter(l=>value==="all"||(value==="unread"?!l.readAt:l.status===value));
    matching.sort((a,b)=>Number(Boolean(a.readAt))-Number(Boolean(b.readAt))||String(b.receivedAt).localeCompare(String(a.receivedAt)));
    $("[data-catering-total]").textContent=matching.length+" of "+leads.length+" inquiries";
    list.replaceChildren(...(matching.length?matching.map(card):[dom("p",value==="all"?"No catering inquiries yet. New verified website requests will appear here.":"No inquiries match this filter.","empty-state")]));
  }
  function consume(data,allowRender=true){
    updateCounts(data);
    if(Array.isArray(data.leads)&&allowRender){leads=data.leads;hasLoaded=true;render();}
  }
  async function refresh(force=false){
    if(!signedIn||inFlight||actionBusy||document.hidden)return;
    if(force&&editInProgress()&&!window.confirm("Refresh and discard any unsaved catering edits?"))return;
    const g=generation;inFlight=true;
    try{
      const summary=!active||(!force&&editInProgress());
      const data=await api(null,summary);
      if(g!==generation||!signedIn)return;
      consume(data);
      setMessage("Checked "+dateFormat(new Date().toISOString())+". Verified website requests appear automatically.");
    }catch(err){if(g===generation)setMessage(err.message,true);}finally{inFlight=false;}
  }
  async function submit(body,button){
    const quoteMsg=button.closest(".quote-form")?.querySelector("[data-quote-message]");
    if(!signedIn||actionBusy){if(quoteMsg)quoteMsg.textContent="Please wait for the current action.";return;}
    if(inFlight){const message="Finishing a refresh. Please try saving again in a moment.";setMessage(message);if(quoteMsg)quoteMsg.textContent=message;return;}
    actionBusy=true;button.disabled=true;const g=generation;
    try{
      const data=await api(body);if(g!==generation||!signedIn)return;
      consume(data);if(body.action==="add"){manualForm.reset();manual.open=false;}
      setMessage(body.action==="add"?"Inquiry added.":body.action==="save-quote"?"Quote saved. Download the PDF from the inquiry card.":"Inquiry updated.");
    }catch(err){if(g===generation){setMessage(err.message,true);if(quoteMsg)quoteMsg.textContent=err.message;}}finally{actionBusy=false;button.disabled=false;}
  }
  manualForm.addEventListener("submit",event=>{event.preventDefault();void submit({action:"add",...Object.fromEntries(new FormData(manualForm))},manualForm.querySelector("button"));});
  filter.addEventListener("change",()=>{
    if(editInProgress()&&!window.confirm("Change filter and discard any unsaved inquiry edits?")){filter.value=filter.dataset.previous||"all";return;}
    filter.dataset.previous=filter.value;render();
  });
  $("[data-catering-refresh]").addEventListener("click",()=>void refresh(true));
  window.addEventListener("bigpapas:command-ready",()=>{
    signedIn=true;active=!section.hidden;clearInterval(timer);void refresh();timer=setInterval(()=>void refresh(),45_000);
  });
  window.addEventListener("bigpapas:command-view",event=>{active=event.detail?.view==="catering";if(active&&signedIn){if(inFlight)setTimeout(()=>void refresh(),1000);else void refresh();}});
  window.addEventListener("bigpapas:command-logout",()=>{signedIn=false;generation++;clearInterval(timer);clearPrivate();});
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh();});
})();
