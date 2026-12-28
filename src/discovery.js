import { catalogKey, mapTMDBItem } from './catalog.js';
export function uniqueTitles(titles) {
  const seen = new Set();
  return (Array.isArray(titles) ? titles : []).filter(item => {
    if (!item?.id || !item.Title) return false;
    const key = catalogKey(item);
    if (seen.has(key)) return false;
    seen.add(key); return true;
  });
}
export function isoDate(date = new Date()) { return date.toISOString().slice(0,10); }
export function releaseWindow(now = new Date(), days=90) {
  const end = new Date(now); end.setUTCDate(end.getUTCDate()+days);
  return { from: isoDate(now), to: isoDate(end) };
}
export function upcomingTitles(raw, now = new Date()) {
  const {from,to}=releaseWindow(now);
  return uniqueTitles((Array.isArray(raw) ? raw : []).filter(r=>typeof r.release_date==='string'&&r.release_date>=from&&r.release_date<=to)
    .map(r=>({...mapTMDBItem(r,'movie'),releaseDate:r.release_date})))
    .sort((a,b)=>a.releaseDate.localeCompare(b.releaseDate));
}
export function collectionTitles(raw) {
  return uniqueTitles((Array.isArray(raw)?raw:[]).map(r=>({...mapTMDBItem(r,'movie'),releaseDate:r.release_date||''})))
    .sort((a,b)=>(a.releaseDate||'9999').localeCompare(b.releaseDate||'9999'));
}
export function recommendationSeed(history) { return uniqueTitles(history)[0] || null; }
export function released(item, today=isoDate()) { return !item.releaseDate || item.releaseDate<=today; }
