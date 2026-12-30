// Provider documentation: https://1337embed.wtf/docs
// AniList and TMDB are distinct namespaces. Only explicitly verified mappings
// use the anime route. Other titles retain their typed TMDB catalogue identity.
export const ANIME_PLAYER_ORIGIN = 'https://1337embed.wtf';
const verifiedAnime = new Map([
 ['series:46260', {id:20, total:220, year:'2002'}], // Naruto
 ['series:31910', {id:1735, total:500, year:'2007'}], // Naruto Shippuden
]);
export function nativeAnimeEpisode(item,episode,seasons){
 const match=verifiedAnime.get('series:'+item.id);
 if(!match || (item.Year && item.Year!==match.year) || !Array.isArray(seasons))return null;
 const rows=seasons.filter(s=>s.season_number>0).sort((a,b)=>a.season_number-b.season_number);
 // Require the full verified episode total and unbroken season numbering.
 // Never guess offsets for split seasons or inconsistent metadata.
 if(!rows.length||rows.some((s,i)=>s.season_number!==i+1||!Number.isSafeInteger(s.episode_count)||s.episode_count<1)||rows.reduce((n,s)=>n+s.episode_count,0)!==match.total)return null;
 const current=rows.find(s=>s.season_number===episode.season_number);
 if(!current||episode.episode_number<1||episode.episode_number>current.episode_count)return null;
 const number=rows.filter(s=>s.season_number<episode.season_number).reduce((n,s)=>n+s.episode_count,0)+episode.episode_number;
 return {id:match.id,episode:number};
}
export function animePlayback(item,type,id,episode,audio,seasons){
 const native=type==='series'?nativeAnimeEpisode(item,episode,seasons):null;
 const path=native?`/embed/anime/${native.id}/${native.episode}`:type==='series'?`/embed/series/${id}/${episode.season_number}/${episode.episode_number}`:`/embed/movie/${id}`;
 const url=new URL(path,ANIME_PLAYER_ORIGIN);
 url.search=new URLSearchParams({audio:audio==='dub'?'dub':'sub',next:'0',accent:'e50914'});
 return {url:url.href,reason:null,provider:'anime'};
}
export function animePlayerIdentity(url){
 try{
  const u=new URL(url);if(u.origin!==ANIME_PLAYER_ORIGIN)return null;
  const [empty,embed,kind,id,a,b,...rest]=u.pathname.split('/');
  if(empty!==''||embed!=='embed'||rest.length||!/^\d+$/.test(id))return null;
  if(kind==='anime'&&/^\d+$/.test(a)&&b===undefined)return {kind,id:Number(id),season:null,episode:Number(a)};
  if(kind==='series'&&/^\d+$/.test(a)&&/^\d+$/.test(b))return {kind,id:Number(id),season:Number(a),episode:Number(b)};
  if(kind==='movie'&&a===undefined)return {kind,id:Number(id),season:null,episode:null};
 }catch{}
 return null;
}
export function animePlayerEvent(event,frame,url){
 const identity=animePlayerIdentity(url),data=event.data;
 if(!identity||!frame||event.origin!==ANIME_PLAYER_ORIGIN||event.source!==frame.contentWindow||!data||data.source!=='anigato-embed'||!['ready','time'].includes(data.type))return null;
 if(Object.keys(identity).some(k=>data[k]!==identity[k]))return null;
 if(data.type==='ready')return {type:'ready'};
 if(!Number.isSafeInteger(data.time)||data.time<0||data.time>43200||!Number.isFinite(data.duration)||data.duration<0||(data.duration>0&&data.time>data.duration+2))return null;
 return {type:'time',time:data.time,duration:data.duration};
}
export function animeResumeUrl(url,seconds){
 if(!animePlayerIdentity(url)||!Number.isSafeInteger(seconds)||seconds<5||seconds>43200)return url;
 const value=new URL(url);value.searchParams.set('t',String(seconds));return value.href;
}
