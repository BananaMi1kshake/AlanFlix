import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mapAniSrc,aniSrcIdentity,aniSrcEvent,aniSrcResumeUrl,createAniSrcSession,ANISRC_ORIGIN} from '../src/aniSrcPlayback.js';
import {resolvePlayback} from '../src/playbackOverride.js';
const map=JSON.parse(readFileSync(new URL('../public/anime-id-map.json',import.meta.url),'utf8'));
const origin='https://player.example.invalid';
const anime=(id,Year)=>({id,Year,Type:'series',isAnime:true});
const season=(season_number,episode_count)=>({season_number,episode_count});
const episode=(season_number,episode_number)=>({season_number,episode_number});
const route=(id,s,e,rows,audio='sub')=>resolvePlayback(anime(id),episode(s,e),origin,audio,rows,map);
test('bundled mapping covers thousands of distinct typed TMDB catalog entries',()=>{
 assert.ok(Object.keys(map.tv).length>4000);assert.ok(Object.keys(map.movie).length>1000);
 assert.equal(route(46260,2,3,[season(1,100),season(2,120)]).provider,'anisrc');
 assert.equal(aniSrcIdentity(route(46260,2,3,[season(1,100),season(2,120)]).url).id,20);
 assert.equal(aniSrcIdentity(route(31910,2,3,[season(1,200),season(2,300)]).url).id,1735);
 assert.equal(aniSrcIdentity(route(31910,2,3,[season(1,200),season(2,300)]).url).episode,203);
 assert.equal(route(46260,1,1,[season(1,10)]).url,'');
});
test('season-specific mapping handles split cours using offsets and never uses show id as anime id',()=>{
 const seasons=[season(1,25),season(2,12),season(3,22),season(4,30)];
 assert.deepEqual(aniSrcIdentity(route(1429,3,13,seasons,'dub').url),{namespace:'anilist',id:104578,episode:1,audio:'dub'});
 assert.equal(aniSrcIdentity(route(1429,3,12,seasons).url).id,99147);
 assert.equal(aniSrcIdentity(route(85937,2,1,[season(1,26),season(2,7)]).url).id,129874);
 assert.equal(aniSrcIdentity(route(37854,2,5,[season(1,61),season(2,25)]).url).episode,66);
 assert.equal(route(1429,5,1,[...seasons,season(5,12)]).url,'');
});
test('movie mapping uses the movie namespace and safe default options; films and TV are unchanged',()=>{
 const film=resolvePlayback({id:128,Type:'movie',isAnime:true},null,origin,'dub',[],map);
 const u=new URL(film.url);assert.equal(u.origin,ANISRC_ORIGIN);
 assert.deepEqual(aniSrcIdentity(film.url),{namespace:'anilist',id:164,episode:1,audio:'dub'});
 for(const [k,v] of Object.entries({autoplay:'0',autonext:'0',theme:'crimson'}))assert.equal(u.searchParams.get(k),v);
 assert.equal(resolvePlayback({id:128,Type:'movie'},null,origin,'sub',[],map).provider,'primary');
 assert.equal(resolvePlayback({id:128,Type:'movie',isAnime:true},null,origin,'sub',[],map,'1337').provider,'anime');
});
test('unmapped, conflicting, invalid and MAL-only IDs are handled conservatively',()=>{
 const ep=episode(1,1),seasons=[season(1,12)],item=anime(42);
 assert.equal(mapAniSrc(item,'series',ep,seasons,{tv:{42:[[5,7,'TV',1,0],[10,11,'TV',1,0]]}}),null);
 assert.equal(mapAniSrc(item,'series',ep,seasons,{tv:{42:[[5,7,'TV',1,-2]]}}),null);
 assert.equal(mapAniSrc(item,'series',ep,seasons,null),null);
 assert.equal(mapAniSrc(item,'series',episode(1,13),seasons,{tv:{42:[[5,7,'TV',1,0]]}}),null);
 const mal=resolvePlayback(item,ep,origin,'sub',seasons,{tv:{42:[[null,7,'TV',1,0]]}});
 assert.deepEqual(aniSrcIdentity(mal.url),{namespace:'mal',id:7,episode:1,audio:'sub'});
 assert.equal(resolvePlayback(anime(999999999),ep,origin,'sub',seasons,map).url,'');
});
test('progress events require trusted origin, frame, exact catalog identity, episode and audio',()=>{
 const url=ANISRC_ORIGIN+'/embed/anime/123/2-dub',win={},frame={contentWindow:win};
 const event={origin:ANISRC_ORIGIN,source:win,data:{type:'PLAYER_EVENT',data:{player_info:{anilist:123,mal:456,episode:2,audio:'dub'},player_status:'playing',player_progress:120.8,player_duration:1440}}};
 assert.deepEqual(aniSrcEvent(event,frame,url),{status:'playing',time:120,duration:1440});
 assert.equal(aniSrcEvent({...event,origin:'https://example.invalid'},frame,url),null);
 assert.equal(aniSrcEvent({...event,source:{}},frame,url),null);
 for(const patch of [{anilist:999},{episode:3},{audio:'sub'}])assert.equal(aniSrcEvent({...event,data:{...event.data,data:{...event.data.data,player_info:{...event.data.data.player_info,...patch}}}},frame,url),null);
 assert.equal(aniSrcEvent({...event,data:{...event.data,data:{...event.data.data,player_progress:9999}}},frame,url),null);
 assert.equal(new URL(aniSrcResumeUrl(url,120)).searchParams.get('startAt'),'120');
 assert.equal(aniSrcResumeUrl(url,0),url);
});
test('resume does not overwrite a saved position before confirmation, saves pause/seek and completion',()=>{
 const writes=[];let ended=0,clock=0;
 const session=createAniSrcSession({target:120,persist:(...args)=>writes.push(args),onEnded:()=>ended++,now:()=>clock});
 session.handle({status:'playing',time:0,duration:1000});session.save();assert.deepEqual(writes,[]);
 session.handle({status:'playing',time:120,duration:1000});assert.deepEqual(writes,[[120,false]]);
 session.handle({status:'paused',time:123,duration:1000});assert.deepEqual(writes.at(-1),[123,false]);
 session.handle({status:'completed',time:1000,duration:1000});session.save();assert.deepEqual(writes.at(-1),[0,true]);assert.equal(ended,1);
});
