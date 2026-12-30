import test from 'node:test';
import assert from 'node:assert/strict';
import {ANILIST_GRAPHQL,fetchMangaPage,mapManga,mangaReaderURL} from '../src/manga.js';
const record={id:123456,type:'MANGA',isAdult:false,format:'MANGA',title:{english:'Example comic',romaji:'Example'},coverImage:{large:'https://example.invalid/cover.jpg'},startDate:{year:2020},status:'FINISHED',chapters:12};
test('manga metadata is isolated from anime, adult entries and light novels',()=>{
 assert.equal(mapManga(record).title,'Example comic');
 assert.equal(mapManga({...record,type:'ANIME'}),null);
 assert.equal(mapManga({...record,isAdult:true}),null);
 assert.equal(mapManga({...record,format:'NOVEL'}),null);
 assert.equal(mapManga({...record,id:'123456'}),null);
 assert.equal(mapManga({...record,coverImage:{large:'javascript:alert(1)'}}).cover,null);
 assert.equal(mapManga({...record,title:{romaji:'Original'}}).title,'Original');
});
test('manga embed uses AniList manga route with no invented chapter token',()=>{
 const url=new URL(mangaReaderURL(123456));
 assert.equal(url.origin,'https://1337embed.wtf');
 assert.equal(url.pathname,'/embed/manga/123456');
 assert.equal(url.searchParams.get('accent'),'e50914');
 assert.equal(url.searchParams.get('next'),'1');
 for(const id of [0,-1,1.2,'123456','123456/1',NaN,null])assert.equal(mangaReaderURL(id),'');
});
test('catalog requests public metadata only, with explicit manga type and paged search',async()=>{
 const controller=new AbortController();
 let call;
 const fetcher=async(url,options)=>{call={url,options};return {ok:true,json:async()=>({data:{Page:{pageInfo:{hasNextPage:true},media:[record,{...record,type:'ANIME'},record]}}})};};
 const data=await fetchMangaPage({query:' test ',page:2,fetcher,signal:controller.signal});
 assert.equal(call.url,ANILIST_GRAPHQL);
 assert.equal(call.options.method,'POST');
 assert.equal(call.options.credentials,'omit');
 assert.equal(call.options.signal,controller.signal);
 const payload=JSON.parse(call.options.body);
 assert.match(payload.query,/type:MANGA/);
 assert.match(payload.query,/isAdult:false/);
 assert.deepEqual(payload.variables,{page:2,search:'test',sort:['SEARCH_MATCH']});
 assert.equal(data.items.length,1);
 assert.equal(data.hasMore,true);
});
test('popular manga requests use popularity sorting',async()=>{
 await fetchMangaPage({fetcher:async(_url,options)=>{
  assert.deepEqual(JSON.parse(options.body).variables,{page:1,search:null,sort:['POPULARITY_DESC']});
  return {ok:true,json:async()=>({data:{Page:{pageInfo:{hasNextPage:false},media:[]}}})};
 }});
});
test('catalog rejects rate limits, invalid pages and unexpected API responses',async()=>{
 await assert.rejects(fetchMangaPage({fetcher:async()=>({ok:false,status:429})}),/rate-limited/);
 await assert.rejects(fetchMangaPage({page:0}),/Invalid catalog page/);
 await assert.rejects(fetchMangaPage({fetcher:async()=>({ok:true,json:async()=>({errors:[{message:'API error'}]})})}),/unexpected response/);
});
