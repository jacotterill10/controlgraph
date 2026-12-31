# ControlGraph

**Continuous security controls assurance. Evidence first, AI second.**

ControlGraph is an independent, AI-assisted portfolio project exploring how security teams can move from periodic manual testing towards repeatable, evidence-driven assurance. It combines versioned deterministic control tests, an evidence vault, current-state reporting, governance workflows and bounded AI-assisted advisory review.

**This is a functional local research prototype, not a production compliance platform, not an audit attestation and not affiliated with Anthropic.**

## Start here

| Surface | How to use it |
|---|---|
| Real application | Run locally (instructions below); http://127.0.0.1:8000 |
| API documentation | http://127.0.0.1:8000/api/docs |
| Static portfolio demonstration | Open `docs/index.html`, or deploy the repository's `/docs` folder using GitHub Pages |
| Technical documentation | [Architecture](engineering/ARCHITECTURE.md) · [Security design](engineering/SECURITY.md) · [Decisions](engineering/ADR.md) |
| Developer checks | [Testing](engineering/TESTING.md) · [Interview walkthrough](engineering/DEMO.md) |

The static demo is separate and deliberately unchanged from the earlier browser prototype. It does not call the Python application. Once GitHub Pages is enabled, the anticipated URL for this repository is https://jacotterill10.github.io/controlgraph/ (verify deployment before sharing).

## Quick start — macOS / Linux

Use Python 3.11 or 3.12. The project was checked with Python 3.12.

Open Terminal in the extracted project directory (the folder containing `main.py`).

```bash
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 main.py
```

Open **http://127.0.0.1:8000**. The server binds to loopback and the first launch seeds a synthetic estate in `var/controlgraph-v1.sqlite3`. No cloud credentials or model key are needed.

The initial estate contains 13 inventory resources and 21 applicable assessments: 11 PASS, 6 FAIL, 4 UNKNOWN. One inventory resource has no evidence. These metrics change with evidence freshness and new submissions.

FastAPI's generated Swagger UI is at http://127.0.0.1:8000/api/docs (its default assets can require internet access). Stop the service using Ctrl+C.

**Already using port 8000?** Stop the old Phase 2 process, or use:

```bash
python3 -m uvicorn controlgraph.api:app --host 127.0.0.1 --port 8001
```

The new package deliberately uses a separate SQLite file; it does not migrate or overwrite the earlier `controlgraph.db`.

## Core functionality

- **Control catalogue:** 11 versioned canonical controls, typed scope, required configuration, severity, owner and freshness threshold.
- **Inventory and evidence:** declare resources independently of evidence; append snapshots with collection time, receipt time, source, actor and SHA-256 content digest.
- **Deterministic assessment:** strict Boolean equality, scope matching and PASS / FAIL / UNKNOWN. Absent, invalid and stale evidence are UNKNOWN, not PASS.
- **Latest state and history:** current metrics evaluate the latest snapshot per resource; append-only assessment history preserves the result recorded at ingestion.
- **Collectors:** explicit GitHub repository/default branch metadata and optional AWS S3 policy/public access block and IAM enrollment reads. Missing or inaccessible observations remain unknown. Periodic opt-in collection can run in a separate CLI process.
- **Common control framework:** illustrative topic-level ISO 27001, SOC 2 and NIST CSF associations with partial coverage, not licensed clause mappings or certification claims.
- **Findings and exceptions:** assign owner, record remediation state, request a bounded exception and review it. Exceptions never turn a failed test into a pass.
- **Advisory reviews:** persisted offline templates and optional real Claude API calls over a minimal allowlisted synthetic context. Pydantic validates the response. No model-driven control changes, approvals or tool execution.
- **Audit / reporting:** append-only application audit events, current-state CSV export and interactive web UI.
- **Security:** optional three-role API keys, loopback-only launch, same-origin controls, input validation, response security headers, secret-free source and explicit separation of operator requests from reviewer decisions.

