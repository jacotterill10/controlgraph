"""SQLite persistence, explicit transactions and latest-state assurance."""
import sqlite3, json, hashlib
from contextlib import contextmanager
from pathlib import Path
from datetime import timedelta
from .controls import CONTROLS, RESOURCE_TYPES
from .engine import evaluate, stamp, parse_time, utc_now

SCHEMA = """
CREATE TABLE IF NOT EXISTS inventory (
 id INTEGER PRIMARY KEY, namespace TEXT NOT NULL, resource_type TEXT NOT NULL,
 resource_id TEXT NOT NULL, registered_at TEXT NOT NULL,
 UNIQUE(namespace, resource_type, resource_id)
);
CREATE TABLE IF NOT EXISTS evidence (
 id INTEGER PRIMARY KEY, resource INTEGER NOT NULL REFERENCES inventory(id),
 source TEXT NOT NULL, collected_at TEXT NOT NULL, received_at TEXT NOT NULL,
 attributes TEXT NOT NULL, sha256 TEXT NOT NULL UNIQUE, actor TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS evidence_latest ON evidence(resource,collected_at DESC,id DESC);
CREATE TABLE IF NOT EXISTS assessments (
 id INTEGER PRIMARY KEY, evidence_id INTEGER NOT NULL REFERENCES evidence(id),
 control_id TEXT NOT NULL, control_version TEXT NOT NULL, assessed_at TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('PASS','FAIL','UNKNOWN')),
 expected TEXT NOT NULL, observed TEXT NOT NULL, reason TEXT NOT NULL,
 UNIQUE(evidence_id,control_id,control_version)
);
CREATE TABLE IF NOT EXISTS workflows (
 resource INTEGER NOT NULL REFERENCES inventory(id), control_id TEXT NOT NULL,
 state TEXT NOT NULL, owner TEXT NOT NULL, note TEXT NOT NULL, updated_at TEXT NOT NULL,
 PRIMARY KEY(resource,control_id)
);
CREATE TABLE IF NOT EXISTS exceptions (
 id INTEGER PRIMARY KEY, resource INTEGER NOT NULL REFERENCES inventory(id),
 control_id TEXT NOT NULL, evidence_id INTEGER REFERENCES evidence(id),
 reason TEXT NOT NULL, expires_at TEXT NOT NULL, state TEXT NOT NULL,
 requested_by TEXT NOT NULL, reviewed_by TEXT, review_note TEXT, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS reviews (
 id INTEGER PRIMARY KEY, resource INTEGER NOT NULL REFERENCES inventory(id),
 control_id TEXT NOT NULL, evidence_id INTEGER REFERENCES evidence(id),
 mode TEXT NOT NULL, output TEXT NOT NULL, actor TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit (
 id INTEGER PRIMARY KEY, timestamp TEXT NOT NULL, actor TEXT NOT NULL,
 action TEXT NOT NULL, detail TEXT NOT NULL
);
CREATE TRIGGER IF NOT EXISTS evidence_no_update BEFORE UPDATE ON evidence BEGIN SELECT RAISE(ABORT,'Evidence is append-only'); END;
CREATE TRIGGER IF NOT EXISTS evidence_no_delete BEFORE DELETE ON evidence BEGIN SELECT RAISE(ABORT,'Evidence is append-only'); END;
CREATE TRIGGER IF NOT EXISTS assessment_no_update BEFORE UPDATE ON assessments BEGIN SELECT RAISE(ABORT,'Assessments are append-only'); END;
CREATE TRIGGER IF NOT EXISTS assessment_no_delete BEFORE DELETE ON assessments BEGIN SELECT RAISE(ABORT,'Assessments are append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_update BEFORE UPDATE ON audit BEGIN SELECT RAISE(ABORT,'Audit records are append-only'); END;
CREATE TRIGGER IF NOT EXISTS audit_no_delete BEFORE DELETE ON audit BEGIN SELECT RAISE(ABORT,'Audit records are append-only'); END;
"""

def canonical(value):
    return json.dumps(value,sort_keys=True,separators=(",",":"),ensure_ascii=False,allow_nan=False)

