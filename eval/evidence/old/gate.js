// Candidate review, not a publishing client. Receipts are unverified local records.
(function (root, factory) {
  const common = typeof module !== 'undefined' && module.exports;
  const api = factory(common ? require('./engine.js') : root.ManualEngine);
  if (common) module.exports = api;
  root.LaunchGate = api;
})(globalThis, function (engine) {
  'use strict';
  const known = new WeakSet();
  const mandatory = ['B5', 'D4'];
  const hasPolicy = version => ['SPK-2025.02', 'SPK-2024.06'].includes(version);
  const keys = ['batch','version','id','page','decision','reviewer','note'];
  const valid = (x,n) => typeof x === 'string' && x.trim().length > 0 &&
    x.trim() === x && Array.from(x).length <= n && !/[\p{Cc}\p{Cf}]/u.test(x);
  const check = (ok,code) => { if(!ok) throw Object.assign(new Error(code),{code}); };
  const freeze = obj => {
    if(obj && typeof obj === 'object' && !Object.isFrozen(obj)) {
      for (const value of Object.values(obj)) freeze(value);
      Object.freeze(obj);
    }
    return obj;
  };
  const remember = state => { known.add(state); return freeze(state); };
  function create(audit,batch){
    check(valid(batch,36) && /^LOT-[A-Z0-9][A-Z0-9_-]{0,31}$/.test(batch),'BATCH');
    check(audit?.schema === 1 && Array.isArray(audit.fields) &&
      audit.fields.length > 0 && audit.fields.length <= 100,'AUDIT_INVALID');
    const original = audit.fields.map(f=>{
      const s=f?.source, d=f?.initial;
      check(s && d && s.cell===f.id && s.version===audit.version &&
        Number.isSafeInteger(s.page) && s.page>0 &&
        (d.page===null || (Number.isSafeInteger(d.page) && d.page>0)) &&
        [f.id,f.label,s.value,s.version,s.quote,d.value,d.version].every(x=>typeof x==='string' && x===x.trim()) &&
        typeof f.reviewNote==='string' && f.reviewNote.length<=150,'SOURCE_INVALID');
      return {id:f.id,label:f.label,value:s.value,version:s.version,page:String(s.page),
        quote:s.quote,draft:d.value,draft_version:d.version,draft_page:d.page===null?'':String(d.page)};
    });
    const rows=engine.parse(engine.stringify(original));
    const fields=rows.map((r,i)=>{
      const f=audit.fields[i], flags=engine.inspect(r);
      check(JSON.stringify(flags)===JSON.stringify(f.flags),'AUDIT_FLAGS');
      if(f.resolution==='remove')check(f.value===null,'BAD_REMOVAL');
      else {
        check(!(['external_json','recorded_ai'].includes(audit.draftOrigin)&&!r.draft),'ABSTENTION');
        check(f.resolution==='adopt'||(f.resolution==='match'&&!flags.length),'UNPROCESSED');
        check(!flags.includes('missing_evidence') && f.value===r.value,'UNPROVEN_VALUE');
      }
      return {id:r.id,label:r.label,initial:{value:r.draft,version:r.draft_version,page:f.initial.page},
        source:{cell:r.id,value:r.value,version:r.version,page:f.source.page,quote:r.quote},
        flags,resolution:f.resolution,value:f.value,reviewNote:f.reviewNote};
    });
    const fixed=hasPolicy(audit.version);
    // Imported data cannot obtain a lighter review by reusing a sample version.
    const required=new Set(fixed?mandatory:[]);
    for(const f of fields){
      if(f.value!==null && (contradiction(f) || !fixed || audit.input!=='built_in' || !['C7','B2'].includes(f.id)))required.add(f.id);
    }
    return remember({batch,version:audit.version,fields,required:[...required],
      simulation:audit.simulation===true,draftOrigin:['external_json','recorded_ai'].includes(audit.draftOrigin)?audit.draftOrigin:'sheet',
      history:[],receipts:[]});
  }
  // Match explicit wording for the two sample commitments. Unknown means no
  // automatic veto. A reviewer still has to read the supporting text.
  const normalized=text=>text.normalize('NFKC').replaceAll('’',"'").toLowerCase().replace(/\s+/g,' ').trim();
  function adapter(text,short=false){
    if (/\badapter (?:is |was )?(?:not included|excluded|sold separately)|\badapter isn't included|\bno (?:power )?adapter (?:is )?included|适配器(?:需|须)?(?:另购|另行购买)|(?:不含|不包含|不附送)(?:电源)?适配器/.test(text))return -1;
    if (/\badapter (?:is )?(?:included|supplied)\b|(?:标配|随箱附送)(?:电源)?适配器|适配器(?:随箱附送|为标配)/.test(text))return 1;
    if(short && /^(?:included|随箱附送)[.!。]?$/.test(text))return 1;
    if(short && /^(?:sold separately|not included|需另购)[.!。]?$/.test(text))return -1;
    return 0;
  }
  function codec(text){
    if (/\baac (?:is )?(?:unsupported|not supported)\b|\baac isn't supported|\baac support is unavailable|\b(?:does not|doesn't) support aac\b|(?:不支持|不含)\s*aac/.test(text))return -1;
    if (/\baac (?:is )?(?:supported|support)\b|\bsupports? aac\b|^bluetooth [\d.]+[, ]+(?:with )?aac\b|支持\s*aac/.test(text))return 1;
    return 0;
  }
  function contradiction(f){
    if(f.value===null)return '';
    const claim=normalized(f.value), quote=normalized(f.source.quote);
    const a=adapter(claim,true);
    if(a*adapter(quote)===-1)return 'packaging';
    // Shipping separately does not tell us whether the price includes it.
    if(a && !adapter(quote) && /\badapter (?:ships|is shipped) separately/.test(quote))return 'unclear';
    if(codec(claim)*codec(quote)===-1)return 'codec';
    return '';
  }
  const conflict=f=>Boolean(contradiction(f));
  function receive(state,reply){
    check(known.has(state),'INVALID_STATE');
    check(state.history.length<1000,'LOG_FULL');
    const ok=reply && typeof reply==='object' && !Array.isArray(reply) &&
      Object.keys(reply).length===keys.length && keys.every(k=>Object.hasOwn(reply,k) &&
        valid(reply[k],({id:32,reviewer:64,note:300,version:1000})[k]||36)) &&
      ['approve','reject'].includes(reply.decision);
    const r=ok ? Object.fromEntries(keys.map(k=>[k,reply[k]])) : null;
    const f=ok && state.fields.find(x=>x.id===r.id);
    const code=!ok?'REPLY': r.batch!==state.batch?'BATCH':r.version!==state.version?'WRONG_VERSION':
      !f?'UNKNOWN_ID': f.value===null?'OMITTED':r.page!==String(f.source.page)?'WRONG_PAGE':
      state.receipts.some(prior=>keys.every(k=>r[k]===prior[k]))?'DUPLICATE_RECEIPT':
      r.decision==='approve' && conflict(f)?'QUOTE_CONFLICT':'ACCEPTED';
    const event={sequence:state.history.length+1,code,reply:r};
    return remember({...state,history:[...state.history,event],
      receipts:code==='ACCEPTED'?[...state.receipts,r]:state.receipts});
  }
  function report(state){
    check(known.has(state),'INVALID_STATE');
    const issues=[], latest=new Map(state.receipts.map(r=>[r.id,r]));
    const pending=new Set(state.required);
    for(const f of state.fields){
      if(f.value===null)continue;
      const id=f.id, r=latest.get(id);
      if(conflict(f))issues.push({code:'QUOTE_CONFLICT',id});
      else if(r?.decision==='reject')issues.push({code:'REJECTED',id});
      else if(!r && pending.has(id))issues.push({code:'UNPROCESSED',id});
      pending.delete(id);
    }
    for(const id of pending)issues.push({code:'REQUIRED_ITEM',id});
    if(!state.fields.some(f=>f.value!==null))issues.push({code:'EMPTY',id:''});
    return {ready:issues.length===0,issues,batch:state.batch,version:state.version,
      processed:state.required.filter(id=>latest.get(id)?.decision==='approve').length,
      total:state.required.length,conclusion:issues.length?'No-Go':'Go'};
  }
  function dossier(state){
    return {schema:'manual-studio/review-1',scope:'local recommendation for sign-off',identityVerified:false,
      ...state,...report(state)};
  }
  return Object.freeze({create,receive,report,dossier,contradiction});
});
