// Lightweight frontend integration test using the actual local API.
// Run via scripts/check_ui.py (temporary database). Not a browser layout test.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const base=process.argv[2];
if(!base)throw Error('Supply the temporary local server URL.');
const nodes=new Map(),handlers={},windowHandlers={};
function node(id){
 if(!nodes.has(id))nodes.set(id,{innerHTML:'',textContent:'',value:'',hidden:true,checked:false,addEventListener(type,fn){this[type]=fn},showModal(){},close(){},focus(){},setSelectionRange(){}});
 return nodes.get(id);
}
const location={hash:'#overview'};
const context=vm.createContext({
 document:{getElementById:node,querySelectorAll:()=>[],addEventListener:(n,f)=>handlers[n]=f},
 window:{addEventListener:(n,f)=>windowHandlers[n]=f,scrollTo(){}},location,
 fetch:(path,opts)=>fetch(base+path,opts),setTimeout:()=>0,clearTimeout:()=>{},console,
 URL,confirm:()=>true,prompt:()=>"Reviewed in test"
});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../web/app.js'),'utf8'),context);
const run=code=>vm.runInContext(code,context);
(async()=>{
 await run('render()');
 assert.match(node('main').innerHTML,/52.4%/);
 for(const name of ['controls','evidence','findings','mapping','exceptions','analysis','audit','overview']){
   location.hash='#'+name;await run('render()');assert.match(node('main').innerHTML,/<h1>/,name);
   assert.doesNotMatch(node('main').innerHTML,/banner-error/,name);
 }
 location.hash='#evidence';await run('selected=inventory.find(x=>x.resource_id==="aws-admin-002").id;render()');
 assert.match(node('main').innerHTML,/FAIL/);
 node('attributes').value='{"mfa_enabled":true}';
 await handlers.click({target:{closest:()=>({dataset:{action:'ingest'}})}});
 assert.match(node('main').innerHTML,/PASS/);
 node('attributes').value='{}';
 await handlers.click({target:{closest:()=>({dataset:{action:'ingest'}})}});
 assert.match(node('main').innerHTML,/UNKNOWN/);
 location.hash='#analysis';await run('selectedReview="";render()');
 await handlers.click({target:{closest:()=>({dataset:{action:'review'}})}});
 assert.match(node('main').innerHTML,/Human validation required/);
 location.hash='#overview';await run('render()');assert.match(node('main').innerHTML,/52.4%/);
 console.log('PASS: live API frontend view rendering, evidence retest and advisory review (DOM stubs).');
})().catch(error=>{console.error(error);process.exitCode=1});
