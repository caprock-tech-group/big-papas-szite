import { money, type normalizeQuote } from "../../public/command/quote-model.mjs";

export type StoredQuote = ReturnType<typeof normalizeQuote> & { number:string; revision:number; issuedAt:string };

const latin = (value:unknown) => String(value??"").replace(/[’‘]/g,"'").replace(/[“”]/g,'"').replace(/[–—]/g,"-").replace(/…/g,"...").replace(/[^\x20-\x7e\xa0-\xff\n]/g,"?");
const literal = (value:unknown) => latin(value).replace(/[\\()]/g,"\\$&").replace(/[^\x20-\x7e]/g,c=>"\\"+c.charCodeAt(0).toString(8).padStart(3,"0"));
function wrap(value:unknown, chars:number):string[]{
  const units=(s:string)=>Array.from(s).reduce((n,c)=>n+(/[WM@%&]/.test(c)?1.7:/[A-Z0-9]/.test(c)?1.2:/[ilI.,:;! ]/.test(c)?0.6:1),0);
  return latin(value).split(/\r?\n/).flatMap(paragraph=>{
    const out:string[]=[]; let line="";
    for(let word of paragraph.trim().split(/\s+/)){
      while(units(word)>chars){if(line){out.push(line);line="";}let end=1;while(end<word.length&&units(word.slice(0,end+1))<=chars)end++;out.push(word.slice(0,end));word=word.slice(end); }
      if(!word)continue;
      if(units(line+" "+word)>chars){out.push(line);line=word;}else line+=(line?" ":"")+word;
    }out.push(line);return out;
  });
}
const dateLabel=(value:string)=>new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"short",day:"numeric",year:"numeric"}).format(new Date(value.length===10?value+"T12:00:00Z":value));

