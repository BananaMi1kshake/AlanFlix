// Usage: node scripts/build-anime-map.mjs /path/to/anime-list-mini.json
// Source: https://github.com/Fribb/anime-lists (ODbL-1.0).
import {readFileSync,writeFileSync} from 'node:fs';
const rows=JSON.parse(readFileSync(process.argv[2],'utf8'));
if(!Array.isArray(rows))throw Error('Invalid source database');
const out={tv:{},movie:{}};
const valid=n=>Number.isSafeInteger(n)&&n>0;
const add=(bucket,k,r)=>{(bucket[k]??=[]).push(r);};
for(const x of rows){
 const al=valid(x.anilist_id)?x.anilist_id:null,mal=valid(x.mal_id)?x.mal_id:null;
 const ids=x.themoviedb_id??{};
 const season=Number.isSafeInteger(x.season?.tmdb)?x.season.tmdb:null;
 const offset=Number.isSafeInteger(x.episode_offset?.tmdb)?x.episode_offset.tmdb:0;
 const rec=[al,mal,x.type??null,season,offset];
 if(valid(ids.tv)&&season!==0)add(out.tv,ids.tv,rec);
 for(const id of Array.isArray(ids.movie)?ids.movie:[])if(valid(id))add(out.movie,id,rec);
}
writeFileSync(new URL('../public/anime-id-map.json',import.meta.url),JSON.stringify(out));
console.log('Mapped',Object.keys(out.tv).length,'TV IDs and',Object.keys(out.movie).length,'movie IDs.');
