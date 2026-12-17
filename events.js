'use strict';
function render(stage=state.stage,scroll=false){
 state.stage=stage;
 document.documentElement.lang=en?'en':'zh-CN';
 const text={
  lang:t('English','中文'),undo:t('↶ 撤销','↶ Undo'),reset:t('重置','Reset'),export:t('送审稿','Export'),
  sub:t('手册与上市评审','Draft & release'),guide:t('案例','Guide'),model:t('接入 AI 草稿','AI draft'),replay:t('▷ 回放一次 AI 起草','▷ Replay a model draft'),docs:t('资料版本','Source revisions'),
  importCSV:t('＋ 导入我的 CSV','＋ Import CSV'),dialogTitle:t('导入审校资料','Import a review sheet'),
  privacy:t('只在浏览器内读取。请先检查格式，确认后再替换当前资料。','Files stay in this browser. Check the data before replacing the current sheet.'),
  pick:t('选择 CSV 文件','Choose CSV file'),template:t('下载示例 CSV','Get example CSV'),loadExample:t('填入样例','Load 20 rows (ZH)'),
  pasteLabel:t('也可粘贴 CSV 文本','Or paste CSV text'),
  checkCSV:t('检查格式','Check CSV'),applyCSV:t('确认导入','Apply import')
 };
 for(const [k,v] of Object.entries(text))$('#'+k).textContent=v;
 $('#undo').disabled=!historyStack.length;
 $('#undo').title=t('撤销稿件编辑。回执请在上市评审里更改。','Undo a draft edit. Revise receipts in Release.');
 $('#steps').setAttribute('aria-label',t('稿件流程','Review stages'));
 $('footer').textContent=t('资料只在当前页处理，关闭前请保存。内置资料均为虚构，切换界面语言会保留原始输入。','Files stay in this tab. Save before leaving. Built-in examples are fictional. Changing language preserves your input.');
 $('#steps').innerHTML=t(['配置','草稿','审校','修正','出稿','上市评审'],['Source','Draft','Review','Resolve','Export','Release']).map((x,i)=>`<button class="step" data-i="${i}" aria-current="${i===stage?'step':'false'}"><span>0${i+1}</span> ${x}</button>`).join('');
 const v=review();syncGate(v);sidebar(v);
 $('#content').innerHTML=[config,paragraph,x=>findings(x,false),x=>findings(x,true),exportView,launchView][stage](v);decorate(v);
 if(scroll)window.scrollTo(0,0);
}
const heading='id,label,value,version,page,quote,draft,draft_version,draft_page';
const messages={
 HEADER:['请使用示例的九列表头。','Use the nine headers in the template.'],
 DATA_ROWS:['表头后至少需要一行数据。','Add at least one row below the headers.'],
 LABEL:['标签不能为空。','A label is required.'],COLUMN_COUNT:['每行需要九列，含逗号的单元格请加双引号。','Expected nine columns. Quote cells containing commas.'],
 VERSION:['标准资料的版本不能为空。','A reference version is required.'],
 MULTI_VERSION:['资料包含多个标准版本，请分开导入。','Import one reference revision at a time.'],
 FILE_TOO_LARGE:['文件超过 256 KiB。','File exceeds 256 KiB.'],ROW_LIMIT:['最多 100 行数据。','Maximum of 100 data rows.'],
 CELL_LIMIT:['单个字段超过 1,000 字符。','Cell exceeds 1,000 characters.'],
 ID:['请用字母开头的唯一编号，如 B4。','Use an ID starting with a letter, such as B4.'],
 DUPLICATE_ID:['编号重复，请核对。','Duplicate cell ID.'],
 PAGE:['资料页码必须为正整数。','Reference page must be a positive integer.'],
 DRAFT_PAGE:['稿件页码应为正整数或留空。','Draft page must be a positive integer or empty.'],
 CSV_SYNTAX:['请检查引号是否正确闭合。','Check CSV quote escaping and closing marks.'],
 CONTROL_CHAR:['检测到不可用的控制字符。','Unsupported control character.'],
 FORMULA_INJECTION:['请移除公式，粘贴纯文本值。','Use plain values instead of formulas.'],
 UTF8:['无法读取，请另存为 UTF-8 CSV。','Save the file as UTF-8 CSV.']
};
function clearImport(){
 ticket++;ready=null;$('#applyCSV').disabled=true;$('#analysis').textContent='';
}
function failed(error){
 clearImport();const box=$('#analysis');box.className='error';
 box.textContent=(error.line?t('第 '+error.line+' 行 · ','Line '+error.line+' · '):'')+t(...(messages[error.code]||messages.UTF8));
}
function checkImport(){
 clearImport();
 try{
  const rows=parse($('#csv').value);
  const flags=rows.reduce((sum,r)=>sum+inspect(r).length,0);
  const box=$('#analysis');box.className='success';
  box.textContent=rows[0].version+' · '+t(rows.length+' 条配置 · '+flags+' 个待核对问题',rows.length+' rows · '+flags+' flags');
  ready=rows;$('#applyCSV').disabled=false;
 }catch(e){failed(e)}
}
function openImport(){
 clearImport();$('#file').value='';$('#csv').value='';$('#csv').placeholder=heading;
 $('#importHint').innerHTML=`<code>${heading}</code><p>${t('UTF-8，最多 100 条、256 KiB，每次一个标准版本。前六列是配置与出处，后三列是待审文字和引用。','UTF-8. Up to 100 rows and 256 KiB. One reference revision per file. The last three columns describe the draft and its citation.')}</p>`;
 $('#importDialog').showModal();
}
$('#file').onchange=async e=>{
 const file=e.target.files[0];if(!file)return;
 clearImport();const job=ticket;$('#csv').value='';
 if(file.size>256*1024)return failed({code:'FILE_TOO_LARGE'});
 try{
  const bytes=await file.arrayBuffer();if(job!==ticket)return;
  $('#csv').value=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  checkImport();
 }catch(err){if(job===ticket)failed(err)}
};
$('#importDialog').onclose=()=>{clearImport();$('#csv').value='';$('#file').value=''};
$('#csv').oninput=clearImport;
$('#checkCSV').onclick=checkImport;
$('#applyCSV').onclick=()=>{
 if(!ready)return;remember();state=fresh('custom',{rows:ready});$('#importDialog').close();render(0,true);
};
$('#template').onclick=()=>download('manual-example.csv',stringify((en?demos.eng:demos.v2).rows),'text/csv');
$('#loadExample').onclick=()=>{$('#csv').value=stringify(demos.v3.rows);checkImport()};
$('#closeImport').onclick=()=>$('#importDialog').close();
const routes={toParagraph:1,toReview:2,toCorrect:3,toExport:4,export:4,back:3,toGate:5};
document.addEventListener('input',e=>{
 if(!e.target.matches('.edit-input'))return;
 if(!e.target.dataset.edited){remember();e.target.dataset.edited='true';$('#undo').disabled=false}
 state.notes[e.target.dataset.id]=e.target.value;dropGate();
});
document.addEventListener('change',e=>{
 if(e.target.id==='onlyOpen'){state.pendingOnly=e.target.checked;render()}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||b.disabled||b.closest('dialog'))return;
 const {i,v,id}=b.dataset;
 if(handleLaunch(b))return;
 if(b.id==='lang'){
  en=!en;
  // Keep all edited content and source citations in their original language.
  if(state.stage===0 && !state.model && !historyStack.length && !gate && ['v2','eng'].includes(state.key))
   state=fresh(en?'eng':'v2');
  return render()
 }
 if(b.id==='undo'){if(historyStack.length)state=historyStack.pop();return render()}
 if(b.id==='reset'){remember();state=fresh(en?'eng':'v2');return render(0,true)}
 if(b.id==='importCSV')return openImport();
 if(b.id==='sourceCSV'){
  try{download('source.csv',stringify(current().rows),'text/csv')}
  catch{openImport();failed({code:'FILE_TOO_LARGE'})}
  return;
 }
 if(b.id==='download'||b.id==='audit')return exportData(b.id==='audit');
 if(v){if(v===state.key)return;remember();state=fresh(v);return render(0,true)}
 if(i!=null)return render(+i,true);
 if(b.id==='forward')return render(state.stage+1,true);
 if(Object.hasOwn(routes,b.id))return render(routes[b.id],true);
 if(id&&b.matches('.adopt,.remove')){
  const r=current().rows.find(x=>x.id===id);
  if(!r||(b.matches('.adopt')&&(inspect(r).includes('missing_evidence')||abstains(r))))return;
  remember();state.choice[id]=b.matches('.adopt')?'adopt':'remove';render();
  const target=document.getElementById('row-'+id)?.querySelector('button:not(:disabled)')||$('#toExport');
  target?.focus({preventScroll:true});
 }
});
if(en)state=fresh('eng');
if(/^#(en|zh)-case$/.test(location.hash))exampleCase(false);
else if(/^#(en|zh)-trial$/.test(location.hash))handleLaunch($('#replay'));
else render();
