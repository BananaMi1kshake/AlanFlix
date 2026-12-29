import test from 'node:test';
import assert from 'node:assert/strict';
import {PLAYER_ORIGIN,playerEvent,resumePosition,nextEpisode,firstReleasedEpisode} from '../src/playerEvents.js';
test('accept events only from exact player iframe and origin',()=>{const win={},frame={contentWindow:win},ev={origin:PLAYER_ORIGIN,source:win,data:{source:'bingeapi_player',event:'time',info:123}};assert.deepEqual(playerEvent(ev,frame,PLAYER_ORIGIN),{event:'time',info:123});assert.equal(playerEvent({...ev,source:{}},frame,PLAYER_ORIGIN),null);assert.equal(playerEvent({...ev,origin:'https://example.com'},frame,PLAYER_ORIGIN),null);assert.equal(playerEvent({...ev,data:{...ev.data,info:NaN}},frame,PLAYER_ORIGIN),null);});
test('latest valid checkpoint resumes, completed position does not',()=>{assert.equal(resumePosition({seconds:30,updatedAt:'2026-12-28'},{seconds:80,updatedAt:'2026-12-27'}),30);assert.equal(resumePosition({seconds:0,completed:true,updatedAt:'2026-12-28'},{seconds:80,updatedAt:'2026-12-27'}),0);assert.equal(resumePosition(null,{seconds:80}),80);});
test('select next released episode and next season first released, excluding future dates',()=>{const ep=(s,e,d)=>({season_number:s,episode_number:e,air_date:d});const a=ep(1,1,'2026-01-01'),b=ep(1,2,'2026-01-02'),c=ep(1,3,'2027-01-01');assert.equal(nextEpisode([c,b,a],a,'2026-12-28'),b);assert.equal(nextEpisode([c,b,a],b,'2026-12-28'),null);assert.equal(firstReleasedEpisode([ep(2,2,'2027-01-01'),ep(2,1,'2026-01-01')],2,'2026-12-28').episode_number,1);});

import {createResumeSession} from '../src/playerEvents.js';
function fixture(target=120){
 let clock=0;const seeks=[],writes=[],statuses=[];
 const session=createResumeSession({getTarget:()=>target,sendSeek:v=>seeks.push(v),persist:(...v)=>writes.push(v),onResume:v=>statuses.push(v),now:()=>clock});
 return {seeks,writes,statuses,handle:(event,info,elapsed=0)=>{clock+=elapsed;session.handle({event,info});},save:session.save};
}
test('waits for real player time, retries dropped seek, and confirms before saving',()=>{
 const f=fixture();f.handle('duration',900);f.handle('play');f.handle('time',0);assert.deepEqual(f.seeks,[]);
 f.handle('time',1,1000);f.handle('seek',120);f.save();assert.deepEqual(f.writes,[]);assert.deepEqual(f.seeks,[120]);
 f.handle('time',4,3000);assert.deepEqual(f.seeks,[120,120]);f.handle('time',121,1000);assert.deepEqual(f.writes,[[121,false]]);assert.equal(f.statuses.at(-1),'resumed');
});
test('native resume is respected and does not send redundant commands',()=>{
 const f=fixture();f.handle('time',125);assert.deepEqual(f.seeks,[]);assert.deepEqual(f.writes,[[125,false]]);
});
test('failed resume protects previous checkpoint until actual playback reaches it or user seeks',()=>{
 const f=fixture();f.handle('time',0);f.handle('time',1,1000);f.handle('time',4,3000);f.handle('time',7,3000);f.handle('time',10,3000);f.handle('time',11);f.save();assert.deepEqual(f.seeks,[120,120,120]);assert.deepEqual(f.writes,[]);assert.equal(f.statuses.at(-1),'unconfirmed');
 f.handle('seek',40);assert.deepEqual(f.writes,[[40,false]]);
});
test('normal playback saves on pause, completion stops stale saves',()=>{
 const f=fixture(0);f.handle('time',8);f.handle('time',9);f.handle('pause');f.handle('ended');f.save();assert.deepEqual(f.writes,[[8,false],[9,false],[0,true]]);
});
