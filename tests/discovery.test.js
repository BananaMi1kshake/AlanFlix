import test from 'node:test';
import assert from 'node:assert/strict';
import { uniqueTitles, upcomingTitles, collectionTitles, released, recommendationSeed, releaseWindow } from '../src/discovery.js';
const now=new Date('2026-12-28T00:00:00Z');
test('typed dedupe retains films and series sharing an ID',()=>{
 const a={id:1,Title:'Movie',Type:'movie'},b={id:1,Title:'Series',Type:'series'};
 assert.deepEqual(uniqueTitles([a,a,b,null]),[a,b]);
 assert.equal(recommendationSeed([null,b,a]),b);
});
test('upcoming window excludes past and far-future dates and sorts chronologically',()=>{
 const rows=[{id:1,title:'Late',release_date:'2027-02-01'},{id:2,title:'Past',release_date:'2026-12-01'},{id:3,title:'Soon',release_date:'2027-01-01'},{id:4,title:'Later',release_date:'2027-12-01'}];
 assert.deepEqual(upcomingTitles(rows,now).map(x=>x.id),[3,1]);
 assert.equal(releaseWindow(now).from,'2026-12-28');
});
test('franchise entries sorted by release, unknown dates last, future flagged',()=>{
 const rows=[{id:1,title:'Unknown'},{id:2,title:'Future',release_date:'2027-02-01'},{id:3,title:'Released',release_date:'2025-01-01'}];
 const titles=collectionTitles(rows);
 assert.deepEqual(titles.map(x=>x.id),[3,2,1]);
 assert.equal(released(titles[1],'2026-12-28'),false);
});
