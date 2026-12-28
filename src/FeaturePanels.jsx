import React,{useState,useEffect} from 'react';
import {Art} from './Discovery.jsx';
import {catalogKey} from './catalog.js';
import {clockTime,parseClock,viewingKey,viewingStats} from './features.js';
export function ViewingControls({item,library,playerProgress}){
 const row=library.features?.viewing?.[viewingKey(item)];
 const [value,setValue]=useState(clockTime(row?.seconds));
 const [status,setStatus]=useState('');
 useEffect(()=>{setValue(clockTime(row?.seconds));},[row?.seconds]);
 const available=['ready','guest','offline'].includes(library.status);
 async function save(){const seconds=parseClock(value);if(seconds===null){setStatus('Enter HH:MM:SS, e.g. 00:42:15.');return;}setStatus(await library.mutateExtras('checkpoint',{item,seconds})?'Timestamp saved.':'Could not save.');}
 return <section className="af-surface af-viewing-tools"><h2>Viewing progress</h2><p className="text-sm text-zinc-400">{playerProgress?.supported?'Playback position is saved automatically on this device when the player reports progress. Save a checkpoint manually to sync it across devices.':'Save the exact player timestamp manually for this provider.'}</p>
 {playerProgress?.connected&&<p className="text-sm text-zinc-300">Current position: <strong>{clockTime(playerProgress.position)}</strong> <button className="af-text-button" onClick={()=>setValue(clockTime(playerProgress.position))}>Use current position</button></p>}
 <div className="af-inline-form"><label>Timestamp (HH:MM:SS)<input aria-label="Playback timestamp" value={value} onChange={e=>setValue(e.target.value)} placeholder="00:00:00"/></label><button className="af-secondary" disabled={!available} onClick={save}>Save position</button><button className="af-secondary" disabled={!available} onClick={async()=>{await library.mutateExtras('complete',{item,completed:!row?.completed});}}>{row?.completed?'✓ Mark unwatched':'Mark watched'}</button></div>
 {row?.seconds>0&&<p className="text-sm">Saved position: <strong>{clockTime(row.seconds)}</strong> <button className="af-text-button" onClick={async()=>{if(await library.mutateExtras('clearCheckpoint',{item}))setValue('00:00:00');}}>Clear</button></p>}{status&&<p role="status" className="text-sm">{status}</p>}</section>;
}
export function ListPicker({item,library}){
 const lists=library.features?.lists||[];
 if(!lists.length)return null;
 return <details className="af-list-picker"><summary className="af-secondary cursor-pointer">＋ Add to list</summary><div className="af-surface">{lists.map(l=><label key={l.id} className="flex gap-2 items-center"><input type="checkbox" checked={l.items.some(i=>catalogKey(i)===catalogKey(item))} onChange={()=>library.mutateExtras('toggleListItem',{id:l.id,item})}/>{l.name}</label>)}</div></details>;
}
export function CustomLists({library,onOpen}){
 const [name,setName]=useState(''),[selected,setSelected]=useState(null),[rename,setRename]=useState('');
 const lists=library.features?.lists||[],list=lists.find(l=>l.id===selected);
 return <section className="af-surface"><h2 className="text-xl font-bold mb-3">Custom lists</h2><form className="af-inline-form" onSubmit={async e=>{e.preventDefault();const id=crypto.randomUUID();if(await library.mutateExtras('createList',{name,id})){setRename(name.trim());setName('');setSelected(id);}}}><label>New list<input value={name} onChange={e=>setName(e.target.value)} maxLength={60} required placeholder="Weekend picks"/></label><button className="af-primary">Create list</button></form><div className="af-filter flex-wrap mb-4">{lists.map(l=><button key={l.id} className={selected===l.id?'active':''} onClick={()=>{setSelected(l.id);setRename(l.name);}}>{l.name} · {l.items.length}</button>)}</div>
 {list&&<><form className="af-inline-form" onSubmit={e=>{e.preventDefault();library.mutateExtras('renameList',{id:list.id,name:rename});}}><label>Rename list<input value={rename} onChange={e=>setRename(e.target.value)} maxLength={60}/></label><button className="af-secondary">Rename</button><button type="button" className="af-secondary" onClick={()=>{if(window.confirm('Delete this custom list?'))library.mutateExtras('deleteList',{id:list.id});}}>Delete list</button></form>{!list.items.length&&<p className="text-zinc-400 text-sm">Add titles from their title pages.</p>}<div className="af-grid">{list.items.map(item=><article key={catalogKey(item)} className="af-library-card"><button className="w-full text-left" onClick={()=>onOpen(item)}><Art item={item}/><span className="block p-2">{item.Title}</span></button><button className="w-full p-2 text-sm" onClick={()=>library.mutateExtras('toggleListItem',{id:list.id,item})}>Remove</button></article>)}</div></>}
 </section>;
}
export function StatsPanel({library}){
 const year=new Date().getFullYear(),[selected,setSelected]=useState(year),all=viewingStats(library.features),annual=viewingStats(library.features,selected);
 const cards=(stats)=><div className="af-stat-grid">{[['Titles',stats.titles],['Films',stats.films],['Episodes',stats.episodes]].map(([label,count])=><div key={label}><strong>{count}</strong><span>{label}</span></div>)}</div>;
 return <section className="af-surface"><h2 className="text-xl font-bold">Viewing statistics</h2><p className="text-sm text-zinc-400 mb-3">Based on titles you explicitly marked watched. Earlier viewing history is not assumed to be completed.</p>{cards(all)}<h3 className="text-lg font-bold mt-6">Annual recap</h3><label>Year <select value={selected} onChange={e=>setSelected(Number(e.target.value))}>{[year,...new Set(all.completed.map(v=>Number(String(v.completedAt).slice(0,4))).filter(y=>y&&y!==year))].map(y=><option key={y}>{y}</option>)}</select></label>{cards(annual)}{annual.completed.length>0&&<div className="af-grid">{annual.completed.slice(0,12).map(v=><div key={viewingKey(v.item)}><Art item={v.item}/><p className="text-sm mt-1">{v.item.Title}</p></div>)}</div>}</section>;
}
export function FilterBar({filters,setFilters,items}){
 const years=[...new Set(items.map(i=>i.Year).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
 return <div className="af-filter-bar"><label>Year<select value={filters.year} onChange={e=>setFilters({...filters,year:e.target.value})}><option value="">Any year</option>{years.map(y=><option key={y}>{y}</option>)}</select></label><label>Rating<select value={filters.rating} onChange={e=>setFilters({...filters,rating:e.target.value})}><option value="">Any rating</option>{[6,7,8,9].map(n=><option key={n} value={n}>{n}+ / 10</option>)}</select></label><label>Genre<select value={filters.genre} onChange={e=>setFilters({...filters,genre:e.target.value})}><option value="">Any genre</option>{[[28,'Action'],[12,'Adventure'],[10759,'Action & Adventure'],[16,'Animation'],[35,'Comedy'],[80,'Crime'],[18,'Drama'],[27,'Horror'],[9648,'Mystery'],[10749,'Romance'],[878,'Science fiction'],[10765,'Sci-fi & Fantasy'],[53,'Thriller']].map(([n,t])=><option key={n} value={n}>{t}</option>)}</select></label><button className="af-secondary" onClick={()=>setFilters({year:'',rating:'',genre:''})}>Clear filters</button></div>;
}
