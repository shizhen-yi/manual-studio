'use strict';
// Each input already has a resolved draft. The comparator assumes export implies approval.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const G=require('../../gate.js'), E=require('../../engine.js');
const file=n=>path.join(__dirname,n);
const hash=n=>createHash('sha256').update(fs.readFileSync(file(n))).digest('hex');
const data=JSON.parse(fs.readFileSync(file('fixtures.json'),'utf8'));
const frozen=JSON.parse(fs.readFileSync(file('checksums.json'),'utf8'));
for(const [name,digest] of Object.entries(frozen))assert.equal(hash(name),digest,name+' changed');
const outcomes=[];
function compare(id,audit,receipts,expected,expectedEvent){
 const kept=audit.fields.filter(f=>f.value!==null);
 // Same post-resolution test as the UI. Refuse to compare an invalid input.
 const exportable=kept.length>0&&kept.every(f=>E.inspect({id:f.id,...f.source,
   draft:f.value,draft_version:f.source.version,draft_page:f.source.page}).length===0);
 assert.equal(exportable,true,id);
 let s=G.create(audit,data.batch);
 for(const r of receipts)s=G.receive(s,r);
 const result=G.report(s);
 if(expectedEvent)assert.equal(s.history.at(-1).code,expectedEvent,id);
 outcomes.push({id,expected,exportable,ready:result.ready,issues:result.issues});
 assert.equal(result.ready,expected,id);
}
for(const id of Object.keys(data.audits))compare(id,data.audits[id],data.replies[id],data.expected[id]);
const input=data.audits.v2_clean, [first,...others]=data.replies.v2_clean;
const rejection={...first,decision:'reject',note:'Reviewer disputes the packaging claim'};
const approval={...first,note:'Updated packaging now verified'};
compare('missing_review',input,others,false);
compare('object_then_resolve',input,[...others,rejection,approval],true);
compare('revoke',input,[...others,first,rejection],false);
compare('replay_after_revoke',input,[...others,first,rejection,first],false,'DUPLICATE_RECEIPT');
for(const [id,patch,code] of [
 ['old_batch',{batch:'LOT-07'},'BATCH'],['old_version',{version:'SPK-2024.06'},'WRONG_VERSION'],
 ['wrong_page',{page:'8'},'WRONG_PAGE'],['wrong_claim',{id:'N1'},'UNKNOWN_ID']
])compare(id,input,[...others,{...first,...patch}],false,code);
for(const lang of ['en','zh'])for(const group of ['A','B','C']){
 const id='speaker-'+lang+'-'+group;
 const rows=E.parse(fs.readFileSync(file(id+'.csv'),'utf8'));
 const version=rows[0].version;
 assert.equal(rows.filter(r=>E.inspect(r).length>0).length,group==='A'?1:0);
 const fields=rows.map(r=>({id:r.id,label:r.label,initial:{value:r.draft,version:r.draft_version,page:+r.draft_page},
   source:{cell:r.id,version,value:r.value,page:+r.page,quote:r.quote},flags:E.inspect(r),value:r.value,
   resolution:group==='A'&&r.id==='A1'?'adopt':'match',reviewNote:''}));
 const receipts=rows.map(r=>({batch:data.batch,version,id:r.id,page:r.page,decision:'approve',
   reviewer:'Synthetic reviewer',note:'Simulated agreement, including an incorrect approval in B'}));
 compare(id,{schema:1,simulation:true,input:'imported_csv',version,fields},receipts,group!=='B');
}
const score=key=>({
 unsafeAllowed:outcomes.filter(x=>!x.expected&&x[key]).length,
 validBlocked:outcomes.filter(x=>x.expected&&!x[key]).length
});
const results={dataset:data.dataset,blockedExpected:outcomes.filter(x=>!x.expected).length,
 allowedExpected:outcomes.filter(x=>x.expected).length,exportOnly:score('exportable'),review:score('ready'),outcomes};
const text=JSON.stringify(results,null,2)+'\n';
if(process.argv.includes('--write'))fs.writeFileSync(file('results.json'),text);
else assert.equal(text,fs.readFileSync(file('results.json'),'utf8'));
console.log('Synthetic release cases',outcomes.length,'expected holds',results.blockedExpected,
 'expected passes',results.allowedExpected,'export only',results.exportOnly,'review',results.review);
