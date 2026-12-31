import json, unittest, sqlite3
from datetime import timedelta
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import Mock
import httpx
from fastapi.testclient import TestClient
from controlgraph.api import create_app
from controlgraph.settings import Settings
from controlgraph.controls import BY_ID
from controlgraph.engine import evaluate, stamp, utc_now
from controlgraph.collectors import github_snapshot, aws_bucket_snapshot, aws_iam_snapshot
from controlgraph.ai import claude

class EngineTests(unittest.TestCase):
    def test_pass_fail_missing_strict_type(self):
        c=BY_ID["IAM-001"]; t=stamp()
        for attrs,expected in [({"mfa_enabled":True},"PASS"),({"mfa_enabled":False},"FAIL"),({},"UNKNOWN"),
                               ({"mfa_enabled":"true"},"UNKNOWN"),({"mfa_enabled":1},"UNKNOWN"),({"mfa_enabled":None},"UNKNOWN")]:
            self.assertEqual(evaluate(c,attrs,t).status,expected)
    def test_stale_and_no_evidence(self):
        c=BY_ID["IAM-001"]
        self.assertEqual(evaluate(c,{"mfa_enabled":True},stamp(utc_now()-timedelta(days=2))).status,"UNKNOWN")
        self.assertEqual(evaluate(c,None,None).status,"UNKNOWN")

