import test from 'node:test';
import assert from 'node:assert/strict';
import {animePlayerEvent,animeResumeUrl,animePlayerIdentity,ANIME_PLAYER_ORIGIN} from '../src/animePlayback.js';

test('anime event must match exact iframe, origin, catalogue, show and episode',()=>{
 const url=ANIME_PLAYER_ORIGIN+'/embed/anime/20/12',win={},frame={contentWindow:win};
 const event={origin:ANIME_PLAYER_ORIGIN,source:win,data:{source:'anigato-embed',type:'time',kind:'anime',id:20,season:null,episode:12,time:150,duration:1380}};
 assert.deepEqual(animePlayerEvent(event,frame,url),{type:'time',time:150,duration:1380});
 for(const data of [{id:1735},{episode:13},{season:1},{kind:'series'},{time:NaN},{time:-1},{time:1500},{source:'other'}])assert.equal(animePlayerEvent({...event,data:{...event.data,...data}},frame,url),null);
 assert.equal(animePlayerEvent({...event,origin:'https://example.invalid'},frame,url),null);
 assert.equal(animePlayerEvent({...event,source:{}},frame,url),null);
 assert.equal(animePlayerEvent({...event,data:{...event.data,type:'ready'}},frame,url).type,'ready');
});
test('TMDB movie and series identities differ from AniList identities',()=>{
 assert.deepEqual(animePlayerIdentity(ANIME_PLAYER_ORIGIN+'/embed/movie/20'),{kind:'movie',id:20,season:null,episode:null});
 assert.deepEqual(animePlayerIdentity(ANIME_PLAYER_ORIGIN+'/embed/series/20/2/3'),{kind:'series',id:20,season:2,episode:3});
 assert.equal(animePlayerIdentity('https://example.invalid/embed/anime/20/1'),null);
});
test('resume URL only adds a valid position for the new embed origin',()=>{
 const url=ANIME_PLAYER_ORIGIN+'/embed/anime/20/12?audio=dub&next=0';
 assert.equal(new URL(animeResumeUrl(url,150)).searchParams.get('t'),'150');
 assert.equal(new URL(animeResumeUrl(url,150)).searchParams.get('audio'),'dub');
 for(const n of [0,4,43201,NaN,1.5])assert.equal(animeResumeUrl(url,n),url);
 assert.equal(animeResumeUrl('https://example.invalid',150),'https://example.invalid');
});
