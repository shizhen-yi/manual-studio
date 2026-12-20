'use strict';
// A separate English source fixture keeps user data unchanged on language switches.
demos.eng={title:'Luma Dock 2',rows:demos.v2.rows.map((r,i)=>{
 const [label,value,draft]=[
  ['Inputs','USB-C audio and Bluetooth'],
  ['Power','USB-C 5V/2A. Power adapter sold separately.','USB-C 5V/2A. Power adapter included.'],
  ['Bluetooth','Bluetooth 5.3 with AAC','Bluetooth 5.0 with AAC'],
  ['Operating environment','For indoor desktop use only.','Waterproof to IP67.']
 ][i];
 return {...r,label,value,draft:draft||value};
})};
let gate=null,snapshot='',lot=8,gateError='',flash='';
const batch=()=> 'LOT-'+String(lot).padStart(2,'0');
const json=data=>JSON.stringify(data,null,2)+'\n';
const saveJSON=(name,data)=>download(name,json(data),'application/json');
function dropGate(){
 if(gate)lot++;
 gate=null;snapshot='';flash='';gateError='';
}
function syncGate(v){
 if(gate && (!v.canExport||snapshot!==json(makeAudit())))dropGate();
 if(state.stage!==5||!v.canExport||gate)return;
 try{
  const a=makeAudit();gate=LaunchGate.create(a,batch());snapshot=json(a);
 }catch(e){gateError=e.code||'AUDIT_INVALID'}
}
function modal(title,body){
 const d=$('#sheet');
 d.innerHTML=`<div class="line"><h2 id="sheetTitle">${title}</h2>${btn('dismiss','×','quiet')}</div>${body}`;
 $('#dismiss').setAttribute('aria-label',t('关闭','Close'));$('#dismiss').onclick=()=>d.close();d.showModal();
}
function showBridge(){
 const rows=current().rows;
 modal(t('把 AI 草稿带回审校台','Bring in a model draft'),`
 <p>${t('下载来源包，检查并脱敏后交给获准使用的模型和 manual-draft 技能。这里不调用模型。来源包不含现有草稿、备注或决定。','Download the sources, remove sensitive content and use the manual-draft skill with an approved model. The package excludes your draft, notes and decisions. This page makes no model calls.')}</p>
 <div class="tools">${btn('sourcePack','↓ source.json','primary')}${btn('formatDemo',t('示例 · 已对齐引用','Example with aligned citations'),'quiet')}</div>
 <label for="response">${t('粘贴模型返回的 JSON','Paste the JSON response')}</label>
 <textarea id="response" autocomplete="off" spellcheck="false" placeholder='{"format":"manual-draft/answer-1","rows":[…]}'></textarea>
 <p>${t('每行只收 id、draft、draft_version 和 draft_page。应用后将重新审校，当前回执不会沿用。','Each row accepts only id, draft, draft_version and draft_page. Applying starts a new review and clears receipts.')}</p>
 <div id="checked" role="status"></div>
 <div class="bar">${btn('testDraft',t('检查草稿','Check draft'),'')}${btn('useDraft',t('确认导入','Import draft'),'primary',true)}</div>`);
 let parsed;
 const clear=()=>{parsed=null;$('#checked').textContent='';$('#useDraft').disabled=true};
 const check=()=>{
  clear();const el=$('#checked');
  try{
   parsed=DraftBridge.apply(rows,$('#response').value);
   el.className='success';
   const draftRisks=parsed.filter(riskFor);
   const blanks=parsed.filter(x=>!x.draft).length;
   el.textContent=t('已绑定 '+rows.length+' 条来源，待核对 '+parsed.filter(x=>inspect(x).length).length+' 条。'+(blanks?'留空 '+blanks+' 条。':'')+'另有 '+draftRisks.length+' 条风险提示。',rows.length+' sources linked. '+parsed.filter(x=>inspect(x).length).length+' rows need review. '+(blanks?blanks+' blank. ':'')+draftRisks.length+' with source or drafting hints.');
   $('#useDraft').disabled=false;
  }catch(e){
   el.className='error';el.textContent=t('导入被拦截，请检查格式、字段和行号。原稿未改动。','Check the schema, fields and row IDs. Original draft unchanged.')+' · '+(e.code||'INVALID');
  }
 };
 $('#sourcePack').onclick=()=>saveJSON('source.json',DraftBridge.source(rows));
 $('#response').oninput=clear;
 $('#formatDemo').onclick=()=>{$('#response').value=json(DraftBridge.example(rows));check()};
 $('#testDraft').onclick=check;
 $('#useDraft').onclick=()=>{
  if(!parsed)return;
  const data={...current(),rows:parsed};
  remember();dropGate();state={...fresh(state.key,data),model:true,caseEn:state.caseEn,prior:state.prior};
  $('#sheet').close();render(2,true);
 };
}
function exampleCase(fixed){
 const source=(fixed?state.caseEn:en)?demos.eng:demos.v2;
 const rows=source.rows.filter(r=>r.id==='B5').map(r=>{
  const wrong=source===demos.eng?'Power adapter included':'标配电源适配器';
  const revision=fixed?'PACK-R2':'PACK-R1';
  return {...r,label:source===demos.eng?'Box contents':'装箱清单',value:fixed?(source===demos.eng?'Power adapter sold separately':'电源适配器需另购'):wrong,
   version:revision,draft:wrong,draft_version:revision};
 });
 const lang=source===demos.eng;
 const previous=fixed&&gate?LaunchGate.dossier(gate):null;
 remember();dropGate();
 state={...fresh(fixed?'repair':'trap',{rows,title:lang?'Luma Dock · Box contents':'Luma Dock · 装箱清单'}),caseEn:lang,prior:previous};
 render(fixed?3:4,true);
}
const problem=code=>({
 BATCH:t('旧批次已隔离','Batch mismatch'),REPLY:t('请写明复核人和理由','Check reviewer and reason'),
 WRONG_VERSION:t('版本不符','Wrong revision'),UNKNOWN_ID:t('未找到声明','Unknown claim'),OMITTED:t('声明已删除','Claim removed'),
 WRONG_PAGE:t('页码不符','Wrong page'),DUPLICATE_RECEIPT:t('重复回执已忽略','Replay ignored'),
 QUOTE_CONFLICT:t('引文待核实','Check the source'),
 REJECTED:t('复核人退回','Reviewer objected'),UNPROCESSED:t('等候原句复核','Awaiting review'),
 REQUIRED_ITEM:t('必留项缺失','Required claim missing'),ACCEPTED:t('已记录','Recorded'),
 EMPTY:t('未保留内容','No content')
})[code]||code;
const riskCopy=code=>[t(...riskLabels[code]),t(...riskAdvice[code])];
function decorate(v){
 const place=$('#content');
 if(state.stage===5&&!gate)place.querySelector('h1').id='verdict';
 if(['trap','repair'].includes(state.key)&&state.stage>=3&&!state.model){
  const isR2=state.key==='repair';
  const step=isR2?(state.stage===5?4:3):(state.stage===5?2:1);
  const messages=t(['两处都写标配。读完第 2 页，再进入上市评审。','原句写明需另购。模拟收到资料负责人修正后的 R2。','采用修订表的原文，核对送审稿。','试一条旧批次回复，再复核本批次的原句。'],['Read page 2, then choose Review release.','The passage says sold separately. Load the corrected sheet R2.','Use the corrected source and check the review copy.','Try a stale reply, then review the current source.']);
  const done=gate&&LaunchGate.report(gate).ready;
  if(state.stage===4 && isR2)messages[step-1]=t('新版送审稿已就绪。点击进入上市评审。','Check the revised draft, then choose Review release.');
  if(!isR2 && state.stage===3)messages[step-1]=t('表格与原句冲突。返回出稿页，进入上市评审。','Return to Export, then choose Review release.');
  place.insertAdjacentHTML('afterbegin',`<div class="walk"><strong>${t('引导演示','Walkthrough')}　${step}/4</strong><span>${done?t('本地复核完成。下载摘要交授权人审阅，或更改结论。','Local review complete. Save the brief for sign-off or revise your decision.'):messages[step-1]}</span></div>`);
 }
 if(state.stage===0){
  if(state.model)place.querySelector('.hero p').textContent=t('当前稿由外部 JSON 导入。标准值、版本和引文保留原样。','The draft came from imported JSON. Source values, revisions and citations are unchanged.');
  if(['trap','repair'].includes(state.key))place.querySelector('.hero p').textContent=t('请比较表格与英文原句。原句决定适配器是否需要另购。','Compare the table to the original English passage before promising an adapter.');
  place.querySelector('.hero').insertAdjacentHTML('afterend',`<div class="path">
  <div><b>01</b> ${t('起草与校对','Draft & verify')}<small>${t('对照标准值、版本和页码','Check values, versions and pages')}</small></div><span>→</span>
  <div><b>02</b> ${t('上市评审','Release decision')}<small>${t('复核原句，隔离旧批次','Read evidence and isolate stale replies')}</small></div></div>`);
 }
 if(state.replay&&[0,1,2].includes(state.stage)){
  place.querySelector('.hero h1').textContent=t('六条规格，AI 只写了两条','Six specs. Two proposed claims.');
  place.querySelector('.hero p').textContent=t('回放一次独立 AI 会话的实际回复。它只收到技能说明与虚构来源，保留了连接方式和尺寸。检查另外四条为何留空。','Replay one saved AI response to the skill and fictional sources. It kept the inputs and dimensions. Inspect the four omissions below. No live inference.');
  place.querySelector('.hero').insertAdjacentHTML('afterend',`<div class="line intro"><b>${t('单次试验 · 回放时不调用模型','Single trial · offline replay')}</b><div class="tools">${btn('savedSource','↓ source.json','quiet')}${btn('savedAnswer','↓ answer.json','quiet')}</div></div>`);
 }
 if(state.stage===4 && v.canExport){
  place.querySelector('.hero p').textContent=state.key==='trap'?
   t('草稿与标准表完全一致。这足以把适配器印成「标配」吗？','The draft matches the sheet. Would you print “included”?'):
   t('可下载送审稿。上市评审会另查必留项与人工回执。审计文件含原稿和备注。','Download a review copy. Required claims and receipts will be checked separately. Audit files include the original draft and notes.');
  if(state.key==='trap')place.querySelector('.hero').insertAdjacentHTML('afterend',`<article class="comparison"><small>${t('标准表和草稿','Reference and draft')} · B5</small><h3>${esc(current().rows[0].value)}</h3><small>${t('原句','Source')} · p. 2</small><p>${esc(current().rows[0].quote)}</p></article>`);
 }
 if(state.stage===3 && state.key==='repair')place.querySelector('.hero p').textContent=t('模拟资料负责人已提供 R2 修订表。按第 2 页原句修正旧稿，进入新批次重新复核。','The simulated source owner supplied R2. Update the old draft from page 2, then review the new batch.');
 if(state.stage===5&&gate){
  const r=LaunchGate.report(gate);
  $('#progress').innerHTML=`<div class="line"><b>${t('必审已确认','Required checks')}</b><strong>${r.processed} / ${r.total}</strong></div><progress value="${r.processed}" max="${r.total||1}"></progress><p>${esc(gate.batch)} · ${r.conclusion}</p>`;
  $('#help').innerHTML=`<b>${t('评审边界','Review scope')}</b><p>${t('回执只记录在当前页，未验证身份。修改送审稿会清空回执。请先存档。','Local, unverified receipts. Save the decision before editing a draft. Edits clear its receipts.')}</p>`;
 }
}


