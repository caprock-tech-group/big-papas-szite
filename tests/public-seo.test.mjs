import assert from "node:assert/strict";
import {readFileSync, existsSync} from "node:fs";
import {test} from "node:test";
const read = p => readFileSync(new URL("../"+p,import.meta.url),"utf8");
const built = p=>read("netlify-dist/"+p);
const schema = html=>[...html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
const snapshot=JSON.parse(read("app/public-data.json"));
const esc=s=>s.replaceAll("&","&amp;").replaceAll("'","&#x27;");
test("built public pages have canonical URLs, crawlable content and JSON-LD", {skip:!existsSync(new URL("../netlify-dist/index.html",import.meta.url))},()=>{
 const home=built("index.html"), menu=built("menu/index.html"), catering=built("catering/index.html"), schedule=built("schedule/index.html");
 for(const [html,path] of [[home,""],[menu,"/menu/"],[catering,"/catering/"],[schedule,"/schedule/"]]){
  assert.ok(html.includes('rel="canonical" href="https://bigpapastaters.com'+path+'"') || html.includes('href="https://bigpapastaters.com'+path+'" rel="canonical"'));
  assert.ok(schema(html).length);
  for(const [,src] of html.matchAll(/<script src="([^"]+)"/g))assert.ok(existsSync(new URL("../netlify-dist"+src,import.meta.url)),src);
 }
 for(const item of snapshot.menu.products.filter(i=>i.visible!==false)){
   assert.ok(home.includes(esc(item.name)) || home.includes(item.name),item.name);
   assert.ok(menu.includes(item.name.replaceAll("&","&amp;")),item.name);
 }
 const mainItems=schema(menu)[0].hasMenuSection.find(s=>s.name==="Loaded baked potatoes").hasMenuItem;
 assert.deepEqual(mainItems.map(i=>i.name),snapshot.menu.products.filter(i=>i.visible!==false).map(i=>i.name));
 assert.match(catering,/name="catering-quote"[^>]*data-netlify="true"/);
 for(const field of ["name","email","phone","event-date","location","headcount","menu-preferences"])assert.ok(catering.includes('name="'+field+'"'));
 assert.match(schedule,/House of Furniture, 716 I-40 West, Amarillo, TX/);
 assert.match(built("pickup/index.html"),/name="robots" content="noindex, nofollow"/);
 for(const path of ["/","/menu/","/catering/","/schedule/"])assert.ok(built("sitemap.xml").includes("https://bigpapastaters.com"+path+"</loc>"));
 for(const path of ["menu-board","menu-admin","event-planner","command","update"])assert.ok(built("robots.txt").includes("Disallow: /"+path+"/"));
});
