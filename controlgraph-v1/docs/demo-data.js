(function(root){
"use strict";
const controls = [
  {id:"IAM-001",domain:"Identity",name:"Privileged account MFA",type:"privileged_account",key:"mfa_enabled",expected:true,severity:"High",phase:1,intent:"Privileged accounts must enforce MFA.",owner:"Identity engineering",remediation:"Enable MFA on the account and validate enforcement through the identity provider.",map:["Identity & access","Authentication","Identity management"]},
  {id:"CLD-001",domain:"Cloud",name:"Cloud storage exposure",type:"cloud_storage",key:"public_access",expected:false,severity:"Critical",phase:1,intent:"Cloud storage must not be publicly accessible.",owner:"Cloud platform",remediation:"Remove public access grants, validate the effective bucket policy and retest.",map:["Information protection","Logical access","Data protection"]},
  {id:"DEV-001",domain:"Engineering",name:"Branch protection",type:"production_repository",key:"branch_protection",expected:true,severity:"High",phase:1,intent:"Production repositories must enforce branch protection.",owner:"Developer experience",remediation:"Enable protected branch rules and independently verify required reviews and bypass settings.",map:["Secure development","Change management","Platform security"]},
  {id:"IAM-002",domain:"Identity",name:"Inactive access review",type:"service_identity",key:"review_current",expected:true,severity:"Medium",phase:3,intent:"Service identities must have a current access review.",owner:"Identity engineering",remediation:"Review service accounts, remove obsolete grants and document the owner.",map:["Identity & access","Authentication","Identity management"]},
  {id:"CLD-002",domain:"Cloud",name:"Storage encryption",type:"cloud_storage",key:"encrypted",expected:true,severity:"High",phase:3,intent:"Cloud storage must be encrypted at rest.",owner:"Cloud platform",remediation:"Enable approved encryption and verify key ownership and policy.",map:["Information protection","Logical access","Data protection"]},
  {id:"DEV-002",domain:"Engineering",name:"Secret scanning",type:"production_repository",key:"secret_scanning",expected:true,severity:"High",phase:3,intent:"Production repositories must enable secret scanning.",owner:"Developer experience",remediation:"Enable secret scanning and establish a triage process for detections.",map:["Secure development","Change management","Platform security"]},
  {id:"AI-001",domain:"AI systems",name:"Model access restricted",type:"model_endpoint",key:"restricted_access",expected:true,severity:"High",phase:3,intent:"Model endpoints must restrict access to authorised identities.",owner:"AI platform",remediation:"Require workload identity or approved authentication; verify network and application-level controls.",map:["Identity & access","Logical access","Identity management"]},
  {id:"AI-002",domain:"AI systems",name:"Inference audit logging",type:"model_endpoint",key:"audit_logging",expected:true,severity:"Medium",phase:3,intent:"Model endpoints must emit approved audit events.",owner:"AI platform",remediation:"Enable audit events, ensure sensitive prompts are not unnecessarily logged and verify retention.",map:["Logging & monitoring","Monitoring","Continuous monitoring"]}
];
const evidence = [
  {id:"EV-001",resource_id:"aws-admin-001",resource_type:"privileged_account",source:"IAM snapshot",attributes:{mfa_enabled:true}},
  {id:"EV-002",resource_id:"aws-admin-002",resource_type:"privileged_account",source:"IAM snapshot",attributes:{mfa_enabled:false}},
  {id:"EV-003",resource_id:"customer-data-bucket",resource_type:"cloud_storage",source:"AWS snapshot",attributes:{public_access:true,encrypted:true}},
  {id:"EV-004",resource_id:"production-api",resource_type:"production_repository",source:"GitHub snapshot",attributes:{branch_protection:true,secret_scanning:true}},
  {id:"EV-005",resource_id:"model-infrastructure",resource_type:"production_repository",source:"GitHub snapshot",attributes:{secret_scanning:true}},
  {id:"EV-006",resource_id:"artifact-store",resource_type:"cloud_storage",source:"AWS snapshot",attributes:{public_access:false,encrypted:true}},
  {id:"EV-007",resource_id:"inference-gateway",resource_type:"model_endpoint",source:"AI platform snapshot",attributes:{restricted_access:true,audit_logging:false}},
  {id:"EV-008",resource_id:"research-sandbox",resource_type:"model_endpoint",source:"AI platform snapshot",attributes:{restricted_access:false}},
  {id:"EV-009",resource_id:"build-service",resource_type:"service_identity",source:"Identity snapshot",attributes:{review_current:true}},
  {id:"EV-010",resource_id:"legacy-exporter",resource_type:"service_identity",source:"Identity snapshot",attributes:{review_current:false}}
];
const frameworks = ["ISO 27001","SOC 2","NIST CSF"];
function evaluate(control, ev) {
  if(control.type !== ev.resource_type) return {status:"NOT APPLICABLE", observed:null, reason:"Resource type is outside the control scope."};
  const present=Object.prototype.hasOwnProperty.call(ev.attributes,control.key);
  const observed=present?ev.attributes[control.key]:null;
  if(!present) return {status:"UNKNOWN",observed,reason:"Required evidence is missing."};
  if(typeof observed!==typeof control.expected || observed===null) return {status:"UNKNOWN",observed,reason:"Evidence has an unexpected data type."};
  if(observed===control.expected) return {status:"PASS",observed,reason:"Evidence matches the control requirement."};
  return {status:"FAIL",observed,reason:"Evidence does not meet the control requirement."};
}
const api={controls,evidence,frameworks,evaluate};
if(typeof module!=="undefined"&&module.exports) module.exports=api; else root.ControlGraphData=api;
})(typeof window!=="undefined"?window:globalThis);
