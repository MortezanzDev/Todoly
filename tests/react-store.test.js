import test from 'node:test';
import assert from 'node:assert/strict';
import { createAppStore } from '../src/features/app-state/store.js';
import { STORAGE_KEY } from '../src/features/storage/state.js';
function memoryStorage(){const items=new Map();return {getItem:k=>items.get(k)??null,setItem:(k,v)=>items.set(k,v)};}
test('React store publishes stable snapshots only after successful persistence',()=>{
 const storage=memoryStorage();const store=createAppStore(storage);let notifications=0;store.subscribe(()=>notifications++);
 const first=store.getSnapshot();assert.equal(store.getSnapshot(),first);
 store.getState().tasks.push({id:'one',title:'یک'});assert.equal(first.tasks.length,0);assert.equal(store.persist().ok,true);assert.equal(notifications,1);assert.equal(store.getSnapshot().tasks[0].id,'one');assert.notEqual(store.getSnapshot(),first);
 storage.setItem=()=>{throw Error('full');};store.getState().tasks.push({id:'two'});assert.equal(store.persist().ok,false);assert.equal(notifications,1);assert.equal(store.getSnapshot().tasks.length,1);
});
test('React store transaction rolls back state on storage errors',()=>{
 const storage=memoryStorage(),store=createAppStore(storage);assert.equal(store.transact(s=>s.notes.push({id:'n'})).ok,true);
 storage.setItem=()=>{throw Error('full');};const before=store.getState();assert.equal(store.transact(s=>s.notes.push({id:'n2'})).ok,false);assert.equal(store.getState(),before);assert.deepEqual(store.getSnapshot().notes,[{id:'n'}]);assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).notes.length,1);
});
