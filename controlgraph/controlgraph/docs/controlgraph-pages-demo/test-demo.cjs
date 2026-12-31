// Dependency-free checks of the evaluation engine and view/event logic.
// Run from the extracted folder using: node test-demo.cjs
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const data=require('./docs/demo-data.js');
const {controls,evidence,evaluate}=data;
const c=controls[0],e=evidence[0];
assert.equal(evaluate(c,e).status,'PASS');
assert.equal(evaluate(c,{...e,attributes:{mfa_enabled:false}}).status,'FAIL');
assert.equal(evaluate(c,{...e,attributes:{}}).status,'UNKNOWN');
assert.equal(evaluate(c,{...e,attributes:{mfa_enabled:'true'}}).status,'UNKNOWN');
assert.equal(evaluate(c,{...e,attributes:{mfa_enabled:1}}).status,'UNKNOWN');
assert.equal(evaluate(c,{...e,attributes:{mfa_enabled:null}}).status,'UNKNOWN');
assert.equal(evaluate(c,evidence[2]).status,'NOT APPLICABLE');
// Lightweight DOM stubs verify application logic; this is not a real browser layout test.
const nodes=new Map(),handlers={},windowHandlers={};
function node(id){if(!nodes.has(id)) nodes.set(id,{innerHTML:'',textContent:'',value:'',hidden:true,addEventListener(type,fn){this[type]=fn;},focus(){},setSelectionRange(){}});return nodes.get(id);}
const location={hash:''};
const context=vm.createContext({
  window:{ControlGraphData:data,addEventListener:(event,fn)=>windowHandlers[event]=fn,scrollTo(){}},
  document:{querySelector:node,querySelectorAll:()=>[],addEventListener:(event,fn)=>handlers[event]=fn},
  location,confirm:()=>true,setTimeout:()=>0,clearTimeout:()=>{},console
});
vm.runInContext(fs.readFileSync(path.join(__dirname,'docs/app.js'),'utf8'),context);
const run=code=>vm.runInContext(code,context);
assert.match(node('#main').innerHTML,/56%/);
assert.equal(run('current().length'),16);
assert.equal(run('history.length'),16);
for(const view of ['controls','evidence','findings','mapping','analysis','architecture','overview']){
  location.hash='#'+view;windowHandlers.hashchange();
  assert.ok(node('#main').innerHTML.includes('<h1>'),view);
}
location.hash='#controls';run('filters.query="MFA";render()');assert.match(node('#main').innerHTML,/1 \/ 8 CONTROLS/);
location.hash='#evidence';run('selectedEvidence="EV-002";selectedControl="IAM-001";render()');
assert.match(node('#main').innerHTML,/result-title fail/);
node('#json-editor').value='{"mfa_enabled":true}';run('saveAssessment()');
assert.match(node('#main').innerHTML,/result-title pass/);
node('#json-editor').value='{}';run('saveAssessment()');
assert.match(node('#main').innerHTML,/result-title unknown/);
node('#json-editor').value='{"mfa_enabled":"true"}';run('saveAssessment()');
assert.match(node('#main').innerHTML,/unexpected data type/);
node('#json-editor').value='[]';run('saveAssessment()');
assert.match(node('#form-error').textContent,/JSON object/);
node('#json-editor').value='{}';run('preset("set-pass")');
assert.equal(JSON.parse(node('#json-editor').value).mfa_enabled,true);
location.hash='#findings';run('render()');handlers.change({target:{dataset:{workflow:'IAM-001|EV-002'},value:'Acknowledged'}});assert.equal(run('workflows["IAM-001|EV-002"]'),'Acknowledged');
location.hash='#mapping';run('render()');assert.match(node('#main').innerHTML,/Partial \/ proposed/);
location.hash='#analysis';run('render()');handlers.click({target:{closest:()=>({dataset:{action:'generate'}})}});assert.match(node('#main').innerHTML,/Human validation required/);
assert.equal(run('history.length'),19);
run('recordAll("Estate retest")');assert.equal(run('history.length'),35);
run('resetDemo()');assert.equal(run('history.length'),16);assert.equal(run('current().filter(r=>r.status==="FAIL").length'),5);
console.log('PASS: engine checks, 7 view renderers, evidence retesting, invalid input, control filtering, workflow, mapping, review, history and reset.');
