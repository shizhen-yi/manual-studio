'use strict';
/* Browser acceptance for the local CSV import flow. No network or machine path is embedded. */
const {chromium,webkit}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const engine=process.env.BROWSER||'chromium';
const type=engine==='webkit'?webkit:chromium;
const binary=process.env[engine==='webkit'?'PW_WEBKIT':'PW_CHROMIUM'];
const root=path.resolve(__dirname,'..');
const pageURL=pathToFileURL(path.join(root,'index.html')).href;
const challenge=path.join(root,'eval','challenge.csv');
const truth=JSON.parse(fs.readFileSync(path.join(root,'eval','labels.json'),'utf8')).rows;
const bad='id,label,value,version,page,quote,draft,draft_version,draft_page\nB4,broken,,,,,,,\n';

async function run(browser){
 const p=await browser.newPage({viewport:{width:1280,height:960},acceptDownloads:true,offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 p.setDefaultTimeout(5000);await p.goto(pageURL);await p.locator('#steps .step').first().waitFor();
 const click=s=>p.locator(s).click();
 const disabled=s=>p.locator(s).isDisabled();
 const openImport=async()=>{await click('#importCSV');await p.locator('#importDialog').waitFor({state:'visible'})};
 const closeImport=async()=>{await click('#closeImport');await p.locator('#importDialog').waitFor({state:'hidden'})};
 const baseVersion=await p.locator('#versions').innerText();
 // Invalid pasted CSV is inspected but never applied and cannot replace the current project.
 await openImport();await p.locator('#csv').fill(bad);await click('#checkCSV');
 assert(await p.locator('#analysis').innerText());assert(await disabled('#applyCSV'));await closeImport();
 assert.equal(await p.locator('#versions').innerText(),baseVersion);
 // Selecting the fixture triggers inspection only. Apply is a separate explicit action.
 await openImport();await p.locator('#file').setInputFiles(challenge);await p.locator('#analysis').waitFor();
 assert(await p.locator('#analysis').innerText());
 assert.equal(await p.locator('#versions [data-v="custom"]').count(),0);
 assert.equal(await disabled('#applyCSV'),false);await click('#applyCSV');await p.locator('#importDialog').waitFor({state:'hidden'});
 assert.equal(await p.locator('#versions [data-v="custom"]').count(),1);
 // Move to the human-correction workbench and ensure missing evidence cannot be adopted.
 await click('#steps .step[data-i="3"]');
 for(const id of ['B6','C3','D2','E1'])assert(await disabled(`#row-${id} .adopt`),`${id} adopt must be disabled`);
 const missing=new Set(['B6','C3','D2','E1']);
 for(const id of Object.keys(truth)){
   const expected=truth[id];if(!expected.length)continue;
   if(missing.has(id))await click(`#row-${id} .remove`);else await click(`#row-${id} .adopt`);
 }
 await click('#toExport');assert.equal(await disabled('#download'),false);assert.equal(await disabled('#audit'),false);
 // Undo must reopen the last finding and re-lock both downloads.
 await click('#back');await click('#undo');await click('#toExport');assert(await disabled('#download'));assert(await disabled('#audit'));
 await click('#back');await click('#row-E1 .remove');await click('#toExport');assert.equal(await disabled('#download'),false);assert.equal(await disabled('#audit'),false);
 async function get(selector,name){const [d]=await Promise.all([p.waitForEvent('download'),click(selector)]);assert.equal(d.suggestedFilename(),name);return fs.readFileSync(await d.path(),'utf8')}
 const md=await get('#download','manual.md'),audit=JSON.parse(await get('#audit','audit.json'));
 const byId=Object.fromEntries(audit.fields.map(x=>[x.id,x]));
 for(const [id,expected] of Object.entries(truth)){
   assert.deepEqual([...byId[id].flags].sort(),[...expected].sort(),`${id} flags`);
   assert.equal(byId[id].resolution,expected.length?(missing.has(id)?'remove':'adopt'):'match',`${id} resolution`);
   if(missing.has(id))assert.equal(byId[id].value,null,`${id} omitted`);
 }
 for(const id of missing)assert(!byId[id].initial.value||!md.includes(byId[id].initial.value),`${id} leaked into manual`);
 assert.equal(errors.length,0,errors.join('\n'));
 console.log(`${engine} PASS invalid import / explicit apply / 20-row review / omission / undo / audit + manual`);

}
(async()=>{const b=await type.launch({executablePath:binary});try{await run(b)}finally{await b.close()}})().catch(e=>{console.error(e);process.exitCode=1});
