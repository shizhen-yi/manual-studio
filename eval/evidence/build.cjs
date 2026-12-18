'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {run}=require('./transfer.cjs');
function build(){
  const data=run();
  assert.deepEqual(data.result,require('./transfer-results.json'));
  const payload=JSON.stringify(data).replaceAll('<','\\u003c');
  const source=fs.readFileSync(path.join(__dirname,'reader.html.in'),'utf8');
  const html=source.replace('__DATA__',()=>payload);
  const digest=tag=>{
    const text=html.split('<'+tag+'>')[1].split('</'+tag+'>')[0];
    return "'sha256-"+crypto.createHash('sha256').update(text).digest('base64')+"'";
  };
  return html.replace('__STYLE__',digest('style')).replace('__SCRIPT__',digest('script'));
}
if(require.main===module)process.stdout.write(build());
module.exports={build};
