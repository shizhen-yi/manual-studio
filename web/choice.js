'use strict';
const controls=document.querySelectorAll('.choice button');
for(const b of controls)b.addEventListener('click',()=>{
 for(const el of controls)el.setAttribute('aria-pressed',String(el===b));
 const result=document.getElementById('answer');
 result.hidden=false;
 document.getElementById('feedback').textContent=b.dataset.response;
 if(result.getBoundingClientRect().bottom>innerHeight)result.scrollIntoView({block:'nearest'});
});

// file: links can navigate instead of downloading across local file origins.
if(location.protocol==='file:'){
 const local=document.querySelector('a[download]');
 local.removeAttribute('download');
 local.id='offline';
 local.textContent=document.documentElement.lang==='en'?'Open offline file →':'打开离线版 →';
}
