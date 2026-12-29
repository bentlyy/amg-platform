// Node >=22.18: node --test packages/platform/tests/node/runtime-probe.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRuntimeCache,emptyRuntime,probeProduct} from '../../src/domain/runtime-probe.ts';

const input={slug:'citas',origin:'https://example.test',secret:'x'.repeat(48)};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status});
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('healthy service and numeric metrics measured independently; signed summary',async()=>{
 const paths=[];
 const r=await probeProduct(input,async (raw,init)=>{
   const u=new URL(raw);paths.push(u.pathname);
   assert.equal(init.redirect,'error');assert(init.signal);
   if(u.pathname==='/health')return json({ok:true,product:'citas'});
   assert(u.searchParams.get('sig')); assert(u.searchParams.get('ts')); assert(u.searchParams.get('nonce'));
   return json({status:'OK',slug:'citas',summary:{appointments:5}});
 });
 assert.deepEqual(paths.sort(),['/api/control-center/v1/summary','/health']);
 assert.equal(r.state,'up');assert.deepEqual(r.summary,{appointments:5});assert.equal(r.summaryError,null);
});
test('no metrics secret still checks health; no secret sent',async()=>{
 let calls=0;
 const r=await probeProduct({...input,secret:''},async raw=>{calls++;assert(raw.endsWith('/health'));return json({ok:true})});
 assert.equal(calls,1);assert.equal(r.state,'up');assert.equal(r.summaryError,'not_configured');
});
test('denied metrics are unavailable, not a service outage',async()=>{
 const r=await probeProduct(input,async raw=>raw.endsWith('/health')?json({status:'ok'}):json({},403));
 assert.equal(r.state,'up');assert.equal(r.summary,null);assert.equal(r.summaryError,'unavailable');
});
test('200 HTML, invalid status and wrong-slug metrics cannot imply healthy',async()=>{
 const r=await probeProduct(input,async raw=>raw.endsWith('/health')?new Response('<html>login</html>'):json({status:'ok',slug:'other',summary:{count:5}}));
 assert.equal(r.state,'degraded');assert.equal(r.summary,null);
});
test('failed health and summary are down; healthy health but failed database metrics degraded',async()=>{
 const failed=await probeProduct(input,async()=>{throw Error('offline')});
 assert.equal(failed.state,'down');
 const degraded=await probeProduct(input,async raw=>raw.endsWith('/health')?json({ok:true}):json({status:'degraded'},503));
 assert.equal(degraded.state,'degraded');
});
test('cache never blocks; coalesces simultaneous requests and refreshes only after TTL',async()=>{
 let now=0, calls=0, complete;
 const cache=createRuntimeCache(()=>{calls++;return new Promise(resolve=>{complete=resolve;})},()=>now,30_000);
 const first=cache.get(input);
 assert.equal(first.state,'not_measured');assert.equal(first.refreshing,true);
 for(let i=0;i<25;i++)cache.get(input);
 await flush(); assert.equal(calls,1);
 const measured={...emptyRuntime('not_measured'),state:'up',checkedAt:'2026-01-01T00:00:00Z'};
 complete(measured);await flush();
 assert.equal(cache.get(input).state,'up'); assert.equal(cache.get(input).refreshing,false);
 now=29_999;cache.get(input);await flush();assert.equal(calls,1);
 now=30_000;assert.equal(cache.get(input).refreshing,true);
 assert.equal(cache.get(input).state,'up');await flush();assert.equal(calls,2);
 complete({...measured,state:'down'});await flush();assert.equal(cache.get(input).state,'down');
});
test('changed probe origin invalidates old measurements',async()=>{
 const cache=createRuntimeCache(async()=>({...emptyRuntime('not_measured'),state:'up'}));
 cache.get(input);await flush();
 assert.equal(cache.get(input).state,'up');
 assert.equal(cache.get({...input,origin:'https://another.example.test'}).state,'not_measured');
 await flush();
});
