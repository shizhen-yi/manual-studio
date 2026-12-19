'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const engine=process.env.BROWSER||'chromium';
const type=require('playwright-core')[engine];
const location=pathToFileURL(path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'))).href;
async function run(browser,width){
 const ctx=await browser.newContext({viewport:{width,height:width<600?850:975},acceptDownloads:true,offline:true});
 const p=await ctx.newPage(),errors=[];
 p.on('pageerror',err=>errors.push(err.message));
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,100))});
 p.setDefaultTimeout(5300);
 const click=selector=>p.locator(selector).click();
 const step=i=>click('[data-i="'+i+'"]');
 const sign=async(id,note,yes=true)=>{
   await click('[data-check="'+id+'"]');
   assert(await p.isDisabled('#approve'));
   await p.fill('#reviewer','Review editor');await p.fill('#reason',note);
   await click(yes?'#approve':'#reject');
 };
 const get=async(sel,file)=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(sel)]);
  assert.equal(d.suggestedFilename(),file);
  return fs.readFileSync(await d.path(),'utf8');
 };
 const audit=async()=>JSON.parse(await get('#record','decision.json'));
 const ready=async yes=>{
   assert.equal(await p.isEnabled('#memo'),yes);
   const headline=await p.innerText('#verdict');
   if(yes){
    assert.match(headline,/Local checks complete|本地检查完成/);
    assert.match(headline,/Authorized sign-off required|仍需授权人签字/);
   }else assert(headline.startsWith('No-Go'));
   assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 };
 const lang=width===390?'#en':'';
 await p.goto(location+lang);
 assert(await p.isVisible('#trap'));
 await click('#trap');await click('#toGate');await ready(false);
 await click('#stale');
 const a=await audit();assert.equal(a.history.at(-1).code,'BATCH');assert.equal(a.issues[0].code,'QUOTE_CONFLICT');
 await click('[data-check="B5"]');await p.fill('#reviewer','QA');await p.fill('#reason','Sold separately');
 assert(await p.isDisabled('#approve'));await click('#reject');await ready(false);
 await click('#repairCase');await click('.adopt');await click('#toExport');await click('#toGate');await ready(false);
 await sign('B5','Sold separately on page two');await ready(true);
 const approved=await audit();assert.notEqual(approved.batch,a.batch);
 assert.equal(approved.previousReview.history.at(-1).reply.decision,'reject');
 for(const item of [a,approved,approved.previousReview]){
  assert.equal(item.identityVerified,false);
  assert.equal(item.authorizationRequired,true);
  assert.equal(item.releaseAuthorized,false);
 }
 const brief=await get('#memo','sign-off.md');
 assert.match(brief,/Sold separately on page two/);
 assert.match(brief,/cannot authorize printing|不能授权送印/);
 await sign('B5','Request supplier review',false);await ready(false);
 await sign('B5','Sold separately on page two');await ready(false);
 assert.equal((await audit()).history.at(-1).code,'DUPLICATE_RECEIPT');
 await sign('B5','Reviewed again against the original');await ready(true);
 await click('#newLot');await click('#restartLot');await ready(false);
 assert.equal((await audit()).receipts.length,0);
 await click('#reset');await click('#model');
 const sources=JSON.parse(await get('#sourcePack','source.json'));
 assert.equal(sources.rows.length,4);assert(sources.rows.every(r=>!('draft'in r)));
 await click('#formatDemo');assert(await p.isEnabled('#useDraft'));
 const malicious=JSON.parse(await p.inputValue('#response'));
 malicious.rows[0].value='source mutation';
 await p.fill('#response',JSON.stringify(malicious));assert(await p.isDisabled('#useDraft'));
 await click('#testDraft');assert(await p.isDisabled('#useDraft'));
 await click('#formatDemo');await click('#useDraft');
 await step(3);
 for(const id of ['B2','C7','D4'])await click('.adopt[data-id="'+id+'"]');
 await click('.remove[data-id="B5"]');await step(4);
 assert(await p.isEnabled('#download'));
 await click('#toGate');await ready(false);
 assert((await audit()).issues.some(x=>x.code==='REQUIRED_ITEM'));
 await click('#back');await click('.adopt[data-id="B5"]');await step(5);await ready(false);
 await sign('B5','Adapter sold separately');await ready(false);
 await sign('D4','Indoor only');await ready(true);
 await click('#stale');await ready(true);
 const d=await audit();assert.equal(d.receipts.length,2);assert.equal(d.draftOrigin,'external_json');
 assert.equal(d.history.at(-1).code,'BATCH');
 await step(3);await p.fill('.edit-input[data-id="D4"]','Updated after review');
 await step(5);await ready(false);
 const next=await audit();assert.notEqual(next.batch,d.batch);assert.equal(next.receipts.length,0);
 await click('#undo');await step(5);await ready(false);
 await click('#replay');
 const recorded=JSON.parse(await get('#savedAnswer','answer.json'));
 assert.deepEqual(recorded,lang ? require('../examples/trial-en/answer.json') : require('../examples/trial/answer.json'));
 await step(3);
 for(const id of (lang?['M2','M3','M5','M6']:['K4','K7','L3','L8'])){
  assert(await p.isDisabled('.adopt[data-id="'+id+'"]'));
  await click('.remove[data-id="'+id+'"]');
 }
 await step(4);const manual=await get('#download','manual.md');
 assert.doesNotMatch(manual,/36 个月|mark all items|aptX/);
 assert.match(manual,/150 × 84/);await step(5);await ready(false);
 await sign(lang?'M1':'K2','Both inputs listed');await sign(lang?'M4':'L1','Per speaker');await ready(true);
 const trial=await audit();
 assert.equal(trial.draftOrigin,'recorded_ai');
 assert.deepEqual(trial.required,lang?['M1','M4']:['K2','L1']);
 assert.deepEqual(errors,[]);
 console.log(engine,width,'PASS counterexample / correction / stale receipt / withdrawal / model import / mandatory omission / audit reset / saved model trial');
 await ctx.close();
}
(async()=>{
 const b=await type.launch({executablePath:process.env['PW_'+engine.toUpperCase()]});
 try{for(const w of [1390,390])await run(b,w)}finally{await b.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