## Architecture

```mermaid
flowchart LR
    A[Declared inventory] --> V[Evidence vault]
    B[Manual / fixture input] --> V
    C[Read-only collectors] --> V
    V --> E[Deterministic evaluator]
    F[Versioned controls] --> E
    E --> H[Append-only assessment history]
    V --> L[Latest-state evaluator]
    F --> L
    L --> D[Dashboard and findings]
    D --> G[Workflow and exception records]
    L --> R[Bounded advisory review]
    R --> J[Human validation]
    D --> M[Conceptual framework mappings]
```

Local FastAPI orchestrates requests. Python control logic is independent of HTTP. SQLite stores inventory, evidence, evaluations, workflow, exception, review and audit records. The frontend uses the actual REST endpoints rather than mock metrics.

The public static Pages app, by contrast, runs entirely in JavaScript with an independent synthetic dataset.

## Try a full assurance lifecycle

1. Open **Evidence vault**, select `synthetic / aws-admin-002` and inspect the failed MFA assessment.
2. Change the JSON attribute to `{"mfa_enabled": true}` and click **Submit & assess**. The new snapshot passes; earlier failures remain in history.
3. Submit `{}`. The assessment becomes UNKNOWN because evidence is absent.
4. Open **Findings register**, choose an unresolved assessment, set the owner and remediation state, then request an exception with a business justification and expiry.
5. Open **Exception register** and record a reviewer decision. Confirm the test result has not changed.
6. Open **Framework coverage** to discuss canonical control reuse. In **Advisory reviews**, generate an offline template or explicitly consent to a configured Claude review.
7. Inspect the audit log and export latest-state assessments as CSV.
8. Restart the application; evidence, decisions and reviews persist.

Local demonstration mode bypasses authentication and allows both request and review so the workflow is easy to see. Use role-key mode to demonstrate separation of duties.

## Optional real integrations

Only collect from your own or explicitly authorised test environments. Do not use employer credentials or real company security evidence.

### GitHub collector

Read-only requests for explicitly named repositories:

```bash
python3 -m controlgraph.collectors github owner/repository
```

Public metadata may be available without a token. For authorised private metadata, set `GITHUB_TOKEN` securely in your environment before running. Use a fine-grained token with only required repository read permissions. Secret scanning configuration is only evaluated when returned by the API; a withheld setting is UNKNOWN. Branch protection checks the API's protected indicator, not detailed rules or bypasses.

### AWS collector

Install the optional SDK:

```bash
python3 -m pip install -r requirements-aws.txt
python3 -m controlgraph.collectors aws --profile sandbox --bucket example-bucket --iam-user example-user
```

Use an authorised AWS CLI/profile or standard credential chain; the app does not store credentials. The collector uses STS for account attribution, S3 bucket policy status and bucket-level public access block, and IAM MFA-device enrollment on explicitly named users. Required least-privilege reads are discussed in [security design](engineering/SECURITY.md). No enumeration of unrelated accounts or mutations.

To run a periodic collector in a separate terminal:

```bash
python3 -m controlgraph.collectors --interval 300 github owner/repository
```

This is a simple foreground polling loop, not a production scheduler. Stop with Ctrl+C. Credentials, API errors and provider permissions affect collection; the live providers have not been tested with real credentials.

### Optional Claude integration

Default advisory mode is offline and clearly labelled. To enable the real Messages API path, configure a valid API key and a currently supported model ID in the server process environment. For example, type the key when prompted instead of placing it in a command or committing it:

```bash
read -s ANTHROPIC_API_KEY
export ANTHROPIC_API_KEY
export ANTHROPIC_MODEL="YOUR_AVAILABLE_MODEL_ID"
python3 main.py
```

