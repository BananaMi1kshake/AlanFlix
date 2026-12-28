import {useEffect,useRef,useState} from 'react';
import {viewingKey} from './features.js';
import {PLAYER_ORIGIN,playerEvent,readAuto,writeAuto,resumePosition} from './playerEvents.js';
export function usePlayerResume({frame,url,item,library,attempt,onEnded}){
 const key=item?viewingKey(item):'',scope=library.user?.uid||(library.status==='guest'||library.status==='offline'?'guest':null);
 const supported=!!url&&new URL(url).origin===PLAYER_ORIGIN;
 const [position,setPosition]=useState(0),[connected,setConnected]=useState(false);
 const latest=useRef({});latest.current={library,onEnded};
 useEffect(()=>{
  setPosition(0);setConnected(false);
  if(!supported||!key||!scope)return;
  let resumed=false,seconds=0,hadTime=false,duration=0,lastWrite=0,ended=false,pendingSeek=null;
  const save=()=>{if(hadTime&&!ended&&!pendingSeek)writeAuto(localStorage,scope,key,seconds);};
  const onMessage=e=>{
   const msg=playerEvent(e,frame.current,PLAYER_ORIGIN);if(!msg)return;
   if(msg.event==='error')return;
   setConnected(true);
   if(msg.event==='duration')duration=msg.info;
   // Seek only once after an actual playback event, using the most recent saved checkpoint.
   if(!resumed&&['time','play','duration'].includes(msg.event)){
    const target=resumePosition(readAuto(localStorage,scope,key),latest.current.library.features?.viewing?.[key]);
    if(msg.event==='time'||msg.event==='play'||(duration>0&&target>0)){
     resumed=true;
     if(target>0&&(!duration||target<duration-3)&&(msg.event!=='time'||Math.abs(msg.info-target)>3)){
      frame.current?.contentWindow?.postMessage({source:'bingeapi_player_command',command:'seek',value:target},PLAYER_ORIGIN);
      pendingSeek={target,until:Date.now()+8000};seconds=target;setPosition(target);return;
     }
    }
   }
   if(msg.event==='time'||msg.event==='seek'){
    if(duration&&msg.info>duration+2)return;
    if(pendingSeek){if(Math.abs(msg.info-pendingSeek.target)>3&&Date.now()<pendingSeek.until)return;pendingSeek=null;}
    seconds=Math.floor(msg.info);hadTime=true;setPosition(seconds);
    if(msg.event==='seek'||Date.now()-lastWrite>=10000){save();lastWrite=Date.now();}
   }else if(msg.event==='pause')save();
   else if(msg.event==='ended'&&!ended){ended=true;writeAuto(localStorage,scope,key,0,true);setPosition(0);latest.current.onEnded?.();}
  };
  window.addEventListener('message',onMessage);window.addEventListener('pagehide',save);
  return()=>{window.removeEventListener('message',onMessage);window.removeEventListener('pagehide',save);save();};
 },[url,key,scope,attempt,supported]);
 return {supported,connected,position};
}
