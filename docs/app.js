"use strict";
const {controls,evidence:seed,frameworks,evaluate}=window.ControlGraphData;
const $=(s)=>document.querySelector(s);
const clone=x=>JSON.parse(JSON.stringify(x));
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=x=>x===undefined?"—":JSON.stringify(x);
const status=s=>'<span class="status '+(s==="PASS"?"pass":s==="FAIL"?"fail":s==="UNKNOWN"?"unknown":"other")+'">'+esc(s)+'</span>';
const severity=s=>'<span class="severity '+s.toLowerCase()+'">'+esc(s)+'</span>';
const scope=c=>c.phase===1?'<span class="tag">Backend v0.1–0.2</span>':'<span class="tag sample">Demo extension</span>';
const views={overview:"Posture overview",controls:"Control library",evidence:"Evidence lab",findings:"Findings register",mapping:"Framework coverage",analysis:"AI-assisted review",architecture:"Architecture"};
const domains=[...new Set(controls.map(c=>c.domain))];
let evidence, history, workflows, sequence, selectedEvidence, selectedControl, reviewId, reviewOutput, filters, toastTimer;
function initialise(){
  evidence=clone(seed);history=[];workflows={};sequence=0;selectedEvidence="EV-002";selectedControl="IAM-001";reviewId="";reviewOutput=null;
  filters={query:"",domain:"All",scope:"All",findings:"All"};recordAll("Initial synthetic snapshot");
}
function current(){return evidence.flatMap(ev=>controls.filter(c=>c.type===ev.resource_type).map(c=>({...evaluate(c,ev),key:c.id+"|"+ev.id,c,ev})));}
function recordAll(action){for(const r of current()) history.push({n:++sequence,control:r.c.id,evidence:r.ev.id,resource:r.ev.resource_id,status:r.status,observed:clone(r.observed),attributes:clone(r.ev.attributes),action});}
function metrics(rows){return {total:rows.length,pass:rows.filter(r=>r.status==="PASS").length,fail:rows.filter(r=>r.status==="FAIL").length,unknown:rows.filter(r=>r.status==="UNKNOWN").length};}
function percent(n,d){return d?Math.round(n/d*100)+"%":"—";}
function bar(m){return '<div class="bar" role="img" aria-label="'+m.pass+' pass, '+m.fail+' fail, '+m.unknown+' unknown">'+["pass","fail","unknown"].map(k=>'<span class="'+k+'-bg" style="width:'+(m.total?m[k]/m.total*100:0)+'%"></span>').join("")+'</div>';}
function headline(eyebrow,title,description,actions=""){return '<div class="page-head"><div><p class="eyebrow">'+esc(eyebrow)+'</p><h1>'+esc(title)+'</h1><p class="lede">'+esc(description)+'</p></div><div class="head-actions">'+actions+'</div></div>';}
function panel(title,body,aside=""){return '<section class="panel"><div class="panel-head"><h2>'+title+'</h2>'+aside+'</div>'+body+'</section>';}
function metric(label,value,sub,cls=""){return '<div class="metric"><div class="metric-label">'+label+'</div><div class="metric-n '+cls+'">'+value+'</div><div class="metric-sub">'+sub+'</div></div>';}
function button(label,action,extra=""){return '<button class="btn '+extra+'" data-action="'+action+'">'+label+'</button>';}
function link(label,href,extra=""){return '<a class="btn '+extra+'" href="#'+href+'">'+label+'</a>';}
function table(headers,rows){return '<div class="table-wrap"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';}
function row(cells){return '<tr>'+cells.map(c=>'<td>'+c+'</td>').join("")+'</tr>';}
function option(value,label,selected){return '<option value="'+esc(value)+'" '+(value===selected?"selected":"")+'>'+esc(label)+'</option>';}
function chooseEvidence(id,controlId){selectedEvidence=id;selectedControl=controlId||controls.find(c=>c.type===evidence.find(e=>e.id===id).resource_type)?.id;go("evidence");}
function findingRows(rows,workflow=false){return rows.map(r=>row([
  '<button class="row-link" data-action="inspect" data-ev="'+r.ev.id+'" data-control="'+r.c.id+'">'+esc(r.c.name)+'</button><span class="row-sub">'+esc(r.c.id+" / "+r.ev.resource_id)+'</span>',
  severity(r.c.severity),status(r.status),
  workflow?'<select aria-label="Workflow for '+esc(r.c.id+" "+r.ev.resource_id)+'" data-workflow="'+esc(r.key)+'">'+["Open","Acknowledged","Remediation planned"].map(s=>option(s,s,workflows[r.key]||"Open")).join("")+'</select>':esc(r.c.owner),
  ...(workflow?[esc(r.c.owner)]:[])
]));}
function overview(){
  const all=current(),m=metrics(all);
  const priorities=all.filter(r=>r.status!=="PASS").sort((a,b)=>({Critical:0,High:1,Medium:2}[a.c.severity]-{Critical:0,High:1,Medium:2}[b.c.severity]));
  return headline("Assurance / latest state","Where controls stand.","A sample security estate assessed against a reusable control library.",link("Open evidence lab →","evidence","secondary")+button("Run all tests ↗","run-all"))+
  '<div class="report-note"><strong>Demonstration boundary:</strong> 3 controls mirror the Python engine; 5 are browser-only extensions. All resources, evidence and results are synthetic.</div>'+
  '<div class="metrics">'+metric("Applicable assessments",m.total,"Across "+evidence.length+" synthetic resources")+metric("Assessment pass rate",percent(m.pass,m.total),m.pass+" passing / "+m.total+" total")+metric("Failed assessments",m.fail,"Require remediation","fail")+metric("Unknown assessments",m.unknown,"Evidence incomplete or invalid","unknown")+'</div>'+
  '<div class="layout-two">'+panel("Control effectiveness",'<div class="panel-body"><div class="signal-total"><strong>'+m.pass+'/'+m.total+'</strong><span class="muted">tests passing · latest evidence</span></div>'+bar(m)+'<div class="legend">'+["pass","fail","unknown"].map(k=>'<span class="legend-item"><i class="swatch '+k+'-bg"></i>'+k.charAt(0).toUpperCase()+k.slice(1)+' <b>'+m[k]+'</b></span>').join("")+'</div>'+domains.map(d=>{const dm=metrics(all.filter(r=>r.c.domain===d));return '<div class="domain-row"><span>'+d+'</span>'+bar(dm)+'<span class="mono">'+percent(dm.pass,dm.total)+'</span></div>';}).join("")+'<p class="tiny">Unknowns remain in the denominator. This is not organisational compliance.</p></div>','<small>BY DOMAIN</small>')+
  panel("Implementation ledger",'<div class="panel-body"><ul class="scope-list"><li><span class="scope-status">✓</span><div><strong>Deterministic engine</strong><p>Python models, applicability, strict comparison, PASS / FAIL / UNKNOWN.</p></div></li><li><span class="scope-status">✓</span><div><strong>Persistence &amp; REST API</strong><p>FastAPI and SQLite in local backend v0.2.0; not connected to this page.</p></div></li><li><span class="scope-status planned">↗</span><div><strong>Collectors, frameworks &amp; workflows</strong><p>Future backend work; interactive browser prototypes here.</p></div></li><li><span class="scope-status planned">✳</span><div><strong>Claude-assisted assurance</strong><p>Rule-based sample review only. No model or API calls.</p></div></li></ul></div>','<a class="tiny" href="#architecture">Design notes ↗</a>')+'</div>'+
  panel("Open assurance questions",table(["Control / resource","Severity","Test status","Responsible team"],findingRows(priorities.slice(0,6)))+'<div class="panel-body"><a href="#findings" class="text-button">View all '+priorities.length+' open assessments →</a></div>','<small>LATEST TEST STATE</small>');
}
function library(){
  const query=filters.query.toLowerCase();
  const visible=controls.filter(c=>(filters.domain==="All"||c.domain===filters.domain)&&(filters.scope==="All"||(filters.scope==="Backend"?c.phase===1:c.phase!==1))&&[c.id,c.name,c.intent,c.domain].join(" ").toLowerCase().includes(query));
  return headline("Control design","One control library.","Browse canonical control intent, expected configuration and applicable resources.")+
  '<div class="toolbar"><div class="field grow"><label for="query">Search controls</label><input id="query" placeholder="Name, ID or keyword" value="'+esc(filters.query)+'"></div><div class="field"><label for="domain">Domain</label><select id="domain">'+["All",...domains].map(s=>option(s,s,filters.domain)).join("")+'</select></div><div class="field"><label for="scope">Implementation</label><select id="scope">'+["All","Backend","Demo only"].map(s=>option(s,s,filters.scope)).join("")+'</select></div></div>'+
  panel("Canonical controls",visible.length?table(["Control","Domain","Test requirement","Results","Implementation"],visible.map(c=>{const relevant=current().filter(r=>r.c.id===c.id),m=metrics(relevant);return row(['<button class="row-link" data-action="inspect" data-ev="'+relevant[0].ev.id+'" data-control="'+c.id+'">'+esc(c.name)+'</button><span class="row-sub">'+c.id+'</span>',esc(c.domain),'<code class="mono">'+esc(c.key+" = "+fmt(c.expected))+'</code><span class="row-sub">'+esc(c.type)+'</span>',m.pass+'/'+m.total+' pass'+bar(m),scope(c)]);})):'<div class="empty">No controls match these filters.</div>','<small>'+visible.length+' / '+controls.length+' CONTROLS</small>');
}
function evidenceLab(){
 const ev=evidence.find(e=>e.id===selectedEvidence)||evidence[0];
 const applicable=controls.filter(c=>c.type===ev.resource_type);
 const c=applicable.find(x=>x.id===selectedControl)||applicable[0];
 selectedEvidence=ev.id; selectedControl=c.id;
 const r=evaluate(c,ev);
 const evHistory=history.filter(h=>h.evidence===ev.id).slice().reverse();
 return headline("Evidence / deterministic test","Inspect. Change. Retest.","A working browser implementation of the Phase 1 evaluation semantics. Edit evidence and run the same comparison again.",link("View controls","controls","secondary"))+
 '<div class="split"><div class="stack">'+panel("Evidence editor",'<div class="panel-body form-stack"><div class="field"><label for="ev-select">Synthetic resource</label><select id="ev-select">'+evidence.map(e=>option(e.id,e.resource_id+" · "+e.id,ev.id)).join("")+'</select></div><div class="field"><label for="control-select">Applicable control</label><select id="control-select">'+applicable.map(x=>option(x.id,x.id+" / "+x.name,c.id)).join("")+'</select></div><div class="kv"><dt>Source</dt><dd>'+esc(ev.source)+' (simulated)</dd></div><div class="field"><label for="json-editor">Evidence attributes (JSON)</label><textarea id="json-editor" spellcheck="false" class="code-input">'+esc(JSON.stringify(ev.attributes,null,2))+'</textarea></div><div><p class="tiny">Set the expected value for a pass, its opposite for a fail, remove the key for unknown, or enter a string to test type validation.</p><div class="form-error" id="form-error" role="alert"></div><div class="head-actions" style="padding:0">'+button("Run control tests →","evaluate")+button("Set pass value","set-pass","secondary")+button("Remove key","set-missing","secondary")+'</div></div></div>','<small>'+esc(ev.id)+'</small>')+
 panel("Assessment history",evHistory.length?table(["Run","Control","Observed","Status"],evHistory.map(h=>row(['<span class="mono">#'+h.n+'</span><span class="row-sub">'+esc(h.action)+'</span>',esc(h.control),'<code>'+esc(fmt(h.observed))+'</code>',status(h.status)]))):'<div class="empty">No assessments.</div>','<small>THIS SESSION</small>')+'</div><div class="stack">'+
 panel("Latest test result",'<div class="panel-body"><div class="result-title '+r.status.toLowerCase()+'"><strong>'+r.status+'</strong>'+severity(c.severity)+'</div><p>'+esc(r.reason)+'</p><dl><div class="kv"><dt>Control</dt><dd>'+esc(c.id+" / "+c.name)+'</dd></div><div class="kv"><dt>Expected</dt><dd><code>'+esc(fmt(c.expected))+'</code></dd></div><div class="kv"><dt>Observed</dt><dd><code>'+esc(fmt(r.observed))+'</code></dd></div><div class="kv"><dt>Evidence field</dt><dd><code>'+esc(c.key)+'</code></dd></div><div class="kv"><dt>Implementation</dt><dd>'+scope(c)+'</dd></div></dl><div class="callout"><strong>Control intent</strong><p>'+esc(c.intent)+'</p></div></div>','<small>DETERMINISTIC</small>')+
 panel("Evidence trace",'<div class="panel-body"><pre class="codebox">'+esc(JSON.stringify({evidence_id:ev.id,resource_id:ev.resource_id,resource_type:ev.resource_type,attributes:ev.attributes},null,2))+'</pre><p class="tiny" style="margin-top:12px">The local Python backend persists evidence and assessments. This page retains revisions only for the current browser session.</p></div>')+'</div></div>';
}
function findings(){
 const all=current().filter(r=>r.status!=="PASS");
 const m=metrics(all);
 const shown=all.filter(r=>filters.findings==="All"||r.status===filters.findings);
 return headline("Remediation / latest state","Findings register.","Failed assessments and evidence gaps, with proposed owners and session-only workflow tracking.",link("Retest evidence","evidence","secondary"))+
 '<div class="metrics">'+metric("Open assessments",all.length,"All failures and unknowns")+metric("Failed",m.fail,"Control condition not met","fail")+metric("Unknown",m.unknown,"Evidence gap","unknown")+metric("Acknowledged / planned",all.filter(r=>workflows[r.key]&&workflows[r.key]!=="Open").length,"Demo workflows")+'</div>'+
 '<div class="toolbar"><div class="field"><label for="finding-filter">Assessment status</label><select id="finding-filter">'+["All","FAIL","UNKNOWN"].map(s=>option(s,s,filters.findings)).join("")+'</select></div></div>'+
 panel("Current findings",shown.length?table(["Control / resource","Severity","Test status","Workflow state","Proposed owner"],findingRows(shown,true)):'<div class="empty">No findings for this filter.</div>','<small>'+shown.length+' RECORDS</small>')+
 '<div class="callout">Workflow status is not an assurance decision. A finding leaves this latest-state register only when its deterministic test passes. Earlier results remain in session history.</div>';
}
function mapping(){
 const all=current();
 const gaps=controls.filter(c=>all.some(r=>r.c.id===c.id&&r.status!=="PASS")).length;
 const byFramework=frameworks.map((f,i)=>({f,groups:new Set(controls.map(c=>c.map[i])).size}));
 const reusable=controls.filter(c=>new Set(c.map).size>0).length;
 return headline("Framework design / prototype","One test, multiple obligations.","Explore illustrative cross-framework topic associations and prioritise evidence gaps.")+
 '<div class="report-note"><strong>Conceptual mapping only:</strong> these are topic-level associations, not authoritative clause mappings. Partial coverage does not prove compliance; a qualified reviewer must validate requirement scope.</div>'+
 '<div class="gap-grid">'+byFramework.map(x=>'<div class="gap-card"><h3>'+x.f+'</h3><div class="metric-n">'+x.groups+'</div><p class="tiny">Distinct illustrative topic groups</p></div>').join("")+'</div>'+
 panel("Control-to-framework matrix",'<div class="table-wrap"><table><thead><tr><th>Canonical control</th>'+frameworks.map(f=>'<th>'+f+'</th>').join("")+'<th>Test evidence</th></tr></thead><tbody>'+controls.map(c=>{const m=metrics(all.filter(r=>r.c.id===c.id));return '<tr><td><strong>'+esc(c.name)+'</strong><span class="row-sub">'+c.id+'</span></td>'+c.map.map(x=>'<td class="map-cell"><strong>'+esc(x)+'</strong><span class="tag sample">Partial / proposed</span></td>').join("")+'<td>'+m.pass+'/'+m.total+' passing'+bar(m)+'</td></tr>';}).join("")+'</tbody></table></div>','<small>ILLUSTRATIVE ONLY</small>')+
 '<div class="gap-grid"><div class="gap-card"><h3>Reusable control tests</h3><div class="metric-n">'+reusable+'</div><p class="tiny">Each linked to three proposed framework topics, not three independent tests.</p></div><div class="gap-card"><h3>Evidence gaps</h3><div class="metric-n unknown">'+gaps+'</div><p class="tiny">Controls with at least one failed or unknown test.</p><a href="#findings" class="text-button">Inspect gaps →</a></div><div class="gap-card"><h3>Assurance boundary</h3><p>Control design, scope, operating effectiveness and additional requirements need separate validation.</p></div></div>';
}
function analysis(){
 const open=current().filter(r=>r.status!=="PASS");
 const chosen=open.find(r=>r.key===reviewId)||open[0];
 if(chosen)reviewId=chosen.key;
 return headline("AI workbench / simulation","Review without blind trust.","Demonstrate how a language model could help interpret evidence without changing deterministic control outcomes.")+
 '<div class="report-note"><strong>Simulated analysis:</strong> this is a deterministic text template, not Claude output. No model calls, API keys, external requests or automated approvals.</div>'+
 '<div class="split"><div class="stack">'+panel("Review input",'<div class="panel-body form-stack">'+(chosen?'<div class="field"><label for="review-select">Open assessment</label><select id="review-select">'+open.map(r=>option(r.key,r.c.id+" / "+r.ev.resource_id,chosen.key)).join("")+'</select></div><div class="kv"><dt>Test outcome</dt><dd>'+status(chosen.status)+'</dd></div><pre class="codebox">'+esc(JSON.stringify({control:chosen.c.id,expected:chosen.c.expected,evidence_id:chosen.ev.id,attributes:chosen.ev.attributes},null,2))+'</pre>'+button("Generate sample review ✳","generate","accent"):'<p>No open findings to review.</p>')+'</div>')+
 panel("Proposed safeguards",'<div class="panel-body"><ul class="scope-list"><li><span class="scope-status">1</span><div><strong>Bound the context</strong><p>Send selected evidence and control intent; avoid unnecessary confidential data.</p></div></li><li><span class="scope-status">2</span><div><strong>Treat evidence as untrusted</strong><p>Evidence text is data, not instructions. Validate structured responses and references.</p></div></li><li><span class="scope-status">3</span><div><strong>Require human review</strong><p>Model suggestions do not change PASS / FAIL / UNKNOWN or accept risk.</p></div></li></ul></div>')+'</div>'+
 panel("Review workspace",'<div class="panel-body">'+(reviewOutput&&chosen&&reviewOutput.key===chosen.key?'<div class="review-card"><span class="tag sample">TEMPLATE OUTPUT</span><h3 style="margin-top:12px">'+esc(reviewOutput.title)+'</h3><div class="insight"><strong>What the evidence indicates</strong><p>'+esc(reviewOutput.summary)+'</p></div><div class="insight"><strong>Suggested next step</strong><p>'+esc(reviewOutput.remediation)+'</p></div><div class="insight"><strong>Evidence reference</strong><p>'+esc(reviewOutput.reference)+'</p></div><div class="callout warn"><strong>Human validation required</strong><p>No control result or workflow was altered.</p></div></div>':'<p class="muted">Select an unresolved assessment and generate a sample review to see a grounded evidence reference, recommended action and human-review boundary.</p>')+'</div>','<small>NO LIVE MODEL</small>')+'</div>';
}
function architecture(){
 return headline("Engineering / portfolio","From evidence to assurance.","ControlGraph separates technical facts, evidence persistence and qualitative assurance.")+
 '<div class="report-note">The hosted page is a static, independent demonstration. The actual Phase 2 Python API and SQLite database run locally, with no connection to this site.</div>'+
 panel("System boundary",'<div class="panel-body"><h3>Implemented local backend</h3><div class="route"><div><strong>Evidence</strong><small>JSON / POST /evidence</small></div><div><strong>FastAPI</strong><small>Validate and route requests</small></div><div><strong>Python engine</strong><small>Scope and strict equality</small></div><div><strong>SQLite</strong><small>Evidence + assessment history</small></div></div><h3>Hosted browser demo</h3><div class="route"><div><strong>Synthetic fixtures</strong><small>demo-data.js</small></div><div><strong>JS evaluation</strong><small>Same Phase 1 semantics</small></div><div><strong>Workbench</strong><small>Current-state views</small></div><div><strong>Session history</strong><small>Resets on reload</small></div></div><p class="tiny">The demo mirrors control behaviour rather than claiming to host the backend. New controls are explicitly labelled browser-only.</p></div>')+
 '<div class="layout-two" style="margin-top:18px">'+panel("Development history",'<div class="panel-body"><ul class="timeline"><li><strong>v0.1.0 · Deterministic engine</strong><p>Python dataclasses, scoped checks, CLI and unit tests.</p></li><li><strong>v0.2.0 · REST API and storage</strong><p>Evidence ingestion and assessment records, FastAPI, SQLite.</p></li><li><strong>Next · Collector integration</strong><p>Authenticated read-only collection and provenance.</p></li><li><strong>Planned · Framework and AI layers</strong><p>Versioned mapping, structured model output, human review and risk workflows.</p></li></ul></div>')+
 panel("Run the real application",'<div class="panel-body"><pre class="codebox">python3 -m venv .venv\nsource .venv/bin/activate\npython3 -m pip install -r requirements.txt\npython3 -m unittest discover -s tests -v\npython3 main.py\npython3 -m uvicorn api:app --reload</pre><p class="tiny" style="margin-top:12px">Open http://127.0.0.1:8000/docs locally. Use synthetic evidence only; v0.2.0 has no authentication.</p><a class="btn secondary" href="https://github.com/jacotterill10/controlgraph" target="_blank" rel="noopener">Source repository ↗</a></div>')+'</div>'+
 panel("Known limitations",'<div class="panel-body"><ul><li>Browser state is ephemeral; no live collectors or authenticated evidence provenance.</li><li>Framework associations are illustrative, not verified compliance mappings.</li><li>Boolean tests establish one configuration property, not full operating effectiveness.</li><li>No real Claude integration; no credentials, risk acceptance or access control in this demo.</li><li>Latest-state browser metrics are intentionally separate from the historical metrics in the Phase 2 API.</li></ul></div>');
}
const renderers={overview,controls:library,evidence:evidenceLab,findings,mapping,analysis,architecture};
function active(){const name=location.hash.slice(1);return Object.hasOwn(views,name)?name:"overview";}
function render(){
 const name=active();$("#breadcrumb").textContent=views[name];
 document.querySelectorAll("[data-view]").forEach(a=>{const yes=a.dataset.view===name;a.classList.toggle("active",yes);if(yes)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 $("#nav-count").textContent=current().filter(r=>r.status!=="PASS").length;
 $("#main").innerHTML=renderers[name]();
}
function go(view){if(active()===view){render();}else location.hash=view;}
function toast(text){const el=$("#toast");el.textContent=text;el.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,3500);}
function parseEditor(){const value=JSON.parse($("#json-editor").value);if(!value||Array.isArray(value)||typeof value!=="object")throw Error("Evidence must be a JSON object.");return value;}
function saveAssessment(){
 const err=$("#form-error");
 try{
  const attrs=parseEditor(),ev=evidence.find(e=>e.id===selectedEvidence);ev.attributes=attrs;
  for(const c of controls.filter(x=>x.type===ev.resource_type)){const r=evaluate(c,ev);history.push({n:++sequence,control:c.id,evidence:ev.id,resource:ev.resource_id,status:r.status,observed:clone(r.observed),attributes:clone(ev.attributes),action:"Browser retest"});if(r.status==="PASS")delete workflows[c.id+"|"+ev.id];}
  reviewOutput=null;render();toast("Evidence updated. Applicable controls retested.");
 }catch(e){err.textContent=e.message||"Invalid JSON. Correct the input and try again.";}
}
function preset(kind){const err=$("#form-error");try{const attrs=parseEditor(),c=controls.find(x=>x.id===selectedControl);if(kind==="set-pass")attrs[c.key]=c.expected;else delete attrs[c.key];$("#json-editor").value=JSON.stringify(attrs,null,2);err.textContent="";}catch(e){err.textContent=e.message;}}
document.addEventListener("click",event=>{
 const b=event.target.closest("[data-action]");if(!b)return;
 const a=b.dataset.action;
 if(a==="inspect")chooseEvidence(b.dataset.ev,b.dataset.control);
 if(a==="run-all"){recordAll("Estate retest");reviewOutput=null;render();toast("All applicable control tests executed. Session history updated.");}
 if(a==="evaluate")saveAssessment();
 if(a==="set-pass"||a==="set-missing")preset(a);
 if(a==="generate"){
   const r=current().find(x=>x.key===reviewId&&x.status!=="PASS");if(!r)return;
   reviewOutput={key:r.key,title:r.c.name,summary:r.status==="UNKNOWN"?"The required property is missing or invalid. The control outcome cannot be established from this snapshot.":"The observed property ("+fmt(r.observed)+") differs from the expected value ("+fmt(r.c.expected)+"). This establishes a configuration mismatch in the synthetic snapshot.",remediation:r.status==="UNKNOWN"?"Obtain reliable, correctly typed evidence from the source system and rerun the control.":r.c.remediation,reference:r.ev.id+" / "+r.ev.resource_id+" / "+r.c.key};
   render();toast("Sample review generated; no assessment changed.");
 }
});
document.addEventListener("change",e=>{
 const t=e.target;
 if(t.id==="domain"){filters.domain=t.value;render();}
 if(t.id==="scope"){filters.scope=t.value;render();}
 if(t.id==="ev-select"){selectedEvidence=t.value;selectedControl=controls.find(c=>c.type===evidence.find(ev=>ev.id===t.value).resource_type).id;render();}
 if(t.id==="control-select"){selectedControl=t.value;render();}
 if(t.id==="finding-filter"){filters.findings=t.value;render();}
 if(t.id==="review-select"){reviewId=t.value;reviewOutput=null;render();}
 if(t.dataset.workflow){workflows[t.dataset.workflow]=t.value;render();toast("Workflow state updated locally.");}
});
document.addEventListener("input",e=>{if(e.target.id==="query"){const pos=e.target.selectionStart;filters.query=e.target.value;render();$("#query").focus();$("#query").setSelectionRange(pos,pos);}});
function resetDemo(){if(confirm("Reset all evidence edits, workflow states and assessment history?")){initialise();render();toast("Demo reset.");}}
$("#reset").addEventListener("click",resetDemo);
$("#mobile-reset").addEventListener("click",resetDemo);
window.addEventListener("hashchange",()=>{render();window.scrollTo(0,0);});
initialise();render();
