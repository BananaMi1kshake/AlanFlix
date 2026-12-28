import React, { useEffect, useRef, useState } from 'react';
import { catalogKey, mapTMDBItem, metadataType } from './catalog.js';
import { clockTime,viewingKey } from './features.js';
import { collectionTitles, recommendationSeed, releaseWindow, released, uniqueTitles, upcomingTitles } from './discovery.js';

const mediaLabel = item => item.isAnime ? 'Anime' : item.Type === 'series' ? 'Series' : 'Film';
const artwork = value => typeof value==='string' && value !== 'N/A' && /^https?:\/\//.test(value);
const dateLabel = date => new Date(date+'T12:00:00').toLocaleDateString(undefined,{month:'short',day:'numeric'});
export function Art({item,wide=false,priority=false,className=''}) {
  const source=wide ? item.Backdrop||item.Poster : item.Poster;
  const [failed,setFailed]=useState(false);
  useEffect(()=>setFailed(false),[source]);
  return <div className={'af-art '+className}>
    {artwork(source)&&!failed?<img src={source} alt="" loading={priority?'eager':'lazy'} decoding="async" onError={()=>setFailed(true)}/>:<span className="af-art-fallback">{item.Title?.slice(0,1)||'A'}</span>}
  </div>;
}
export function TitleCard({item,onOpen,onSave,saved,canSave,watched=false,upcoming=false}) {
  return <article className="af-card">
    <div className="af-card-media">
      <button type="button" className="af-card-image" disabled={upcoming} onClick={()=>onOpen(item)} aria-label={upcoming?item.Title:'Open '+item.Title}>
        <Art item={item}/>
        <div className="af-card-overlay"/>
      </button>
      {item.imdbRating && item.imdbRating!=='N/A'&&!upcoming&&<span className="af-card-score"><span>★</span> {item.imdbRating}</span>}
      {onSave&&canSave&&<button className={'af-card-save '+(saved?'is-saved':'')} aria-label={(saved?'Remove ':'Save ')+item.Title+(saved?' from watchlist':' to watchlist')} aria-pressed={!!saved} onClick={()=>onSave(item)}>{saved?'✓':'+'}</button>}
      {watched&&<span className="af-card-seen" title="Previously opened">✓</span>}
    </div>
    <button className="af-card-title" disabled={upcoming} onClick={()=>onOpen(item)} title={item.Title}>{item.Title}</button>
    <div className="af-card-meta"><span>{upcoming&&item.releaseDate?dateLabel(item.releaseDate):item.Year||mediaLabel(item)}</span><span>{mediaLabel(item)}</span></div>
  </article>;
}
function SectionHeading({title,detail,children}) {
 return <div className="af-section-heading"><div><h2>{title}</h2>{detail&&<p>{detail}</p>}</div>{children}</div>;
}
export function Shelf({title,items,onOpen,onSave,isSaved,canSave,isWatched,detail,upcoming=false}) {
 const rail=useRef(null);
 if(!items?.length)return null;
 return <section className="af-section">
 <SectionHeading title={title} detail={detail}><div className="af-rail-controls"><button aria-label={'Scroll '+title+' left'} onClick={()=>rail.current?.scrollBy({left:-rail.current.clientWidth*.85,behavior:'smooth'})}>‹</button><button aria-label={'Scroll '+title+' right'} onClick={()=>rail.current?.scrollBy({left:rail.current.clientWidth*.85,behavior:'smooth'})}>›</button></div></SectionHeading>
 <div className="af-rail" ref={rail}>{uniqueTitles(items).map(item=><TitleCard key={catalogKey(item)} item={item} onOpen={onOpen} onSave={onSave} saved={isSaved?.(item)} canSave={canSave} watched={isWatched?.(item)} upcoming={upcoming||!released(item)}/>)}</div>
 </section>;
}
function ContinueShelf({history,features,onOpen,onRemove,onLibrary}) {
 history=(history||[]).filter(item=>!features?.viewing?.[viewingKey(item)]?.completed);
 if(!history?.length)return null;
 return <section className="af-section"><SectionHeading title="Continue watching"><button className="af-text-button" onClick={onLibrary}>My library →</button></SectionHeading>
 <div className="af-history-rail">{history.map((item,i)=><article key={catalogKey(item)+':'+(item.epId||'')+':'+i} className="af-history-card"><button className="af-history-open" onClick={()=>onOpen(item)}><Art item={item} wide/><div className="af-history-copy"><span className="af-history-play">▶</span><div><strong>{item.Title}</strong><span>{features?.viewing?.[viewingKey(item)]?.seconds>0?'Saved at '+clockTime(features.viewing[viewingKey(item)].seconds):item.epId?'Resume episode':'Open title'}</span></div></div></button><button className="af-history-remove" aria-label={'Remove '+item.Title+' from history'} onClick={()=>onRemove(item)}>×</button></article>)}</div>
 </section>;
}
function Featured({items,onOpen,onSave,isSaved,canSave}) {
 const [index,setIndex]=useState(0);
 const choices=uniqueTitles(items).filter(item=>item.Backdrop).slice(0,5);
 const activeIndex=index%Math.max(1,choices.length);
 const item=choices[activeIndex];
 if(!item)return null;
 return <section className="af-feature">
 <div className="af-feature-copy">
 <div className="af-feature-kicker"><span/>Trending now</div>
 <h2>{item.Title}</h2>
 <div className="af-feature-meta"><span>{mediaLabel(item)}</span><span>{item.Year}</span>{item.imdbRating&&item.imdbRating!=='N/A'&&<span className="af-gold">★ {item.imdbRating}</span>}</div>
 {item.Overview&&<p>{item.Overview}</p>}
 <div className="af-feature-actions"><button className="af-primary" onClick={()=>onOpen(item)}>▶ &nbsp; Open title</button>{canSave&&<button className="af-secondary" onClick={()=>onSave(item)} aria-pressed={isSaved(item)}>{isSaved(item)?'✓ Saved':'+ Watchlist'}</button>}</div>
 <div className="af-feature-picker" aria-label="Featured titles">{choices.map((choice,i)=><button key={catalogKey(choice)} className={i===activeIndex?'active':''} aria-label={'Feature '+choice.Title} aria-pressed={i===activeIndex} onClick={()=>setIndex(i)}><Art item={choice}/></button>)}</div>
 </div>
 <div className="af-feature-visual"><Art item={item} wide priority/></div>
 </section>;
}
function useMetadata(url,transform) {
 const [state,set]=useState({data:null,loading:!!url,error:false});
 useEffect(()=>{
  if(!url){set({data:null,loading:false,error:false});return;}
  const abort=new AbortController();set({data:null,loading:true,error:false});
  fetch(url,{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('metadata');return r.json();}).then(data=>{if(!abort.signal.aborted)set({data:transform(data),loading:false,error:false});}).catch(()=>{if(!abort.signal.aborted)set({data:null,loading:false,error:true});});
  return ()=>abort.abort();
 },[url]);
 return state;
}
export function HomeView({homeData,homeGrid,history,features,watchlist,loading,loadingMore,hasMore,lastElementRef,onOpen,onSave,canSave,isSaved,isWatched,onRemove,onLibrary,apiBase,social,onRetry}) {
 const [filter,setFilter]=useState('all');
 const seed=recommendationSeed(history);
 const seedTitle=seed?.Title?.replace(/ \(S\d+ E\d+\)$/,'');
 const rec=useMetadata(seed ? apiBase+'/'+metadataType(seed.Type)+'/'+seed.id+'/recommendations?language=en-US' : null,
 data=>uniqueTitles((data.results||[]).map(r=>mapTMDBItem(r,seed.Type))).filter(x=>catalogKey(x)!==catalogKey(seed)).slice(0,12));
 const window=releaseWindow();
 const upcoming=useMetadata(apiBase+'/discover/movie?language=en-US&sort_by=popularity.desc&primary_release_date.gte='+window.from+'&primary_release_date.lte='+window.to,
 data=>upcomingTitles(data.results).slice(0,16));
 const props={onOpen,onSave,canSave,isSaved,isWatched};
 const categories=homeData.filter((_,i)=>filter==='all'||(filter==='movie'&&i===0)||(filter==='series'&&i===1)||(filter==='anime'&&i===2));
 const featured=categories.flatMap(c=>c.movies||[]);
 return <div className="af-home">
 <div className="af-home-top"><h1 className="af-page-title">Discover</h1><div className="af-filter" aria-label="Browse category">{[['all','All'],['movie','Films'],['series','Series'],['anime','Anime']].map(([value,label])=><button key={value} aria-pressed={filter===value} className={filter===value?'active':''} onClick={()=>setFilter(value)}>{label}</button>)}</div></div>
 {loading&&!featured.length?<div className="af-skeleton" aria-label="Loading featured titles"><div/><div/></div>:<Featured items={featured} {...props}/>}
 <ContinueShelf history={history} features={features} onOpen={onOpen} onRemove={onRemove} onLibrary={onLibrary}/>
 {filter==='all'&&watchlist?.length>0&&<Shelf title="From your watchlist" items={watchlist.slice(0,15)} {...props}/>}
 {filter==='all'&&rec.data?.length>0&&<Shelf title={'More like '+seedTitle} items={rec.data} detail="Based on your most recently opened title" {...props}/>}
 {categories.map(c=><Shelf key={c.title} title={c.title} items={c.movies} {...props}/>)}
 {filter==='all'&&social}
 {filter==='all'&&upcoming.data?.length>0&&<Shelf title="Coming soon" detail="Listed release dates · not a guarantee of streaming availability" items={upcoming.data} {...props} upcoming/>}
 {filter==='all'&&homeGrid.length>0&&<section className="af-section"><SectionHeading title="Discover more"/><div className="af-grid">{uniqueTitles(homeGrid).map(item=><TitleCard key={catalogKey(item)} item={item} {...props} saved={isSaved(item)} watched={isWatched(item)}/>)}</div>{hasMore&&<div className="af-load-more" ref={lastElementRef}>{loadingMore?'Loading more titles…':'Scroll for more'}</div>}</section>}
 {!loading&&!featured.length&&homeGrid.length===0&&<div className="af-empty"><h2>Could not load this catalog</h2><button className="af-secondary" onClick={onRetry}>Retry</button></div>}
 </div>;
}
export function CollectionShelf({details,apiBase,...props}) {
 const id=details?.belongs_to_collection?.id;
 const data=useMetadata(id?apiBase+'/collection/'+id+'?language=en-US':null,raw=>({name:raw.name,items:collectionTitles(raw.parts)}));
 return data.data?.items?.length ? <Shelf title={data.data.name||'Film collection'} detail="Films in release order" items={data.data.items} {...props}/> : null;
}
