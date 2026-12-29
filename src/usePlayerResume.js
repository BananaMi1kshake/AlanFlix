import {useEffect,useRef,useState} from 'react';
import {viewingKey} from './features.js';
import {PLAYER_ORIGIN,playerEvent,readAuto,writeAuto,resumePosition,createResumeSession} from './playerEvents.js';
export function usePlayerResume({frame,url,item,library,attempt,onEnded}){
 const key=item?viewingKey(item):'',scope=library.user?.uid||(library.status==='guest'||library.status==='offline'?'guest':null);
 const supported=!!url&&new URL(url).origin===PLAYER_ORIGIN;
 const [position,setPosition]=useState(0),[connected,setConnected]=useState(false),[resumeStatus,setResumeStatus]=useState('waiting');
 const latest=useRef({});latest.current={library,onEnded};
 useEffect(()=>{
  setPosition(0);setConnected(false);setResumeStatus('waiting');
  if(!supported||!key||!scope)return;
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
 },[url,key,scope,attempt,supported]);
 return {supported,connected,position,resumeStatus};
}
