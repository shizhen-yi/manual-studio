'use strict';
// Run on a generated site folder or a deployed HTTPS URL. No form is sent.
const path=require('node:path'),fs=require('node:fs'),{pathToFileURL}=require('node:url');
const assert=require('node:assert/strict');
const target=process.argv[2]||'../public',online=/^(?:https:\/\/|http:\/\/127\.0\.0\.1:)/.test(target);
const base=online?target:pathToFileURL(path.resolve(target)+path.sep).href;
assert(base.endsWith('/'),'The site URL must end with /');
const engine=process.env.BROWSER||'chromium';
const type=require('playwright-core')[engine];
async function verify(b,en,w){
 const c=await b.newContext({offline:!online,viewport:{width:w,height:920},acceptDownloads:true});
 const log=[];
 const p=await c.newPage();
 p.setDefaultTimeout(online?18000:6000);
 p.on('pageerror',e=>log.push(e.message));
 p.on('console',m=>{if(m.type()==='error')log.push(m.text().slice(0,128))});
 p.on('request',r=>{
   if((r.url().startsWith('http')&&!r.url().startsWith(base))||r.method()!=='GET')log.push('unexpected request '+r.method());
 });
 const check=async()=>assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'page overflow');
 const visit=async tail=>{await p.goto(base+tail);await check()};
 const click=async selector=>{
  const link=p.locator(selector);
  const target=await link.evaluate(el=>el.matches('a[href]:not([download])')?el.href:null);
  if(target){
   await Promise.all([p.waitForURL(target,{waitUntil:'load'}),link.click()]);
   await p.locator('main').waitFor();
  }else await link.click();
  await check();
 };
 const download=async selector=>{
  const [d]=await Promise.all([p.waitForEvent('download'),click(selector)]);
  return fs.readFileSync(await d.path(),'utf8');
 };
 const start=en?'index.html':'zh.html';
 await visit(start);
 await p.evaluate(async()=>{const v=document.querySelector('video');v.muted=true;await v.play()});
 await p.waitForFunction(()=>document.querySelector('video').currentTime>0.12);
 await p.evaluate(()=>document.querySelector('video').pause());
 assert(await p.isHidden('#answer'));
 await click('.choice button:first-child');
 assert((await p.innerText('#answer')).includes('sold separately'));
 const direct=await p.innerText('#review-record');
 assert.match(direct,/NO SIGNATURE|未签发/);
 await click('.choice button:last-child');
 const decision=await download('#download-review');
 assert.equal(decision,await p.textContent('#review-record'));
 assert.notEqual(decision,direct);
 assert.match(decision,/Evidence-first review|先核对原文/);
 assert.match(decision,/sold separately/);
 assert.equal(await p.getAttribute('.choice button:first-child','aria-pressed'),'false');
 await click('#answer a');
 await p.waitForSelector('#toGate');
 assert.equal(await p.getAttribute('html','lang'),en?'en':'zh-CN');
 await click('#toGate');
 const held=JSON.parse(await download('#record'));
 assert(!held.ready&&held.issues[0].code==='QUOTE_CONFLICT');
 await click('#repairCase');await click('.adopt');await click('#toExport');await click('#toGate');
 await click('#stale');assert(await p.isDisabled('#memo'));
 await click('[data-check="B5"]');
 await p.fill('#reviewer','Sample editor');await p.fill('#reason','Page 2 confirms separate purchase.');
 await click('#approve');
 const record=JSON.parse(await download('#record'));
 assert(record.ready&&record.previousReview.batch!==record.batch&&record.history[0].code==='BATCH');
 for(const local of [record,record.previousReview]){
  assert.equal(local.identityVerified,false);
  assert.equal(local.authorizationRequired,true);
  assert.equal(local.releaseAuthorized,false);
 }
 assert.match(await p.innerText('#verdict'),/Authorized sign-off required|仍需授权人签字/);
 const memo=await download('#memo');
 assert.match(memo,/cannot authorize printing|不能授权送印/);
 assert.match(memo,/Page 2 confirms/);assert(!memo.includes('Power adapter included'));
 assert(!memo.includes('标配电源适配器'));
 if(en)assert(!/[\u4e00-\u9fff]/.test(memo));
 await visit(start);
 if(online){
  const local=await download('a[download]');
  assert(local.includes(en?'<html lang="en">':'<html lang="zh-CN">'));assert(local.includes('sha256-'));
 }else{
  await click('#offline');await p.waitForSelector('#trap');
  assert.equal(await p.getAttribute('html','lang'),en?'en':'zh-CN');
  await visit(start);
 }
 await click(en?'nav a[href="retro-en.html"]':'nav a[href="retro.html"]');
 assert(await p.locator('.story h2').count()>=4);
 await click('.story a[href*="-trial"]');
 await p.waitForSelector('#savedAnswer');
 const model=JSON.parse(await download('#savedAnswer'));
 assert.deepEqual(model,require(en?'../examples/trial-en/answer.json':'../examples/trial/answer.json'));
 assert.deepEqual(log,[]);await c.close();
 console.log(engine,w,en?'EN':'ZH','PASS page / movie / decision / correction / stale reply / download / article / matching replay');
}
(async()=>{
 const b=await type.launch({executablePath:process.env['PW_'+engine.toUpperCase()]});
 try{for(const w of [1360,390])for(const en of [true,false])await verify(b,en,w)}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