export function createCateringQuotePdf(quote:StoredQuote, demo=false):Buffer {
  const pages:string[]=[]; let ops:string[]=[]; let top=0;
  const red="0.65 0.16 0.12", dark="0.11 0.09 0.07", muted="0.41 0.36 0.31", cream="0.98 0.95 0.89";
  const txt=(value:unknown,x:number,y:number,size=10,font="F1",color=dark)=>ops.push(`BT /${font} ${size} Tf ${color} rg 1 0 0 1 ${x} ${792-y} Tm (${literal(value)}) Tj ET`);
  const rect=(x:number,y:number,w:number,h:number,color:string)=>ops.push(`${color} rg ${x} ${792-y-h} ${w} ${h} re f`);
  const rule=(y:number)=>ops.push(`0.85 0.79 0.71 RG 0.7 w 42 ${792-y} m 570 ${792-y} l S`);
  const block=(value:unknown,x:number,size=10,chars=80,font="F1",gap=13)=>{
    for(const line of wrap(value,chars)){if(top>718)newPage();txt(line,x,top,size,font);top+=gap;}
  };
  function footer(){rule(750);txt("Big Papa's Texas Loaded Potatoes  |  806-678-7154  |  bigpapastaters.com",42,765,9,"F1",muted);txt("Page "+(pages.length+1),522,765,9,"F1",muted);pages.push(ops.join("\n"));ops=[];}
  function newPage(){
    if(ops.length)footer();
    rect(0,0,612,92,dark);rect(0,88,612,4,red);
    txt("BIG PAPA'S",42,37,24,"F3","1 0.94 0.82");txt("TEXAS LOADED POTATOES",42,53,10,"F2","1 0.94 0.82");
    txt("Bold Flavor. Big Portions.",42,70,10,"F1","1 0.94 0.82");
    txt(demo?"DEMO - NOT A REAL QUOTE":"CATERING QUOTE",372,36,14,"F2","1 0.94 0.82");
    txt(quote.number+"  |  Rev. "+quote.revision,372,54,10,"F1","1 0.94 0.82");
    txt("Issued "+dateLabel(quote.issuedAt),372,70,10,"F1","1 0.94 0.82");
    top=118;
  }
  function ensure(space:number){if(top+space>722)newPage();}
  const heading=(text:string)=>{ensure(25);txt(text,42,top,11,"F2",red);top+=17;};
  const tableHead=()=>{ensure(35);rect(42,top-11,528,24,cream);txt("DESCRIPTION",48,top+3,9,"F2");txt("QTY",350,top+3,9,"F2");txt("UNIT PRICE",405,top+3,9,"F2");txt("AMOUNT",490,top+3,9,"F2");top+=27;};
  newPage();
  heading("PREPARED FOR");block(quote.customerName,42,13,65,"F2",16);block(quote.customerEmail+"  |  "+quote.customerPhone,42,10,83);top+=6;
  heading("EVENT DETAILS");block(dateLabel(quote.eventDate)+"  |  "+quote.headcount+" estimated guests",42,11,75,"F2");block(quote.location,42,10,83);if(quote.validUntil)block("Quote valid through "+dateLabel(quote.validUntil),42,10,83);top+=15;
  tableHead();
  for(const item of quote.items){
    const lines=wrap(item.description,47), height=Math.max(28,lines.length*13+12);
    if(top+height>718){newPage();tableHead();}
    lines.forEach((line,i)=>txt(line,48,top+13*i,10));
    txt(String(item.quantity),350,top,10);txt(money(Math.round(item.unitPrice*100)),405,top,10);txt(money(item.amountCents),490,top,10,"F2");
    top+=height-9;rule(top);top+=9;
  }
  if(quote.travel.area==="outside"){
    if(top+40>718){newPage();tableHead();}
    txt("Travel - "+quote.travel.roundTripMiles+" round-trip miles",48,top,10);
    txt(String(quote.travel.roundTripMiles),350,top,10);txt(money(Math.round(quote.travel.rate*100))+"/mi",405,top,10);txt(money(quote.travel.amountCents),490,top,10,"F2");top+=20;rule(top);top+=12;
  }else{
    ensure(32);txt("Local travel - "+quote.travel.area,48,top,10);txt("$0.00",490,top,10,"F2");top+=20;rule(top);top+=12;
  }
  const totals=quote.totals;
  ensure(185);top+=10;
  const totalRow=(label:string,cents:number,bold=false)=>{txt(label,318,top,10,bold?"F2":"F1");txt(money(cents),490,top,11,bold?"F2":"F1");top+=19;};
  totalRow("Subtotal",totals.subtotalCents);
  if(totals.discountCents)totalRow(quote.discountType==="percent"?"Discount ("+quote.discount+"%)":"Discount",-totals.discountCents);
  totalRow("Sales tax ("+quote.taxRate+"%)",totals.taxCents);
  rect(305,top-12,265,27,dark);txt("ESTIMATED TOTAL",318,top+5,12,"F2","1 1 1");txt(money(totals.totalCents),490,top+5,12,"F2","1 1 1");top+=34;
  if(totals.depositCents){totalRow("Requested deposit",totals.depositCents,true);totalRow("Remaining balance",totals.balanceCents,true);}
  top+=14;
  if(quote.terms){heading("QUOTE DETAILS / TERMS");block(quote.terms,42,10,83);}
  ensure(34);top+=9;txt("This quote is an estimate, not an invoice or booking confirmation.",42,top,9,"F1",muted);
  footer();
  const objects:string[]=[];
  const add=(s:string)=>{objects.push(s);return objects.length;};
  add("<< /Type /Catalog /Pages 2 0 R >>");add("");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>");
  add("<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>");
  const kids:number[]=[];
  for(const page of pages){const stream=add(`<< /Length ${Buffer.byteLength(page)} >>\nstream\n${page}\nendstream`);kids.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${stream} 0 R >>`));}
  objects[1]=`<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(id=>id+" 0 R").join(" ")}] >>`;
  let doc="%PDF-1.4\n",offsets=[0];
  objects.forEach((object,i)=>{offsets.push(Buffer.byteLength(doc));doc+=`${i+1} 0 obj\n${object}\nendobj\n`;});
  const xref=Buffer.byteLength(doc);doc+=`xref\n0 ${offsets.length}\n0000000000 65535 f \n`+offsets.slice(1).map(o=>String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${offsets.length} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(doc,"utf8");
}
