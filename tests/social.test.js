import test from 'node:test';
import assert from 'node:assert/strict';
import { interactionGroups, socialId, shareSnapshot, newestFirst } from '../src/social.js';
test('movie and TV social entries cannot be mixed silently',()=>{
 const rows=[{id:'1',movieId:'42',movieType:'movie',type:'rating',content:4},{id:'2',movieId:'42',movieType:'series',type:'rating',content:2},{id:'3',movieId:'42',type:'comment',content:'old'}];
 const result=interactionGroups(rows,{id:42,Type:'series'});
 assert.deepEqual(result.confirmed.map(x=>x.id),['2']);
 assert.deepEqual(result.legacy.map(x=>x.id),['3']);
 assert.notEqual(socialId({id:42,Type:'movie'},'u'),socialId({id:42,Type:'series'},'u'));
});
test('shared profile contains only explicit selected fields and bounded lists',()=>{
 const user={uid:'u',displayName:'A',email:'private@example.invalid'};
 const item={id:7,Type:'movie',Title:'Test',secret:'never share'};
 const data=shareSnapshot(user,Array(60).fill(item),[item]);
 assert.equal(data.watchHistory.length,50);
 assert.equal(data.userId,'u');assert.equal(data.email,undefined);
 assert.equal(data.watchlist[0].secret,undefined);
});
test('activity orders newest before older without mutating input',()=>{
 const rows=[{timestamp:new Date(1000)},{timestamp:new Date(2000)}];
 assert.equal(newestFirst(rows)[0],rows[1]);assert.equal(rows[0].timestamp.getTime(),1000);
});
