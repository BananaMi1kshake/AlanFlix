export const PLAYER_ORIGIN='https://bingeapi.st';
export const autoKey=(scope,key)=>'alanflix:auto:'+scope+':'+key;
export function playerEvent(event,frame,origin){
 if(!frame||origin!==PLAYER_ORIGIN||event.origin!==origin||event.source!==frame.contentWindow)return null;
 const data=event.data;if(!data||data.source!=='bingeapi_player'||!['time','duration','seek','play','pause','ended','error'].includes(data.event))return null;
 if(['time','duration','seek'].includes(data.event)&&(!Number.isFinite(data.info)||data.info<0||data.info>=360000))return null;
 return {event:data.event,info:data.info};
}
export function readAuto(storage,scope,key){try{const a=JSON.parse(storage.getItem(autoKey(scope,key)));return a&&Number.isFinite(a.seconds)&&a.seconds>=0?a:null;}catch{return null;}}
export function writeAuto(storage,scope,key,seconds,completed=false){try{storage.setItem(autoKey(scope,key),JSON.stringify({seconds:Math.floor(seconds),completed,updatedAt:new Date().toISOString()}));}catch{}}
export function resumePosition(local,cloud){
 const row=local&&(!cloud||String(local.updatedAt)>=String(cloud.updatedAt||''))?local:cloud;
 return row&&!row.completed&&Number.isFinite(row.seconds)&&row.seconds>=5&&row.seconds<360000?Math.floor(row.seconds):0;
}
export function nextEpisode(episodes,current,today=new Date().toISOString().slice(0,10)){
 return (episodes||[]).filter(ep=>Number.isSafeInteger(ep.episode_number)&&ep.episode_number>0&&ep.season_number===current.season_number&&ep.episode_number>current.episode_number&&typeof ep.air_date==='string'&&ep.air_date<=today).sort((a,b)=>a.episode_number-b.episode_number)[0]||null;
}
export function firstReleasedEpisode(episodes,season,today=new Date().toISOString().slice(0,10)){
 return (episodes||[]).filter(ep=>ep.season_number===season&&Number.isSafeInteger(ep.episode_number)&&ep.episode_number>0&&typeof ep.air_date==='string'&&ep.air_date<=today).sort((a,b)=>a.episode_number-b.episode_number)[0]||null;
}
