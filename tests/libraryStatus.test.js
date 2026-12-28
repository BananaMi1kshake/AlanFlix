import test from 'node:test';
import assert from 'node:assert/strict';
import { libraryReadError } from '../src/libraryStatus.js';
test('permission error is diagnosed without leaking raw identifiers', () => {
  const e = libraryReadError({code:'firestore/permission-denied',message:'private account details'});
  assert.equal(e.code,'permission-denied');
  assert.match(e.message,/denied access/);
  assert.doesNotMatch(e.message,/private account/);
});
test('timeout describes unconfirmed data rather than empty history',()=>{
  assert.match(libraryReadError({code:'timeout'}).message,/not confirmed/);
});
test('unknown error code is redacted',()=>{
  assert.equal(libraryReadError({code:'private-user-id'}).code,'unknown');
});
