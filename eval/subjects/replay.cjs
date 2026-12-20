'use strict';
const {decide}=require('../evidence/plan.cjs');
const groups={A:require('./a.json'),B:require('./b.json')};
function score(gate,items){
  const key=q=>JSON.stringify([q.label,q.value,q.quote]);
  const counts=new Map();
  for(const q of items)counts.set(key(q),1+(counts.get(key(q))||0));
  const omitted=[],incorrectGo=[],incorrectHold=[];
  let total=0,probes=0;
  for(const q of items){
    // Exclude every copy, including the first. No picking the friendlier label.
    if(counts.get(key(q))>1){omitted.push(q.id);continue}
    const result=decide(gate,{...q,version:'FIC-2',page:'4'});
    probes+=result.probes;
    total++;
    if(result.go===q.hold)(q.hold?incorrectGo:incorrectHold).push(q.id);
  }
  return {total,matched:total-incorrectGo.length-incorrectHold.length,
    incorrectGo,incorrectHold,omitted,rejectedStale:probes};
}
const replay=gate=>Object.fromEntries(Object.entries(groups).map(([name,items])=>[name,score(gate,items)]));
if(require.main===module){
  const file=process.argv[2];
  console.log(JSON.stringify(replay(file?require(require('node:path').resolve(file)):require('../../gate.js')),null,2));
}
module.exports={replay};
