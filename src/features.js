import { catalogKey } from './catalog.js';
export const viewingKey = item => catalogKey(item)+':'+(item.epId==null?'':String(item.epId));
export const clockTime = seconds => {const n=Math.max(0,Math.floor(Number(seconds)||0));return [Math.floor(n/3600),Math.floor(n/60)%60,n%60].map(v=>String(v).padStart(2,'0')).join(':');};
export function parseClock(value){if(!/^\d{1,3}:\d{2}:\d{2}$/.test(value))return null;const [h,m,s]=value.split(':').map(Number);return m<60&&s<60&&h<100?h*3600+m*60+s:null;}
export function extras(value={}) {return { viewing: value?.viewing && typeof value.viewing==='object' && !Array.isArray(value.viewing)?value.viewing:{}, lists:Array.isArray(value?.lists)?value.lists:[],following:Array.isArray(value?.following)?value.following.filter(v=>typeof v==='string').slice(0,30):[] };}
export function compactTitle(item){const m={id:item.id,Type:item.Type,Title:String(item.Title||'Untitled').slice(0,300),Poster:item.Poster||'N/A',isAnime:!!item.isAnime};for(const k of ['epId','seasonNumber','episodeNumber','Year','releaseDate','imdbRating'])if(item[k]!=null)m[k]=item[k];return m;}
export function updateExtras(old,action,payload,now=new Date().toISOString()){
 const e=extras(old); let following=[...e.following],viewing={...e.viewing},lists=e.lists.map(l=>({...l,items:[...l.items]}));
 if(['checkpoint','complete','clearCheckpoint'].includes(action)){
  const item=payload.item,k=viewingKey(item), prior=viewing[k]||{item:compactTitle(item),seconds:0};
  if(action==='checkpoint'){if(!Number.isInteger(payload.seconds)||payload.seconds<0||payload.seconds>=360000)throw Error('Invalid time');viewing[k]={...prior,item:compactTitle(item),seconds:payload.seconds,updatedAt:now};}
  if(action==='complete'){viewing[k]={...prior,item:compactTitle(item),completed:!!payload.completed,completedAt:payload.completed?(prior.completedAt||now):null,updatedAt:now};}
  if(action==='clearCheckpoint'){if(viewing[k]){viewing[k]={...prior,seconds:0,updatedAt:now};}}
 }
 if(action==='createList'){const name=String(payload.name||'').trim().slice(0,60);if(!name||lists.length>=25||lists.some(l=>l.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique list name (maximum 25 lists).');lists.push({id:payload.id,name,items:[]});}
 if(action==='deleteList')lists=lists.filter(l=>l.id!==payload.id);
 if(action==='renameList'){const name=String(payload.name||'').trim().slice(0,60);if(!name||lists.some(l=>l.id!==payload.id&&l.name.toLowerCase()===name.toLowerCase()))throw Error('Choose a unique list name.');lists=lists.map(l=>l.id===payload.id?{...l,name}:l);}
 if(action==='toggleListItem')lists=lists.map(l=>{if(l.id!==payload.id)return l;const item=compactTitle(payload.item),k=catalogKey(item);if(l.items.some(i=>catalogKey(i)===k))return {...l,items:l.items.filter(i=>catalogKey(i)!==k)};if(l.items.length>=100)throw Error('This list is full.');return {...l,items:[...l.items,item]};});
 if(action==='toggleFollow'){const uid=String(payload.uid||'');if(!uid||uid.length>128)throw Error('Invalid profile');if(following.includes(uid))following=following.filter(v=>v!==uid);else if(following.length<30)following.push(uid);else throw Error('Choose up to 30 followed profiles.');}
 return {viewing,lists,following};
}
export function viewingStats(value,year=null){const completed=Object.values(extras(value).viewing).filter(v=>v.completed&&(!year||String(v.completedAt).startsWith(String(year)+'-')));const unique=new Set(completed.map(v=>catalogKey(v.item)));return {titles:unique.size,films:completed.filter(v=>v.item.Type==='movie').length,episodes:completed.filter(v=>v.item.epId!=null).length,completed:completed.sort((a,b)=>String(b.completedAt).localeCompare(String(a.completedAt)))};}
export function filterTitles(items,{year='',rating='',genre=''}={}){return items.filter(i=>(!year||String(i.Year)===year)&&(!rating||(Number(i.imdbRating)>=Number(rating)))&&(!genre||i.genreIds?.includes(Number(genre))));}
export function communityPicks(rows,uid){const groups=new Map();for(const row of rows){if(row.userId===uid||row.type!=='rating'||Number(row.content)<4||!row.movieType||!/^\d+$/.test(String(row.movieId)))continue;const k=row.movieType+':'+row.movieId;const g=groups.get(k)||{movieId:row.movieId,movieType:row.movieType,users:new Set(),score:0};if(!g.users.has(row.userId)){g.users.add(row.userId);g.score+=row.content;}groups.set(k,g);}return [...groups.values()].sort((a,b)=>b.users.size-a.users.size||b.score/b.users.size-a.score/a.users.size).slice(0,8);}
export function readExtras(storage){try{return extras(JSON.parse(storage.getItem('alanflix_features')));}catch{return extras();}}
