// Turn local fixtures into a file:// friendly demo bundle. Never package user imports.
const fs=require('node:fs'),path=require('node:path');
const {parse,stringify}=require('../engine.js');
require('../examples/base.js');
const base=globalThis.ManualSamples;
const sets={};
for(const name of ['v2','v1']){
 const item=base[name],other=base[name==='v2'?'v1':'v2'];
 const rows=item.cells.map(c=>{
  const row={id:c.id,label:c.label,value:c.value,version:item.id,page:String(c.page),quote:c.quote,draft:c.value,draft_version:item.id,draft_page:String(c.page)};
  if(c.id==='B2')row.draft_page='4';
  if(c.id==='B5')row.draft='USB-C 5V/2A（标配电源适配器）';
  if(c.id==='C7'){row.draft_version=other.id;row.draft=other.cells.find(a=>a.id===c.id).value}
  if(c.id==='D4')row.draft='支持 IP67 防水';
  return row;
 });
 sets[name]={title:item.title,rows:parse(stringify(rows))};
}
sets.v3={title:'Luma Dock 3 桌面音箱',rows:parse(fs.readFileSync(path.resolve(__dirname,'../eval/challenge.csv'),'utf8'))};
const output='globalThis.ManualDemos='+JSON.stringify(sets,null,2)+';\n';
const file=path.resolve(__dirname,'../examples/demo.js');
if(process.argv.includes('--check')){
 require('node:assert/strict').equal(fs.readFileSync(file,'utf8'),output);
 console.log('PASS sample bundle matches the reference CSV');
}else fs.writeFileSync(file,output);


// The saved trial is a fixed exhibit. No inference happens in the browser.
const draft=require('../draft.js'),assert=require('node:assert/strict');
for(const english of [false,true]){
 const trial=path.resolve(__dirname,english?'../examples/trial-en':'../examples/trial');
 const input=require(path.join(trial,'source.json')), answer=require(path.join(trial,'answer.json'));
 assert.deepEqual(draft.source(parse(fs.readFileSync(path.join(trial,'sheet.csv'),'utf8'))),input);
 const applied=draft.apply(input.rows,JSON.stringify(answer));
 assert.deepEqual(applied.filter(r=>!r.draft).map(r=>r.id),english?['M2','M3','M5','M6']:['K4','K7','L3','L8']);
 const exhibit='globalThis.DraftTrial'+(english?'EN':'')+'='+JSON.stringify({input,answer},null,2)+';\n';
 const bundle=path.join(trial,'replay.js');
 if(process.argv.includes('--check'))assert.equal(fs.readFileSync(bundle,'utf8'),exhibit);
 else fs.writeFileSync(bundle,exhibit);
}
console.log('PASS both replays match the saved responses');
