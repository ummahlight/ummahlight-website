import {test} from 'node:test';
import {strict as assert} from 'node:assert';
import {DatabaseSync} from 'node:sqlite';
import {onRequest} from '../functions/api/community/[[path]].js';
function mockDB(){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('PRAGMA foreign_keys=ON');
 const prepare=(sql,args=[])=>({
  bind(...next){return prepare(sql,next.map(v=>v instanceof ArrayBuffer?new Uint8Array(v):v));},
  async run(){const r=sqlite.prepare(sql).run(...args);return {meta:{changes:Number(r.changes)}};},
  async first(){return sqlite.prepare(sql).get(...args)||null;},
  async all(){return {results:sqlite.prepare(sql).all(...args).map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v instanceof Uint8Array?[...v]:v])))};}
 });
 return {prepare:sql=>prepare(sql),async batch(statements){sqlite.exec('BEGIN');try{const out=[];for(const s of statements)out.push(await s.run());sqlite.exec('COMMIT');return out;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
}
const token='test-token-this-is-only-a-local-test-secret-123456789';
const base='https://example.invalid';
const env={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token};
function call(path,options={},activeEnv=env){
 const headers={Origin:base,'CF-Connecting-IP':'192.0.2.1',...options.headers};
 if(options.admin)headers.Authorization='Bearer '+token;
 let body=options.body;if(options.data!==undefined){body=JSON.stringify(options.data);headers['Content-Type']='application/json';}
 return onRequest({request:new Request(base+'/api/community/'+path,{method:options.method||'GET',headers,body}),env:activeEnv});
}
const sampleMember={name:'Synthetic Test',email:'private-member@example.invalid',country:'NG',city:'Test city',joinedYear:'2024',language:'Yorùbá',interests:'Mentoring',suggestion:'Àbá ìdàgbàsókè',adult:true,consent:true,website:''};
function marketForm(){
 const form=new FormData();
 form.append('portfolio',JSON.stringify({business:'Synthetic Market',email:'private-seller@example.invalid',country:'NG',city:'Test City',address:'Shop unit 1',publicEmail:'shop@example.invalid',whatsapp:'2348012345678',about:'Testing local portfolio.',consent:true,adult:true,website:'',products:[{name:'Honey',description:'Synthetic test product',category:'Food & groceries',price:'2000',currency:'NGN',fulfillment:'Both',youtube:''}]}));
 form.append('photo-0-0',new File([new Uint8Array([137,80,78,71,13,10,26,10,1,2,3,4])],'image.png',{type:'image/png'}));
 form.append('video-0',new File([new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,55,55,55,55])],'clip.mp4',{type:'video/mp4'}));
 return form;
}
test('community privacy, moderation, range playback and revocation',async()=>{
 assert.equal((await call('health',{},{})).status,503);
 assert.equal((await call('health')).status,503);
 assert.equal((await call('admin/setup',{method:'POST',data:{}})).status,401);
 assert.equal((await call('admin/setup',{method:'POST',data:{},admin:true})).status,200);
 assert.deepEqual(await (await call('health')).json(),{ready:true});
 assert.equal((await call('members',{method:'POST',data:sampleMember,headers:{Origin:'https://other.invalid'}})).status,403);
 assert.equal((await call('members',{method:'POST',data:{...sampleMember,consent:false}})).status,400);
 assert.equal((await call('members',{method:'POST',data:sampleMember})).status,201);
 assert.equal((await call('admin/queue')).status,401);
 let result=await call('market',{method:'POST',body:marketForm()});assert.equal(result.status,201);
 const receipt=await result.json();
 assert.equal(receipt.state,'pending');
 const pending=await (await call('admin/queue',{admin:true})).json();
 assert.equal(pending.members[0].email,sampleMember.email);
 assert.equal(pending.members[0].suggestion,sampleMember.suggestion);
 assert.equal(pending.pending[0].email,'private-seller@example.invalid');
 const photo=pending.pending[0].payload.products[0].photos[0],video=pending.pending[0].payload.products[0].video;
 assert.equal((await call('media/'+photo)).status,404);
 assert.equal((await call('media/'+photo,{admin:true})).status,200);
 assert.deepEqual((await (await call('market')).json()).portfolios,[]);
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:receipt.id,state:'approved'}})).status,200);
 const publicResult=await (await call('market?country=NG&category=Food%20%26%20groceries&q=honey')).json();
 assert.equal(publicResult.portfolios.length,1);
 assert.ok(!JSON.stringify(publicResult).includes('private-seller@example.invalid'));
 assert.ok(!JSON.stringify(publicResult).includes('private-member@example.invalid'));
 assert.match(JSON.stringify(publicResult),/shop@example.invalid/);
 assert.equal((await (await call('market?country=GB')).json()).portfolios.length,0);
 assert.equal((await call('media/'+photo)).status,200);
 const ranged=await call('media/'+video,{headers:{Range:'bytes=4-7'}});assert.equal(ranged.status,206);assert.equal(ranged.headers.get('content-range'),'bytes 4-7/16');assert.equal(await ranged.text(),'ftyp');
 assert.equal((await call('media/'+video,{headers:{Range:'bytes=90-99'}})).status,416);
 assert.equal((await call('receipt',{method:'POST',data:{receipt:receipt.receipt}})).status,200);
 assert.equal((await call('withdraw',{method:'POST',data:{receipt:receipt.receipt}})).status,200);
 assert.equal((await call('media/'+video)).status,404);
 assert.equal((await (await call('market')).json()).portfolios.length,0);
});
test('registration limits and private moderation',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 for(let i=0;i<5;i++)assert.equal((await call('members',{method:'POST',data:sampleMember},fresh)).status,201);
 assert.equal((await call('members',{method:'POST',data:sampleMember},fresh)).status,429);
 const pending=await (await call('market',{method:'POST',body:marketForm()},fresh)).json();
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:pending.id,state:'rejected'}},fresh)).status,200);
 assert.deepEqual((await (await call('market',{},fresh)).json()).portfolios,[]);
 assert.equal((await (await call('admin/queue',{admin:true},fresh)).json()).pending.length,0);
});
test('simple registration requires no code or media, retry is safe, named shops are private until approval',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 const values={business:'Kids Palace QA (synthetic)',owner:'Shop Representative QA',email:'private-qa@example.invalid',country:'NG',city:'',address:'',publicEmail:'contact-qa@example.invalid',whatsapp:'',about:'Children’s products',adult:true,consent:true,website:'',submissionId:'a'.repeat(32),submissionKey:'b'.repeat(64),products:Array.from({length:12},(_,i)=>({name:'Product '+(i+1),description:'',category:'Other',price:'',currency:'',fulfillment:'Both',youtube:''}))};
 const submit=(overrides={})=>{const form=new FormData();form.set('portfolio',JSON.stringify({...values,...overrides}));return call('market',{method:'POST',body:form},fresh)};
 for(let i=0;i<4;i++)assert.equal((await submit({publicEmail:''})).status,400);
 const received=await submit();assert.equal(received.status,201);const listing=await received.json();assert.equal(listing.state,'pending');
 const duplicate=await submit();assert.equal(duplicate.status,200);assert.deepEqual(await duplicate.json(),listing);
 assert.equal((await submit({submissionKey:'c'.repeat(64)})).status,409);
 const pending=await (await call('admin/queue?q=kids',{admin:true},fresh)).json();
 assert.equal(pending.counts.pending,1);assert.equal(pending.pending[0].payload.owner,values.owner);assert.equal(pending.pending[0].payload.products.length,12);
 assert.equal((await (await call('market?q=kids',{},fresh)).json()).total,0);
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:listing.id,state:'approved'}},fresh)).status,200);
 const directory=await (await call('market?q=kids',{},fresh)).json();assert.equal(directory.total,1);assert.equal(directory.portfolios[0].business,values.business);assert.equal(directory.portfolios[0].products.length,12);
 assert.ok(!JSON.stringify(directory).includes(values.email));assert.ok(!JSON.stringify(directory).includes(values.submissionKey));
 const approved=await (await call('admin/queue?q=representative',{admin:true},fresh)).json();
 assert.equal(approved.counts.published,1);assert.equal(approved.published[0].email,values.email);assert.equal(approved.published[0].owner,values.owner);
 const done=await (await call('withdraw',{method:'POST',data:{receipt:listing.receipt}},fresh)).json();assert.equal(done.state,'withdrawn');
 assert.equal((await (await call('market',{},fresh)).json()).total,0);
});
