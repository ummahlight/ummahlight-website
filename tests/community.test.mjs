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
const env={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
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
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 for(let i=0;i<5;i++)assert.equal((await call('members',{method:'POST',data:sampleMember},fresh)).status,201);
 assert.equal((await call('members',{method:'POST',data:sampleMember},fresh)).status,429);
 const pending=await (await call('market',{method:'POST',body:marketForm()},fresh)).json();
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:pending.id,state:'rejected'}},fresh)).status,200);
 assert.deepEqual((await (await call('market',{},fresh)).json()).portfolios,[]);
 assert.equal((await (await call('admin/queue',{admin:true},fresh)).json()).pending.length,0);
});
test('simple registration requires no code or media, retry is safe, named shops are private until approval',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 const values={business:'Kids Palace QA (synthetic)',owner:'Shop Representative QA',email:'private-qa@example.invalid',country:'NG',city:'',address:'',publicEmail:'contact-qa@example.invalid',whatsapp:'',about:'Children’s products',adult:true,consent:true,website:'',submissionId:'a'.repeat(32),submissionKey:'b'.repeat(64),products:Array.from({length:12},(_,i)=>({name:'Product '+(i+1),description:'',category:'Other',price:'',currency:'',fulfillment:'Both',youtube:''}))};
 const submit=(overrides={})=>{const form=new FormData();form.set('portfolio',JSON.stringify({...values,...overrides}));return call('market',{method:'POST',body:form},fresh)};
 for(let i=0;i<4;i++)assert.equal((await submit({business:''})).status,400);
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
test('name-only registration and large optional video saved separately; streamed and protected',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 const submit=async (values)=>{const form=new FormData();form.set('portfolio',JSON.stringify({business:'Synthetic optional shop',email:'',country:'',city:'',publicEmail:'',whatsapp:'',adult:true,consent:true,website:'',products:[],...values}));return call('market',{method:'POST',body:form},fresh);};
 const minimal=await submit({});assert.equal(minimal.status,201);const minimalRef=await minimal.json();assert.equal(minimalRef.state,'pending');
 const reg=await submit({products:[{name:'Synthetic item',category:'Other',price:'',currency:'',description:'',fulfillment:'Both',youtube:''}]});
 assert.equal(reg.status,201);const ref=await reg.json();
 const id='d'.repeat(32),size=6*1024*1024+17,bytes=new Uint8Array(size);bytes.set([0,0,0,20,102,116,121,112,105,115,111,109]);bytes[size-1]=123;
 const auth={'X-Portfolio-Receipt':ref.receipt};
 assert.equal((await call('upload/begin',{method:'POST',data:{id,product:0,slot:'video',size,mime:'video/mp4'}},fresh)).status,401);
 const start=await call('upload/begin',{method:'POST',headers:auth,data:{id,product:0,slot:'video',size,mime:'video/mp4'}},fresh);
 assert.equal(start.status,201);const {chunk}=await start.json();assert.equal(chunk,4*1024*1024);
 assert.equal((await call('upload/begin',{method:'POST',headers:auth,data:{id,product:0,slot:'video',size,mime:'video/mp4'}},fresh)).status,200);
 assert.equal((await call('media/'+id,{admin:true},fresh)).status,404);
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:ref.id,state:'approved'}},fresh)).status,409);
 const send=(i,body)=>call('upload/chunk/'+id+'/'+i,{method:'POST',headers:auth,body},fresh);
 assert.equal((await send(0,bytes.slice(0,100))).status,400);
 assert.equal((await send(0,bytes.slice(0,chunk))).status,200);
 assert.equal((await send(0,bytes.slice(0,chunk))).status,200);
 assert.equal((await call('upload/finish/'+id,{method:'POST',headers:auth},fresh)).status,409);
 assert.equal((await send(1,bytes.slice(chunk))).status,200);
 assert.equal((await call('upload/finish/'+id,{method:'POST',headers:auth},fresh)).status,200);
 assert.equal((await call('upload/finish/'+id,{method:'POST',headers:auth},fresh)).status,200);
 assert.equal((await call('media/'+id,{},fresh)).status,404);
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:ref.id,state:'approved'}},fresh)).status,200);
 const publicResult=await (await call('market',{},fresh)).json();assert.equal(publicResult.portfolios[0].products[0].video,id);
 const range=await call('media/'+id,{headers:{Range:'bytes=524287-524289'}},fresh);assert.equal(range.status,206);assert.equal((await range.arrayBuffer()).byteLength,3);
 const allVideo=await call('media/'+id,{},fresh);assert.equal(allVideo.status,200);const out=new Uint8Array(await allVideo.arrayBuffer());assert.equal(out.length,size);assert.equal(out[size-1],123);
 assert.equal((await call('withdraw',{method:'POST',data:{receipt:ref.receipt}},fresh)).status,200);assert.equal((await call('media/'+id,{},fresh)).status,404);
 const next=await (await submit({products:[{name:'Optional product',category:'Other',price:'',currency:'',description:'',fulfillment:'Both',youtube:''}]})).json();
 const auth2={'X-Portfolio-Receipt':next.receipt};
 const tooBig=await call('upload/begin',{method:'POST',headers:auth2,data:{id:'e'.repeat(32),product:0,slot:'video',size:101*1024*1024,mime:'video/mp4'}},fresh);assert.equal(tooBig.status,413);
 assert.equal((await call('receipt',{method:'POST',data:{receipt:next.receipt}},fresh)).status,200);
 const stage=await call('upload/begin',{method:'POST',headers:auth2,data:{id:'f'.repeat(32),product:0,slot:'video',size:12,mime:'video/mp4'}},fresh);assert.equal(stage.status,201);
 assert.equal((await call('upload/chunk/'+ 'f'.repeat(32)+'/0',{method:'POST',headers:auth2,body:new Uint8Array(12)},fresh)).status,400);
 assert.equal((await call('upload/cancel/'+ 'f'.repeat(32),{method:'POST',headers:auth2},fresh)).status,200);
 assert.equal((await call('admin/moderate',{method:'POST',admin:true,data:{id:next.id,state:'approved'}},fresh)).status,200);
 assert.equal((await call('withdraw',{method:'POST',data:{receipt:next.receipt}},fresh)).status,200);

});

