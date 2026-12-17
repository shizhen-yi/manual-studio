const assert = require('node:assert/strict');
const test = require('node:test');
const E = require('../engine.js');
const H = 'id,label,value,version,page,quote,draft,draft_version,draft_page';
const row = ['Z1','标题','原值','v1','2','原话','原值','v1','2'];
const csv = (...rs) => H+'\r\n'+rs.map(r=>r.map(x=>`"${String(x).replaceAll('"','""')}"`).join(',')).join('\r\n');

test('parses BOM CRLF escaped quotes commas and newlines',()=>{
  const x=E.parse('\uFEFF'+csv(row.map((x,i)=>i===1?'含,逗号\n和"引号"':x)));
  assert.equal(x[0].label,'含,逗号\n和"引号"'); assert.equal(x[0].id,'Z1');
});
test('rejects header-only, empty labels, and bare quotes',()=>{
  assert.throws(()=>E.parse(H+'\n'),e=>e.code==='DATA_ROWS');
  assert.throws(()=>E.parse(csv(['Z1','','v','v1','1','','','',''])),e=>e.code==='LABEL');
  assert.throws(()=>E.parse(H+'\nZ1,plain"quote,v,v1,1,,,,\n'),e=>e.code==='CSV_SYNTAX');
});
test('allows measured negative scalars but rejects dash formulas',()=>{
  const ok=E.parse(csv(['Z1','temperature','-20 °C','v1','1','','','','']));
  assert.equal(ok[0].value,'-20 °C');
  assert.throws(()=>E.parse(csv(['Z1','x','-2+3','v1','1','','','',''])),e=>e.code==='FORMULA_INJECTION');
});
test('stringify round trips ordinary rows',()=>{ const x=E.parse(E.stringify([Object.fromEntries(H.split(',').map((k,i)=>[k,row[i]]))])); assert.deepEqual(x,[Object.fromEntries(H.split(',').map((k,i)=>[k,row[i]]))]); });
test('stringify counts its terminal newline in the byte limit',()=>{
  const rows=Array.from({length:100},(_,i)=>Object.fromEntries(H.split(',').map((k,j)=>[k,j===0?'Z'+(i+1):j===1?'label':j===2?'x'.repeat(1000):j===3?'v1':j===4?'1':''])));
  for(const r of rows){ r.quote='x'.repeat(1000); r.draft='x'.repeat(1000); }
  assert.throws(()=>E.stringify(rows),e=>e.code==='FILE_TOO_LARGE');
});
test('inspect has fixed de-duplicated order',()=>{
  assert.deepEqual(E.inspect({value:'v',quote:'',version:'v1',draft_version:'v0',page:'2',draft_page:'3',draft:'x'}),['missing_evidence','wrong_version','wrong_page','wrong_value']);
});
for (const [name,text,code] of [
  ['bad header','x\n','HEADER'],['bad id',csv(['1','l','v','v1','1','','','','']), 'ID'],
  ['duplicate',csv(row,row),'DUPLICATE_ID'],['version',csv(row,['Z2','l','v','v2','1','','','','']),'MULTI_VERSION'],
  ['page',csv(['Z1','l','v','v1','0','','','','']),'PAGE'],['formula',csv(['Z1','=x','v','v1','1','','','','']),'FORMULA_INJECTION'],
  ['wrong columns',H+'\nZ1,l','COLUMN_COUNT']]) test(name,()=>assert.throws(()=>E.parse(text),e=>e.code===code));
test('limits rows, cells, controls, and unfinished quotes',()=>{
  assert.throws(()=>E.parse(H+'\n'+row.join(',')+'\0'),e=>e.code==='CONTROL_CHAR');
  assert.throws(()=>E.parse(H+'\n'+['Z1','l','v','v1','1','"unfinished','','',''].join(',')),e=>e.code==='CSV_SYNTAX');
  const many=Array.from({length:101},(_,i)=>['Z'+(i+1),'l','v','v1','1','','','',''].join(',')).join('\n');
  assert.throws(()=>E.parse(H+'\n'+many),e=>e.code==='ROW_LIMIT');
});
