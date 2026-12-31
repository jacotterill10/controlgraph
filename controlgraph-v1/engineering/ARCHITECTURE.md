# Architecture and data model

## Design

ControlGraph operates in two distinct trust boundaries:

1. **Static GitHub Pages:** public, synthetic, self-contained JS. Never stores credentials or connects to the local API.
2. **Local application:** localhost FastAPI, SQLite database and a same-origin browser. Optional CLI collectors and server-side Claude requests cross network boundaries only after explicit configuration.

The local app uses standard-library sqlite3 instead of SQLAlchemy for a small, auditable dependency surface. Earlier v0.2.0 SQLAlchemy records are not migrated; the default v1 path is new.

## Data model

```mermaid
erDiagram
    INVENTORY ||--o{ EVIDENCE : has
    EVIDENCE ||--o{ ASSESSMENTS : substantiates
    INVENTORY ||--o{ WORKFLOWS : tracks
    INVENTORY ||--o{ EXCEPTIONS : requests
    EVIDENCE |o--o{ EXCEPTIONS : references
    INVENTORY ||--o{ REVIEWS : concerns
    EVIDENCE |o--o{ REVIEWS : references
    INVENTORY {
        int id PK
        string namespace
        string resource_type
        string resource_id
        string registered_at
    }
    EVIDENCE {
        int id PK
        int resource FK
        string source
        string collected_at
        string received_at
        string attributes
        string sha256 UK
        string actor
    }
    ASSESSMENTS {
        int id PK
        int evidence_id FK
        string control_id
        string control_version
        string assessed_at
        string status
        string expected
        string observed
        string reason
    }
```

AUDIT records timestamp, actor role, operation and structured detail. Workflows key by resource/control pair. Exception and advisory records reference the resource and evidence snapshot when available. The canonical control catalogue lives in Python with explicit version fields.

## Request and evidence sequence

```mermaid
sequenceDiagram
    participant Browser
    participant API
    participant Store
    participant Engine
    participant SQLite
    Browser->>API: POST /api/v1/evidence
    API->>API: Validate role, shape and namespace
    API->>Store: Submit snapshot
    Store->>SQLite: BEGIN IMMEDIATE; inventory lookup/insert
    Store->>Store: Canonical JSON + digest
    Store->>SQLite: Append evidence
    Store->>Engine: Evaluate each applicable control
    Engine-->>Store: PASS / FAIL / UNKNOWN
    Store->>SQLite: Append assessments + audit
    Store->>SQLite: COMMIT
    Store-->>API: Evidence ID / resource ID / duplicate flag
    API-->>Browser: 201 JSON
    Browser->>API: GET /api/v1/current
    API-->>Browser: Re-evaluated latest-state results
```

The ingestion transaction is atomic. A repeated snapshot with identical namespace, resource type, resource ID, source, collected-at and attributes deduplicates; a new observation timestamp creates a new snapshot. This is content-based deduplication, not a distributed exactly-once guarantee.

## Assessment semantics

* Scope: resource type must match control applicability.
* Freshness: collection older than 24 hours is UNKNOWN, regardless of last known value.
* Evidence: absent resource snapshot, omitted key, null and wrong type are UNKNOWN.
* Strict comparison: only a Boolean matching the expected Boolean can pass.
* Current read model: newest collection timestamp per resource (ID breaks ties). Old snapshots remain historical; they do not overwrite current state.
* History: result at ingestion plus control version and digest reference. Current-state freshness can change without a new persisted assessment.
* Firmware/application/provider semantics: narrow tests do not establish all effective control settings. A control version should be incremented when its policy changes.
* Coverage: denominator is applicable tests across declared inventory. Inventory completeness itself is not established by our app.

## API surface

| Method | Route under /api/v1 | Purpose |
|---|---|---|
| GET | /session | Role and model availability |
| GET | /controls, /inventory, /current, /dashboard | Read catalogue, scope and current state |
| POST | /inventory, /evidence | Register resource or append snapshot + assessments |
| GET | /resources/{id}, /resources/{id}/evidence, /resources/{id}/assessments | Trace and history |
| GET / PUT | /findings, /findings/{resource}/{control} | Read findings / update workflow |
| POST | /findings/{resource}/{control}/exceptions | Request time-bounded exception |
| GET / POST | /exceptions, /exceptions/{id}/decision | Read and decide exception |
| GET | /mappings | Illustrative framework topics |
| POST / GET | /reviews | Generate and read advisory reviews |
| GET | /audit, /export.csv | Audit events and export |

## Production evolution

Move to PostgreSQL and schema migrations; use an authoritative inventory and authenticated workload identities; capture signed/source-verifiable records; use a scheduler/queue with bounded retries and observability; isolate secrets and private evidence; add SSO, tenant and resource authorisation; separate operators and reviewers by individual identity; instrument retention and external tamper-evident audit storage. For Claude, approve data flows, evaluate outputs, test adversarial payloads and enforce human review. Validate actual framework clause mappings with licensed material and subject-matter experts.
