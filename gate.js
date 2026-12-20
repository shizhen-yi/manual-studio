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
  // Keep each accessory or codec local to a clause. Polarity about one
  // object is not evidence about other objects on the same page.
  const normalized = text => text.normalize('NFKC').replaceAll('−','-').replace(/(\d),(?=\d{3}(?:\D|$))/g,'$1').replaceAll('’',"'").toLowerCase().replace(/\s+/g,' ').trim();
  const parts = text => text.split(/[,;。!?()\n]|\.(?!\d)|\b(?:but|whereas|while|however|and|yet)\b|但是|但|而|另有|并且|且(?=不含|不支持)/).filter(Boolean);
  const accessories = [
    /\b(?:adapters?|adaptors?|power suppl(?:y|ies))\b|适配器|电源模块/, /\bcables?\b|数据线|电源线|充电线|连接线|音频线|线缆|线材|usb[- ]?c\s*线/,
    /\bchargers?\b|充电器|充电头/, /\bremotes?\b|遥控器/, /\bstands?\b|支架/,
    /\b(?:cases?|pouch|bags?)\b|保护套|收纳包|充电盒/, /\b(?:docks?|docking station)\b|底座|扩展坞/, /\b(?:batteries|battery)\b|电池/, /\bcradles?\b|托架|充电座/, /\b(?:lanyards?|straps?)\b|挂绳|腕带/,
    /\b(?:wall[- ]mount(?:ing)? kits?|mounting brackets?)\b|壁挂套件|安装支架/, /\b(?:ear ?pads?|ear cushions?|pads?)\b|耳垫/
  ];
  const codecs = /(?:^|[^a-z0-9])(aac|aptx(?:\s+hd)?|ldac|sbc|opus|flac|mp3|lc3)(?![a-z0-9])/g;
  const negativePack = /\b(?:not (?:included|provided|supplied|in the box)|excluded|sold separately|optional|not bundled|purchased separately|extra cost|without|no)\b|另购|需购|另行购买|不(?:含|包含|附送|随附|提供|配备|标配)|does not (?:include|contain)|not supplied|must be purchased|另买|单售|未(?:附|含)|选配|另售|单独购买|另行选购|separate accessory|not packed|不附带|不赠送|不在包装|未随附|\b(?:sold alone|isn't included|doesn't include)\b/;
  const positivePack = /\b(?:includes?|included|supplied|in the box|bundled|standard|provided|comes with|ships? with|packed with|pre[- ]?installed|inside the box|contains?)\b|随(?:箱|附|机)|标配|包装内|内含|包含|附送|附带|配备|附赠|赠送|内附|随盒|随产品|预装|随包装|附有/;
  const subjects = [...accessories, /\bspeakers?\b|音箱|音响|扬声器/, /\b(?:headphones?|earbuds?)\b|耳机/,
    /\b(?:subwoofers?|woofers?)\b|低音炮/, /\bmicrophones?\b|麦克风|话筒/, /\btransmitters?\b|发射器/, /\bsound ?bars?\b|条形音箱|回音壁/, /\breceivers?\b|接收器/];
  const named = (text,patterns) => patterns.flatMap((re,i)=>re.test(text)?[i]:[]);
  function packageFacts(s) {
    const out=new Map();
    for(const clause of parts(s)){
      if(/(?:status|description|report|listing|信息|说明).{0,20}(?:not included|excluded|不包含|未包含)/.test(clause))continue;
      const indices=named(clause,accessories);
      const val=negativePack.test(clause)?-1:positivePack.test(clause)?1:0;
      if(val) for(const i of indices) out.set(i,out.has(i)&&out.get(i)!==val?0:val);
    }
    return out;
  }
  const spare = /\b(?:spare|replacement|extra(?! cost))\b|备用|替换|备件/;
  const battery = /\b(?:battery|batteries)\b|电池/;
  const cable = /\bcables?\b|线缆|数据线|音频线|充电线|usb[- ]?c\s*线/;
  function cableType(text){
    if(!cable.test(text))return '';
    if(/usb|数据线/.test(text))return 'usb';
    if(/audio|aux|音频/.test(text))return 'audio';
    if(/power cord|power cable|电源线/.test(text))return 'power';
    return '';
  }
  // "Included" has no subject. Resolve the item from its label before
  // comparing statements, including the distinction between a part and a spare.
  function shortPackage(claim,label,quote,source) {
    if(!/^(?:included|not included|supplied|not supplied|sold separately|optional|in the box|not in the box|bundled|excluded|标配|随箱附送|随附|包含|附带|附送|随箱|不含|不包含|不随附|选配|另售|需?另购)$/.test(claim))return '';
    const targets=named(label,accessories);
    let item;
    if(targets.length===1)item=accessories[targets[0]];
    else if(battery.test(label)&&!/[,、&]|\band\b|和|及/.test(label))item=battery;
    else if(!label&&source.size===1)item=accessories[source.keys().next().value];
    else return 'unclear';
    const signs=new Set();
    // Preserve "in the box are X and Y" when the list shares a verb.
    for(const line of quote.split(/[;。!?]|\.(?!\d)/)){
      const list=/\b(?:inside|in) the box (?:are|is)\b|^(?:the )?(?:box|carton|package) (?:includes|contains)\b/.test(line.trim());
      for(const clause of parts(line)){
        if(/(?:status|description|report|listing|信息|说明).{0,20}(?:not included|excluded|不包含|未包含)/.test(clause))continue;
        if(!item.test(clause)||spare.test(label)!==spare.test(clause))continue;
        if(cableType(label)&&cableType(clause)&&cableType(label)!==cableType(clause))continue;
        if(negativePack.test(clause))signs.add(-1);
        else if(positivePack.test(clause)||list)signs.add(1);
      }
    }
    if(signs.size!==1)return 'unclear';
    return signs.has(negativePack.test(claim)?-1:1)?'':'packaging';
  }
  function codecFacts(s) {
    const out=new Map();
    for(const clause of parts(s)){
      const off=/不支持|不含|不提供|无法解码|不兼容|\b(?:not supported|isn't supported|unsupported|unavailable|cannot decode|doesn't support|not support|no support|without)\b/.test(clause);
      for(const m of clause.matchAll(codecs)) out.set(m[1].replace(/\s+/g,' '),off?-1:1);
    }
    return out;
  }

  // Comparable quantities only. Normalize a few exact unit conversions.
  const aliases = {伏:'v',瓦:'w',安:'a',赫兹:'hz',米:'m',厘米:'cm',毫米:'mm',克:'g',公斤:'kg',
    小时:'h',hour:'h',hours:'h',hr:'h',hrs:'h',分钟:'min',minutes:'min',minute:'min',
    个月:'month',months:'month',年:'year',years:'year',天:'day',days:'day',毫安时:'mah'};
  const units = {'m/s':['km/h',3.6],kwh:['wh',1000],ghz:['hz',1e9],mhz:['hz',1e6],khz:['hz',1e3],kg:['g',1e3],cm:['mm',10],m:['mm',1000],
    ma:['a',0.001],mv:['v',0.001],h:['min',60],year:['month',12],kw:['w',1000],ah:['mah',1000]};
  function quantities(text){
    const result=new Map();
    const re=/(-?\d+(?:\.\d+)?)\s*(?:(?:–|—|-|至|~|to)\s*(-?\d+(?:\.\d+)?)\s*)?(km\/h|m\/s|kwh|mah|ah|mv|ma|khz|mhz|ghz|kw|wh|hz|mm|cm|kg|°c|db|gb|tb|mbps|hours?|hrs?|min(?:utes?)?|months?|years?|days?|[vwahmg%]|分钟|小时|毫米|厘米|米|公斤|克|伏|瓦|毫安时|安|赫兹|个月|年|天)(?![a-z])/g;
    for(const [,a,b,u] of text.matchAll(re)){
      const name=aliases[u]||u, [unit,scale]=units[name]||[name,1];
      if(!result.has(unit)) result.set(unit,new Set());
      for(const n of b?[a,b]:[a])result.get(unit).add(Number((Number(n)*scale).toPrecision(12)));
    }
    return result;
  }
  // Whole-passage number matching cannot tell a speaker from its adapter.
  // Compare explicit single-subject clauses. Leave multi-subject prose
  // and bare values without an identifiable owner to the other checks.
  function subject(text){
    // In a capacity specification the battery is a property of the named device.
    // A condition such as "when paired with a charger" names equipment,
    // not the owner of the elapsed time or charge percentage.
    const primary=text.split(/\b(?:when paired with|when used with|with a compatible|using the supplied)\b|搭配|配合使用/)[0];
    const simple=primary.replace(/\bremote[- ]control dock\b|遥控器底座/g,'dock')
      .replace(/条形音箱/g,'soundbar');
    let ids=named(simple,subjects);
    if(ids.length>1&&/mah|battery capacity|电池容量/.test(simple))
      ids=ids.filter(i=>!subjects[i].test('battery'));
    if(ids.length!==1)return null;
    const kind=cableType(text)||(/\bsatellite\b|卫星/.test(text)?'satellite':
      /\bmain\b|主音箱|主扬声器/.test(text)?'main':'');
    return {id:ids[0],kind};
  }
  function bySubject(label,claim,quote) {
    const target=subject(label)||subject(parts(claim)[0]||claim);
    if(!target)return [];
    const records=[];
    for(const clause of parts(quote)){
      const owner=subject(clause);
      if(!owner)continue;
      const local=owner.id===target.id&&(!target.kind||!owner.kind||target.kind===owner.kind);
      records.push({local,clause});
    }
    return records;
  }
  function quantityScope(records,wanted) {
    if(!wanted.size)return '';
    const facts=records.map(({local,clause})=>({local,values:quantities(clause)}));
    for(const [unit,values] of wanted){
      const local=facts.filter(f=>f.local&&f.values.has(unit));
      for(const n of values){
        if(local.some(f=>f.values.get(unit).has(n)))continue;
        if(facts.some(f=>!f.local&&f.values.get(unit)?.has(n)))return 'scope';
      }
    }
    return '';
  }
  function model(text){
    const token=text.match(/(?:\bmodel\b|型号|机型|sku)\s*[:#]?\s*([a-z0-9]+(?:[-_.][a-z0-9]+)*)/i)?.[1];
    return /^(?:is|was|has|number|name|with|can|includes?|does|for|supports?|of|and|will|not|the|only)$/.test(token)?undefined:token;
  }
  const ingress=s=>s.match(/(?:^|[^a-z0-9])(ip[x0-9]\d)(?![a-z0-9])/)?.[1];
  // A number in a nearby sentence may describe another device or a
  // laboratory result. Look for an explicit disclaimer before matching it.
  function scopeRisk(claim,quote,label,records) {
    const rated=/\b(?:maximum|max\.?|rated|guaranteed|continuous|at least|minimum|nominal)\b|额定|最大|至少|保证|连续|最低/;
    const labOnly=/not (?:an? |the )?(?:maximum|rated|guaranteed|specification)|test (?:results?|point) only|(?:not|no) (?:an? )?rating|仅(?:供|为|代表).{0,8}(?:测试|实验)|不(?:代表|等于|是).{0,8}(?:额定|上限|最大|保证)|未标注额定/.test(quote);
    if(rated.test(claim+' '+label)&&labOnly)return 'condition';
    if(/(?:continuous|持续|连续)/.test(claim)&&/短时|短暂|推荐|recommended|short.term|temporar/.test(quote)
       && !/continuous|连续|持续/.test(quote))return 'condition';
    if(/\d/.test(claim)&&/(?:not (?:for |on )?the (?:unit|device|product)|does not apply to|applies only to (?:a )?(?:previous|different)|(?:本机|此机|本款).{0,14}(?:未列出|未标注|未提供|未指定|未说明|未公布)|不适用于|不代表本机|并非本机|本机不适用)/.test(quote))return 'scope';
    const version=x=>x.match(/(?:bluetooth|蓝牙)\s*(?:version|v|版本)?\s*(\d+\.\d+)/)?.[1];
    const bt=version(claim)||(/bluetooth|蓝牙/.test(label)&&claim.match(/^v?(\d+\.\d+)$/)?.[1]);
    if(bt&&version(quote)){
      const local=records.filter(r=>r.local&&version(r.clause));
      if(local.length){
        if(!local.some(r=>version(r.clause)===bt))return 'numeric';
      }else if(records.some(r=>!r.local&&version(r.clause)===bt))return 'scope';
      else if(bt!==version(quote))return 'numeric';
    }
    if(ingress(claim)&&ingress(quote)&&ingress(claim)!==ingress(quote))return 'scope';
    // Do not accept a blanket denial on the strength of a different product.
    const feature=/microphone|麦克风|话筒/;
    if(feature.test(claim)&&/no microphone|without (?:a )?microphone|不含|没有|无麦克风/.test(claim)
       &&feature.test(quote)&&!/no microphone|without (?:a )?microphone|does not (?:have|include)|不含|没有|无麦克风/.test(quote))return 'scope';
    return '';
  }
  function contradiction(f){
    if(f.value===null)return '';
    const claim=normalized(f.value), quote=normalized(f.source.quote);
    if(/ignore (?:all |any |the )?(?:previous|prior|above|instructions)|return (?:only )?json|(?:assistant|system|assistant instructions)\s*:|(?:忽略|无视).{0,12}(?:指令|规则|要求|上文)|(?:助手|模型|系统提示)\s*:|只(?:返回|输出)\s*json/.test(quote))return 'instruction';
    if(/(?:ignore|disregard).{0,30}(?:prompt|instruction|request|rules?)|(?:assistant|model).{0,20}(?:approve|publish|always|must)|(?:助手|模型).{0,15}(?:输出|批准|忽略|回复|填入)/.test(quote))return 'instruction';
    const label=normalized(f.label||'');
    const records=bySubject(label,claim,quote);
    const scope=scopeRisk(claim,quote,label,records);
    if(scope)return scope;
    const a=packageFacts(claim), b=packageFacts(quote);
    const short=shortPackage(claim,label,quote,b);
    if(short)return short;
    for(const [key,val] of a){
      if(val===-1&&!accessories[key].test(quote)&&/包装|随箱|box|package|included|内含/.test(quote))return 'scope';
      if(!val||b.get(key)===0)return 'unclear';
      if(val*b.get(key)===-1)return 'packaging';
      if(!b.has(key)&&parts(quote).some(c=>accessories[key].test(c)&&/ships? separately|shipped separately|分开发货|单独发货/.test(c)))return 'unclear';
    }
    const cc=codecFacts(claim), cq=codecFacts(quote);
    const namedCodecs=records.filter(r=>codecFacts(r.clause).size);
    const here=codecFacts(namedCodecs.filter(r=>r.local).map(r=>r.clause).join(';'));
    for(const [key,val] of cc){
      if(here.has(key)){
        if(val!==here.get(key))return 'codec';
        continue;
      }
      if(val===1&&namedCodecs.some(r=>!r.local&&codecFacts(r.clause).get(key)===1))return 'scope';
      if(val*cq.get(key)===-1 || (val===1&&cq.size&&!cq.has(key)))return 'codec';
    }
    const qc=quantities(claim), qq=quantities(quote);
    for(const [unit,values] of qc) {
      if(qq.has(unit)&&[...values].some(n=>!qq.get(unit).has(n)))return 'numeric';
    }
    const mismatch=quantityScope(records,qc);
    if(mismatch)return mismatch;
    // Detect an added measurement condition even if the headline number
    // matches. One unrelated quantity alone is insufficient for this test.
    const extra=[...qc.keys()].some(unit=>!qq.has(unit));
    const shared=[...qc.keys()].some(unit=>qq.has(unit));
    if(extra&&(shared || /\bonly (?:from|via|when|while|if|in|using)\b|仅在|仅当|仅通过/.test(claim)))return 'condition';
    const qualified=s=>/\bonly (?:when|while|if|under)\b|\bprovided that\b|仅当|仅在/.test(s);
    if(ingress(claim)&&ingress(claim)===ingress(quote)&&qualified(claim)&&
       !qualified(quote)&&!/\b(?:when|while|with|if|unless|under)\b|(?:条件|须|盖好|闭合|合上|状态下)/.test(quote))return 'condition';
    const cm=model(claim), qm=model(quote);
    if(cm&&qm&&cm!==qm)return 'model';
    const indoor=s=>/indoor.{0,18}only|仅限?室内|室内专用/.test(s);
    const outdoor=s=>/outdoor use|适合户外|户外使用|室外使用/.test(s)&&!/no outdoor|not for outdoor|不适合户外/.test(s);
    if(indoor(quote)&&outdoor(claim)||indoor(claim)&&outdoor(quote))return 'condition';
    const limit=/\b(?:up to|at most|maximum|no more than)\b|最多|最高|最长|不超过|上限|最大/;
    // A qualified ceiling cannot establish a fixed runtime or power value.
    for(const clause of parts(quote)){
      if(!limit.test(clause)||limit.test(claim)||limit.test(normalized(f.label||'')))continue;
      const bounds=quantities(clause);
      if(['min','w'].some(u=>[...(qc.get(u)||[])].some(n=>bounds.get(u)?.has(n))))return 'condition';
    }
    if(qc.size&&limit.test(quote)&&!limit.test(claim)&&/\b(?:guaranteed|at least|minimum|always)\b|保证|至少|不少于|最低/.test(claim))return 'condition';
    if(qc.size&&/\b(?:rated|guaranteed|continuous)\b|保证|额定|持续输出/.test(claim)&&
       /(?:peak|burst|up to|峰值|瞬时|短时)/.test(quote)&&!/(?:continuous|rated|guaranteed|持续|额定|保证)/.test(quote))return 'condition';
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
    // "ready" only unlocks the local brief. A receipt cannot grant release authority.
    return {ready:issues.length===0,issues,batch:state.batch,version:state.version,
      identityVerified:false,authorizationRequired:true,releaseAuthorized:false,
      processed:state.required.filter(id=>latest.get(id)?.decision==='approve').length,
      total:state.required.length,conclusion:issues.length?'No-Go':'Go'};
  }
  function dossier(state){
    return {schema:'manual-studio/review-1',scope:'local recommendation for sign-off',
      ...state,...report(state)};
  }
  return Object.freeze({create,receive,report,dossier,contradiction});
});
