import React, { useEffect, useState, useRef } from 'react';
import { connectFirebase } from './firebaseClient.js';
import { interactionGroups, isRating, isComment, socialError, shareSnapshot, timestampMillis, privateSnapshot, sharingOptions } from './social.js';
import { Art } from './Discovery.jsx';
import { communityPicks } from './features.js';
import { Shelf } from './Discovery.jsx';
import { catalogKey, mapTMDBItem, metadataType, matchesMetadata } from './catalog.js';

function useRows(method, key, enabled) {
  const empty = method === 'observeShared' ? null : [];
  const scope = method + ':' + (key || '') + ':' + enabled;
  const [state,set] = useState({scope,rows:empty,loading:true,error:''});
  const [attempt,retry] = useState(0);
  useEffect(()=>{
    let active=true, stop, timer;
    set({scope,rows:empty,loading:enabled,error:''});
    if (!enabled) return;
    const fail=e=>{if(active){clearTimeout(timer);set({scope,rows:empty,loading:false,error:socialError(e)});}};
    timer=setTimeout(()=>fail({code:'timeout'}),20000);
    connectFirebase().then(api=>{
      if(!active)return;
      const next=rows=>{if(active){clearTimeout(timer);set({scope,rows,loading:false,error:''});}};
      stop=key==null ? api[method](next,fail) : api[method](key,next,fail);
    }).catch(fail);
    return ()=>{active=false;clearTimeout(timer);stop?.();};
  },[method,key,enabled,attempt]);
  return {...(state.scope===scope?state:{rows:empty,loading:enabled,error:''}),retry:()=>retry(n=>n+1)};
}
function Status({state,empty}) {
  if(state.loading)return <p className="text-sm text-zinc-400">Loading community…</p>;
  if(state.error)return <p role="alert" className="text-sm text-yellow-200">{state.error} <button className="underline" onClick={state.retry}>Retry</button></p>;
  if(empty)return <p className="text-sm text-zinc-400">{empty}</p>;
  return null;
}
function Avatar({entry}) {
  const photo=entry.userPhoto;
  return <div className="w-9 h-9 rounded-full shrink-0 overflow-hidden bg-zinc-700 grid place-items-center text-sm font-bold">{typeof photo==='string' && /^https:\/\//.test(photo) ? <img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" className="w-full h-full object-cover"/> : String(entry.username || '?').slice(0,1).toUpperCase()}</div>;
}
function Name({entry,onProfile}) {
  return <button onClick={()=>onProfile(entry)} disabled={!entry.userId} className="font-semibold text-white hover:text-red-400 text-left break-words"><span>{entry.username || 'AlanFlix member'}</span></button>;
}
function DateStamp({value}) { const ms=timestampMillis(value);return ms ? <span className="text-xs text-zinc-500">{new Date(ms).toLocaleDateString()}</span> : null; }
function Interaction({row,onProfile,showTitle=false,onTitle}) {
 return <article className="flex gap-3 rounded-xl border border-zinc-800 p-3 bg-zinc-950/40">
   <Avatar entry={row}/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><Name entry={row} onProfile={onProfile}/><DateStamp value={row.timestamp}/></div>
   {showTitle && <button disabled={!row.movieType} onClick={()=>onTitle(row)} className="text-sm text-red-300 underline disabled:no-underline disabled:text-zinc-400">{row.movieType ? (row.movieTitle || 'Open title #' + row.movieId) : (row.movieTitle || 'Legacy title #' + row.movieId) + ' (legacy type unverified)'}</button>}
   {isRating(row)?<p className="text-yellow-400 font-bold">★ {row.content}/5</p>:<p className="text-zinc-300 whitespace-pre-wrap break-words">{row.content}</p>}</div>
 </article>;
}
export function SocialFeed({user,onProfile,onTitle}) {
 const state=useRows('observeFeed',null,!!user);
 const [expanded,setExpanded]=useState(false);
 return <section className="af-community af-surface">
 <div className="flex items-center justify-between gap-3 mb-4"><h2 className="text-xl font-bold">Community activity</h2>{state.rows.length>3&&<button className="text-sm text-red-300" onClick={()=>setExpanded(v=>!v)}>{expanded?'Show less':'See all'}</button>}</div>
 {!user ? <p className="text-sm text-zinc-400">Sign in to see recent ratings and comments.</p> : <>
 <Status state={state} empty={!state.rows.length?'No recent activity.':''}/>
 <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">{state.rows.slice(0,expanded?25:3).map(row=><article key={row.id} className="af-activity-card"><Avatar entry={row}/><div className="min-w-0"><Name entry={row} onProfile={onProfile}/><p className="text-sm text-zinc-400 break-words">{row.action} <button disabled={!row.movieType} className="text-red-300 font-bold text-left disabled:text-zinc-400" onClick={()=>onTitle(row)}>{row.movieTitle || 'a title'}</button></p><DateStamp value={row.timestamp}/></div></article>)}</div>
 </>}
 </section>;
}
export function TitleSocial({item,user,onProfile}) {
 const state=useRows('observeTitle',String(item.id),!!user);
 const {confirmed,legacy}=interactionGroups(state.rows,item);
 const ratings=confirmed.filter(isRating), comments=confirmed.filter(isComment);
 const own=ratings.find(r=>r.userId===user?.uid);
 const [comment,setComment]=useState(''), [busy,setBusy]=useState(false),[error,setError]=useState('');
 const live=useRef(true);
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 async function post(type,content) {
   if(!user || busy)return;
   setBusy(true);setError('');
   try { const api=await connectFirebase();await api.postInteraction(user,item,type,content);if(live.current&&type==='comment')setComment(''); }
   catch(e){if(live.current)setError(socialError(e));}
   finally{if(live.current)setBusy(false);}
 }
 return <section className="af-surface af-title-community">
 <h2 className="text-xl font-bold mb-3">Community ratings & comments</h2>
 {!user ? <p className="text-sm text-zinc-400">Sign in to read and leave ratings and comments.</p>:<>
 <Status state={state} empty=""/>
 {error&&<p role="alert" className="text-yellow-200 text-sm">{error}</p>}
 <div className="flex flex-wrap items-center gap-4 mb-4"><div className="text-yellow-400 font-bold">{ratings.length ? '★ '+(ratings.reduce((sum,r)=>sum+r.content,0)/ratings.length).toFixed(1)+'/5 · '+ratings.length+' ratings':'No confirmed ratings yet'}</div>
 <label className="text-sm text-zinc-300">Your rating <select aria-label="Your rating" className="bg-zinc-800 rounded-lg p-2 ml-2" value={own?.content || ''} disabled={busy||state.loading||!!state.error} onChange={e=>post('rating',Number(e.target.value))}><option value="" disabled>Choose</option>{Array.from({length:10},(_,i)=>(i+1)/2).map(v=><option key={v} value={v}>{v} / 5</option>)}</select></label></div>
 <div className="space-y-2 mb-5">{ratings.map(row=><Interaction key={row.id} row={row} onProfile={onProfile}/>)}</div>
 <h3 className="font-bold mb-3">Comments</h3>
 <form onSubmit={e=>{e.preventDefault();if(comment.trim())post('comment',comment.trim());}} className="mb-4">
 <textarea aria-label="Write a comment" maxLength={2000} rows={3} className="w-full bg-zinc-950 rounded-lg border border-zinc-700 p-3" value={comment} onChange={e=>setComment(e.target.value)} placeholder="What did you think?"/>
 <button className="mt-2 px-4 py-2 min-h-[44px] bg-red-600 rounded-lg font-semibold disabled:opacity-50" disabled={busy||state.loading||!!state.error||!comment.trim()}>Post comment</button>
 </form>
 <div className="space-y-2">{comments.map(row=><Interaction key={row.id} row={row} onProfile={onProfile}/>)}</div>
 {legacy.length>0&&<details className="mt-5 border-t border-zinc-800 pt-4"><summary className="cursor-pointer text-zinc-300">Archived ratings and comments ({legacy.length})</summary><p className="text-xs text-zinc-400 my-2">Older entries did not store movie or TV type. They may belong to another title with this numeric ID and are excluded from the confirmed average.</p><div className="space-y-2">{legacy.map(row=><Interaction key={row.id} row={row} onProfile={onProfile}/>)}</div></details>}
 </>}
 </section>;
}
export function ShareSettings({library}) {
 const user=library.user,state=useRows('observeShared',user?.uid,!!user);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[draft,setDraft]=useState(sharingOptions(null));
 const revision=useRef('');
 const stored=state.rows?JSON.stringify(privateSnapshot(user||{uid:''},state.rows.watchHistory,state.rows.watchlist,state.rows)):'';
 useEffect(()=>{setDraft(sharingOptions(state.rows));revision.current='';},[user?.uid,JSON.stringify(sharingOptions(state.rows))]);
 const snapshot=user&&library.status==='ready'&&state.rows?privateSnapshot(user,library.history,library.watchlist,state.rows):null;
 const signature=snapshot?JSON.stringify(snapshot):'';
 useEffect(()=>{
   if(!user||state.loading||state.error||!snapshot||signature===stored||revision.current===signature)return;
   revision.current=signature;
   connectFirebase().then(api=>api.syncShared(user,library.history,library.watchlist)).catch(e=>{revision.current='';setError(socialError(e));});
 },[signature,stored,state.loading,state.error,user?.uid]);
 async function save(remove=false){
   if(!user||busy||library.status!=='ready')return;setBusy(true);setError('');
   try{const api=await connectFirebase();if(remove)await api.unshare(user);else await api.publishShared(user,library.history,library.watchlist,draft);}
   catch(e){setError(socialError(e));}finally{setBusy(false);}
 }
 if(!user)return null;
 return <details className="af-surface af-sharing"><summary className="cursor-pointer font-semibold">Profile & privacy</summary><p className="text-sm text-zinc-400 mt-2">Choose what signed-in members see. Ratings and comments remain visible to members. Private library sections are omitted from the shared profile.</p>
 <Status state={state} empty=""/>{error&&<p role="alert" className="text-sm text-yellow-200">{error}</p>}
 <div className="af-settings-fields"><label><input type="checkbox" checked={draft.shareHistory} onChange={e=>setDraft({...draft,shareHistory:e.target.checked})}/> Share recent viewing</label><label><input type="checkbox" checked={draft.shareWatchlist} onChange={e=>setDraft({...draft,shareWatchlist:e.target.checked})}/> Share watchlist</label>
 <label>Profile bio<textarea maxLength={240} rows={2} value={draft.bio} onChange={e=>setDraft({...draft,bio:e.target.value})}/></label>
 <label>Profile accent<select value={draft.accent} onChange={e=>setDraft({...draft,accent:e.target.value})}>{['red','blue','green','gold','violet'].map(v=><option key={v}>{v}</option>)}</select></label></div>
 <div className="flex gap-2 flex-wrap"><button className="af-primary" disabled={busy||state.loading||!!state.error||library.status!=='ready'} onClick={()=>save()}>{state.rows?'Save profile & privacy':'Publish profile'}</button>{state.rows&&<button className="af-secondary" disabled={busy||state.loading} onClick={()=>save(true)}>Remove shared profile</button>}</div></details>;
}
export function CommunityRecommendations({ user,apiBase,following=[],...props }) {
 const state=useRows(following.length?'observeFollowedRatings':'observeCommunityRatings',following.length?JSON.stringify(following):null,!!user);
 const [titles,setTitles]=useState([]);
 const picks=communityPicks(state.rows,user?.uid);
 const signature=picks.map(p=>p.movieType+':'+p.movieId).join(',');
 useEffect(()=>{let active=true;const abort=new AbortController();setTitles([]);if(!user)return;
 Promise.allSettled(picks.map(async p=>{const response=await fetch(apiBase+'/'+metadataType(p.movieType)+'/'+p.movieId+'?language=en-US',{signal:abort.signal});const raw=await response.json();if(!response.ok||!matchesMetadata({id:p.movieId,Type:p.movieType},raw))throw Error();return mapTMDBItem(raw,p.movieType);})).then(rows=>{if(active)setTitles(rows.filter(r=>r.status==='fulfilled').map(r=>r.value));});return()=>{active=false;abort.abort();};},[signature,user?.uid,apiBase]);
 return <Shelf title={following.length?"Recommended by people you follow":"Community favorites"} detail={following.length?"Rated 4 stars or higher by followed members":"Rated 4 stars or higher by other members"} items={titles} {...props}/>;
}
export function ProfileDialog({entry,user,library,onClose,onProfile,onTitle,onItem}) {
 const shared=useRows('observeShared',entry.userId,!!user);
 const activity=useRows('observeProfileActivity',entry.userId,!!user);
 const feed=useRows('observeProfileFeed',entry.userId,!!user);
 const name=shared.rows?.username || entry.username || 'AlanFlix member';
 useEffect(()=>{const fn=e=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',fn);return()=>window.removeEventListener('keydown',fn);},[onClose]);
 return <div className="fixed inset-0 z-[100] bg-black/80 p-3 sm:p-8 flex justify-center items-start overflow-y-auto" onClick={onClose}>
 <section role="dialog" aria-modal="true" aria-label={name+' profile'} className="af-profile-dialog" onClick={e=>e.stopPropagation()}>
 <div className="flex items-center justify-between gap-3 mb-5"><div className="flex items-center gap-3"><Avatar entry={shared.rows||entry}/><h2 className="text-2xl font-bold" data-accent={sharingOptions(shared.rows).accent}>{name}</h2></div><button autoFocus onClick={onClose} className="px-3 py-2 rounded-lg bg-zinc-800">Close</button></div>
 {shared.rows?.bio&&<p className="mb-4 whitespace-pre-wrap break-words text-zinc-300">{shared.rows.bio}</p>}{entry.userId!==user?.uid&&<button className="af-secondary mb-4" disabled={library.status!=='ready'} onClick={()=>library.mutateExtras('toggleFollow',{uid:entry.userId})}>{library.features?.following?.includes(entry.userId)?'✓ Following · unfollow':'Follow profile'}</button>}<Status state={shared} empty=""/>{!shared.loading&&!shared.error&&!shared.rows&&<p className="text-zinc-400 text-sm mb-5">This member has not shared their library.</p>}
 {shared.rows&&[['Watchlist',shared.rows.watchlist],['Recently viewed',shared.rows.watchHistory]].filter(([label])=>label==='Watchlist'?shared.rows.shareWatchlist!==false:shared.rows.shareHistory!==false).map(([label,rows])=><div key={label} className="mb-6"><h3 className="font-bold text-lg mb-2">{label}</h3><div className="grid grid-cols-2 sm:grid-cols-4 gap-3">{(Array.isArray(rows)?rows:[]).map((item,i)=><button key={catalogKey(item)+':'+i} onClick={()=>{onClose();onItem(item);}} className="text-left rounded-lg bg-zinc-950 overflow-hidden"><Art item={item}/><span className="block p-3 text-sm">{item.Title}</span></button>)}</div>{!rows?.length&&<p className="text-zinc-400 text-sm">No titles yet.</p>}</div>)}
 <h3 className="text-lg font-bold mb-3">Ratings and comments</h3><Status state={activity} empty={!activity.rows.length?'No activity yet.':''}/>
 <div className="space-y-2">{activity.rows.filter(r=>isRating(r)||isComment(r)).map(row=>{const names=[...new Set(feed.rows.filter(f=>f.movieId===row.movieId&&(!row.movieType||f.movieType===row.movieType)).map(f=>f.movieTitle).filter(Boolean))];return <Interaction key={row.id} row={{...row,movieTitle:row.movieTitle||(names.length===1?names[0]:undefined)}} showTitle onTitle={onTitle} onProfile={onProfile}/>;})}</div>
 </section></div>;
}
