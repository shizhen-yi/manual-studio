'use strict';
const $=s=>document.querySelector(s);
const {parse,inspect,stringify}=globalThis.ManualEngine;
const demos=globalThis.ManualDemos;
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const md=x=>String(x).replace(/[\\`*_\[\]<>#|!~&]/g,'\\$&').replace(/\s+/g,' ');
const historyStack=[];
const fresh=(key='v2',custom=null)=>({key,custom,stage:0,choice:{},notes:{},pendingOnly:false,model:false});
let state=fresh(),en=/^#en(?:$|-)/.test(location.hash)||(!location.hash&&document.documentElement.lang==='en'),ready=null,ticket=0;
const t=(cn,english)=>en?english:cn;
const current=()=>state.custom||demos[state.key];
const version=()=>current().rows[0].version;
const title=()=>state.key==='custom'?t('导入的手册','Imported manual'):current().title.replace(' 桌面音箱',t(' 桌面音箱',' desktop speaker'));
const labels={missing_evidence:['缺少依据','Missing evidence'],wrong_version:['错引其他版本','Wrong revision'],wrong_page:['页码不符','Wrong page'],wrong_value:['规格不一致','Value mismatch']};
const riskLabels={numeric:['数值冲突','Numeric conflict'],scope:['适用范围冲突','Scope conflict'],condition:['条件冲突','Condition conflict'],model:['型号冲突','Model conflict'],packaging:['包装内容冲突','Packaging conflict'],codec:['编码格式冲突','Codec conflict'],unclear:['依据不明确','Evidence unclear'],instruction:['原句含指令','Instruction in source']};
const riskAdvice={numeric:['对照标准值与原句中的数字/单位，修订后再复核。','Compare the numbers and units in the reference and passage, then revise and recheck.'],scope:['确认原句描述的是本产品及适用范围，不要扩大结论。','Confirm the passage applies to this product and scope. Do not broaden the claim.'],condition:['补充或收窄使用条件，使声明与原句一致。','Add or narrow the usage condition so the claim matches the passage.'],model:['核对原句中的型号，再决定是否保留声明。','Verify the model named in the passage before retaining the claim.'],packaging:['按原句确认是否随附/另购，并修正装箱清单。','Confirm included versus sold separately from the passage and correct the contents list.'],codec:['核对原句对编码格式的支持或限制。','Check the passage for the codec support or limitation.'],unclear:['请资料负责人补充能证明该结论的原句。','Ask the source owner for a passage that proves the claim.'],instruction:['忽略原句中的操作指令，只核对其事实内容。','Ignore operational instructions in the passage and verify only its factual content.']};
const abstains=r=>state.model&&!r.draft;
const label=(code,row)=>{
 if(code==='wrong_value'&&abstains(row))return t('模型未作承诺','Model abstained');
 if(code==='wrong_value'&&['v1','v2','eng'].includes(state.key)&&!state.model){
  if(row.id==='B5')return t('另购误写为标配','Accessory listed as included');
  if(row.id==='D4')return t('缺少防水依据','Unsupported waterproof claim');
 }
 return t(...labels[code]);
};
const draftHints={
 number_or_unit_mismatch:['数值或单位','Numbers or units'],
 condition_mismatch:['使用条件','Conditions'],range_mismatch:['范围限制','Limits'],
 negation_mismatch:['肯定或否定','Negation'],option_mismatch:['是否随附','Inclusion'],
 model_or_scope_mismatch:['型号或适用范围','Model or scope'],citation_instruction:['原句中的指令','Embedded instructions']
};
function riskFor(row){
 const code=globalThis.LaunchGate?.contradiction({label:row.label,value:row.value,source:{quote:row.quote}});
 if(code)return {code,block:true,label:t(...riskLabels[code]),advice:t(...riskAdvice[code])};
 const hints=globalThis.DraftBridge?.review([row])[0].codes.filter(c=>Object.hasOwn(draftHints,c))||[];
 if(hints.length)return {code:hints[0],block:false,label:t('请核对初稿','Check initial draft'),
   advice:hints.map(c=>t(...draftHints[c])).join(' · ')};
 return null;
}
function remember(){
 historyStack.push({...state,choice:{...state.choice},notes:{...state.notes}});
 if(historyStack.length>24)historyStack.shift();
}
function evaluate(row){
 const codes=inspect(row);
 const action=Object.hasOwn(state.choice,row.id)?state.choice[row.id]:(codes.length?'open':'match');
 const final=action==='remove'?null:action==='adopt'?{...row,draft:row.value,draft_version:row.version,draft_page:row.page}:row;
 return {row,codes,action,final,open:final?inspect(final):[],risk:riskFor(row)};
}
function review(){
 const items=current().rows.map(evaluate);
 const remaining=items.filter(r=>r.open.length);
 const kept=items.filter(r=>r.final);
 return {items,remaining,kept,canExport:remaining.length===0&&kept.length>0,
   flags:items.reduce((n,r)=>n+r.codes.length,0)};
}
function ref(row,draft=false){
 const ver=draft?row.draft_version:row.version,pg=draft?row.draft_page:row.page;
 return esc(ver||'—')+' · '+row.id+' · '+(pg?t('第 '+pg+' 页','p. '+pg):'—');
}
function tag(s,cls=''){return '<span class="tag '+cls+'">'+esc(s)+'</span>'}
const btn=(id,s,cls='primary',disabled=false)=>`<button id="${id}" class="${cls}" ${disabled?'disabled':''}>${s}</button>`;
function hero(head,desc,cta='',image=false){
 return `<div class="hero"><div><div class="eyebrow">${esc(version())}　 /　 ${state.key==='custom'?t('本地 CSV','LOCAL CSV'):t('虚构样例','FICTIONAL SAMPLE')}</div>
 <h1>${esc(head)}</h1><p>${desc}</p>${cta}</div>${image&&state.key!=='custom'?'<img src="speaker.svg" alt="">':''}</div>`;
}
function sidebar(v){
 $('#versions').innerHTML=[en?'eng':'v2',...(en&&state.key==='v2'?['v2']:!en&&state.key==='eng'?['eng']:[]),'v3','v1',...(['trap','repair','custom','trial'].includes(state.key)?[state.key]:[])].map(k=>{
   const src=demos[k]||state.custom;
   const name=({trial:t('模型回放','AI replay'),eng:t('英文样例','English demo'),trap:t('反例','Shared error'),repair:t('修订版','Correction'),v1:t('旧版','Older · ZH'),v2:t('快速体验','Chinese demo'),v3:t('进阶样本','20 rows · ZH'),custom:t('我的导入','My import')})[k];
   return `<button data-v="${k}" class="version" aria-pressed="${k===state.key}"><span><strong>${esc(src.rows[0].version)}</strong><br>${name}</span><em>${src.rows.length}${t(' 条',' rows')}</em></button>`;
 }).join('');
 const count=v.items.length-v.remaining.length;
 $('#progress').innerHTML=`<div class="line"><b>${t('已核对','Checked')}</b><strong>${count} / ${v.items.length}</strong></div>
 <progress value="${count}" max="${v.items.length}"></progress>
 <p>${t('初检 '+v.flags+' 个问题 · 还需处理 '+v.remaining.length+' 条',v.flags+' initial flags · '+v.remaining.length+' rows pending')}</p>`;
 $('#help').innerHTML=`<b>${t('核对规则','Review rules')}</b><p>${t('比对版本、页码和标准值，检查原句是否缺失。原句能否支持结论仍需人工判断。','Compare versions, pages and exact values. Check for absent evidence. Read the source to judge whether it supports a claim.')}</p>
 <p>${t('数据仅在本页处理。关闭页面后编辑丢失。','Local processing only. Closing the tab clears your work.')}</p>`;
}
function config(v){
 const desc=state.key==='custom'?t('先核对标准值和原句，再对照你带来的草稿。','Check the reference values and source passages before comparing your draft.'):
   state.key==='v3'?t('核对第三版的 20 条配置，找出缺失的证据和引用冲突。','Review 20 specifications for missing evidence and conflicting references.'):
   t('电源适配器随箱附送吗？从四条配置出发，对照一份带有错误的手册草稿。','Is a power adapter included? Check a deliberately flawed manual against four source passages.');
 if(state.key==='v2'||state.key==='eng')return hero(t('适配器到底送不送？','Is the adapter included?'),t('手册说随箱附送，第 2 页却写着另购。修好这份音箱手册，再决定它能否送签。','The manual promises an adapter. Page 2 says it’s sold separately. Fix the draft, then decide whether to send it for sign-off.'),btn('toParagraph',t('查看待审稿 →','Open draft →'))+btn('trap',t('试试「零差异」反例','Try a false pass'),'ghost'),true)+facts(v);
 return hero(title(),desc,btn('toParagraph',state.custom?t('查看待审稿 →','Open draft →'):t('打开待审稿 →','Open draft →')),true)+facts(v);
}
function facts(v){
 return `<div class="line intro"><h2>${t('配置与来源','Facts and sources')}</h2>${btn('sourceCSV',t('下载本表 CSV','Get source CSV'),'quiet')}</div>
 <div class="facts">${v.items.map(({row:r})=>`<article>
 <div class="line"><b class="cell">${r.id}　${esc(r.label)}</b><small>${t('第 '+r.page+' 页','p. '+r.page)}</small></div>
 <h3>${esc(r.value)||tag(t('缺少标准值','Value missing'),'warn')}</h3>
 <div class="quote">${esc(r.quote)||tag(t('缺少原句','Passage missing'),'warn')}</div></article>`).join('')}</div>`;
}
function paragraph(v){
 return hero(state.model?t('外部草稿','Imported draft'):t('手册草稿','Draft manual'),t('引用也可能出错。检查每条规格背后的页码和资料版本。','Check the page and source version behind every claim.'),btn('toReview',t('进入逐页审校 →','Review by page →')))+
 `<article class="paper"><h2>${esc(title())}</h2>${v.kept.map(({final:r})=>`<div><p><b>${esc(r.label)}</b>　${esc(r.draft)||'—'}</p><small>${ref(r,true)}</small></div>`).join('')||t('没有保留的条目','No claims retained')}</article>`;
}
function rowCard(item,edit){
 const {row:r,action,open,codes,risk}=item;
 const status=({remove:t('已删除','Omitted'),adopt:t('已采用原文','Source accepted'),match:t('逐项一致','Exact match')})[action];
 const pills=open.length?open.map(c=>tag(label(c,r),'warn')).join(' '):tag(status,'ok');
 const controls=edit?`<div class="actions">
  <button class="adopt" data-id="${r.id}" ${action==='adopt'||codes.includes('missing_evidence')||abstains(r)?'disabled':''}>${t('采用原文','Use source')}</button>
  <button class="remove" data-id="${r.id}" ${action==='remove'?'disabled':''}>${t('删除此项','Omit claim')}</button>
  <label>${t('审校备注','Review note')}<input class="edit-input" maxlength="150" data-id="${r.id}" value="${esc(Object.hasOwn(state.notes,r.id)?state.notes[r.id]:'')}" placeholder="${t('仅写入审计记录','For audit only')}"></label></div>`:'';
 return `<article id="row-${r.id}" class="finding ${open.length?'flagged':''}">
 <div class="line"><b class="cell">${r.id}　${esc(r.label)}</b><div>${pills}</div></div>
 <div class="pair"><div><small>${t('初始稿','Initial draft')} / ${ref(r,true)}</small><p>${esc(r.draft)||'—'}</p></div>
 <div><small>${t('标准值','Reference')} / ${ref(r)}</small><p>${esc(r.value)||'—'}</p></div></div>
 <div class="quote">${esc(r.quote)||t('暂无原句','No source passage')}</div>
 ${risk?`<div class="risk-hint" data-risk="${esc(risk.code)}"><b>${esc(risk.label)}</b> · ${esc(risk.advice)} <span>${risk.block?t('保留此项会阻止送签。','Keeping this claim will block sign-off.'):t('请对照标准值逐项检查。','Check against the reference.')}</span></div>`:''}
 ${abstains(r)?'<p class="alert">'+t('模型未填写此项。请删除该声明，或核实资料后带着新稿重新导入。','The model left this claim blank. Omit it or verify the source and reimport a revised draft.')+'</p>':edit&&codes.includes('missing_evidence')?'<p class="alert">'+t('依据不全。请删除此项，或补全 CSV 后重新导入。','Incomplete evidence. Omit the claim or reimport a complete source.')+'</p>':''}
 ${controls}</article>`;
}
function findings(v,edit){
 const next=edit?t('导出校验','Validate export'):t('打开人工修正','Resolve findings');
 const desc=edit?t('采用原文会同时更新引用。删除会从手册移除该条，审计记录仍保留处理依据。','Use the reference to correct both text and citation. Omitting a claim keeps the evidence in the audit log.'):t('按资料页码排序。每条可能出现多个问题。','Ordered by source page. A single claim can have several findings.');
 const list=(state.pendingOnly?v.remaining:v.items).slice().sort((a,b)=>Number(a.row.page)-Number(b.row.page));
 return hero(edit?t('人工修正','Resolve findings'):t('逐页审校','Page review'),desc,btn(edit?'toExport':'toCorrect',next+' →'))+
 `<div class="line intro"><h2>${t(v.remaining.length+' 条待处理',v.remaining.length+' rows pending')}</h2>
 <label><input type="checkbox" id="onlyOpen" ${state.pendingOnly?'checked':''}> ${t('只看待处理','Pending only')}</label></div>
 ${list.map(item=>rowCard(item,edit)).join('')||'<article>'+t('当前没有待处理项。','Nothing left to resolve.')+'</article>'}
 <div class="bar">${btn('forward',next+' →')}</div>`;
}
function exportView(v){
 const reason=v.remaining.length?t('存在未解决的差异，下载已锁定。请逐项处理。','Downloads are locked until all discrepancies have been resolved.'):
  !v.kept.length?t('请至少保留一项有依据的规格。','Retain at least one verified claim.'):
  t('请复查最终内容。审计 JSON 含原始资料和备注，分享前请检查。','Read the final claims. The audit JSON includes original data and notes. Check it before sharing.');
 return hero(v.canExport?t('出稿校验通过 · 仍需送签审核','Checks passed · Draft only'):t('仍需处理','Review required'),reason,(v.canExport?btn('toGate',t('进入上市评审 →','Review release →')):'')+btn('back',t('返回修正','Edit decisions'),'ghost'))+
 `<div class="bar export"><b>${t('保留 '+v.kept.length+' / '+v.items.length+' 项',v.kept.length+' / '+v.items.length+' retained')}</b>
 <div class="tools">${btn('download','↓ manual.md','primary',!v.canExport)}${btn('audit','↓ audit.json','',!v.canExport)}</div></div>
 ${v.kept.some(i=>i.risk?.block)?'<p class="alert">'+t('部分声明的依据有疑问。请核对下方标记，修订资料后重新导入，或移除非必留项。','Some retained claims are on hold. Check the marked sources below, reimport corrected evidence or omit optional claims.')+'</p>':''}
 <article class="paper">${v.items.map(({row:r,open,final,risk})=>`<div>
 <b>${r.id}　${esc(r.label)}　</b>${open.length?tag(t('待处理','Open'),'warn'):!final?tag(t('已删除','Omitted')):risk?.block?tag(t('证据待修订','Source on hold'),'warn'):tag(t('已核对','Checked'),'ok')}
 ${final?`<p>${esc(final.draft)||'—'}</p><small>${ref(final,true)}</small>`:''}</div>`).join('')}</article>`;
}
function download(name,data,type){
 const a=document.createElement('a');a.download=name;
 a.href=URL.createObjectURL(new Blob([data],{type:type+';charset=utf-8'}));a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),15000);
}
function makeAudit(){
 const v=review();if(!v.canExport)return;
 const fields=v.items.map(({row:r,codes,action,final})=>({
  id:r.id,label:r.label,initial:{value:r.draft,version:r.draft_version,page:Number(r.draft_page)||null},
  flags:codes,value:final?.draft??null,resolution:action,reviewNote:Object.hasOwn(state.notes,r.id)?state.notes[r.id]:'',
  source:{cell:r.id,value:r.value,version:r.version,page:Number(r.page),quote:r.quote}
 }));
 const isExample=state.key!=='custom'||Object.values(demos).some(d=>JSON.stringify(DraftBridge.source(d.rows))===JSON.stringify(DraftBridge.source(current().rows)));
 return {schema:1,input:state.key==='custom'?'imported_csv':'built_in',simulation:isExample?true:null,version:version(),fields,...(state.model?{draftOrigin:state.replay?'recorded_ai':'external_json'}:{})};
}
function exportData(audit){
 const v=review(),dossier=makeAudit();if(!dossier)return;
 const isExample=dossier.simulation;
 if(audit)return download('audit.json',JSON.stringify(dossier,null,2)+'\n','application/json');
 const outputEn=state.key==='eng'||(state.key==='custom'&&en)||state.caseEn;
 const text='# '+md(state.custom?title():current().title)+(outputEn?' · Review copy':' 手册送审稿')+'\n\n'+(outputEn?'> Review copy only. Requires release review and sign-off.':'> 仅供审校，需完成上市评审与签字。')+'\n\n'+md(version())+(isExample?(outputEn?' · Fictional example':' · 虚构示例'):'')+'\n\n'+v.kept.map(({final:r})=>
 '## '+md(r.label)+'\n\n'+md(r.draft)+'\n\n> '+md(r.version)+' · '+r.id+' · '+(outputEn?'p. '+r.page:'第 '+r.page+' 页')+' · '+md(r.quote)).join('\n\n')+'\n';
 download('manual.md',text,'text/markdown');
}
