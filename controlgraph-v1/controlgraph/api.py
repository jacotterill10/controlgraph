"""Local FastAPI service; dashboard, read model and scoped mutation endpoints."""
from contextlib import asynccontextmanager
import csv, io, json
from typing import Any, Literal
from fastapi import FastAPI, Depends, HTTPException, Request, Header
from fastapi.responses import FileResponse, Response, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, ConfigDict, Field, field_validator
from starlette.middleware.trustedhost import TrustedHostMiddleware
from .settings import Settings, ROOT
from .controls import CONTROLS, FRAMEWORKS, RESOURCE_TYPES
from .store import Store, canonical
from . import ai, __version__

class Input(BaseModel):
    model_config=ConfigDict(extra="forbid")

class InventoryInput(Input):
    namespace: Literal["synthetic","manual"]="manual"
    resource_id: str=Field(min_length=1,max_length=160)
    resource_type: str
    @field_validator("resource_type")
    @classmethod
    def known_type(cls,v):
        if v not in RESOURCE_TYPES: raise ValueError("Unsupported resource type")
        return v

class EvidenceInput(InventoryInput):
    attributes: dict[str,Any]
    collected_at: str|None=None
    @field_validator("attributes")
    @classmethod
    def limited(cls,value):
        if len(canonical(value).encode())>32768: raise ValueError("Evidence exceeds 32 KiB")
        return value

class WorkflowInput(Input):
    state: Literal["Open","Acknowledged","Remediation planned"]
    owner: str=Field(min_length=1,max_length=120)
    note: str=Field(default="",max_length=1000)

class ExceptionInput(Input):
    reason: str=Field(min_length=10,max_length=1000)
    expires_at: str

class DecisionInput(Input):
    decision: Literal["Approved","Rejected"]
    note: str=Field(min_length=5,max_length=1000)

class ReviewInput(Input):
    resource: int=Field(gt=0)
    control_id: str
    mode: Literal["template","claude"]="template"
    consent: bool=False

