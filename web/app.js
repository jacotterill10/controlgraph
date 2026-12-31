"use strict";
const $=id=>document.getElementById(id);
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt=x=>x===undefined?"—":JSON.stringify(x);
const code=x=>'<code class="mono mono-wrap">'+esc(x)+'</code>';
const status=s=>'<span class="status '+(s==="PASS"?"pass":s==="FAIL"?"fail":s==="UNKNOWN"?"unknown":"other")+'">'+esc(s)+'</span>';
const severity=s=>'<span class="severity '+String(s).toLowerCase()+'">'+esc(s)+'</span>';
const head=(eyebrow,title,description,actions="")=>'<div class="page-head"><div><p class="eyebrow">'+esc(eyebrow)+'</p><h1>'+esc(title)+'</h1><p class="lede">'+esc(description)+'</p></div><div class="head-actions">'+actions+'</div></div>';
const panel=(title,body,aside="")=>'<section class="panel"><div class="panel-head"><h2>'+esc(title)+'</h2>'+aside+'</div>'+body+'</section>';
const table=(headers,rows)=>rows.length?'<div class="table-wrap"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+esc(x)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>':'<div class="empty">No records.</div>';
const row=cells=>'<tr>'+cells.map(x=>'<td>'+x+'</td>').join("")+'</tr>';
const btn=(label,action,extra="",attrs="")=>'<button type="button" class="btn '+extra+'" data-action="'+action+'" '+attrs+'>'+esc(label)+'</button>';
const link=(label,view)=>'<a class="btn secondary" href="#'+view+'">'+esc(label)+'</a>';
const opt=(v,label,sel)=>'<option value="'+esc(v)+'" '+(String(v)===String(sel)?"selected":"")+'>'+esc(label)+'</option>';
const field=(id,label,html)=>'<div class="field"><label for="'+id+'">'+esc(label)+'</label>'+html+'</div>';
const metric=(label,value,sub,cls="")=>'<div class="metric"><div class="metric-label">'+esc(label)+'</div><div class="metric-n '+cls+'">'+esc(value)+'</div><div class="metric-sub">'+esc(sub)+'</div></div>';
const bar=m=>'<div class="bar" role="img" aria-label="'+m.pass+' pass, '+m.fail+' fail, '+m.unknown+' unknown">'+["pass","fail","unknown"].map(k=>'<span class="'+k+'-bg" style="width:'+(m.total?m[k]/m.total*100:0)+'%"></span>').join("")+'</div>';
const percent=n=>n===null?"—":Math.round(n*10)/10+"%";
const views={overview:"Posture overview",controls:"Control catalogue",evidence:"Evidence vault",findings:"Findings register",mapping:"Framework coverage",exceptions:"Exception register",analysis:"Advisory reviews",audit:"Audit & integrations"};
let key="",session=null,all=[],controls=[],inventory=[],selected=null,filter="",selectedFinding="",selectedReview="",reviewMode="template",reviewOutput=null,epoch=0,toastTimer,detail=null;
function toast(s){$("toast").textContent=s;$("toast").hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").hidden=true,3800);}
async function api(path,options={}){
 const headers={"X-ControlGraph-Key":key,...(options.body?{"Content-Type":"application/json"}:{})};
 const res=await fetch("/api/v1"+path,{...options,headers});
 if(!res.ok){const body=await res.json().catch(()=>({detail:"Request failed"}));if(res.status===401){session=null;$("key-dialog").showModal();}throw Error(typeof body.detail==="string"?body.detail:JSON.stringify(body.detail));}
 return res.json();
}
function active(){const v=location.hash.slice(1);return Object.hasOwn(views,v)?v:"overview";}
function go(v){if(active()===v)render();else location.hash=v;}
function error(e){$("main").innerHTML='<div class="banner-error" role="alert">'+esc(e.message)+'</div>'+btn("Retry","refresh","secondary");}
function mutationAllowed(){return session&&["operator","reviewer","local"].includes(session.role);}
function notice(){return mutationAllowed()?"":'<div class="report-note">Read-only role. Connect as operator to submit evidence or update findings.</div>';}
function inspectButton(r){return '<button class="row-link" data-action="inspect" data-resource="'+r.resource+'">'+esc(r.name||r.resource_id)+'</button><span class="row-sub">'+esc(r.control_id||r.namespace)+" / "+esc(r.resource_id)+'</span>';}
function issues(){return all.filter(r=>r.status!=="PASS");}
function rowsFor(rid){return all.filter(r=>r.resource===Number(rid));}
function findingRow(r){return row([inspectButton(r),severity(r.severity),status(r.status),esc(r.workflow),esc(r.owner),r.exception?esc(r.exception.effective_state):"—"]);}
async function overview(){
 const m=await api("/dashboard");
 return head("Assurance / current state","Where controls stand.","Deterministic control evaluations over the declared resource inventory.",btn("Export CSV ↓","export","secondary")+link("Inspect evidence →","evidence"))+
 '<div class="report-note"><strong>Scope:</strong> synthetic or authorised local evidence only. Latest-state pass rate includes missing and stale evidence as unknown. It is not an organisational compliance score.</div>'+
 '<div class="metrics">'+metric("Applicable tests",m.total,m.inventory+" declared resources")+metric("Assessment pass rate",percent(m.pass_rate),m.pass+" passing / "+m.total+" total")+metric("Failed assessments",m.fail,"Configuration mismatch","fail")+metric("Unknown assessments",m.unknown,"Missing, stale or invalid","unknown")+'</div>'+
 '<div class="layout-two">'+panel("Control outcomes",'<div class="panel-body"><div class="signal-total"><strong>'+m.pass+'/'+m.total+'</strong><span class="muted">Passing tests</span></div>'+bar(m)+'<div class="legend"><span class="legend-item"><i class="swatch pass-bg"></i>Pass '+m.pass+'</span><span class="legend-item"><i class="swatch fail-bg"></i>Fail '+m.fail+'</span><span class="legend-item"><i class="swatch unknown-bg"></i>Unknown '+m.unknown+'</span></div>'+Object.entries(m.domains).map(([d,x])=>'<div class="domain-row"><span>'+esc(d)+'</span>'+bar(x)+'<span class="mono">'+esc(percent(x.pass_rate))+'</span></div>').join("")+'<div class="callout">Inventory evidence coverage: <strong>'+m.resources_with_evidence+'/'+m.inventory+'</strong> resources have at least one snapshot. Freshness is evaluated separately.</div></div>','<small>BY DOMAIN</small>')+
 panel("Assurance pipeline",'<div class="panel-body"><ul class="scope-list"><li><span class="scope-status">1</span><div><strong>Collect &amp; register</strong><p>Explicit inventory, synthetic fixtures, manual ingestion or opt-in read-only collectors.</p></div></li><li><span class="scope-status">2</span><div><strong>Evaluate deterministically</strong><p>Versioned controls, strict typing and evidence freshness.</p></div></li><li><span class="scope-status">3</span><div><strong>Trace &amp; remediate</strong><p>Append-only snapshots, persistent findings and expiry-bound exceptions.</p></div></li><li><span class="scope-status">4</span><div><strong>Review with AI</strong><p>Template or optional Claude review; no change to test outcome.</p></div></li></ul></div>')+'</div>'+
 panel("Current open assessments",table(["Control / resource","Severity","Test","Workflow","Owner","Exception"],issues().slice().sort((a,b)=>({Critical:0,High:1,Medium:2}[a.severity]-{Critical:0,High:1,Medium:2}[b.severity])).slice(0,8).map(findingRow))+'<div class="panel-body"><a class="text-button" href="#findings">View complete register →</a></div>','<small>'+issues().length+' UNRESOLVED</small>');
}
function library(){
 const q=filter.toLowerCase(),cs=controls.filter(c=>[c.id,c.name,c.domain,c.intent].join(" ").toLowerCase().includes(q));
 return head("Control design","Canonical controls.","Each version has explicit applicability, test intent and required configuration.")+
 '<div class="toolbar"><div class="field grow"><label for="search">Search controls</label><input id="search" value="'+esc(filter)+'" placeholder="Search by ID, name or domain"></div></div>'+
 panel("Control catalogue",table(["Control","Scope & intent","Expected condition","Current tests","Freshness"],cs.map(c=>{const a=all.filter(r=>r.control_id===c.id),p=a.filter(r=>r.status==="PASS").length;return row([esc(c.name)+'<span class="row-sub">'+esc(c.id+" @ "+c.version+" · "+c.domain)+'</span>',code(c.resource_type)+'<p class="tiny">'+esc(c.intent)+'</p>',code(c.key+" = "+fmt(c.expected))+'<span class="row-sub">'+esc(c.severity)+'</span>',p+"/"+a.length+" pass",esc(c.max_age_hours)+" h"]);})),'<small>'+cs.length+' / '+controls.length+'</small>');
}
async function evidence(){
 const inv=inventory.find(i=>i.id===Number(selected))||inventory[0];
 if(inv){selected=inv.id; const [d,h,eh]=await Promise.all([api("/resources/"+inv.id),api("/resources/"+inv.id+"/assessments"),api("/resources/"+inv.id+"/evidence")]);detail=d;
 const writable=mutationAllowed()&&["manual","synthetic"].includes(inv.namespace);
 return head("Evidence / provenance","Evidence vault.","Inspect immutable snapshots, submit a new observation and retest applicable controls.",link("Control catalogue","controls"))+notice()+
 '<div class="split"><div class="stack">'+panel("Resource & evidence",'<div class="panel-body form-stack">'+field("resource","Inventory resource",'<select id="resource">'+inventory.map(i=>opt(i.id,i.namespace+" / "+i.resource_id,inv.id)).join("")+'</select>')+
 '<div class="kv"><dt>Type</dt><dd>'+code(inv.resource_type)+'</dd></div><div class="kv"><dt>Source</dt><dd>'+esc(d.latest?.source||"No snapshot")+'</dd></div><div class="kv"><dt>Collected</dt><dd>'+esc(d.latest?.collected_at||"—")+'</dd></div>'+
 '<div class="kv"><dt>SHA-256</dt><dd class="mono mono-wrap">'+esc(d.latest?.sha256||"—")+'</dd></div>'+
 field("attributes","JSON evidence attributes",'<textarea id="attributes" class="code-input" spellcheck="false" '+(writable?"":"readonly")+'>'+esc(JSON.stringify(d.latest?.attributes||{},null,2))+'</textarea>')+
 (writable?'<p class="tiny">A new snapshot is appended; existing evidence and assessment history are not overwritten.</p>'+btn("Submit & assess →","ingest"): '<p class="disabled-note">Collector namespaces are read-only in this UI. Run the relevant collector again to refresh them.</p>')+'</div>')+
 panel("Inventory registration",registerForm())+'</div><div class="stack">'+
 panel("Current assessment results",table(["Control","Observed / expected","Outcome","Explanation"],d.assessments.map(r=>row([esc(r.name)+'<span class="row-sub">'+esc(r.control_id)+'</span>',code(fmt(r.observed)+" / "+fmt(r.expected)),status(r.status),esc(r.reason)]))))+
 panel("Assessment history",table(["Record / evidence","Control","Outcome","Assessed"],h.map(r=>row([code("#"+r.id+" / EV-"+r.evidence_id),esc(r.control_id+" @ "+r.control_version),status(r.status),esc(r.assessed_at.slice(0,19))]))),'<small>APPEND-ONLY</small>')+
 panel("Evidence snapshot history",table(["Evidence","Collected","Hash"],eh.map(e=>row([code("EV-"+e.id),esc(e.collected_at.slice(0,19)),code(e.sha256.slice(0,16)+"…")]))))+'</div></div>';
 }
 return head("Evidence / inventory","Evidence vault.","Register inventory before submitting evidence.")+panel("Register an asset",registerForm());
}
function registerForm(){
 return '<div class="panel-body form-stack">'+field("resource-id","Resource identifier",'<input id="resource-id" placeholder="e.g. example-model">')+field("resource-type","Resource type",'<select id="resource-type">'+[...new Set(controls.map(c=>c.resource_type))].map(t=>opt(t,t,"")).join("")+'</select>')+field("namespace","Namespace",'<select id="namespace"><option>synthetic</option><option>manual</option></select>')+(mutationAllowed()?btn("Register resource","register","secondary"):'<p class="tiny">Read-only.</p>')+'</div>';
}
function findingSelect(id,selected){
 return '<select id="'+id+'">'+issues().map(r=>opt(r.resource+"|"+r.control_id,r.control_id+" / "+r.namespace+" / "+r.resource_id,selected)).join("")+'</select>';
}
function selectedRow(value){return issues().find(r=>r.resource+"|"+r.control_id===value)||issues()[0];}
function findings(){
 const r=selectedRow(selectedFinding);if(r)selectedFinding=r.resource+"|"+r.control_id;
 return head("Remediation / accountability","Findings register.","Track remediation without replacing deterministic control status.")+notice()+
 '<div class="stack">'+panel("Unresolved assessments",table(["Control / resource","Severity","Test","Workflow","Owner","Exception"],issues().map(findingRow)))+
 (r?'<div class="split">'+panel("Update workflow",'<div class="panel-body form-stack">'+field("finding-select","Assessment",findingSelect("finding-select",selectedFinding))+field("workflow","Workflow state",'<select id="workflow">'+["Open","Acknowledged","Remediation planned"].map(x=>opt(x,x,r.workflow)).join("")+'</select>')+field("owner","Responsible owner",'<input id="owner" maxlength="120" value="'+esc(r.owner)+'">')+field("note","Remediation note",'<textarea id="note" rows="3">'+esc(r.note)+'</textarea>')+(mutationAllowed()?btn("Save workflow","workflow"):"")+'</div>')+
 panel("Request a time-bound exception",'<div class="panel-body form-stack"><div class="callout warn">A risk exception does not change a failed or unknown control result. A changed evidence snapshot invalidates the displayed approval.</div>'+field("exception-reason","Business justification",'<textarea id="exception-reason" rows="4" placeholder="Document business need and compensating controls"></textarea>')+field("expires","Expiry (days, 1–90)",'<input type="number" id="expires" min="1" max="90" value="30">')+(["operator","local"].includes(session.role)?btn("Request exception","request-exception","secondary"):'<p class="tiny">Operator permission required.</p>')+'</div>')+'</div>':"")+'</div>';
}
async function mapping(){
 const data=await api("/mappings");
 return head("Framework design / common controls","One test, multiple obligations.","Canonical control rationalisation and partial evidence coverage.")+
 '<div class="report-note">'+esc(data.qualification)+'</div>'+
 panel("Framework matrix",table(["Control",...data.frameworks,"Evidence gap"],data.mappings.map(m=>{const c=controls.find(c=>c.id===m.control_id),a=all.filter(x=>x.control_id===c.id);return row([esc(c.name)+'<span class="row-sub">'+esc(c.id)+'</span>',...data.frameworks.map(f=>esc(m.topics[f])+'<span class="row-sub">Partial / proposed</span>'),esc(a.filter(r=>r.status!=="PASS").length+" unresolved / "+a.length)]);})))+
 '<div class="callout">Mappings associate a canonical technical test with broader topic areas. A control may contribute evidence to multiple frameworks; the full requirement, control design and operating effectiveness require additional assurance.</div>';
}
async function exceptions(){
 const rows=await api("/exceptions");
 return head("Risk governance / exceptions","Exception register.","Time-bound requests and reviewer decisions; control outcomes are independent.")+
 '<div class="report-note">In role-key mode, an operator requests and a reviewer decides. Local mode deliberately permits both for demonstration. Expiry and evidence changes are reflected in the current findings.</div>'+
 panel("Exception history",table(["Request","Control / resource","Justification","Expiry","Recorded state","Decision"],rows.map(x=>row([code("#"+x.id),esc(x.control_id+" / "+x.resource),esc(x.reason),esc(x.expires_at.slice(0,10)),status(x.state),x.state==="Requested"&&["local","reviewer"].includes(session.role)?'<div class="inline-actions">'+btn("Approve","decision","secondary",'data-id="'+x.id+'" data-decision="Approved"')+btn("Reject","decision","danger",'data-id="'+x.id+'" data-decision="Rejected"')+'</div>':esc(x.reviewed_by||"—")]))));
}
async function analysis(){
 const r=selectedRow(selectedReview);if(r)selectedReview=r.resource+"|"+r.control_id;
 const prior=await api("/reviews");
 return head("Assurance / human review","Advisory workbench.","Generate evidence-referenced recommendations. Deterministic outcomes never change as a result of advisory analysis.")+
 '<div class="report-note">Template review is offline. Optional Claude review sends only allowlisted synthetic facts after explicit consent; it does not receive raw evidence or identifiers.</div>'+
 '<div class="split"><div class="stack">'+panel("Review request",'<div class="panel-body form-stack">'+(r?field("review-select","Open assessment",findingSelect("review-select",selectedReview))+
 '<div class="kv"><dt>Deterministic result</dt><dd>'+status(r.status)+'</dd></div><div class="kv"><dt>Evidence reference</dt><dd>'+esc(r.evidence_id?"EV-"+r.evidence_id:"No snapshot")+'</dd></div>'+
 field("review-mode","Analysis mode",'<select id="review-mode">'+opt("template","Offline deterministic template",reviewMode)+(session.claude_configured?opt("claude","Claude API (synthetic only)",reviewMode):"")+'</select>')+
 '<label class="checkline"><input type="checkbox" id="consent"> I explicitly consent to sending the allowlisted synthetic facts to Claude if live mode is selected.</label>'+(mutationAllowed()?btn("Generate advisory review","review","accent"):""):'<p>No unresolved assessments.</p>')+'</div>')+
 panel("Persisted review history",table(["Review","Mode","Control","Evidence"],prior.map(x=>row([code("#"+x.id),esc(x.mode),esc(x.control_id),esc(x.evidence_id??"—")]))))+'</div>'+
 panel("Review output",'<div class="panel-body">'+(reviewOutput?'<span class="tag sample">'+esc(reviewOutput.mode.toUpperCase())+'</span><div class="insight"><strong>Summary</strong><p>'+esc(reviewOutput.output.summary)+'</p></div><div class="insight"><strong>Recommendation</strong><p>'+esc(reviewOutput.output.recommendation)+'</p></div><div class="insight"><strong>Limitations</strong><p>'+esc(reviewOutput.output.limitation)+'</p></div><div class="callout warn">Human validation required. Evidence: '+esc(reviewOutput.output.evidence_reference??"not available")+'; control version '+esc(reviewOutput.output.control_version)+'.</div>':'<p class="muted">Select an unresolved assessment to generate an advisory review.</p>')+'</div>')+'</div>';
}
async function audit(){
 const rows=await api("/audit");
 return head("System / audit trail","Audit & integrations.","Local append-only operations log and explicit collector instructions.",'<a class="btn secondary" href="/api/docs" target="_blank" rel="noopener">API documentation ↗</a>')+
 '<div class="layout-two">'+panel("Read-only collectors",'<div class="panel-body"><h3>GitHub</h3><pre class="codebox">python -m controlgraph.collectors github owner/repository</pre><p class="tiny">Only named repositories. Read branch metadata and secret scanning when visible. Missing reads produce unknown.</p><h3>AWS</h3><pre class="codebox">python -m controlgraph.collectors aws --bucket example-bucket --iam-user example-user</pre><p class="tiny">Install optional boto3 dependency and use authorised local credentials. Scoped reads only, no changes.</p></div>')+panel("Security boundary",'<div class="panel-body"><p>API role: <strong>'+esc(session.role)+'</strong></p><p>Authentication: '+(session.auth_enabled?"role API keys enabled":"local demo mode, no authentication")+'</p><p>Claude API: '+(session.claude_configured?"configured; requires explicit consent":"not configured; offline templates available")+'</p><div class="callout warn">Bind to loopback only. No production deployment, SSO or external audit-log integrity claim.</div></div>')+'</div>'+
 panel("Audit records",table(["Time","Actor","Operation","Detail"],rows.map(x=>row([esc(x.timestamp.slice(0,19)),esc(x.actor),code(x.action),code(x.detail)]))),'<small>LAST 200</small>');
}
const renderers={overview,controls:library,evidence,findings,mapping,exceptions,analysis,audit};
async function render(){
 const n=++epoch,v=active();$("breadcrumb").textContent=views[v];document.querySelectorAll("[data-view]").forEach(a=>{a.classList.toggle("active",a.dataset.view===v);if(a.dataset.view===v)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
 try{
  if(!session)session=await api("/session");
  if(n!==epoch)return;
  $("role").textContent="Role: "+session.role;
  [all,controls,inventory]=await Promise.all([api("/current"),api("/controls"),api("/inventory")]);
  if(n!==epoch)return;
  $("nav-count").textContent=issues().length;
  const html=await renderers[v]();if(n===epoch)$("main").innerHTML=html;
 }catch(e){if(n===epoch)error(e);}
}
async function mutate(path,body,method="POST"){await api(path,{method,body:JSON.stringify(body)});toast("Saved to the local database.");await render();}
async function download(){
 const res=await fetch("/api/v1/export.csv",{headers:{"X-ControlGraph-Key":key}});if(!res.ok)throw Error("Export failed");
 const url=URL.createObjectURL(await res.blob()),a=document.createElement("a");a.href=url;a.download="controlgraph-assessments.csv";a.click();URL.revokeObjectURL(url);
}
document.addEventListener("click",async e=>{
 const b=e.target.closest("[data-action]");if(!b)return;
 const a=b.dataset.action;b.disabled=true;
 try{
  if(a==="refresh")await render();
  if(a==="export")await download();
  if(a==="inspect"){selected=Number(b.dataset.resource);go("evidence");}
  if(a==="ingest"){
   const inv=inventory.find(i=>i.id===Number(selected)),attrs=JSON.parse($("attributes").value);
   await mutate("/evidence",{namespace:inv.namespace,resource_id:inv.resource_id,resource_type:inv.resource_type,attributes:attrs});
  }
  if(a==="register"){
   const r=await api("/inventory",{method:"POST",body:JSON.stringify({namespace:$("namespace").value,resource_id:$("resource-id").value,resource_type:$("resource-type").value})});selected=r.resource;toast("Inventory resource registered.");await render();
  }
  if(a==="workflow"){
   const r=selectedRow(selectedFinding);await mutate("/findings/"+r.resource+"/"+r.control_id,{state:$("workflow").value,owner:$("owner").value,note:$("note").value},"PUT");
  }
  if(a==="request-exception"){
   const r=selectedRow(selectedFinding),days=Number($("expires").value);if(!Number.isInteger(days)||days<1||days>90)throw Error("Enter 1–90 days.");
   await mutate("/findings/"+r.resource+"/"+r.control_id+"/exceptions",{reason:$("exception-reason").value,expires_at:new Date(Date.now()+days*86400000-1000).toISOString()});
  }
  if(a==="decision"){
   const note=prompt("Record the reviewer rationale (at least five characters):");if(note!==null)await mutate("/exceptions/"+b.dataset.id+"/decision",{decision:b.dataset.decision,note});
  }
  if(a==="review"){
   const r=selectedRow(selectedReview);reviewOutput=await api("/reviews",{method:"POST",body:JSON.stringify({resource:r.resource,control_id:r.control_id,mode:reviewMode,consent:$("consent").checked})});toast("Review persisted. No assessment changed.");await render();
  }
 }catch(err){toast(err.message);}finally{b.disabled=false;}
});
document.addEventListener("change",e=>{
 const t=e.target;if(t.id==="resource"){selected=Number(t.value);render();}
 if(t.id==="finding-select"){selectedFinding=t.value;render();}
 if(t.id==="review-select"){selectedReview=t.value;reviewOutput=null;render();}
 if(t.id==="review-mode")reviewMode=t.value;
});
document.addEventListener("input",e=>{if(e.target.id==="search"){filter=e.target.value;const pos=e.target.selectionStart;$("main").innerHTML=library();$("search").focus();$("search").setSelectionRange(pos,pos);}});
$("key-button").addEventListener("click",()=>$("key-dialog").showModal());
$("close-key").addEventListener("click",()=>$("key-dialog").close());
$("key-form").addEventListener("submit",e=>{e.preventDefault();key=$("api-key").value;$("api-key").value="";session=null;reviewOutput=null;$("key-dialog").close();render();});
$("refresh").addEventListener("click",render);
window.addEventListener("hashchange",()=>{window.scrollTo(0,0);render();});
render();
