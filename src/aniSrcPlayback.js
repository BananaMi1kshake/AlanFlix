// Documentation: https://anisrc.ru/docs
// TMDB stays the app's catalog namespace. The separately licensed metadata
// cross-reference converts only the playback identity.
export const ANISRC_ORIGIN='https://anisrc.ru';
const positive=n=>Number.isSafeInteger(n)&&n>0;
const number=v=>typeof v==='string'&&/^\d+$/.test(v)?Number(v):v;
const identityOf=row=>positive(row?.[0])?{id:row[0],namespace:'anilist'}:positive(row?.[1])?{id:row[1],namespace:'mal'}:null;
const uniqueIdentity=rows=>{
 const identities=rows.map(identityOf);
 if(!identities.length||identities.some(x=>!x))return null;
 return identities.every(x=>x.id===identities[0].id&&x.namespace===identities[0].namespace)?identities[0]:null;
};
const knownTotals=new Map([[46260,{total:220,year:'2002'}],[31910,{total:500,year:'2007'}]]);
export function mapAniSrc(item,type,episode,seasons,map){
 const id=number(item?.id);
 if(!positive(id)||!map)return null;
 const rows=map[type==='movie'?'movie':'tv']?.[id];
 if(!Array.isArray(rows)||!rows.length)return null;
 if(type==='movie'){
  const identity=uniqueIdentity(rows);
  return identity?{...identity,episode:1}:null;
 }
 if(!positive(episode?.season_number)||!positive(episode?.episode_number)||!Array.isArray(seasons))return null;
 const current=seasons.find(x=>x.season_number===episode.season_number);
 if(!current||!positive(current.episode_count)||episode.episode_number>current.episode_count)return null;
 const explicit=rows.filter(x=>x[3]===episode.season_number);
 if(explicit.length){
  // Offsets map local anime episode 1 to TMDB episode offset+1.
  // Do not guess negative offsets or conflicting candidates at a boundary.
  if(explicit.some(x=>!Number.isSafeInteger(x[4])||x[4]<0))return null;
  const candidates=explicit.filter(x=>x[4]<episode.episode_number);
  if(!candidates.length)return null;
  const offset=Math.max(...candidates.map(x=>x[4]));
  const identity=uniqueIdentity(candidates.filter(x=>x[4]===offset));
  return identity?{...identity,episode:episode.episode_number-offset}:null;
 }
 // A seasonless link may describe a long-running anime across TMDB seasons.
 // Only use a single TV identity, with contiguous catalog season counts.
 if(rows.some(x=>x[3]!==null||x[4]!==0||x[2]!=='TV'))return null;
 const identity=uniqueIdentity(rows);
 const ordered=seasons.filter(x=>x.season_number>0).slice().sort((a,b)=>a.season_number-b.season_number);
 if(!identity||!ordered.length||ordered.some((x,i)=>x.season_number!==i+1||!positive(x.episode_count)))return null;
 const known=knownTotals.get(id);
 if(known&&((item.Year&&item.Year!==known.year)||ordered.reduce((n,x)=>n+x.episode_count,0)!==known.total))return null;
 const absolute=ordered.filter(x=>x.season_number<episode.season_number).reduce((n,x)=>n+x.episode_count,0)+episode.episode_number;
 return {...identity,episode:absolute};
}
export function aniSrcPlayback(item,type,episode,audio,seasons,map){
 const target=mapAniSrc(item,type,episode,seasons,map);
 if(!target)return {url:'',reason:map?'No unambiguous anime ID mapping is available for this title or episode.':'Loading anime catalog mappings…',provider:null};
 const lang=audio==='dub'?'dub':'sub';
 const id=target.namespace==='mal'?'mal'+target.id:target.id;
 const url=new URL('/embed/anime/'+id+'/'+target.episode+(lang==='dub'?'-dub':''),ANISRC_ORIGIN);
 url.search=new URLSearchParams({autoplay:'0',autonext:'0',theme:'crimson'});
 return {url:url.href,reason:null,provider:'anisrc'};
}
export function aniSrcIdentity(url){
 try{
  const u=new URL(url);
  if(u.origin!==ANISRC_ORIGIN)return null;
  const m=u.pathname.match(/^\/embed\/anime\/(mal)?(\d+)\/(\d+)(?:-(sub|dub))?$/);
  if(!m||!positive(Number(m[2]))||!positive(Number(m[3])))return null;
  return {namespace:m[1]?'mal':'anilist',id:Number(m[2]),episode:Number(m[3]),audio:m[4]||'sub'};
 }catch{return null;}
}
export function aniSrcResumeUrl(url,seconds){
 if(!aniSrcIdentity(url)||!positive(seconds)||seconds<5||seconds>=360000)return url;
 const u=new URL(url);u.searchParams.set('startAt',String(seconds));return u.href;
}
export function aniSrcEvent(event,frame,url){
 const identity=aniSrcIdentity(url),message=event.data;
 if(!identity||!frame||event.origin!==ANISRC_ORIGIN||event.source!==frame.contentWindow||message?.type!=='PLAYER_EVENT')return null;
 const data=message.data,info=data?.player_info;
 if(!info||number(info[identity.namespace])!==identity.id||number(info.episode)!==identity.episode||info.audio!==identity.audio)return null;
 const status=data.player_status,time=data.player_progress,duration=data.player_duration;
 if(!['playing','paused','completed','seeked'].includes(status)||!Number.isFinite(time)||time<0||time>=360000||!Number.isFinite(duration)||duration<0||duration>=360000||(duration>0&&time>duration+2))return null;
 return {status,time:Math.floor(time),duration};
}
export function createAniSrcSession({target,persist,onPosition=()=>{},onResume=()=>{},onEnded=()=>{},now=Date.now}){
 let confirmed=target===0,lastTime=0,lastWrite=-Infinity,observed=false,ended=false;
 const save=()=>{if(observed&&confirmed&&!ended){persist(lastTime,false);lastWrite=now();}};
 const handle=msg=>{
  if(ended)return;
  onPosition(msg.time);
  if(!confirmed){
   if(msg.time>=target-3){confirmed=true;onResume('resumed');}
   else if(msg.duration>0&&target>=msg.duration){confirmed=true;onResume('tracking');}
   else if(msg.status==='seeked'){confirmed=true;onResume('tracking');}
   else{onResume('unconfirmed');return;}
  }else onResume('tracking');
  if(msg.status==='completed'){ended=true;persist(0,true);onPosition(0);onEnded();return;}
  lastTime=msg.time;observed=true;
  if(msg.status==='paused'||msg.status==='seeked'||now()-lastWrite>=10000)save();
 };
 return {handle,save};
}