Select **Claude API** in Advisory reviews and explicitly consent. Only synthetic resource assessments are eligible, and only allowlisted facts (control intent, expected Boolean, observed Boolean or null, status, reason and severity) are sent. Raw evidence text, secrets and resource identifiers are excluded. The real API may incur charges. Model output is validated and stored as advisory text; no claim of model factual correctness is made. If the provider fails or the response is invalid, no advisory record is created.

### Role-key mode

Default is **local demo mode**, not production authentication. For optional role enforcement, set all three distinct keys (at least 24 characters) in the process environment:

- `CG_READER_KEY`: read-only
- `CG_OPERATOR_KEY`: evidence, workflows, exception requests and advisory reviews
- `CG_REVIEWER_KEY`: review decisions and operational access, but cannot initiate exception requests

The application refuses partial or duplicate role-key configuration. Use the **API key** button to connect. Keys are held in browser memory, not storage. API clients pass the `X-ControlGraph-Key` header. Restart the server to change keys. Never publish the keys.

Other configuration: `CG_DATABASE` changes the SQLite path; `CG_SEED=0` disables initial synthetic seeding. See `.env.example` for names (environment file is not auto-loaded).

## Testing

```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
# Optional Node.js required; starts an isolated temporary API server:
python3 scripts/check_ui.py
```

The unit/integration suite tests strict evaluation, inventory gaps, freshness, idempotency, historical snapshots, persistence, workflow and exceptions, reader/operator/reviewer permissions, audit immutability, CSV handling and mocked GitHub/AWS/Claude behavior. The frontend test renders view logic using DOM stubs against a real temporary API and exercises evidence submission and advisory review. It is not a real-browser appearance test. No live API credentials are used.

GitHub Actions configuration is provided in `.github/workflows/ci.yml`; it runs the tests on pushes and pull requests when uploaded and enabled.

## Optional Docker

```bash
docker build -t controlgraph .
docker run --rm -p 127.0.0.1:8000:8000 -v controlgraph-data:/app/var controlgraph
```

The container runs as a non-root user. It exposes the service inside the container and publishes it only to the host's loopback address. Docker build/run was not verified in the supplied environment.

## Repository layout

```text
controlgraph/
├── controlgraph/          Python application, API, controls, collectors, AI and storage
├── web/                   Actual local dashboard, served by FastAPI
├── docs/                  Independent static GitHub Pages demonstration
├── data/fixtures.json     Synthetic estate
├── tests/                 Python and JavaScript integration tests
├── scripts/check_ui.py    Isolated frontend test runner
├── engineering/           Architecture, security, ADRs, testing, walkthrough
├── .github/workflows/     CI checks
├── main.py                Local launcher
├── api.py                 Compatibility entry point
├── requirements.txt
├── requirements-aws.txt
├── Dockerfile
├── CHANGELOG.md
└── README.md
```

## Deployment of static portfolio

Upload the contents of this project (not an extra nested root folder) to the repository root. The required Pages entry is `docs/index.html`, and its three sibling CSS/JS files must be in the same directory. In GitHub repository settings, select **Pages → Deploy from a branch → main → /docs**. Save and check the actual deployment URL. Do not upload `.venv`, generated databases, API keys, private evidence or logs.

## Limitations and next steps

This is a transparent portfolio prototype. It does not prove actual organisational compliance, all effective access paths or operating effectiveness. The inventory is only the declared scope, provider collection is deliberately narrow, mappings are conceptual, and some control tests are manually attested. SQLite append-only triggers protect against ordinary application updates but not an administrator with direct filesystem/database access. The application does not implement production SSO, tenant isolation, cryptographic evidence signing, durable off-host audit storage, background job orchestration or formal assurance validation. All controls are held in code; schema version 1 has no migration from Phase 2. A deployed production service would also require an approved data-handling/privacy design and further security testing.

**Development approach:** AI-assisted prototyping and independent study. The implementation is intended to be understood, challenged and demonstrated honestly rather than represented as production work or an official Anthropic solution.

## Author

James Cotterill
