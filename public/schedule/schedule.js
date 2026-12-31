(() => {
  "use strict";
  const grid = document.querySelector("[data-weekly-stops]");
  const status = document.querySelector("[data-schedule-status]");
  if (!grid || !status) return;
  const timeZone = "America/Chicago";
  const dateKey = d => new Intl.DateTimeFormat("en-CA", { timeZone, year:"numeric", month:"2-digit", day:"2-digit" }).format(d);
  const date = s => new Date(s.length === 10 ? s + "T12:00:00Z" : s);
  const fmt = (d, options) => new Intl.DateTimeFormat("en-US", {timeZone, ...options}).format(d);
  const el = (tag, value) => { const n = document.createElement(tag); n.textContent = value; return n; };
  function currentWeek(e, now) {
    const today = dateKey(now), last = new Date(today + "T12:00:00Z");
    last.setUTCDate(last.getUTCDate() + (7-last.getUTCDay())%7);
    const active = e.allDay && e.end.length === 10 ? e.end > today : Date.parse(e.end) >= +now;
    const day = e.allDay && e.start.length === 10 ? e.start : dateKey(date(e.start));
    return active && day <= last.toISOString().slice(0,10);
  }
  function render(events) {
    const now = new Date();
    const week = events.filter(e => e?.title && typeof e.start === "string" && typeof e.end === "string" && Number.isFinite(Date.parse(e.start)) && Number.isFinite(Date.parse(e.end)) && currentWeek(e, now)).sort((a,b)=>Date.parse(a.start)-Date.parse(b.start));
    const cards = week.map(e => {
      const card = el("article",""); card.dataset.start = e.start; card.dataset.end = e.end; card.dataset.allDay = String(e.allDay);
      const time = el("time", fmt(date(e.start), {weekday:"long", month:"long", day:"numeric", year:"numeric"})); time.dateTime=e.start;
      const hours = e.allDay ? "All day" : fmt(date(e.start), {hour:"numeric",minute:"2-digit"})+"–"+fmt(date(e.end),{hour:"numeric",minute:"2-digit"})+" CT";
      card.append(time,el("h3",e.title),el("p",hours));
      if(e.location)card.append(el("p",e.location));
      if(typeof e.detailsUrl === "string" && e.detailsUrl.startsWith("https://")) { const link=el("a",e.detailsLabel || "Get directions"); link.href=e.detailsUrl; link.target="_blank"; link.rel="noopener noreferrer"; card.append(link); }
      return card;
    });
    grid.replaceChildren(...(cards.length ? cards : [el("p","No upcoming stops listed for the rest of this week. Check back for updates.")]));
  }
  function prune() {
    const now = new Date();
    for(const card of grid.querySelectorAll("article[data-start]")) if(!currentWeek({start:card.dataset.start,end:card.dataset.end,allDay:card.dataset.allDay==="true"},now)) card.remove();
    if(!grid.children.length)grid.append(el("p","No upcoming stops listed for the rest of this week. Call to confirm."));
  }
  async function refresh() {
    if(document.hidden)return;
    try {
      const r=await fetch("/api/calendar",{cache:"no-store",headers:{Accept:"application/json"}});
      if(!r.ok)throw Error("Calendar unavailable");
      const data=await r.json();
      if(!data.configured || !Array.isArray(data.events))throw Error("Calendar unavailable");
      render(data.events); status.textContent="Synced with Google Calendar • Central Time";
    } catch {prune();status.textContent="Showing saved schedule. Call to confirm serving times.";}
  }
  prune(); void refresh(); setInterval(refresh,300000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden)void refresh();});
})();
