'use strict';
const assert=require('node:assert/strict'), fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const engine=require('../engine.js'), {cases}=require('../eval/evidence/transfer.cjs').run();
const name=process.env.BROWSER||'chromium', file=process.argv[2]||'index.html';
const online=/^https:\/\//.test(file);
async function run(){
  const browser=await require('playwright-core')[name].launch({executablePath:process.env['PW_'+name.toUpperCase()]});
  try{
    for(const set of ['T','U']){
      const ctx=await browser.newContext({offline:!online,acceptDownloads:true,viewport:{width:390,height:860}});
      const p=await ctx.newPage(), errors=[];
      p.on('pageerror',e=>errors.push(e.message));
      p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
      p.setDefaultTimeout(8000);
      await p.goto(online?file:pathToFileURL(file).href);
      const rows=cases.filter(c=>c.q.id.startsWith(set)), held=rows.filter(c=>!c.tests.current.go);
      const csv=engine.stringify(rows.map(c=>engine.parse(c.csv)[0]));
      const click=id=>p.locator('#'+id).click();
      await click('importCSV');await p.fill('#csv',csv);
      for(const id of ['checkCSV','applyCSV','toParagraph','toReview'])await click(id);
      assert.equal(await p.locator('.risk-hint').count(),held.length);
      for(const id of ['toCorrect','toExport','toGate'])await click(id);
      assert.equal(await p.locator('.gate-risk').count(),held.length);
      assert(await p.locator('#memo').isDisabled());
      assert(!/undefined/.test(await p.innerText('body')));
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const [download]=await Promise.all([p.waitForEvent('download'),click('record')]);
      const log=JSON.parse(fs.readFileSync(await download.path(),'utf8'));
      assert.deepEqual(log.evidence,held.map(c=>({id:c.q.id,reason:c.tests.current.reason})));
      assert.deepEqual(errors,[]);
      console.log(name,set,rows.length,'rows',held.length,'source holds, matching decision evidence');
      await ctx.close();
    }
  } finally {await browser.close()}
}
run().catch(e=>{console.error(e);process.exitCode=1});
