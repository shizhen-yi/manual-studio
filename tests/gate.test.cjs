'use strict';
const assert=require('node:assert/strict'),test=require('node:test');
const G=require('../gate.js'),D=require('../draft.js'),engine=require('../engine.js');
const {batch,audits,replies}=require('../eval/launch/fixtures.json');
const audit=()=>structuredClone(audits.v2_clean);
const init=()=>G.create(audit(),batch);
const [r,...other]=replies.v2_clean;
const complete=()=>[r,...other].reduce(G.receive,init());
const ok=s=>G.report(s).ready;
test('local readiness cannot authorize printing, even with every required receipt',()=>{
 for(const state of [init(),complete(),G.receive(complete(),{...r,decision:'reject'})]){
  for(const view of [G.report(state),G.dossier(state)]){
   assert.equal(view.identityVerified,false);
   assert.equal(view.authorizationRequired,true);
   assert.equal(view.releaseAuthorized,false);
  }
 }
 assert.equal(G.dossier(complete()).ready,true);
 assert.equal(G.dossier(init()).ready,false);
});
test('published examples keep the authorization boundary in previous batches too',()=>{
 for(const file of ['accepted','hold']){
  let record=require('../examples/'+file+'.json');
  while(record){
   assert.equal(record.identityVerified,false);
   assert.equal(record.authorizationRequired,true);
   assert.equal(record.releaseAuthorized,false);
   record=record.previousReview;
  }
 }
});
test('only the exact active batch and citation count',()=>{
 const state=complete();
 assert(ok(state));
 for (const [patch,code] of [[{batch:'LOT-07'},'BATCH'],[{page:'02'},'WRONG_PAGE'],
   [{version:'x'},'WRONG_VERSION'],[{id:'A2'},'UNKNOWN_ID'],[{note:' '},'REPLY'],
   [{decision:'yes'},'REPLY'],[{reviewer:'   '},'REPLY'],[{extra:'note'},'REPLY']]){
   const next=G.receive(state,{...r,decision:'reject',...patch});
   assert(ok(next));assert.equal(next.history.at(-1).code,code);
   assert.equal(next.receipts.length,state.receipts.length);
 }
});
test('a required omission or missing row cannot be cured by agreeing',()=>{
 for(const missing of [true,false]){
   const a=audit();
   if(missing)a.fields.shift();
   else Object.assign(a.fields[0],{resolution:'remove',value:null});
   const s=[r,...other].reduce(G.receive,G.create(a,batch));
   assert(!ok(s));assert.deepEqual(G.report(s).issues,[{code:'REQUIRED_ITEM',id:'B5'}]);
 }
});
test('reject → approve → revoke → replay cannot reinstate approval',()=>{
 const denied=G.receive(complete(),{...r,decision:'reject',note:'Missing evidence'});
 const granted=G.receive(denied,{...r,note:'Reviewed separately'});
 const revoked=G.receive(granted,{...r,decision:'reject',note:'Reopened for confirmation'});
 const ignored=G.receive(revoked,r);
 assert(!ok(denied)&&ok(granted)&&!ok(revoked)&&!ok(ignored));
 const d=G.dossier(ignored);
 assert.equal(d.identityVerified,false);assert.equal(d.history.length,7);assert.equal(d.receipts.length,6);
 assert.equal(d.history.at(-1).code,'DUPLICATE_RECEIPT');
});
test('no approval by JSON replay or mutation',()=>{
 const s=init();
 assert.throws(()=>s.required.pop());assert.throws(()=>s.fields[0].value='incorrect');
 assert.throws(()=>G.report(JSON.parse(JSON.stringify(complete()))));
 assert.throws(()=>G.create(audit(),'wrong batch'));
});
test('invalid audit rows fail before accepting replies',()=>{
 for(const modify of [
  f=>f.flags.push('wrong_page'),f=>f.initial.page=8,f=>f.source.version='v2',
  f=>f.value='invented',f=>f.source.cell='other',f=>f.resolution='open',
  f=>f.id='__proto__',f=>f.source.quote='',f=>f.source.page=0,f=>f.source.page='2',
  f=>f.resolution='remove'
 ]){
  const a=audit();modify(a.fields[0]);assert.throws(()=>G.create(a,batch));
 }
 const a=audit();a.fields.push(a.fields[0]);assert.throws(()=>G.create(a,batch));
});
test('missing evidence can be omitted only when the item is optional',()=>{
 const a=audit(),item=a.fields[2];item.value=null;item.resolution='remove';
 item.source.quote='';item.flags=['missing_evidence'];
 const s=[r,other[0]].reduce(G.receive,G.create(a,batch));
 assert(ok(s));assert.equal(G.receive(s,other[1]).history.at(-1).code,'OMITTED');
 item.value=item.source.value;item.resolution='adopt';assert.throws(()=>G.create(a,batch));
});
test('custom spreadsheet matching demo version still requires every kept item',()=>{
 const a=audit();a.input='imported_csv';a.fields[2].id=a.fields[2].source.cell='B2';
 assert(!ok([r,other[0]].reduce(G.receive,G.create(a,batch))));
});
test('limited phrase rules block contradictions even after approval',()=>{
 const a=audits.semantic_contradiction;
 const s=replies.semantic_contradiction.reduce(G.receive,G.create(a,batch));
 assert(!ok(s));assert.equal(s.history[0].code,'QUOTE_CONFLICT');
 for(const [value,quote,reason] of [
  ['USB-C 5V/2A（标配电源适配器）','Power adapter is sold separately.','packaging'],
  ['USB-C 5V/2A（电源适配器需另购）','Power adapter is sold separately.',''],
  ['随箱附送','电源适配器需另购。','packaging'],['Included','Adapter is not included.','packaging'],
  ['不支持 AAC','AAC is not supported.',''],['AAC supported','不支持 AAC','codec']
 ])assert.equal(G.contradiction({value,source:{quote}}),reason);
});
test('draft bridge preserves source, rejection is atomic, examples round trip',()=>{
 require('../examples/demo.js');
 const rows=globalThis.ManualDemos.v2.rows;
 const a=require('../examples/draft-spk-2025.02-answer.json');
 assert.deepEqual(D.source(rows),require('../examples/draft-spk-2025.02-source.json'));
 const d=D.apply(rows,JSON.stringify({...a,rows:[...a.rows].reverse()}));
 assert.deepEqual(D.source(rows),D.source(d));assert.deepEqual(engine.inspect(d[1]),['wrong_value']);
 for(const patch of [{quote:'edited'},{value:'edited'},{id:'B5'},{draft_page:'99'},{draft:'-invoke()'},
  {draft:'a\u0000'},{draft:'x'.repeat(1001)}]){
  const next=structuredClone(a);Object.assign(next.rows[0],patch);
  assert.throws(()=>D.apply(rows,JSON.stringify(next)));
 }
 assert.throws(()=>D.apply(rows,' '.repeat(262145)));
});
