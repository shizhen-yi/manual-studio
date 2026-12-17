/* Synthetic regression harness. The scoring is for this frozen fixture only. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {parse,inspect}=require('../engine.js');
const files={challenge:path.join(__dirname,'challenge.csv'),labels:path.join(__dirname,'labels.json')};
const frozen={challenge:'0dfbc69c5769fe789edff5b855130f16142704741f7ffbca37ee5239d33a83a8',labels:'6d06d1be79dfb8dee5ca5f10445d59f98e159bdd26ed528cce0c2574bf97b8f9'};
for(const [name,file] of Object.entries(files)){const hash=crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');assert.equal(hash,frozen[name],`${name} fixture SHA-256 changed: ${hash}`)}
const csv=fs.readFileSync(files.challenge,'utf8');
const truth=JSON.parse(fs.readFileSync(files.labels,'utf8')).rows;
const rows=parse(csv);
const labels=['missing_evidence','wrong_version','wrong_page','wrong_value'];
const rowIds=rows.map(row=>row.id),truthIds=Object.keys(truth);
assert.equal(new Set(rowIds).size,rowIds.length,'duplicate challenge IDs');
assert.deepEqual([...rowIds].sort(),[...truthIds].sort(),'challenge and truth ID sets differ');
for(const id of truthIds){assert(Array.isArray(truth[id]),`${id}: truth must be an array`);assert.equal(new Set(truth[id]).size,truth[id].length,`${id}: duplicate truth label`);assert(truth[id].every(x=>labels.includes(x)),`${id}: unknown truth label`)}
const score=Object.fromEntries(labels.map(x=>[x,{tp:0,fp:0,fn:0}]));let rowCorrect=0;
for(const row of rows){
  const expected=[...truth[row.id]].sort(),actual=[...new Set(inspect(row)||[])].sort();
  assert(actual.every(x=>labels.includes(x)),`${row.id}: unknown engine label`);
  const E=new Set(expected),A=new Set(actual);
  labels.forEach(x=>{if(E.has(x)&&A.has(x))score[x].tp++;else if(!E.has(x)&&A.has(x))score[x].fp++;else if(E.has(x)&&!A.has(x))score[x].fn++});
  if(JSON.stringify(expected)===JSON.stringify(actual))rowCorrect++;
  console.log(`${row.id}\t${expected.join('|')||'clean'}\t${actual.join('|')||'clean'}\t${JSON.stringify(expected)===JSON.stringify(actual)?'OK':'MISMATCH'}`);
}
let TP=0,FP=0,FN=0;
for(const label of labels){const s=score[label];TP+=s.tp;FP+=s.fp;FN+=s.fn;const p=s.tp+s.fp?s.tp/(s.tp+s.fp):1,r=s.tp+s.fn?s.tp/(s.tp+s.fn):1;console.log(`LABEL\t${label}\tTP=${s.tp}\tFP=${s.fp}\tFN=${s.fn}\tprecision=${p.toFixed(4)}\trecall=${r.toFixed(4)}`)}
const precision=TP+FP?TP/(TP+FP):1,recall=TP+FN?TP/(TP+FN):1,accuracy=rowCorrect/rows.length;
console.log(`GLOBAL\tTP=${TP}\tFP=${FP}\tFN=${FN}\tprecision=${precision.toFixed(4)}\trecall=${recall.toFixed(4)}\trow_accuracy=${accuracy.toFixed(4)}`);
if(FP||FN||rowCorrect!==rows.length)process.exitCode=1;
