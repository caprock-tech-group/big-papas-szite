import { calculateQuote, normalizeQuote, draftFor, money, MAX_LINES } from "./quote-model.mjs?v=2";

const el=(tag,text="",cls="")=>{const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;};
let menuPromise;
function getMenu(){
  if(!menuPromise)menuPromise=fetch("/api/menu",{cache:"no-store",credentials:"same-origin"}).then(async r=>{
    if(!r.ok)throw Error("Menu unavailable");
    const menu=await r.json();
    return [["products","Potatoes / mains"],["addOns","Add-ons"],["desserts","Desserts"],["drinks","Drinks"]].flatMap(([key,group])=>(menu[key]||[]).filter(i=>i.visible!==false).flatMap(i=>{
      const match=String(i.price||"").match(/^\s*\$?(\d+(?:\.\d{1,2})?)\s*$/);
      return match?[{description:i.name,unitPrice:Number(match[1]),group}]:[];
    }));
  }).catch(err=>{menuPromise=null;throw err;});
  return menuPromise;
}

export function mountQuoteBuilder(container,lead,onSave){
  const quote=lead.quote||draftFor(lead),demo=lead.source==="demo";
  const form=el("form","","quote-form");
  form.innerHTML=`
    <p class="quote-help">Build an itemized estimate using live menu prices or custom catering packages. Review amounts before saving; saving does not send anything to the customer.</p>
    <fieldset><legend>Client &amp; event</legend><div class="catering-edit-grid">
      <label>Client name<input name="customerName" required maxlength="120"></label>
      <label>Email<input name="customerEmail" type="email" required maxlength="254"></label>
      <label>Phone<input name="customerPhone" required maxlength="45"></label>
      <label>Event date<input name="eventDate" type="date" required></label>
      <label class="catering-full">Venue / location<input name="location" required maxlength="300"></label>
      <label>Estimated guests<input name="headcount" type="number" min="1" max="100000" required></label>
      <label>Quote valid until (optional)<input name="validUntil" type="date"></label>
    </div></fieldset>
    <fieldset><legend>Menu &amp; services</legend>
      <div class="quote-menu-controls"><label>Add from current menu<select data-quote-menu disabled><option>Loading live menu…</option></select></label><button type="button" data-quote-add-menu disabled>Add menu item</button><button type="button" data-quote-add-custom>+ Custom line</button></div>
      <p class="quote-help">Use custom lines for buffet packages, setup, service fees, drinks, or other event charges. All item quantities and prices are editable.</p>
      <div data-quote-lines></div>
    </fieldset>
    <fieldset><legend>Travel / mileage</legend>
      <div class="catering-edit-grid">
        <label>Service area<select name="area"><option>Amarillo</option><option>Claude</option><option>Canyon</option><option value="outside">Outside local service area</option></select></label>
        <label data-travel-field>Dispatch point or address (optional)<input name="origin" maxlength="200" placeholder="Actual starting location"></label>
        <label data-travel-field>One-way road miles<input name="oneWayMiles" type="number" min="0" max="3000" step=".1"></label>
        <label data-travel-field>Rate per round-trip mile ($)<input name="rate" type="number" min="0" max="100" step=".01" required></label>
      </div>
      <p class="quote-help" data-travel-note></p>
      <a class="outline-link" data-route-link target="_blank" rel="noopener noreferrer">Check driving distance in Google Maps ↗</a>
      <label class="quote-check" data-travel-tax><input type="checkbox" name="travelTaxable"> Include travel in taxable subtotal</label>
    </fieldset>
    <fieldset><legend>Discount, sales tax &amp; deposit</legend><div class="catering-edit-grid">
      <label>Discount type<select name="discountType"><option value="amount">Dollar amount ($)</option><option value="percent">Percentage (%)</option></select></label>
      <label><span data-discount-label>Discount ($)</span><input name="discount" required type="number" min="0" step=".01"></label>
      <label>Applicable sales tax (%)<input name="taxRate" required type="number" min="0" max="20" step=".001" placeholder="Enter verified rate"></label>
      <label>Requested deposit ($)<input name="deposit" required type="number" min="0" step=".01"></label>
    </div><p class="quote-help">Discounts apply to the full pre-tax subtotal (including travel), and are allocated proportionally across taxable and non-taxable amounts. Confirm the applicable sales tax rate and taxable items; enter 0 only if appropriate.</p></fieldset>
    <fieldset><legend>Customer-facing terms</legend><label>Quote details / terms<textarea name="terms" rows="4" maxlength="1600"></textarea></label><p class="quote-help">These terms will appear on the PDF. Internal inquiry notes are never included.</p></fieldset>
    <div class="quote-totals" aria-label="Estimated quote totals"><div><span>Menu &amp; services</span><strong data-q-total="itemCents">—</strong></div><div><span>Travel</span><strong data-q-total="travelCents">—</strong></div><div><span>Discount</span><strong data-q-total="discountCents">—</strong></div><div><span>Sales tax</span><strong data-q-total="taxCents">—</strong></div><div class="quote-grand-total"><span>Estimated total</span><strong data-q-total="totalCents">—</strong></div><div><span>Requested deposit</span><strong data-q-total="depositCents">—</strong></div><div><span>Remaining balance</span><strong data-q-total="balanceCents">—</strong></div></div>
    <p class="quote-validation" data-quote-message role="status" aria-live="polite"></p>
    <div class="quote-menu-controls"><button type="submit" class="primary-action" data-quote-save>Save itemized quote</button></div>
  `;
  const fields=form.elements,lines=form.querySelector("[data-quote-lines]"),menuSelect=form.querySelector("[data-quote-menu]"),menuAdd=form.querySelector("[data-quote-add-menu]"),customAdd=form.querySelector("[data-quote-add-custom]"),save=form.querySelector("[data-quote-save]"),msg=form.querySelector("[data-quote-message]");
  const input=name=>fields.namedItem(name);
  for(const key of ["customerName","customerEmail","customerPhone","eventDate","location","headcount","validUntil","discount","taxRate","deposit","terms"])input(key).value=quote[key]??"";
  input("discountType").value=quote.discountType??"amount";
  for(const key of ["area","origin","oneWayMiles","rate"])input(key).value=quote.travel[key]??"";
  input("travelTaxable").checked=quote.travel.taxable;
  if(demo){for(const key of ["customerName","customerEmail","customerPhone","eventDate","location","headcount"])input(key).readOnly=true;form.prepend(el("p","Demo only. Use fictional items and terms; never enter actual customer information here.","catering-demo"));}
  const priceField=(value,step="0.01",min="0",max="100000")=>{const n=el("input");n.type="number";n.step=step;n.min=min;n.max=max;n.required=true;n.value=value;return n;};
  const label=(title,child)=>{const l=el("label",title);l.append(child);return l;};
  function addRow(item={}){
    if(lines.children.length>=MAX_LINES){msg.textContent="Maximum "+MAX_LINES+" line items.";return;}
    const row=el("div","","quote-line"),desc=el("input"),qty=priceField(item.quantity??1,"1","1"),price=priceField(item.unitPrice??""),tax=el("input"),remove=el("button","Remove","quote-remove"),total=el("strong","—","quote-line-total");
    desc.maxLength=160;desc.required=true;desc.placeholder="e.g. Loaded potato buffet";desc.value=item.description||"";
    tax.type="checkbox";tax.checked=item.taxable!==false;remove.type="button";
    row.append(label("Item / service",desc),label("Quantity",qty),label("Unit price ($)",price),label("Taxable",tax),label("Line total",total),remove);
    row.read=()=>({description:desc.value,quantity:qty.value,unitPrice:price.value,taxable:tax.checked});
    row.show=()=>{const q=Number(qty.value),p=Number(price.value);total.textContent=qty.value!==""&&price.value!==""&&Number.isFinite(q)&&Number.isFinite(p)?money(q*Math.round(p*100)):"—";};
    remove.addEventListener("click",()=>{row.remove();recalculate();});
    lines.append(row);recalculate();return desc;
  }
  function read(){
    const obj={};for(const key of ["customerName","customerEmail","customerPhone","eventDate","location","headcount","validUntil","discountType","discount","taxRate","deposit","terms"])obj[key]=input(key).value;
    obj.items=Array.from(lines.children).map(row=>row.read());
    obj.travel={area:input("area").value,origin:input("origin").value,oneWayMiles:input("oneWayMiles").value,rate:input("rate").value,taxable:input("travelTaxable").checked};
    return obj;
  }
  function recalculate(){
    const data=read(),outside=data.travel.area==="outside",percentage=data.discountType==="percent";
    form.querySelector("[data-discount-label]").textContent=percentage?"Discount (%)":"Discount ($)";
    if(percentage)input("discount").max="100";else input("discount").removeAttribute("max");
    for(const n of form.querySelectorAll("[data-travel-field]"))n.hidden=!outside;
    form.querySelector("[data-travel-tax]").hidden=!outside;
    input("oneWayMiles").required=outside;
    input("rate").required=outside;
    if(!outside && !input("rate").value)input("rate").value="1";
    const roundTrip=Number(data.travel.oneWayMiles)*2,rate=Number(data.travel.rate);
    form.querySelector("[data-travel-note]").textContent=outside?(data.travel.oneWayMiles!==""&&Number.isFinite(roundTrip)&&Number.isFinite(rate)?roundTrip.toLocaleString("en-US")+" round-trip miles × "+money(Math.round(rate*100))+" = "+money(Math.round(roundTrip*Math.round(rate*100))):"Enter actual one-way driving distance. We'll calculate both directions."):data.travel.area+" — no local travel fee.";
    const route=form.querySelector("[data-route-link]");
    route.hidden=!outside;const params=new URLSearchParams({api:"1",destination:data.location,travelmode:"driving"});if(data.travel.origin)params.set("origin",data.travel.origin);route.href="https://www.google.com/maps/dir/?"+params;
    for(const row of lines.children)row.show();
    try{
      const totals=calculateQuote({...data,taxRate:data.taxRate===""?0:data.taxRate}).totals;
      for(const n of form.querySelectorAll("[data-q-total]"))n.textContent=n.dataset.qTotal==="discountCents"?money(-totals[n.dataset.qTotal]||0):money(totals[n.dataset.qTotal]);
      msg.textContent=data.taxRate===""?"Totals are provisional until you enter an applicable sales tax rate.":"";
    }catch{for(const n of form.querySelectorAll("[data-q-total]"))n.textContent="—";msg.textContent=lines.children.length?"Complete valid item prices, travel, discount, tax and deposit for totals.":"Add at least one line item.";}
    customAdd.disabled=lines.children.length>=MAX_LINES;
    menuAdd.disabled=lines.children.length>=MAX_LINES||!menuSelect.value;
  }
  for(const item of quote.items)addRow(item);
  if(!quote.items.length)addRow({quantity:lead.headcount});
  customAdd.addEventListener("click",()=>addRow()?.focus());
  let menu=[];
  getMenu().then(items=>{
    menu=items;menuSelect.replaceChildren(new Option("Choose an item",""));
    for(const group of new Set(items.map(i=>i.group))){const optgroup=el("optgroup");optgroup.label=group;items.forEach((item,i)=>{if(item.group===group)optgroup.append(new Option(item.description+" — "+money(Math.round(item.unitPrice*100)),String(i)));});menuSelect.append(optgroup);}
    menuSelect.disabled=false;recalculate();
  }).catch(()=>{menuSelect.replaceChildren(new Option("Live menu unavailable — use custom lines",""));});
  menuAdd.addEventListener("click",()=>{const item=menu[Number(menuSelect.value)];if(!item||!menuSelect.value)return;
    const blank=Array.from(lines.children).find(row=>!row.read().description&&!row.read().unitPrice);if(blank)blank.remove();
    addRow({...item,quantity:item.group==="Potatoes / mains"?Number(input("headcount").value)||1:1});menuSelect.value="";recalculate();
  });
  form.addEventListener("input",recalculate);form.addEventListener("change",recalculate);
  form.addEventListener("submit",e=>{
    e.preventDefault();
    try{const data=normalizeQuote(read());msg.textContent="Saving quote…";onSave(data,save);}
    catch{msg.textContent="Check client details, all items, mileage, tax rate, discount and deposit before saving.";}
  });
  container.replaceChildren(form);recalculate();
}
