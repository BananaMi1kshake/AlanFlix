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

// The iframe may announce duration/play before its seek command is usable.
// A time event is the readiness signal; only an observed time confirms a seek.
export function createResumeSession({getTarget,sendSeek,persist,onPosition=()=>{},onEnded=()=>{},onResume=()=>{},now=Date.now}){
 let target=null,duration=0,position=0,observed=false,ended=false,lastWrite=-Infinity;
 let attempts=0,lastSeek=-Infinity,readySamples=0,settled=false,blocked=false;
 const save=()=>{if(observed&&!ended&&settled&&!blocked){persist(position,false);lastWrite=now();}};
 const confirm=(value)=>{settled=true;blocked=false;onResume('resumed');position=Math.floor(value);};
 const handle=({event,info})=>{
  if(event==='duration'){duration=info;return;}
  if(event==='pause'){save();return;}
  if(event==='ended'){if(!ended){ended=true;persist(0,true);onPosition(0);onEnded();}return;}
  if(ended||!['time','seek'].includes(event)||!Number.isFinite(info)||info<0||(duration&&info>duration+2))return;
  if(!settled){
   if(event!=='time')return;
   if(target===null)target=getTarget();
   if(target<=0||(duration&&target>=duration-3)){settled=true;blocked=false;onResume('tracking');}
   else if(info>=target-3){confirm(info);}
   else {
    // Let the provider restore its own position first; retry dropped commands.
    readySamples++;
    if(!attempts&&readySamples<2){onResume('waiting');return;}
    if(attempts<3&&now()-lastSeek>=3000){attempts++;lastSeek=now();sendSeek(target);onResume('resuming');}
    else if(attempts>=3&&now()-lastSeek>=3000){settled=true;blocked=true;onResume('unconfirmed');}
    return;
   }
  }
  if(blocked){
   // Do not replace a good checkpoint with an initial zero after a failed seek.
   // A deliberate seek or playback reaching the saved timestamp can recover.
   if(event==='seek'||info>=target-3){blocked=false;onResume('tracking');}
   else {onPosition(Math.floor(info));return;}
  }
  position=Math.floor(info);observed=true;onPosition(position);
  if(event==='seek'||now()-lastWrite>=10000)save();
 };
 return {handle,save};
}
