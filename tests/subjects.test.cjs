'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const gate=require('../gate.js'),engine=require('../engine.js');
const {decide}=require('../eval/evidence/plan.cjs');
const {replay}=require('../eval/subjects/replay.cjs');
const check=(label,value,quote)=>gate.contradiction({label,value,source:{quote}});

test('one status belongs to the item named by its heading',()=>{
 for(const [a,b] of [['Adapter','Cable'],['Charger','Stand'],['Remote','Pouch'],['Dock','Battery'],['适配器','数据线']]){
   for(const quote of [a+' included. '+b+' sold separately.',b+' sold separately. '+a+' included.']){
     assert.equal(check(a,'Included',quote),'');
     assert.equal(check(b,'Included',quote),'packaging');
     assert.equal(check(b,'另购',quote),'');
     assert.equal(check(a,'另购',quote),'packaging');
   }
 }
 assert.equal(check('Adapter','Included','Cable included.'),'unclear');
 assert.equal(check('Accessories','Included','Cable included. Adapter optional.'),'unclear');
 assert.equal(check('Cable','Included','Cable excluded. Cable included.'),'unclear');
 assert.equal(check('Cable','Included','Cable included. Spare cable sold separately.'),'');
 assert.equal(check('Spare cable','Included','Cable included. Spare cable sold separately.'),'packaging');
});
test('a value, unit or codec on another device cannot repair a conflict',()=>{
 for(const quote of ['Adapter output 24 W. Speaker output 10 W.','音箱输出 10 W，适配器输出 24 W。']){
   assert.equal(check('Speaker power','24 W',quote),'scope');
   assert.equal(check('音箱功率','10 W',quote),'');
 }
 const q='Dock input 9 V. Adapter output 5 V.';
 assert.equal(check('Dock input','5000 mV',q),'scope');
 assert.equal(check('Dock input','9000 mV',q),'');
 assert.equal(check('Dock input','12 V',q),'numeric');
 assert.equal(check('Charge time','30 min when paired with a fast adapter',
   'Reaches full charge in 30 min with a compatible charger.'),'');
 const radio='The remote uses Bluetooth 4.1. The speaker uses Bluetooth 5.3.';
 assert.equal(check('音箱蓝牙版本','5.3',radio),'');
 assert.equal(check('Speaker version','Bluetooth 4.1',radio),'numeric');
 const codec='The transmitter supports aptX. The speaker supports AAC.';
 assert.equal(check('Speaker codec','aptX',codec),'scope');
 assert.equal(check('Speaker codec','AAC',codec),'');
});
test('a page move rejects the earlier receipt even with the same row, batch and revision',()=>{
 const q={id:'Cable1',label:'Cable',value:'Included',quote:'Cable included.',page:'8',version:'BOX-R7'};
 assert.deepEqual(decide(gate,q),{go:true,reason:'ACCEPTED',probes:3});
 const source={cell:q.id,value:q.value,version:q.version,page:8,quote:q.quote};
 const field={id:q.id,label:q.label,source,initial:{value:q.value,version:q.version,page:8},flags:[],
   resolution:'match',value:q.value,reviewNote:''};
 let state=gate.create({schema:1,input:'imported_csv',version:q.version,fields:[field]},'LOT-7');
 const reply={batch:'LOT-7',id:q.id,version:q.version,page:'7',decision:'approve',reviewer:'Test',note:'Fictional receipt'};
 state=gate.receive(state,reply);
 assert.equal(state.history[0].code,'WRONG_PAGE');
 assert.equal(state.receipts.length,0);
 assert.equal(gate.report(state).ready,false);
 state=gate.receive(state,{...reply,page:'8'});
 assert.equal(gate.report(state).ready,true);
 assert.equal(gate.report(state).releaseAuthorized,false);
});
test('field note controls reproduce both holds and their corrected pairs',()=>{
 const fs=require('node:fs'),path=require('node:path');
 const rows=engine.parse(fs.readFileSync(path.join(__dirname,'../examples/subject-check.csv'),'utf8'));
 assert.deepEqual(rows.map(q=>decide(gate,q).reason),['packaging','scope','ACCEPTED','ACCEPTED']);
});
test('independent synthetic sets replay without double-counting repeated prompts',()=>{
 const {A,B}=replay(gate);
 assert.deepEqual(A,{total:24,matched:23,incorrectGo:['H22'],incorrectHold:[],omitted:[],rejectedStale:72});
 assert.deepEqual(B,{total:22,matched:22,incorrectGo:[],incorrectHold:[],omitted:['spare1','spare2'],rejectedStale:66});
});
