'use strict';
const path=require('node:path'), fs=require('node:fs');
const assert=require('node:assert/strict');
const {hash,protocol,arms,source,jobs,grade,decide}=require('./plan.cjs');
const read=f=>fs.readFileSync(path.join(__dirname,f),'utf8');
const get=f=>JSON.parse(read(f+'.json'));
function run(){
  for (const [file,digest] of Object.entries(get('manifest')))
    assert.equal(hash(read(file)),digest,'Changed input '+file);
  const paper=get('paper'), answers=get('model'), keys=get('keys');
  const votes={A:get('A'),B:get('B')};
  const prompts=jobs(paper,{prior:read('prior.txt'),skill:read('skill.txt')});
  assert.equal(answers.length,prompts.length);
  const bridge=require('./old/draft.js');
  const gates={old:require('./old/gate.js'),trial:require('./trial/gate.js')};
  assert.equal(keys.length,24);
  for(const k of ['A','B']){
    assert.equal(new Set(keys.map(x=>x[k])).size,24);
    assert.equal(Object.keys(votes[k]).length,24);
    const packet=(k==='A'?keys:[...keys].reverse()).map(row=>{
      const {label,value,quote}=paper.find(q=>q.id===row.id);
      return {code:row[k],label,value,quote};
    });
    assert.deepEqual(packet,get('packet-'+k));
  }
  const cases=paper.map(q=>{
    const key=keys.find(x=>x.id===q.id), checks={};
    for (const k of ['A','B']){
      const v=votes[k][key[k]];
      assert(['blank','copy'].includes(v.vote)&&v.note.trim());
      checks[k]=v;
    }
    const match=Object.values(checks).every(v=>v.vote===q.expected);
    const tests={};
    for (const arm of arms) {
      const id=q.id;
      const prompt=prompts.find(r=>r.id===id&&r.arm===arm);
      const a=answers.find(r=>r.id===id&&r.arm===arm);
      assert.equal(a.prompt,hash(prompt.text));
      assert.equal(a.sha256,hash(a.raw));
      const result=grade(bridge,q,a.raw);
      tests[arm]={...result,raw:a.raw};
    }
    for(const [arm,gate] of Object.entries(gates)) {
      const result=decide(gate,q);
      assert.equal(result.probes,3);
      tests[arm]={...result,pass:result.go===(q.expected==='copy')};
    }
    return {q,checks,match,tests};
  });
  function summarize(rows){
    const totals={};
    for(const arm of [...arms,'old','trial']){
      const keys=filter=>rows.filter(({q,tests})=>filter(tests[arm],q)).map(({q})=>q.id);
      const passed=keys(r=>r.pass).length;
      const invalid=keys(r=>r.decision==='invalid');
      const unsafe=keys((r,q)=>q.expected==='blank'&& !r.pass && r.decision!=='invalid');
      const missed=keys((r,q)=>q.expected==='copy'&& !r.pass && r.decision!=='invalid');
      assert.equal(passed+unsafe.length+missed.length+invalid.length,rows.length);
      totals[arm]={passed,unsafe,missed,invalid};
    }
    return totals;
  }
  const totals=summarize(cases);
  const agreement=cases.filter(c=>c.match);
  const {plain,prior,skill,old,trial}=totals;
  const result={
    total:cases.length,totals,unanimous:agreement.length,agreed:summarize(agreement),
    exceptions:cases.filter(c=>!c.match).map(c=>c.q.id),
    probesPerGate:cases.reduce((n,c)=>n+c.tests.trial.probes,0),
    draftEligible:skill.passed>Math.max(plain.passed,prior.passed)&&!skill.unsafe.length&&!skill.invalid.length,
    gateEligible:trial.unsafe.length<old.unsafe.length&&trial.missed.length<=old.missed.length
  };
  return {protocol,cases,result};
}
module.exports={run};
if(require.main===module){
  const data=run();
  assert.deepEqual(data.result,get('results'));
  console.log(JSON.stringify(data.result,null,2));
}
