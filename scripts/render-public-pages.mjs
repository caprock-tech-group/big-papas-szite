import {readFile} from "node:fs/promises";
const snapshot = JSON.parse(await readFile(new URL("../app/public-data.json", import.meta.url), "utf8"));
const menu = snapshot.menu;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const json = value => JSON.stringify(value).replace(/</g, "\\u003c");
const visible = items => items.filter(i => i.visible !== false);
const price = item => menu.lunchPricing?.enabled ? "$"+Math.max(0,Number(item.price.replace("$",""))-Number(menu.lunchPricing.reduction.replace("$",""))).toFixed(2) : item.price;
const products = visible(menu.products), addons = visible(menu.addOns), drinks = menu.drinksEnabled === false ? [] : visible(menu.drinks), desserts = visible(menu.desserts);
const combos = [];
if (menu.drinksEnabled !== false && menu.combo?.enabled) combos.push(menu.combo);
if (menu.drinksEnabled !== false && menu.cobblerCombo?.enabled && desserts.some(i=>i.available!==false)) combos.push(menu.cobblerCombo);
const cooking = menu.board?.tatersCooking === true;
const fries = menu.friesEnabled !== false;
const productHTML = products.map(i=>`<article class="item${i.available===false?" is-sold-out":cooking?" is-cooking":""}"><div class="item-name-price"><h3>${esc(i.name)}</h3><strong class="item-price">${esc(price(i))}</strong></div>${i.description?`<p class="item-description">${esc(i.description)}</p>`:""}${i.available===false?'<span class="item-status">SOLD OUT</span>':cooking?`<span class="item-status">${fries?"FRIES ONLY · POTATOES COOKING":"POTATOES COOKING"}</span>`:""}</article>`).join("") || "<p>No items currently listed. Check again shortly.</p>";
const smallRows = items=>items.map(i=>`<div class="mini-item${i.available===false?" is-sold-out":""}"><span>${esc(i.name)}</span><strong>${esc(i.available===false?"SOLD OUT":i.price)}</strong></div>`).join("");
const sections = [
  ["Loaded baked potatoes",products.map(i=>({...i,price:price(i)}))],
  ["Add-ons",addons],["Drinks",drinks],["Desserts",desserts],
  ["Combos",combos.map(i=>({name:i.description||i.label,price:i.price}))],
];
const schema = {"@context":"https://schema.org","@type":"Menu","@id":"https://bigpapastaters.com/menu/#menu",name:"Big Papa's Texas Loaded Potatoes Menu",url:"https://bigpapastaters.com/menu/",hasMenuSection:sections.filter(([,items])=>items.length).map(([name,items])=>({"@type":"MenuSection",name,hasMenuItem:items.map(i=>({"@type":"MenuItem",name:i.name,...(i.description?{description:i.description}:{}),...(i.available===false||cooking&&name==="Loaded baked potatoes"&&!fries?{}:{offers:{"@type":"Offer",price:String(i.price).replace("$",""),priceCurrency:"USD"}})}))}))};
export async function menuPage() {
  let html = await readFile("public/menu/index.html","utf8");
  for(const [marker,value] of Object.entries({MENU_PRODUCTS:productHTML,MENU_ADDONS:smallRows(addons),MENU_DRINKS:smallRows(drinks),MENU_DESSERTS:smallRows(desserts),MENU_COMBOS:combos.map(i=>`<div class="combo"><span>${esc(i.description||i.label)}</span><strong>${esc(i.price)}</strong></div>`).join(""),MENU_STATUS:"Saved menu • live availability updates when connected",MENU_SCHEMA:`<script type="application/ld+json" id="menu-schema">${json(schema)}</script>`}))html=html.replace("<!--"+marker+"-->",value);
  const show = (attribute,condition)=>{if(condition)html=html.replace(attribute+" hidden",attribute)};
  show("data-base-choice",fries);show("data-potato-only",!fries);show("data-extras",addons.length+drinks.length+desserts.length+combos.length);
  show("data-addons-section",addons.length);show("data-drinks-section",drinks.length+combos.length);show("data-desserts-section",desserts.length);show("data-combo-container",combos.length);
  if(cooking){html=html.replace("data-cooking hidden","data-cooking").replace("data-cooking-title></strong>",`data-cooking-title>${fries?"BAKED POTATOES COOKING · LOADED FRIES AVAILABLE":"POTATOES COOKING · TEMPORARILY UNAVAILABLE"}</strong>`).replace("data-cooking-detail></span>",`data-cooking-detail>${esc(menu.board.cookingMessage)}</span>`);}
  if(menu.board?.announcement)html=html.replace("data-announcement hidden></div>",`data-announcement>${esc(menu.board.announcement)}</div>`);
  return html;
}
const timezone="America/Chicago";
const dateKey=d=>new Intl.DateTimeFormat("en-CA",{timeZone:timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(d);
const date=s=>new Date(s.length===10?s+"T12:00:00Z":s);
const fmt=(d,options)=>new Intl.DateTimeFormat("en-US",{timeZone:timezone,...options}).format(d);
export function weeklyEvents(now=new Date()) {
  const today=dateKey(now), last=new Date(today+"T12:00:00Z");
  last.setUTCDate(last.getUTCDate()+(7-last.getUTCDay())%7);
  return snapshot.calendar.events.filter(e=>{
    if(!e.title||!Number.isFinite(Date.parse(e.start))||!Number.isFinite(Date.parse(e.end)))return false;
    const active=e.allDay&&e.end.length===10?e.end>today:Date.parse(e.end)>=+now;
    const day=e.allDay&&e.start.length===10?e.start:dateKey(date(e.start));
    return active&&day<=last.toISOString().slice(0,10);
  }).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
}
export async function schedulePage() {
  const events=weeklyEvents();
  const html=events.map(e=>`<article data-start="${esc(e.start)}" data-end="${esc(e.end)}" data-all-day="${Boolean(e.allDay)}"><time datetime="${esc(e.start)}">${esc(fmt(date(e.start),{weekday:"long",month:"long",day:"numeric",year:"numeric"}))}</time><h3>${esc(e.title)}</h3><p>${e.allDay?"All day":esc(fmt(date(e.start),{hour:"numeric",minute:"2-digit"})+"–"+fmt(date(e.end),{hour:"numeric",minute:"2-digit"})+" CT")}</p>${e.location?`<p>${esc(e.location)}</p>`:""}${e.detailsUrl?.startsWith("https://")?`<a href="${esc(e.detailsUrl)}" target="_blank" rel="noopener noreferrer">${esc(e.detailsLabel||"Get directions")}</a>`:""}</article>`).join("")||"<p>No upcoming stops listed for the rest of this week. Check back for updates.</p>";
  return (await readFile("public/schedule/index.html","utf8")).replace("<!--SCHEDULE_STATUS-->", "Saved Google Calendar schedule • Central Time").replace("<!--SCHEDULE_STOPS-->",html);
}