test('consented immediate publication, category-only discovery, profile details and older seller opt-in',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 const submit=async overrides=>{const form=new FormData();form.set('portfolio',JSON.stringify({business:'Synthetic fashion directory QA',category:'Fashion & modest wear',country:'NG',city:'Test city',email:'private-qa@example.invalid',publicEmail:'public-qa@example.invalid',phone:'+234 8012345678',whatsapp:'+234 8012345678',adult:true,consent:true,products:[],...overrides}));return call('market',{method:'POST',body:form},fresh);};
 const newListing=await (await submit({publishNow:true})).json();assert.equal(newListing.state,'approved');
 const category=await (await call('market?category=Fashion%20%26%20modest%20wear',{},fresh)).json();assert.equal(category.total,1);assert.equal(category.portfolios[0].id,newListing.id);
 assert.equal((await (await call('market?category=Food%20%26%20groceries',{},fresh)).json()).total,0);
 const detail=await (await call('market/'+newListing.id,{},fresh)).json();assert.equal(detail.portfolio.business,'Synthetic fashion directory QA');assert.equal(detail.portfolio.phone,'2348012345678');assert.equal(detail.portfolio.publicEmail,'public-qa@example.invalid');assert.equal(detail.portfolio.country,'NG');assert.ok(!JSON.stringify(detail).includes('private-qa@example.invalid'));assert.ok(!JSON.stringify(detail).includes(newListing.receipt));
 const older=await (await submit({business:'Legacy fashion QA',publishNow:false,products:[{name:'Test clothing',description:'',category:'Fashion & modest wear',price:'',currency:'',fulfillment:'Both',youtube:''}]})).json();assert.equal(older.state,'pending');
 assert.equal((await call('market/'+older.id,{},fresh)).status,404);
 assert.equal((await call('publish',{method:'POST',data:{receipt:older.receipt,consent:false}},fresh)).status,400);
 assert.equal((await call('publish',{method:'POST',data:{receipt:older.receipt,consent:true}},fresh)).status,200);
 assert.equal((await (await call('market?category=Fashion%20%26%20modest%20wear',{},fresh)).json()).total,2);
 const mediaID='d'.repeat(32),auth={'X-Portfolio-Receipt':older.receipt},file=new Uint8Array([0,0,0,20,102,116,121,112,105,115,111,109,55,55,55,55]);
 assert.equal((await call('upload/begin',{method:'POST',headers:auth,data:{id:mediaID,product:0,slot:'video',size:file.length,mime:'video/mp4'}},fresh)).status,201);
 assert.equal((await call('media/'+mediaID,{},fresh)).status,404);
 assert.equal((await call('upload/chunk/'+mediaID+'/0',{method:'POST',headers:auth,body:file},fresh)).status,200);
 assert.equal((await call('upload/finish/'+mediaID,{method:'POST',headers:auth},fresh)).status,200);
 assert.equal((await call('media/'+mediaID,{},fresh)).status,200);
 assert.equal((await (await call('market/'+older.id,{},fresh)).json()).portfolio.products[0].video,mediaID);
 assert.equal((await call('withdraw',{method:'POST',data:{receipt:older.receipt}},fresh)).status,200);
 assert.equal((await call('market/'+older.id,{},fresh)).status,404);assert.equal((await call('media/'+mediaID,{},fresh)).status,404);
 assert.equal((await call('withdraw',{method:'POST',data:{receipt:newListing.receipt}},fresh)).status,200);
});

test('paused registration preserves private member records and administrator totals and search',async()=>{
 const fresh={COMMUNITY_DB:mockDB(),COMMUNITY_ADMIN_TOKEN:token,COMMUNITY_MEMBERSHIP_OPEN:'true'};
 await call('admin/setup',{method:'POST',data:{},admin:true},fresh);
 for(let i=0;i<53;i++)await fresh.COMMUNITY_DB.prepare('INSERT INTO community_members(id,created,name,email,country,city,joined_year,language,interests,suggestion) VALUES(?,?,?,?,?,?,?,?,?,?)').bind(String(i).padStart(32,'0'),'2026-12-01','Synthetic Member '+i,'example'+i+'@example.invalid','NG','Ibadan','2020','English','','').run();
 delete fresh.COMMUNITY_MEMBERSHIP_OPEN;
 assert.equal((await call('members',{method:'POST',data:sampleMember},fresh)).status,410);
 assert.equal((await call('admin/queue',{},fresh)).status,401);
 const first=await (await call('admin/queue',{admin:true},fresh)).json();
 assert.equal(first.totals.members,53);assert.equal(first.members.length,50);assert.equal(first.next,true);
 const second=await (await call('admin/queue?offset=50',{admin:true},fresh)).json();
 assert.equal(second.members.length,3);assert.equal(second.next,false);assert.equal(second.totals.members,53);
 const search=await (await call('admin/queue?q=example52%40example.invalid',{admin:true},fresh)).json();
 assert.equal(search.counts.members,1);assert.equal(search.totals.members,53);assert.equal(search.members[0].name,'Synthetic Member 52');
 assert.equal((await call('market',{},fresh)).status,200);
 assert.ok(!(await (await call('market',{},fresh)).text()).includes('Synthetic Member'));
});
