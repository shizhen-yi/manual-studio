'use strict';
const engine=process.env.BROWSER||'chromium';
const { [engine]:browser }=require('playwright-core');
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const file=pathToFileURL(path.resolve(__dirname,'..','index.html')).href;
async function trial(b,width){
 const p=await b.newPage({viewport:{width,height:width<600?844:960},acceptDownloads:true,offline:true});
 const failures=[];
 p.on('pageerror',e=>failures.push(e.message));p.on('request',r=>{if(/^https?:/i.test(r.url()))failures.push(r.url())});
 p.setDefaultTimeout(4100);
 const click=selector=>p.locator(selector).click();
 const has=async s=>assert((await p.locator('body').innerText()).includes(s),s);
 const noSpill=async()=>assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 const blocked=async()=>{for(const button of ['#download','#audit'])assert(await p.locator(button).isDisabled())}
 const step=async i=>{await click('.step[data-i="'+i+'"]');await noSpill()};
 const fix=async(id,kind='adopt')=>click('.'+kind+'[data-id="'+id+'"]');
 const capture=async key=>{if(process.env.EVIDENCE)await p.screenshot({path:path.resolve(process.env.EVIDENCE,engine+'-'+width+'-'+key+'.png'),fullPage:true})};
 async function get(selector,name){
  const [f]=await Promise.all([p.waitForEvent('download'),click(selector)]);
  assert.equal(f.suggestedFilename(),name);
  return fs.readFileSync(await f.path(),'utf8');
 }
 await p.goto(file);await has('SPK-2025.02');await noSpill();await capture('start');
 await click('#toParagraph');await has('IP67');await has('Bluetooth 5.0');await has('标配电源适配器');await click('#toReview');
 for(const s of ['页码不符','错引其他版本','另购误写为标配','缺少防水依据'])await has(s);
 await capture('review');await noSpill();await click('#export');await blocked();
 await step(3);const note='Use source! 仅供审计 <b>确认</b>';
 await p.fill('.edit-input[data-id="B2"]',note);await click('#lang');await has('Wrong page');await has('Resolve findings');
 assert.equal(await p.inputValue('.edit-input[data-id="B2"]'),note);await noSpill();
 await click('#toExport');await blocked();await click('#back');await fix('B2');await fix('C7');await fix('B5');
 await step(4);await blocked();await click('#back');await fix('D4','remove');await click('#undo');await has('Unsupported waterproof claim');
 await fix('D4','remove');await click('#toExport');await has('Checks passed');await noSpill();await capture('export');
 const md=await get('#download','manual.md'),audit=JSON.parse(await get('#audit','audit.json'));
 assert.match(md,/Bluetooth 5.3/);assert.match(md,/适配器需另购/);assert.match(md,/B2 · 第 1 页/);
 assert.doesNotMatch(md,/Bluetooth 5.0|D4|IP67|标配电源|<b>|仅供审计/);
 assert.equal(audit.version,'SPK-2025.02');assert.equal(audit.fields[0].reviewNote,note);
 assert.equal(audit.fields[0].initial.page,4);assert.equal(audit.fields[0].source.page,1);
 assert.equal(audit.fields[3].resolution,'remove');assert.equal(audit.fields[3].value,null);assert.equal(audit.fields[1].resolution,'adopt');
 await click('[data-v="v1"]');await click('#export');await blocked();await click('#undo');await has('Checks passed');
 await click('[data-v="v1"]');await step(3);
 for(const id of ['B2','B5','C7','D4'])await fix(id,'remove');
 await step(4);await blocked();await click('#back');await fix('C7');await step(4);
 const older=await get('#download','manual.md');assert.match(older,/Bluetooth 5.0/);assert.doesNotMatch(older,/Bluetooth 5.3|B2|D4|B5/);
 await click('#reset');await click('#export');await blocked();assert.deepEqual(failures,[]);
 console.log(engine,width,'PASS source / blocking / omission / revision / undo / notes / English / downloads');await p.close();
}
(async()=>{
 const b=await browser.launch({executablePath:process.env['PW_'+engine.toUpperCase()]});
 try{for(const width of [1390,390])await trial(b,width)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
