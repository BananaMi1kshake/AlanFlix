// Keep search/browse routes distinct from title URLs, even on reload.
// A title's local history state remembers where it was opened (not shared in links).
const types=new Set(['all','movie','series','anime']);
const typeFor=(value,fallback)=>types.has(value)?value:value==='tv'?'series':fallback;
export function browseRoute(search){
 const params=new URLSearchParams(search);
 if(params.has('v'))return null;
 // Legacy manga links resolve to home while the feature is unavailable.
 if(params.get('panel')==='manga')return {kind:'home'};
 const q=params.get('q');
 if(q?.trim())return {kind:'search',query:q,type:typeFor(params.get('type'),'all')};
 const g=params.get('g');
 if(g?.trim())return {kind:'genre',genre:g,type:typeFor(params.get('type'),'movie')==='all'?'movie':typeFor(params.get('type'),'movie')};
 return {kind:'home'};
}
export function browseKey(route){
 if(!route)return '';
 return JSON.stringify(route);
}
export function titleReturn(state){
 const value=state?.alanflixReturn;
 if(!value||!Number.isSafeInteger(value.depth)||value.depth<1||value.depth>200||typeof value.search!=='string'||(value.search!==''&&!value.search.startsWith('?'))||!browseRoute(value.search))return null;
 return {search:value.search,depth:value.depth};
}
export function titleHistoryState(search,state){
 if(browseRoute(search))return {alanflixReturn:{search,depth:1}};
 const prior=titleReturn(state);
 return prior&&prior.depth<200?{alanflixReturn:{search:prior.search,depth:prior.depth+1}}:{};
}
