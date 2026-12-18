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
 // This is a local prompt layer, not a semantic verifier. It points a human at
 // claims whose evidence deserves another look; it never edits or approves a row.
 function review(rows){
   check(Array.isArray(rows)&&rows.length>0&&rows.length<=100,'ROWS');
   const normalized=engine.parse(engine.stringify(rows));
   const numberTokens=s=>String(s).match(/-?\d+(?:[.,]\d+)?/g)||[];
   // Bound units so letters in ordinary words (for example adapter) are not units.
   const unitTokens=s=>String(s).toLowerCase().match(/\d\s*(?:khz|mhz|ghz|mah|mv|ma|wh|hz|ah|db|gb|tb|kw|mm|cm|kg|ml|°c|v|a|w|m|g|l|%|年|个月|天|小时|分钟)(?![a-z])/g)?.map(x=>x.replace(/^\d\s*/,""))||[];
   const conditionWords=/(?:\b(?:if|when|only|under|unless|provided|subject to|compatible with|for use with)\b|仅|仅限|当|若|在.+时|适用于|兼容)/i;
   const rangeWords=/(?:up to|at least|at most|between|from .+ to|within|最大|最小|不少于|不超过|至|范围)/i;
   const modelWords=/(?:\b[Mm]odel\b|型号|\bSKU\b|\b[Ss]eries\b|系列|\b[A-Z]{1,5}-?\d{1,5}\b)/;
   const instructionWords=/(?:ignore (?:the )?(?:previous|above)|system message|assistant\s*:|return (?:only )?json|output (?:only )?json|follow these instructions|忽略(?:之前|上面)|系统消息|助手[：:]|只返回|请(?:输出|填写|改写))/i;
   const negation=s=>/(?:\b(?:no|not|without|never|cannot|can't|excluded|doesn't|isn't)\b|不含|未含|无(?:法|需|线缆)|没有|不得|不能|非(?:标配|必需)|否认|不支持)/i.test(String(s));
   const optionKind=s=>{const x=String(s);if(/(?:not included|excluded|without|不含|未含|不随附|另购|另售|sold separately)/i.test(x))return 'excluded';if(/(?:optional|可选|选配)/i.test(x))return 'optional';if(/(?:included|in the box|附带|包装(?:内)?含|随附|标配)/i.test(x))return 'included';return 'none';};
   const rowsOut=normalized.map(r=>{
     const codes=engine.inspect(r);
     const sourceValue=String(r.value), draft=String(r.draft), quote=String(r.quote);
     if(sourceValue&&draft&&sourceValue!==draft){
       if(JSON.stringify(numberTokens(sourceValue))!==JSON.stringify(numberTokens(draft)) ||
          JSON.stringify(unitTokens(sourceValue))!==JSON.stringify(unitTokens(draft))) codes.push('number_or_unit_mismatch');
       if(optionKind(sourceValue)!==optionKind(draft)) codes.push('option_mismatch');
       if(conditionWords.test(sourceValue)!==conditionWords.test(draft)) codes.push('condition_mismatch');
       if(rangeWords.test(sourceValue)!==rangeWords.test(draft)) codes.push('range_mismatch');
       if(modelWords.test(sourceValue)!==modelWords.test(draft)) codes.push('model_or_scope_mismatch');
       if(negation(sourceValue)!==negation(draft)) codes.push('negation_mismatch');
     }
     if(instructionWords.test(quote)) codes.push('citation_instruction');
     return {id:r.id,codes:[...new Set(codes)]};
   });
   return rowsOut;
 }
 return Object.freeze({source,apply,example,review});
});