function launchView(v){
 if(!gate)return hero(t('No-Go · 还不能送签','No-Go · Release on hold'),gateError?
  t('无法校验送审记录。请检查资料。','Invalid audit. Check your source data.')+' '+esc(gateError):
  t('先解决草稿中的差异，并至少保留一项有证据的声明。','Resolve the draft and keep at least one supported claim.'),btn('back',t('返回修正','Resolve draft')));
 const r=LaunchGate.report(gate),byId=new Map(gate.receipts.map(x=>[x.id,x]));
 const issues=new Map(r.issues.map(x=>[x.id,x.code]));
 const items=gate.required.map(id=>{
  const f=gate.fields.find(x=>x.id===id),last=byId.get(id);
   const code=issues.get(id),missing=!f||f.value===null,conflict=code==='QUOTE_CONFLICT',risk=(!missing&&LaunchGate.contradiction(f))||'';
  return `<article class="finding ${code?'flagged':''}" id="sign-${id}">
   <div class="line"><b class="cell">${id}　${esc(f?.label)}</b>
   ${tag(code?problem(code):t('已复核','Reviewed'),code?'warn':'ok')}</div>
   ${missing?`<p class="alert">${t('该条必须保留。返回修正页恢复有依据的表述。','This claim is required. Restore its source value before sign-off.')}</p>`:`
   <div class="pair"><div><small>${t('待送签文本','Review copy')}</small><p>${esc(f.value)}</p></div>
   <div><small>${esc(gate.version)} · p. ${f.source.page}</small><p>${esc(f.source.quote)}</p></div></div>
   ${risk?`<p class="alert gate-risk" data-risk="${esc(risk)}"><b>${esc(riskCopy(risk)[0])}</b> · ${esc(riskCopy(risk)[1])} ${t('送签已暂停，请修订后重新送审。','Sign-off paused. Revise and resubmit.')}</p>`:''}
   ${last?`<p class="receipt">${esc(last.reviewer)} · ${last.decision==='approve'?t('同意','Approved'):t('退回','Rejected')} · ${esc(last.note)}</p>`:''}
   <div class="bar"><span>${conflict&&state.key==='trap'?btn('repairCase',t('模拟收到修订表 R2 →','Load corrected sheet R2 →')):''}</span>
   <button class="${conflict?'':'primary'}" data-check="${id}">${conflict?(last?t('已退回 · 补充记录','Rejected · Add note'):t('登记退回','Record rejection')):last?t('更改结论','Revise review'):t('复核原句','Review source')}</button></div>`}
   </article>`;
 }).join('');
 const log=gate.history.slice().reverse().map(x=>`<li><b>${x.sequence.toString().padStart(2,'0')}　${esc(x.reply?.id)}　${problem(x.code)}</b> ${x.reply?esc([x.reply.batch,x.reply.version,'p. '+x.reply.page,x.reply.decision,x.reply.reviewer,x.reply.note].join(' · ')):''}</li>`).join('');
 return `<div class="gateTop ${r.ready?'go':'hold'}">
 <div class="line"><span class="eyebrow">REVIEW　/　${gate.batch}　·　${esc(gate.version)}</span>${tag(t('本地演练','Local exercise'))}</div>
 <h1 id="verdict">${r.ready?t('本地检查完成','Local checks complete'):'No-Go'} <em>${r.ready?t('仍需授权人签字','Authorized sign-off required'):t('暂缓送签','Hold for review')}</em></h1>
 <p>${r.ready?t('回执未核验身份。请将整份手册和评审摘要交给有签字权限的负责人。本地记录不能授权送印。','Reviewer identities are unverified. Send the manual and brief to the authorized reviewer. This record cannot authorize printing.'):
 t(r.issues.length+' 项仍需处理。核对原句含义，证据不足就退回。',r.issues.length+' open. Check meaning against the passage. Reject unsupported claims.')}</p>
 <div class="tools">${btn('record',t('↓ 决策记录','↓ Decision JSON'),'')}${btn('memo',t('↓ 送签摘要','↓ Sign-off brief'),'primary',!r.ready)}${btn('back',t('返回修正','Edit draft'),'quiet')}</div></div>
 <div class="line intro"><h2>${t('关键条款','Required checks')}　${r.processed} / ${r.total}</h2>${btn('stale',t('模拟旧批次回复','Try a stale reply'),'quiet',!gate.fields.some(x=>x.value!==null))}</div>
 <p class="micro">${t('内置前两版必审供电与环境，其余资料逐条复核保留项。规则只识别部分表述，请核实数值、配件与适用对象。回执未核验身份。','Check power and environment for the first two samples, all retained claims otherwise. Rules cover limited phrases. Check which part each value belongs to. Identities are unverified.')}</p>
 ${flash?`<div class="notice" role="status">${esc(flash)}</div>`:''}
 ${items}
 <details ${log?'open':''}><summary>${t('回执记录','Receipt log')} · ${gate.history.length}</summary><ol>${log}</ol></details>
 ${btn('newLot',t('开启新批次','New batch'),'quiet')}`;
}
function postReceipt(reply){
 try{
  gate=LaunchGate.receive(gate,reply);
  const code=gate.history.at(-1).code;
  flash=problem(code)+(code==='ACCEPTED'?'':t(' · 当前结论未变',' · Current decision unchanged'));
 }catch(e){flash=t('记录已满，请存档后开启新批次。','Log full. Save and start a new batch.')}
 render(5,true);
}
function confirmReview(id){
 const f=gate.fields.find(x=>x.id===id);
 const blocked=LaunchGate.report(gate).issues.some(x=>x.id===id&&x.code==='QUOTE_CONFLICT');
 modal(t('复核证据','Check evidence')+' · '+esc(id),`
 <p>${esc(gate.batch)} · ${esc(gate.version)} · p. ${f.source.page}</p>
 <h3>${esc(f.value)}</h3><p class="quote">${esc(f.source.quote)}</p>
 <label>${t('复核人或角色','Reviewer or role')}<input id="reviewer" autocomplete="off" maxlength="64"></label>
 <label>${t('哪句话支持或否定了这个承诺？','Which phrase supports or contradicts the claim?')}<input id="reason" autocomplete="off" maxlength="300"></label>
 <p>${blocked?problem('QUOTE_CONFLICT'):t('请对照原句核实含义。每次更改均会保留。','Check the meaning against the source. Each change stays in the log.')}</p>
 <div class="bar">${btn('reject',t('退回','Reject'),'',true)}${btn('approve',t('确认有据','Approve'),'primary',true)}</div>`);
 const val=k=>$(k).value.trim();
 function update(){
  const invalid=!val('#reviewer')||!val('#reason');
  $('#reject').disabled=invalid;$('#approve').disabled=invalid||blocked;
 }
 $('#reviewer').oninput=update;$('#reason').oninput=update;
 for(const decision of ['approve','reject'])$('#'+decision).onclick=()=>{
  const reply={batch:gate.batch,version:gate.version,id,page:String(f.source.page),decision,reviewer:val('#reviewer'),note:val('#reason')};
  $('#sheet').close();postReceipt(reply);
 };
 $('#reviewer').focus();
}
function guide(){
 modal(t('谁能决定一份手册可以送签？','Who decides when a manual is ready?'),`
 <h3>01　${t('让模型提出候选文字','Let a model propose a draft')}</h3>
 <p>${t('用内置错稿直接体验，或从「接入 AI 草稿」下载事实包，交给获准的模型。导入后先核对版本、页码与标准值。','Start with the flawed sample or export a source pack through AI draft. Check the returned draft against the revision, page and reference value.')}</p>
 <h3>02　${t('让编辑处理差异','Have editors resolve differences')}</h3>
 <p>${t('逐条采用来源，或删除依据不足的声明。出稿后依然可能缺少必须保留的承诺。','Accept a source or omit an unsupported claim. Even a clean draft can omit required content.')}</p>
 <h3>03　${t('让负责人读原句','Put the source in front of the reviewer')}</h3>
 <p>${t('试着删掉 D4，或模拟旧批次回执。决策记录会解释拦截原因。真实签字、版本归档和发布均留在业务流程中。','Remove D4 or try a stale receipt. The decision log explains the hold. Final signatures, archival and publishing stay with the team.')}</p>
 <div class="bar">${btn('quickCase',t('体验「零差异」反例','Try a false pass'))}${btn('openEn',t('载入全英文案例','Load English demo'),'quiet')}</div>`);
 $('#quickCase').onclick=()=>{$('#sheet').close();exampleCase(false)};
 $('#openEn').onclick=()=>{$('#sheet').close();remember();en=true;state=fresh('eng');render(0,true)};
}
function handleLaunch(b){
 if(b.dataset.check){confirmReview(b.dataset.check);return true}
 const key=b.id;
 if(key==='replay'){
  const {input,answer}=en?globalThis.DraftTrialEN:globalThis.DraftTrial;
  const rows=DraftBridge.apply(input.rows,json(answer));
  remember();dropGate();
  state={...fresh('trial',{rows,title:'Luma Dock · AI trial'}),model:true,replay:true,caseEn:en};
  render(2,true);
 }else if(key==='model')showBridge();
 else if(key==='savedAnswer')saveJSON('answer.json',(state.caseEn?globalThis.DraftTrialEN:globalThis.DraftTrial).answer);
 else if(key==='savedSource')saveJSON('source.json',(state.caseEn?globalThis.DraftTrialEN:globalThis.DraftTrial).input);
 else if(key==='guide')guide();
 else if(key==='trap'||key==='repairCase')exampleCase(key==='repairCase');
 else if(key==='record'){
  const dossier=LaunchGate.dossier(gate);
  const evidence=gate.fields.map(f=>{const reason=LaunchGate.contradiction(f);return reason?{id:f.id,reason}:null}).filter(Boolean);
  saveJSON('decision.json',{...dossier,evidence,...(state.key==='repair'&&state.prior?{previousReview:state.prior}:{})});
 }
 else if(key==='memo'&&gate&&LaunchGate.report(gate).ready){
  const lines=['# '+t('本地评审摘要 · 等待授权人签字','Local review brief · Authorized sign-off required'),gate.batch+' · '+md(gate.version),
   t('本地评审建议。身份未经验证，尚未签字或发布。本记录不能授权送印。','Local recommendation. Reviewer identities unverified. Awaiting final approval. This brief cannot authorize printing.'),
   ...gate.fields.map(f=>{
    const last=gate.receipts.filter(r=>r.id===f.id).at(-1);
    const claim=f.value===null?t('已删除','Omitted'):md(f.value)+' · p. '+f.source.page;
    return '## '+f.id+' · '+md(f.label)+'\n\n'+claim+(last?'\n\n'+md(last.reviewer)+' · '+md(last.note):'');
   })];
  download('sign-off.md',lines.join('\n\n')+'\n','text/markdown');
 }else if(key==='stale'){
  const f=gate.fields.find(x=>gate.required.includes(x.id)&&x.value!==null)||gate.fields.find(x=>x.value!==null);
  postReceipt({batch:'LOT-'+String(lot-1).padStart(2,'0'),version:gate.version,id:f.id,page:String(f.source.page),
    decision:'approve',reviewer:'Demo',note:'Simulated late reply'});
 }else if(key==='newLot'){
  modal(t('开启新批次','Start a new batch'),`<p>${t('旧回执不会带入。请先下载当前决策记录。','Save this decision first. Receipts will be cleared.')}</p>${btn('restartLot',t('确认开启','Start batch'))}`);
  $('#restartLot').onclick=()=>{$('#sheet').close();dropGate();render(5,true)};
 }else return false;
 return true;
}
