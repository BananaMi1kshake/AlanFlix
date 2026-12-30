import {useEffect,useRef,useState} from 'react';
import {viewingKey} from './features.js';
import {aniSrcIdentity,aniSrcEvent,createAniSrcSession} from './aniSrcPlayback.js';
import {animePlayerIdentity,animePlayerEvent} from './animePlayback.js';
import {PLAYER_ORIGIN,playerEvent,readAuto,writeAuto,resumePosition,createResumeSession} from './playerEvents.js';
export function usePlayerResume({frame,url,item,library,attempt,onEnded}){
 const key=item?viewingKey(item):'',scope=library.user?.uid||(library.status==='guest'||library.status==='offline'?'guest':null);
 const anime=!!animePlayerIdentity(url);
 const aniSrc=!!aniSrcIdentity(url);
 const supported=!!url&&(new URL(url).origin===PLAYER_ORIGIN||anime||aniSrc);
 const [position,setPosition]=useState(0),[connected,setConnected]=useState(false),[resumeStatus,setResumeStatus]=useState('waiting');
 const latest=useRef({});latest.current={library,onEnded};
 useEffect(()=>{
  setPosition(0);setConnected(false);setResumeStatus('waiting');
  if(!supported||!key||!scope)return;
  if(aniSrc){
   const target=resumePosition(readAuto(localStorage,scope,key),latest.current.library.features?.viewing?.[key]);
   const session=createAniSrcSession({target,persist:(seconds,completed)=>writeAuto(localStorage,scope,key,seconds,completed),onPosition:setPosition,onResume:setResumeStatus,onEnded:()=>latest.current.onEnded?.()});
   const onMessage=e=>{const msg=aniSrcEvent(e,frame.current,url);if(!msg)return;setConnected(true);session.handle(msg);};
   const onVisibility=()=>{if(document.visibilityState==='hidden')session.save();};
   window.addEventListener('message',onMessage);window.addEventListener('pagehide',session.save);
   document.addEventListener('visibilitychange',onVisibility);
   return()=>{window.removeEventListener('message',onMessage);window.removeEventListener('pagehide',session.save);document.removeEventListener('visibilitychange',onVisibility);session.save();};
  }
  if(anime){
   const target=resumePosition(readAuto(localStorage,scope,key),latest.current.library.features?.viewing?.[key]);
   let confirmed=target===0,lastTime=0,lastWrite=-Infinity,observed=false;
   const save=()=>{if(observed&&confirmed){writeAuto(localStorage,scope,key,lastTime);lastWrite=Date.now();}};
   const onMessage=e=>{
    const msg=animePlayerEvent(e,frame.current,url);if(!msg)return;
    setConnected(true);if(msg.type!=='time')return;
    setPosition(msg.time);
    // An initializing frame must not replace a previously saved timestamp.
    if(!confirmed){
     if(msg.time>=target-3){confirmed=true;setResumeStatus('resumed');}
     else if(msg.duration>0&&target>=msg.duration){confirmed=true;setResumeStatus('tracking');}
     else {setResumeStatus('unconfirmed');return;}
    }else setResumeStatus('tracking');
    lastTime=msg.time;observed=true;if(Date.now()-lastWrite>=10000)save();
   };
   const onVisibility=()=>{if(document.visibilityState==='hidden')save();};
   window.addEventListener('message',onMessage);window.addEventListener('pagehide',save);
   document.addEventListener('visibilitychange',onVisibility);
   return()=>{window.removeEventListener('message',onMessage);window.removeEventListener('pagehide',save);document.removeEventListener('visibilitychange',onVisibility);save();};
  }
  const session=createResumeSession({
   getTarget:()=>resumePosition(readAuto(localStorage,scope,key),latest.current.library.features?.viewing?.[key]),
   sendSeek:value=>frame.current?.contentWindow?.postMessage({source:'bingeapi_player_command',command:'seek',value},PLAYER_ORIGIN),
   persist:(seconds,completed)=>writeAuto(localStorage,scope,key,seconds,completed),
   onPosition:setPosition,onResume:setResumeStatus,onEnded:()=>latest.current.onEnded?.()
  });
  const onMessage=e=>{
   const msg=playerEvent(e,frame.current,PLAYER_ORIGIN);if(!msg||msg.event==='error')return;
   setConnected(true);session.handle(msg);
  };
  const onVisibility=()=>{if(document.visibilityState==='hidden')session.save();};
  window.addEventListener('message',onMessage);window.addEventListener('pagehide',session.save);
  document.addEventListener('visibilitychange',onVisibility);
  return()=>{window.removeEventListener('message',onMessage);window.removeEventListener('pagehide',session.save);document.removeEventListener('visibilitychange',onVisibility);session.save();};
 },[url,key,scope,attempt,supported,anime,aniSrc]);
 return {supported,connected,position,resumeStatus};
}