def create_app(settings=None, *, testing=False):
    settings=settings or Settings.from_env()
    store=Store(settings.database)
    @asynccontextmanager
    async def lifespan(app):
        store.init()
        if settings.seed:
            store.seed(json.loads((ROOT/"data"/"fixtures.json").read_text()))
        yield
    app=FastAPI(title="ControlGraph",version=__version__,description="Independent local security assurance prototype",docs_url="/api/docs",openapi_url="/api/openapi.json",redoc_url=None,lifespan=lifespan)
    app.state.store=store
    app.add_middleware(TrustedHostMiddleware,allowed_hosts=["127.0.0.1","localhost"]+(["testserver"] if testing else []))

    @app.middleware("http")
    async def boundaries(request:Request,call_next):
        # Same-origin only. No CORS, cookies or browser tokens stored on disk.
        origin=request.headers.get("origin")
        allowed={"http://"+request.headers.get("host",""),"https://"+request.headers.get("host","")}
        if origin and origin not in allowed: return JSONResponse({"detail":"Cross-origin requests are not allowed"},status_code=403)
        length=request.headers.get("content-length")
        if length:
            try:
                if int(length)>65536: return JSONResponse({"detail":"Request exceeds 64 KiB"},status_code=413)
            except ValueError: return JSONResponse({"detail":"Invalid content length"},status_code=400)
        response=await call_next(request)
        response.headers["X-Content-Type-Options"]="nosniff"
        response.headers["X-Frame-Options"]="DENY"
        response.headers["Referrer-Policy"]="no-referrer"
        if not request.url.path.startswith("/api/docs"):
            response.headers["Content-Security-Policy"]="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
        if request.url.path.startswith("/api/"): response.headers["Cache-Control"]="no-store"
        return response

    def identity(key: str=Header(default="",alias="X-ControlGraph-Key")):
        role=settings.role(key)
        if role is None: raise HTTPException(401,"API key missing or invalid")
        return role
    def operator(role=Depends(identity)):
        if role not in ("operator","reviewer","local"): raise HTTPException(403,"Operator permission required")
        return role
    def requester(role=Depends(identity)):
        if role not in ("operator","local"): raise HTTPException(403,"Exception requests require operator permission")
        return role
    def reviewer(role=Depends(identity)):
        if role not in ("reviewer","local"): raise HTTPException(403,"Reviewer permission required")
        return role

    @app.exception_handler(LookupError)
    async def not_found(req,exc): return JSONResponse({"detail":str(exc)},status_code=404)
    @app.exception_handler(ValueError)
    async def bad_input(req,exc): return JSONResponse({"detail":str(exc)},status_code=422)

    @app.get("/")
    def home(): return FileResponse(ROOT/"web"/"index.html")
    app.mount("/assets",StaticFiles(directory=ROOT/"web"),name="assets")

    @app.get("/health")
    def health(): return {"status":"ok","version":__version__}
    @app.get("/api/v1/session")
    def session(role=Depends(identity)):
        return {"role":role,"auth_enabled":settings.auth_enabled,"claude_configured":bool(settings.anthropic_key and settings.anthropic_model),"version":__version__}
    @app.get("/api/v1/controls")
    def controls(role=Depends(identity)):
        return [c.to_dict() for c in CONTROLS]
    @app.get("/api/v1/current")
    def current(role=Depends(identity)): return store.current()
    @app.get("/api/v1/dashboard")
    def dashboard(role=Depends(identity)):
        rows=store.current()
        def counts(items):
            total=len(items)
            return {"total":total,"pass":sum(r["status"]=="PASS" for r in items),"fail":sum(r["status"]=="FAIL" for r in items),"unknown":sum(r["status"]=="UNKNOWN" for r in items),"pass_rate":round(sum(r["status"]=="PASS" for r in items)/total*100,2) if total else None}
        return {**counts(rows),"inventory":len({r["resource"] for r in rows}),"resources_with_evidence":len({r["resource"] for r in rows if r["evidence_id"] is not None}),
                "domains":{d:counts([r for r in rows if r["domain"]==d]) for d in sorted({r["domain"] for r in rows})}}
    @app.get("/api/v1/inventory")
    def inventory(role=Depends(identity)): return store.inventory()
    @app.post("/api/v1/inventory",status_code=201)
    def register(payload:InventoryInput,role=Depends(operator)):
        return {"resource":store.register(payload.namespace,payload.resource_type,payload.resource_id,role)}
    @app.get("/api/v1/resources/{rid}")
    def resource(rid:int,role=Depends(identity)): return store.resource(rid)
    @app.get("/api/v1/resources/{rid}/evidence")
    def evidence_history(rid:int,role=Depends(identity)):
        store.resource(rid);return store.evidence_history(rid)
    @app.get("/api/v1/resources/{rid}/assessments")
    def history(rid:int,role=Depends(identity)):
        store.resource(rid);return store.assessment_history(rid)
    @app.post("/api/v1/evidence",status_code=201)
    def ingest(payload:EvidenceInput,role=Depends(operator)):
        return store.ingest(payload.namespace,payload.resource_type,payload.resource_id,payload.attributes,"manual-submission",payload.collected_at,role)
    @app.get("/api/v1/findings")
    def findings(role=Depends(identity)): return [r for r in store.current() if r["status"]!="PASS"]
    @app.put("/api/v1/findings/{rid}/{cid}")
    def workflow(rid:int,cid:str,payload:WorkflowInput,role=Depends(operator)):
        store.workflow(rid,cid,payload.state,payload.owner,payload.note,role)
        return {"status":"updated"}
    @app.post("/api/v1/findings/{rid}/{cid}/exceptions",status_code=201)
    def request_exception(rid:int,cid:str,payload:ExceptionInput,role=Depends(requester)):
        return {"id":store.request_exception(rid,cid,payload.reason,payload.expires_at,role)}
    @app.get("/api/v1/exceptions")
    def exceptions(role=Depends(identity)): return store.exceptions()
    @app.post("/api/v1/exceptions/{id}/decision")
    def decision(id:int,payload:DecisionInput,role=Depends(reviewer)):
        store.decide_exception(id,payload.decision,payload.note,role);return {"status":"recorded"}
    @app.get("/api/v1/mappings")
    def mappings(role=Depends(identity)):
        return {"frameworks":FRAMEWORKS,"qualification":"Illustrative topic associations; partial coverage only, not authoritative clause mappings or proof of compliance.",
                "mappings":[{"control_id":c.id,"control_version":c.version,"topics":dict(zip(FRAMEWORKS,c.mappings)),"coverage":"partial / proposed"} for c in CONTROLS]}
    @app.post("/api/v1/reviews",status_code=201)
    def review(payload:ReviewInput,role=Depends(operator)):
        r=next((r for r in store.current() if r["resource"]==payload.resource and r["control_id"]==payload.control_id),None)
        if not r: raise LookupError("No applicable assessment")
        if r["status"]=="PASS": raise ValueError("Select an unresolved assessment")
        if payload.mode=="claude":
            if not payload.consent: raise ValueError("Explicit consent is required before sending synthetic facts to Claude")
            try: output=ai.claude(r,settings)
            except RuntimeError as e: raise HTTPException(502,str(e)) from e
        else: output=ai.template(r)
        id=store.save_review(r["resource"],r["control_id"],r["evidence_id"],payload.mode,output,role)
        return {"id":id,"mode":payload.mode,"output":output}
    @app.get("/api/v1/reviews")
    def reviews(role=Depends(identity)): return store.reviews()
    @app.get("/api/v1/audit")
    def audit(role=Depends(identity)): return store.audit_log()
    @app.get("/api/v1/export.csv")
    def export(role=Depends(identity)):
        fields=["namespace","resource_id","resource_type","control_id","control_version","status","severity","owner","workflow","evidence_id","collected_at","sha256","reason"]
        output=io.StringIO();writer=csv.DictWriter(output,fieldnames=fields);writer.writeheader()
        def safe(x):
            return "'"+x if isinstance(x,str) and x.lstrip().startswith(("=","+","-","@","\t","\r","\n")) else x
        for r in store.current(): writer.writerow({f:safe(r[f]) for f in fields})
        return Response(output.getvalue(),media_type="text/csv",headers={"Content-Disposition":"attachment; filename=controlgraph-assessments.csv"})
    return app

app=create_app()
