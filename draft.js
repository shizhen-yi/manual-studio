// Keep source fields outside the answer contract. Responses are inert data.
(function(root,factory) {
 const common=typeof module!=='undefined'&&module.exports;
 const api=factory(common?require('./engine.js'):root.ManualEngine);
 if(common)module.exports=api;
 root.DraftBridge=api;
})(globalThis,function(engine){
 'use strict';
 const fields=['id','label','value','version','page','quote'];
 function check(ok,code,message){
   if(!ok)throw Object.assign(new Error(message||code),{code});
 }
 function source(rows){
   check(Array.isArray(rows)&&rows.length>0&&rows.length<=100,'ROWS');
   const input=rows.map(row=>{
     check(fields.every(k=>typeof row?.[k]==='string'),'SOURCE');
     return Object.fromEntries(fields.map(k=>[k,row[k]]));
   });
   engine.stringify(input);
   return {format:'manual-draft/source-1',rows:input};
 }
 function apply(rows,text){
   const base=source(rows).rows;
   check(typeof text==='string'&&new TextEncoder().encode(text).length<=262144,'INPUT');
   let doc;
   try{doc=JSON.parse(text)}catch{check(false,'JSON')}
   check(doc?.format==='manual-draft/answer-1'&&Array.isArray(doc.rows)&&Object.keys(doc).length===2,
     'FORMAT','unexpected answer format');
   check(doc.rows.length===base.length,'ROWS');
   const proposals=new Map();
   for(const a of doc.rows){
     check(a && Object.keys(a).length===4 &&
       ['id','draft','draft_version','draft_page'].every(k=>Object.hasOwn(a,k)&&typeof a[k]==='string'),'EXTRA');
     check(!proposals.has(a.id),'ID');
     check(!/^[=+@]/.test(a.draft.trim()),'DRAFT','formula-like draft rejected');
     proposals.set(a.id,a);
   }
   const merged=base.map(r=>{
     const a=proposals.get(r.id);
     check(a,'ID');
     check(a.draft_version===r.version&&a.draft_page===r.page,'FACT');
     return {...r,draft:a.draft,draft_version:a.draft_version,draft_page:a.draft_page};
   });
   return engine.parse(engine.stringify(merged));
 }
 function example(rows){
   return {format:'manual-draft/answer-1',rows:source(rows).rows.map((r,i)=>({
     id:r.id,draft:rows[i].draft??r.value,draft_version:r.version,draft_page:r.page
   }))};
 }
 return Object.freeze({source,apply,example});
});
