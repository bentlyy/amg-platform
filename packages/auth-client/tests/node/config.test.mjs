import test from 'node:test';
import assert from 'node:assert/strict';
import {loadConfig} from '../../src/config.ts';
const env={CORE_URL:'https://auth.example.test',APP_URL:'https://admin.example.test',AMG_SSO_CLIENT_ID:'control-center',AMG_SSO_CLIENT_SECRET:'fixture-secret'};
test('backend URL is optional; public issuer is unchanged',()=>{
 assert.equal(loadConfig(env).coreInternalUrl,undefined);
 const cfg=loadConfig({...env,CORE_INTERNAL_URL:'http://core:3000/'});
 assert.equal(cfg.coreUrl,env.CORE_URL);
 assert.equal(cfg.coreInternalUrl,'http://core:3000');
});
test('rejects invalid private origins rather than silently falling back',()=>{
 for(const url of ['http://core:3000/api','http://user:password@core:3000','file:///tmp/test','http://core:3000?x=1']) {
   assert.throws(()=>loadConfig({...env,CORE_INTERNAL_URL:url}));
 }
});
