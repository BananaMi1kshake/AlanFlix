import test from 'node:test';
import assert from 'node:assert/strict';
import {browseRoute,browseKey,titleHistoryState,titleReturn} from '../src/navigation.js';
test('search route retains exact text and search category independently of title type',()=>{
 const original='?q=harry+potter&type=all';
 assert.deepEqual(browseRoute(original),{kind:'search',query:'harry potter',type:'all'});
 assert.equal(browseKey(browseRoute(original)),browseKey(browseRoute('?type=all&q=harry%20potter')));
 assert.equal(browseRoute('?v=123&type=movie'),null);
 const state=titleHistoryState(original,{});
 assert.deepEqual(titleReturn(state),{search:original,depth:1});
});
test('recommendation chains retain the original browsing entry and depth',()=>{
 const root=titleHistoryState('?q=naruto&type=anime',{});
 const second=titleHistoryState('?v=123&type=anime',root);
 const third=titleHistoryState('?v=456&type=series',second);
 assert.deepEqual(titleReturn(third),{search:'?q=naruto&type=anime',depth:3});
});
test('home and genre routes remain distinct; retired manga links resolve to home',()=>{
 assert.deepEqual(browseRoute(''),{kind:'home'});
 assert.deepEqual(browseRoute('?g=Action&type=movie'),{kind:'genre',genre:'Action',type:'movie'});
 assert.deepEqual(browseRoute('?panel=manga'),{kind:'home'});
 assert.deepEqual(titleReturn(titleHistoryState('?g=Action&type=movie',{})),{search:'?g=Action&type=movie',depth:1});
});
test('direct title link has no artificial predecessor; invalid history states rejected',()=>{
 assert.deepEqual(titleHistoryState('?v=123&type=movie',{}),{});
 for(const params of [{search:'?v=123',depth:1},{search:'https://example.invalid',depth:1},{search:'?q=x',depth:0},{search:'?q=x',depth:201}])assert.equal(titleReturn({alanflixReturn:params}),null);
});
