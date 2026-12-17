'use strict';
// Language regression cases, including known mistakes. These are development data.
const cases=require('./phrases.json');
const {contradiction}=require('../gate.js');
let errors=0;
cases.forEach(([value,quote,expected],i)=>{
 const actual=contradiction({value,source:{quote}});
 if(actual!==expected){errors++;console.error(i+1,value,expected||'clear','→',actual||'clear')}
});
console.log(cases.length,'phrase pairs,',errors,'mismatches');
if(errors)process.exitCode=1;