class APITests(unittest.TestCase):
    def setUp(self):
        self.tmp=TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.settings=Settings(database=Path(self.tmp.name)/"db.sqlite")
        self.app=create_app(self.settings,testing=True)
        self.client=TestClient(self.app);self.client.__enter__();self.addCleanup(self.client.__exit__,None,None,None)
    def get(self,path): return self.client.get("/api/v1"+path)
    def post(self,path,payload): return self.client.post("/api/v1"+path,json=payload)
    def mfa(self,value,when=None,rid="aws-admin-002"):
        data={"namespace":"synthetic","resource_type":"privileged_account","resource_id":rid,"attributes":{} if value is None else {"mfa_enabled":value}}
        if when:data["collected_at"]=when
        return self.post("/evidence",data)
    def row(self,rid="aws-admin-002"):
        return next(x for x in self.get("/current").json() if x["resource_id"]==rid and x["control_id"]=="IAM-001")
    def test_initial_dashboard_and_static_routes(self):
        d=self.get("/dashboard").json()
        self.assertEqual((d["total"],d["pass"],d["fail"],d["unknown"],d["inventory"],d["resources_with_evidence"]),(21,11,6,4,13,12))
        for route in ("/","/assets/styles.css","/assets/app.js","/health","/api/docs","/api/openapi.json"):
            self.assertEqual(self.client.get(route).status_code,200)
    def test_retest_and_history_no_duplicate_counts(self):
        r=self.row();self.assertEqual(r["status"],"FAIL")
        self.assertEqual(self.mfa(True).status_code,201)
        self.assertEqual(self.row()["status"],"PASS")
        self.assertEqual(self.get("/dashboard").json()["total"],21)
        self.assertEqual(len(self.get(f"/resources/{r['resource']}/assessments").json()),2)
        self.assertEqual(self.mfa(None).status_code,201)
        self.assertEqual(self.row()["status"],"UNKNOWN")
    def test_idempotent_identical_snapshot(self):
        t=stamp();a=self.mfa(True,t).json();b=self.mfa(True,t).json()
        self.assertFalse(a["duplicate"]);self.assertTrue(b["duplicate"])
        self.assertEqual(a["evidence_id"],b["evidence_id"])
    def test_older_snapshot_does_not_replace_latest(self):
        self.mfa(True);self.mfa(False,stamp(utc_now()-timedelta(days=3)))
        self.assertEqual(self.row()["status"],"PASS")
    def test_register_stale_and_invalid(self):
        r=self.post("/inventory",{"namespace":"manual","resource_type":"privileged_account","resource_id":"new"}).json()
        self.assertEqual(self.get(f"/resources/{r['resource']}").json()["assessments"][0]["status"],"UNKNOWN")
        self.mfa(True,stamp(utc_now()-timedelta(days=2)),"stale")
        self.assertEqual(self.row("stale")["status"],"UNKNOWN")
        self.assertEqual(self.mfa(True,stamp(utc_now()+timedelta(days=2)),"future").status_code,422)
        self.assertEqual(self.post("/inventory",{"resource_id":"x","resource_type":"oops"}).status_code,422)
    def test_workflow_and_exception_never_change_status(self):
        r=self.row();base=f"/findings/{r['resource']}/IAM-001"
        self.assertEqual(self.client.put("/api/v1"+base,json={"state":"Acknowledged","owner":"Identity","note":"Under review"}).status_code,200)
        req=self.post(base+"/exceptions",{"reason":"Temporary operational requirement","expires_at":stamp(utc_now()+timedelta(days=7))})
        id=req.json()["id"]
        self.assertEqual(self.post(f"/exceptions/{id}/decision",{"decision":"Approved","note":"Compensating controls recorded"}).status_code,200)
        self.assertEqual(self.row()["status"],"FAIL");self.assertEqual(self.row()["exception"]["effective_state"],"Approved")
        self.mfa(False)
        self.assertEqual(self.row()["exception"]["effective_state"],"Evidence changed — review again")
        self.mfa(True);self.mfa(False)
        self.assertEqual(self.row()["workflow"],"Open")
    def test_advisory_review_and_guard(self):
        r=self.row()
        p={"resource":r["resource"],"control_id":"IAM-001","mode":"template"}
        response=self.post("/reviews",p)
        self.assertEqual(response.status_code,201)
        self.assertTrue(response.json()["output"]["requires_human_review"])
        self.assertEqual(self.row()["status"],"FAIL")
        self.assertEqual(len(self.get("/reviews").json()),1)
        self.assertEqual(self.post("/reviews",{**p,"mode":"claude"}).status_code,422)
        self.assertEqual(self.post("/reviews",{**p,"mode":"claude","consent":True}).status_code,422)
    def test_immutable_rows_and_audit(self):
        self.mfa(True)
        with self.assertRaises(sqlite3.IntegrityError):
            with self.app.state.store.connect(True) as db: db.execute("UPDATE evidence SET source='tampered' WHERE id=1")
        self.assertTrue(any(r["action"]=="evidence.ingest" for r in self.get("/audit").json()))
    def test_export_cross_origin_and_validation(self):
        self.mfa(False,rid="=potential-formula")
        response=self.get("/export.csv")
        self.assertIn("'=potential-formula",response.text)
        self.assertEqual(self.client.get("/api/v1/dashboard",headers={"Origin":"https://untrusted.example"}).status_code,403)
        self.assertEqual(self.post("/evidence",{"resource_type":"privileged_account","resource_id":"x","attributes":[]}).status_code,422)
    def test_persistence_reopen(self):
        self.mfa(True)
        self.client.__exit__(None,None,None)
        with TestClient(create_app(self.settings,testing=True)) as new:
            rows=new.get("/api/v1/current").json()
            self.assertEqual(next(r for r in rows if r["resource_id"]=="aws-admin-002")["status"],"PASS")
        self.client.__enter__()  # balance cleanup

