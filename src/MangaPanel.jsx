import React,{useEffect,useState} from 'react';
import {fetchMangaPage,mangaReaderURL} from './manga.js';

const statusLabels={
 FINISHED:'Completed',RELEASING:'Ongoing',NOT_YET_RELEASED:'Upcoming',CANCELLED:'Cancelled',HIATUS:'On hiatus'
};
function BookIcon({className='w-6 h-6'}){
 return <svg className={className} aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 7C9 4 6 4 3 5v15c3-1 6-1 9 2 3-3 6-3 9-2V5c-3-1-6-1-9 2z"/><path d="M12 7v15"/></svg>;
}
function MangaCard({item,onOpen}){
 const [broken,setBroken]=useState(false);
 const info=[item.year,item.format==='ONE_SHOT'?'One-shot':statusLabels[item.status],item.chapters?item.chapters+' chapters':null].filter(Boolean);
 return <article className="min-w-0">
  <button type="button" className="group block w-full text-left rounded-xl focus-visible:ring-2 focus-visible:ring-red-500" onClick={()=>onOpen(item)} aria-label={'Read '+item.title}>
   <div className="relative aspect-[2/3] bg-zinc-900 border border-zinc-800 overflow-hidden rounded-xl mb-2">
    {item.cover&&!broken?<img src={item.cover} alt="" loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105" onError={()=>setBroken(true)}/>:<div className="absolute inset-0 flex items-center justify-center text-zinc-500"><BookIcon className="w-12 h-12"/></div>}
    <span className="absolute bottom-2 right-2 bg-black/80 rounded-lg flex items-center gap-1.5 px-3 py-2 text-xs font-semibold shadow"><BookIcon className="w-4 h-4"/>Read</span>
   </div>
   <h3 className="font-semibold text-sm sm:text-base line-clamp-2">{item.title}</h3>
   <p className="mt-1 text-xs text-zinc-400">{info.join(' · ')}</p>
  </button>
 </article>;
}
export default function MangaPanel({onHome}){
 const [draft,setDraft]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(1),[retry,setRetry]=useState(0);
 const [items,setItems]=useState([]),[hasMore,setHasMore]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [selected,setSelected]=useState(null),[readerAttempt,setReaderAttempt]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError('');setItems([]);setHasMore(false);
  fetchMangaPage({query,page,signal:controller.signal}).then(result=>{
   if(!controller.signal.aborted){setItems(result.items);setHasMore(result.hasMore);}
  }).catch(e=>{
   if(!controller.signal.aborted)setError(e?.message||'Could not load the manga catalog.');
  }).finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return()=>controller.abort();
 },[query,page,retry]);
 const movePage=next=>{setPage(next);window.scrollTo({top:0,behavior:'instant'});};
 const open=item=>{if(!mangaReaderURL(item.id))return;setSelected(item);setReaderAttempt(0);window.scrollTo({top:0,behavior:'instant'});};
 const close=()=>{setSelected(null);window.scrollTo({top:0,behavior:'instant'});};
 const search=e=>{e.preventDefault();const value=draft.trim().slice(0,100);setPage(1);setQuery(value);if(value===query&&page===1)setRetry(n=>n+1);};
 return <section aria-label="Manga" className="af-section">
  <div className="flex flex-wrap justify-between items-center gap-3 mb-6">
   <div><p className="af-eyebrow">Reading</p><h1 className="af-page-title">Manga</h1></div>
   <button type="button" className="af-secondary" onClick={selected?close:onHome}>{selected?'← Back to manga':'← Home'}</button>
  </div>
  {selected?<div className="max-w-[920px] mx-auto">
   <div className="flex items-center gap-3 mb-4">
    {selected.cover&&<img src={selected.cover} alt="" className="w-14 h-20 object-cover rounded-lg" onError={event=>{event.currentTarget.hidden=true;}}/>}
    <div className="min-w-0 flex-1"><h2 className="font-bold text-xl sm:text-2xl break-words">{selected.title}</h2><p className="text-sm text-zinc-400">{[selected.year,statusLabels[selected.status],selected.chapters?selected.chapters+' chapters':null].filter(Boolean).join(' · ')}</p></div>
   </div>
   <div className="rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950" style={{height:'min(1100px,84dvh)',minHeight:350}}>
    <iframe key={selected.id+':'+readerAttempt} src={mangaReaderURL(selected.id)} title={'Manga reader: '+selected.title} className="w-full h-full border-0" referrerPolicy="origin" allow="fullscreen" allowFullScreen />
   </div>
   <div className="flex items-center flex-wrap justify-between gap-3 mt-4">
    <p className="text-sm text-zinc-400">Chapter availability is controlled by the reader provider, not AniList. If no chapters are available, retry later. Reloading opens the first chapter.</p>
    <button type="button" className="af-secondary" onClick={()=>setReaderAttempt(n=>n+1)}>Reload reader</button>
   </div>
  </div>:<>
   <form onSubmit={search} className="flex flex-wrap items-center gap-2 mb-6" role="search">
    <label htmlFor="manga-search" className="sr-only">Search manga</label>
    <input id="manga-search" className="flex-1 min-w-0 min-h-[44px] rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-white" value={draft} onChange={e=>setDraft(e.target.value)} maxLength={100} placeholder="Search manga…"/>
    <button className="af-primary" type="submit">Search</button>
    {query&&<button type="button" className="af-secondary" onClick={()=>{setDraft('');setQuery('');setPage(1);}}>Clear</button>}
   </form>
   <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
    <h2 className="font-semibold text-xl">{query?'Results for “'+query+'”':'Popular manga'}</h2>
    <p className="text-xs text-zinc-500">Metadata by <a className="underline" href="https://anilist.co/" target="_blank" rel="noreferrer">AniList</a></p>
   </div>
   {loading?<p role="status" className="af-surface text-zinc-400">Loading manga catalog…</p>:error?<div className="af-surface" role="alert"><p className="mb-3 text-zinc-300">{error}</p><button type="button" className="af-secondary" onClick={()=>setRetry(n=>n+1)}>Retry</button></div>:items.length===0?<p className="af-surface text-zinc-400">No manga found. Try another title.</p>:<div className="af-grid">{items.map(item=><MangaCard key={item.id} item={item} onOpen={open}/>)}</div>}
   {!loading&&!error&&(page>1||hasMore)&&<nav aria-label="Manga pages" className="flex items-center justify-center gap-4 py-8"><button type="button" className="af-secondary disabled:opacity-40" disabled={page<=1} onClick={()=>movePage(page-1)}>Previous</button><span className="text-sm text-zinc-400">Page {page}</span><button type="button" className="af-secondary disabled:opacity-40" disabled={!hasMore} onClick={()=>movePage(page+1)}>Next</button></nav>}
  </>}
 </section>;
}
