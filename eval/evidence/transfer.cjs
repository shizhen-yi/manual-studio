'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path');
const {hash,decide}=require('./plan.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,'transfer',f),'utf8');
const get=f=>JSON.parse(read(f+'.json'));
function loadExtra(){
  for(const [f,digest] of Object.entries(get('manifest')))
    assert.equal(hash(read(f)),digest,'Changed transfer input '+f);
  const keys=get('keys'),paper=get('paper'),votes={A:get('A'),B:get('B')};
  assert.equal(keys.length,16);
  assert.equal(paper.length,16);
  assert.equal(new Set(keys.map(r=>r.id)).size,16);
  assert.equal(paper.filter(q=>q.expected==='copy').length,8);
  assert.equal(paper.filter(q=>q.lang==='en').length,8);
  for(const k of ['A','B']){
    assert.equal(new Set(keys.map(r=>r[k])).size,16);
    assert.equal(Object.keys(votes[k]).length,16);
    const packet=(k==='A'?keys:[...keys].reverse()).map(r=>{
      const {label,value,quote}=paper.find(q=>q.id===r.id);
      return {code:r[k],label,value,quote};
    });
    assert.deepEqual(packet,get('packet-'+k));
  }
  return paper.map((q,i)=>{
    assert.equal(q.id,'U'+String(i+1).padStart(2,'0'));
    assert(['copy','blank'].includes(q.expected)&&q.quote.trim()&&q.value.trim()&&q.reason.trim());
    const key=keys.find(r=>r.id===q.id), checks={};
    for(const k of ['A','B']){
      const v=votes[k][key[k]];
      assert(['blank','copy'].includes(v.vote)&&v.note.trim());
      checks[k]=v;
    }
    return {q,checks,match:Object.values(checks).every(v=>v.vote===q.expected),tests:{}};
  });
}
function run(){
  const first=require('./run.cjs').run(), second=loadExtra();
  assert.deepEqual(first.result,require('./results.json'));
  const cases=first.cases.concat(second);
  assert.equal(new Set(cases.map(c=>c.q.quote)).size,40);
  const gates={old:require('./old/gate.js'),trial:require('./trial/gate.js'),
    revision:require('./transfer/gate.js'),current:require('../../gate.js')};
  const engine=require('../../engine.js');
  for(const item of cases){
    const {q,tests}=item;
    for(const [arm,gate] of Object.entries(gates)){
      const result=decide(gate,q);
      assert.equal(result.probes,3);
      tests[arm]={...result,pass:result.go===(q.expected==='copy')};
    }
    const {id,label,value,quote,version,page}=q;
    item.csv=engine.stringify([{id,label,value,quote,version,page,draft:value,draft_version:version,draft_page:page}]);
    assert.equal(engine.parse(item.csv)[0].quote,quote);
  }
  function summary(rows){
    function counts(set){
      const out={};
      for(const arm of Object.keys(gates)){
        const wrong=set.filter(r=>!r.tests[arm].pass);
        out[arm]={passed:set.length-wrong.length,
          unsafe:wrong.filter(r=>r.tests[arm].go).map(c=>c.q.id),
          missed:wrong.filter(r=>!r.tests[arm].go).map(c=>c.q.id)};
      }
      return out;
    }
    const same=rows.filter(r=>r.match);
    return {total:rows.length,totals:counts(rows),unanimous:same.length,agreed:counts(same),
      exceptions:rows.filter(r=>!r.match).map(c=>c.q.id),probesPerGate:rows.length*3};
  }
  const result={original:summary(first.cases),transfer:summary(second)};
  return {cases,result,draft:first.result};
}
module.exports={run};
if(require.main===module){
  const {result}=run();
  assert.deepEqual(result,require('./transfer-results.json'));
  console.log(JSON.stringify(result,null,2));
}