def dictrow(r): return dict(r) if r is not None else None

class Store:
    def __init__(self,path):
        self.path=Path(path)

    @contextmanager
    def connect(self,write=False):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        db=sqlite3.connect(self.path,timeout=10)
        db.row_factory=sqlite3.Row
        db.execute("PRAGMA foreign_keys=ON")
        try:
            if write: db.execute("BEGIN IMMEDIATE")
            else: db.execute("BEGIN")
            yield db
            db.commit()
        except Exception:
            db.rollback()
            raise
        finally: db.close()

    def init(self):
        self.path.parent.mkdir(parents=True,exist_ok=True)
        db=sqlite3.connect(self.path, timeout=10)
        try:
            db.execute("PRAGMA foreign_keys=ON")
            db.execute("PRAGMA journal_mode=WAL")
            version=db.execute("PRAGMA user_version").fetchone()[0]
            if version not in (0,1): raise ValueError("Unsupported database schema version")
            db.executescript(SCHEMA)
            db.execute("PRAGMA user_version=1")
            db.commit()
        finally: db.close()

    @staticmethod
    def audit(db,actor,action,detail):
        db.execute("INSERT INTO audit(timestamp,actor,action,detail) VALUES (?,?,?,?)",(stamp(),actor,action,canonical(detail)))

    @staticmethod
    def _resource(db,namespace,resource_type,resource_id):
        if resource_type not in RESOURCE_TYPES: raise ValueError("Unsupported resource type")
        if not namespace or not resource_id or len(resource_id)>160: raise ValueError("Invalid resource identifier")
        db.execute("INSERT OR IGNORE INTO inventory(namespace,resource_type,resource_id,registered_at) VALUES(?,?,?,?)",
                   (namespace,resource_type,resource_id,stamp()))
        return db.execute("SELECT id FROM inventory WHERE namespace=? AND resource_type=? AND resource_id=?",(namespace,resource_type,resource_id)).fetchone()["id"]

    def register(self,namespace,resource_type,resource_id,actor):
        with self.connect(True) as db:
            rid=self._resource(db,namespace,resource_type,resource_id)
            self.audit(db,actor,"inventory.register",{"resource":rid})
            return rid

    def _ingest(self,db,namespace,resource_type,resource_id,attributes,source,collected_at,actor):
        rid=self._resource(db,namespace,resource_type,resource_id)
        collected_at=stamp(parse_time(collected_at)) if collected_at else stamp()
        if parse_time(collected_at)>utc_now()+timedelta(minutes=5):
            raise ValueError("Collection timestamp is too far in the future.")
        if not isinstance(attributes,dict): raise ValueError("Evidence attributes must be an object")
        raw=canonical(attributes)
        if len(raw.encode())>32768:
            raise ValueError("Evidence exceeds 32 KiB")
        digest=hashlib.sha256(canonical([namespace,resource_type,resource_id,source,collected_at,attributes]).encode()).hexdigest()
        prior=db.execute("SELECT id FROM evidence WHERE sha256=?",(digest,)).fetchone()
        if prior: return {"resource":rid,"evidence_id":prior["id"],"duplicate":True}
        eid=db.execute("INSERT INTO evidence(resource,source,collected_at,received_at,attributes,sha256,actor) VALUES(?,?,?,?,?,?,?)",
                       (rid,source,collected_at,stamp(),raw,digest,actor)).lastrowid
        newest=db.execute("SELECT id FROM evidence WHERE resource=? ORDER BY collected_at DESC,id DESC LIMIT 1",(rid,)).fetchone()["id"]==eid
        for control in CONTROLS:
            if control.resource_type!=resource_type: continue
            r=evaluate(control,attributes,collected_at)
            db.execute("INSERT INTO assessments(evidence_id,control_id,control_version,assessed_at,status,expected,observed,reason) VALUES(?,?,?,?,?,?,?,?)",
                       (eid,control.id,control.version,stamp(),r.status,canonical(control.expected),canonical(r.observed),r.reason))
            if newest and r.status=="PASS": db.execute("DELETE FROM workflows WHERE resource=? AND control_id=?",(rid,control.id))
        self.audit(db,actor,"evidence.ingest",{"resource":rid,"evidence_id":eid,"sha256":digest,"source":source})
        return {"resource":rid,"evidence_id":eid,"duplicate":False}

    def ingest(self,namespace,resource_type,resource_id,attributes,source,collected_at,actor):
        with self.connect(True) as db:
            return self._ingest(db,namespace,resource_type,resource_id,attributes,source,collected_at,actor)

    def seed(self,fixtures):
        with self.connect(True) as db:
            if db.execute("SELECT 1 FROM inventory LIMIT 1").fetchone(): return
            now=stamp()
            for item in fixtures:
                self._ingest(db,"synthetic",item["resource_type"],item["resource_id"],item["attributes"],"synthetic-fixture",now,"bootstrap")
            self._resource(db,"synthetic","model_endpoint","unassessed-model-endpoint")
            self.audit(db,"bootstrap","fixture.seed",{"fixtures":len(fixtures),"unassessed_inventory":1})

    def _current(self,db):
        resources=db.execute("""SELECT i.*,e.id evidence_id,e.source,e.collected_at,e.attributes,e.sha256
            FROM inventory i LEFT JOIN evidence e ON e.id=(
            SELECT id FROM evidence WHERE resource=i.id ORDER BY collected_at DESC,id DESC LIMIT 1)
            ORDER BY i.namespace,i.resource_type,i.resource_id""").fetchall()
        workflows={(w["resource"],w["control_id"]):dict(w) for w in db.execute("SELECT * FROM workflows")}
        exceptions={}
        for x in db.execute("SELECT * FROM exceptions ORDER BY id DESC"):
            exceptions.setdefault((x["resource"],x["control_id"]),dict(x))
        now=utc_now()
        rows=[]
        for resource in resources:
            attrs=json.loads(resource["attributes"]) if resource["attributes"] is not None else None
            for control in CONTROLS:
                if control.resource_type!=resource["resource_type"]: continue
                r=evaluate(control,attrs,resource["collected_at"],now)
                key=(resource["id"],control.id)
                wf=workflows.get(key,{})
                ex=exceptions.get(key)
                if ex:
                    ex=dict(ex)
                    ex["effective_state"]=("Expired" if ex["state"] in ("Requested","Approved") and parse_time(ex["expires_at"])<=now else ex["state"])
                    if ex["effective_state"]=="Approved" and ex["evidence_id"]!=resource["evidence_id"]:
                        ex["effective_state"]="Evidence changed — review again"
                rows.append({"resource":resource["id"],"namespace":resource["namespace"],"resource_id":resource["resource_id"],
                    "resource_type":resource["resource_type"],"evidence_id":resource["evidence_id"],"source":resource["source"],
                    "collected_at":resource["collected_at"],"sha256":resource["sha256"],"control_id":control.id,
                    "control_version":control.version,"name":control.name,"domain":control.domain,"key":control.key,
                    "expected":control.expected,"severity":control.severity,"owner":wf.get("owner",control.owner),
                    "workflow":"Retested pass" if r.status=="PASS" else wf.get("state","Open"),"note":wf.get("note",""),
                    "exception":ex,**r.to_dict()})
        return rows

    def current(self):
        with self.connect() as db: return self._current(db)

    def inventory(self):
        with self.connect() as db:
            return [dict(r) for r in db.execute("SELECT * FROM inventory ORDER BY namespace,resource_id")]

    def resource(self,rid):
        with self.connect() as db:
            r=db.execute("SELECT * FROM inventory WHERE id=?",(rid,)).fetchone()
            if not r: raise LookupError("Inventory resource not found")
            e=db.execute("SELECT * FROM evidence WHERE resource=? ORDER BY collected_at DESC,id DESC LIMIT 1",(rid,)).fetchone()
            latest=dictrow(e)
            if latest: latest["attributes"]=json.loads(latest["attributes"])
            return {"inventory":dict(r),"latest":latest,"assessments":[x for x in self._current(db) if x["resource"]==rid]}

    def evidence_history(self,rid):
        with self.connect() as db:
            rows=[]
            for r in db.execute("SELECT * FROM evidence WHERE resource=? ORDER BY collected_at DESC,id DESC LIMIT 100",(rid,)):
                item=dict(r);item["attributes"]=json.loads(item["attributes"]);rows.append(item)
            return rows

    def assessment_history(self,rid):
        with self.connect() as db:
            rows=[]
            for r in db.execute("SELECT a.*,e.collected_at,e.sha256 FROM assessments a JOIN evidence e ON a.evidence_id=e.id WHERE e.resource=? ORDER BY a.id DESC LIMIT 200",(rid,)):
                item=dict(r);item["expected"]=json.loads(item["expected"]);item["observed"]=json.loads(item["observed"]);rows.append(item)
            return rows

    def _finding(self,db,rid,cid):
        r=next((r for r in self._current(db) if r["resource"]==rid and r["control_id"]==cid),None)
        if not r: raise LookupError("No applicable assessment")
        if r["status"]=="PASS": raise ValueError("Assessment passes; no unresolved finding")
        return r

    def workflow(self,rid,cid,state,owner,note,actor):
        with self.connect(True) as db:
            self._finding(db,rid,cid)
            db.execute("INSERT INTO workflows VALUES(?,?,?,?,?,?) ON CONFLICT(resource,control_id) DO UPDATE SET state=excluded.state,owner=excluded.owner,note=excluded.note,updated_at=excluded.updated_at",
                       (rid,cid,state,owner,note,stamp()))
            self.audit(db,actor,"finding.workflow",{"resource":rid,"control_id":cid,"state":state})

    def request_exception(self,rid,cid,reason,expires,actor):
        t=parse_time(expires)
        if not utc_now()<t<=utc_now()+timedelta(days=90): raise ValueError("Exception expiry must be within the next 90 days")
        with self.connect(True) as db:
            r=self._finding(db,rid,cid)
            eid=db.execute("INSERT INTO exceptions(resource,control_id,evidence_id,reason,expires_at,state,requested_by,created_at) VALUES(?,?,?,?,?,?,?,?)",
               (rid,cid,r["evidence_id"],reason,stamp(t),"Requested",actor,stamp())).lastrowid
            self.audit(db,actor,"exception.request",{"id":eid,"resource":rid,"control_id":cid})
            return eid

    def decide_exception(self,id,decision,note,actor):
        with self.connect(True) as db:
            ex=db.execute("SELECT * FROM exceptions WHERE id=?",(id,)).fetchone()
            if not ex: raise LookupError("Exception not found")
            if ex["state"]!="Requested" or parse_time(ex["expires_at"])<=utc_now(): raise ValueError("Exception is not pending")
            if actor==ex["requested_by"] and actor!="local": raise ValueError("Requester cannot approve their own exception")
            r=self._finding(db,ex["resource"],ex["control_id"])
            if r["evidence_id"]!=ex["evidence_id"]: raise ValueError("Latest evidence changed; submit a new request")
            db.execute("UPDATE exceptions SET state=?,reviewed_by=?,review_note=? WHERE id=?",(decision,actor,note,id))
            self.audit(db,actor,"exception.decision",{"id":id,"decision":decision})

    def reviews(self):
        with self.connect() as db:
            out=[]
            for r in db.execute("SELECT * FROM reviews ORDER BY id DESC LIMIT 100"):
                row=dict(r);row["output"]=json.loads(row["output"]);out.append(row)
            return out

    def exceptions(self):
        with self.connect() as db:
            return [dict(x) for x in db.execute("SELECT * FROM exceptions ORDER BY id DESC LIMIT 100")]

    def save_review(self,rid,cid,eid,mode,output,actor):
        with self.connect(True) as db:
            id=db.execute("INSERT INTO reviews(resource,control_id,evidence_id,mode,output,actor,created_at) VALUES(?,?,?,?,?,?,?)",
                       (rid,cid,eid,mode,canonical(output),actor,stamp())).lastrowid
            self.audit(db,actor,"review.create",{"id":id,"mode":mode,"evidence_id":eid})
            return id

    def audit_log(self):
        with self.connect() as db:
            return [dict(r) for r in db.execute("SELECT * FROM audit ORDER BY id DESC LIMIT 200")]
