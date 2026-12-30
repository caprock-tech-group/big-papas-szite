import snapshot from "./public-data.json";
export const menu = snapshot.menu;
export const calendar = snapshot.calendar;
export const fetchedAt = snapshot.fetchedAt;
export type Item = { id: string; name: string; price: string; available?: boolean; visible?: boolean; description?: string; eyebrow?: string; accent?: string; isNew?: boolean };
export const visible = (items: Item[]): Item[] => items.filter(item => item.visible !== false);
export function productPrice(price: string) {
  if (!menu.lunchPricing.enabled) return price;
  return "$" + Math.max(0, Number(price.replace("$", "")) - Number(menu.lunchPricing.reduction.replace("$", ""))).toFixed(2);
}
export type CalendarEvent = { id: string; title: string; location: string; start: string; end: string; allDay: boolean; detailsUrl?: string | null; detailsLabel?: string | null };
const tz = "America/Chicago";
export const dateKey = (d: Date) => new Intl.DateTimeFormat("en-CA", {timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit"}).format(d);
export const calendarDate = (s: string) => new Date(s.length === 10 ? s + "T12:00:00Z" : s);
export function upcomingEvents(now = new Date(), thisWeek = false): CalendarEvent[] {
  const today = dateKey(now);
  // Monday through Sunday, in the trailer's Central time zone.
  const lastDay = new Date(today + "T12:00:00Z");
  lastDay.setUTCDate(lastDay.getUTCDate() + (7 - lastDay.getUTCDay()) % 7);
  const sunday = lastDay.toISOString().slice(0, 10);
  return (calendar.events as CalendarEvent[]).filter(e => {
    if (!e.title || !Number.isFinite(Date.parse(e.start)) || !Number.isFinite(Date.parse(e.end))) return false;
    const active = e.allDay && e.end.length === 10 ? e.end > today : Date.parse(e.end) >= now.getTime();
    const key = e.allDay && e.start.length === 10 ? e.start : dateKey(calendarDate(e.start));
    return active && (!thisWeek || key <= sunday);
  }).sort((a,b) => Date.parse(a.start) - Date.parse(b.start));
}
export function eventView(event: CalendarEvent) {
  const start = calendarDate(event.start), end = calendarDate(event.end);
  const fmt = (options: Intl.DateTimeFormatOptions, date = start) => new Intl.DateTimeFormat("en-US", {timeZone: tz, ...options}).format(date);
  return { month: fmt({month:"short"}), day: fmt({day:"2-digit"}), date: fmt({weekday:"long", month:"long", day:"numeric", year:"numeric"}), time: event.allDay ? "All day" : fmt({hour:"numeric", minute:"2-digit"}) + "–" + fmt({hour:"numeric", minute:"2-digit"}, end) + " CT" };
}