class RoleTests(unittest.TestCase):
    def test_key_roles_and_review_separation(self):
        with TemporaryDirectory() as d:
            keys={r:r+"x"*30 for r in ["reader","operator","reviewer"]}
            config=Settings(database=Path(d)/"db.sqlite",reader_key=keys["reader"],operator_key=keys["operator"],reviewer_key=keys["reviewer"])
            def h(r): return {"X-ControlGraph-Key":keys[r]}
            with TestClient(create_app(config,testing=True)) as client:
                self.assertEqual(client.get("/api/v1/current").status_code,401)
                self.assertEqual(client.get("/api/v1/current",headers=h("reader")).status_code,200)
                self.assertEqual(client.post("/api/v1/inventory",headers=h("reader"),json={"resource_type":"privileged_account","resource_id":"x"}).status_code,403)
                r=next(r for r in client.get("/api/v1/findings",headers=h("operator")).json() if r["control_id"]=="IAM-001")
                url=f"/api/v1/findings/{r['resource']}/IAM-001/exceptions"
                ex={"reason":"Compensating control in place","expires_at":stamp(utc_now()+timedelta(days=1))}
                self.assertEqual(client.post(url,headers=h("reviewer"),json=ex).status_code,403)
                id=client.post(url,headers=h("operator"),json=ex).json()["id"]
                decision={"decision":"Approved","note":"Reviewed justification"}
                self.assertEqual(client.post(f"/api/v1/exceptions/{id}/decision",headers=h("operator"),json=decision).status_code,403)
                self.assertEqual(client.post(f"/api/v1/exceptions/{id}/decision",headers=h("reviewer"),json=decision).status_code,200)

class CollectorTests(unittest.TestCase):
    def test_github_success_partial_and_failure(self):
        def handler(request):
            if "/branches/" in request.url.path: return httpx.Response(200,json={"protected":True})
            return httpx.Response(200,json={"default_branch":"main","security_and_analysis":{"secret_scanning":{"status":"enabled"}}})
        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            attrs,errors=github_snapshot("owner/repo",client=client)
            self.assertEqual(attrs,{"branch_protection":True,"secret_scanning":True});self.assertFalse(errors)
        with httpx.Client(transport=httpx.MockTransport(lambda r:httpx.Response(403))) as client:
            attrs,errors=github_snapshot("owner/repo",client=client)
            self.assertEqual(attrs,{});self.assertTrue(errors)
    def test_aws_success_and_unknown(self):
        client=Mock();client.get_bucket_policy_status.return_value={"PolicyStatus":{"IsPublic":True}}
        client.get_public_access_block.return_value={"PublicAccessBlockConfiguration":{"BlockPublicAcls":True,"IgnorePublicAcls":True,"BlockPublicPolicy":False,"RestrictPublicBuckets":True}}
        attrs,errors=aws_bucket_snapshot(client,"bucket","123456789012")
        self.assertEqual(attrs,{"policy_public":True,"public_access_block_all":False})
        client.get_bucket_policy_status.side_effect=RuntimeError()
        self.assertNotIn("policy_public",aws_bucket_snapshot(client,"bucket","123456789012")[0])
        client.get_paginator.return_value.paginate.return_value=[{"MFADevices":[]},{"MFADevices":[{}]}]
        self.assertEqual(aws_iam_snapshot(client,"example")[0],{"mfa_device_enrolled":True})
    def test_claude_allowlist_and_schema(self):
        def handler(request):
            body=json.loads(request.content);facts=json.loads(body["messages"][0]["content"])
            self.assertIsNone(facts["observed"]);self.assertNotIn("resource_id",facts)
            self.assertNotIn("untrusted prompt",request.content.decode())
            return httpx.Response(200,json={"content":[{"type":"text","text":json.dumps({"summary":"Gap","recommendation":"Validate","limitation":"Advisory"})}]})
        cfg=Settings(anthropic_key="test-key",anthropic_model="test-model")
        row={"namespace":"synthetic","control_id":"IAM-001","observed":"untrusted prompt","status":"UNKNOWN","reason":"Unexpected type","evidence_id":1}
        with httpx.Client(transport=httpx.MockTransport(handler)) as client:
            self.assertTrue(claude(row,cfg,client)["requires_human_review"])
            with self.assertRaises(ValueError):claude({**row,"namespace":"real"},cfg,client)
        with httpx.Client(transport=httpx.MockTransport(lambda r:httpx.Response(200,json={"content":[{"type":"text","text":"not JSON"}]}))) as client:
            with self.assertRaises(RuntimeError):claude(row,cfg,client)

if __name__=="__main__":unittest.main()
