# ControlGraph

Continuous security controls assurance using Python, FastAPI and SQLite.

ControlGraph evaluates structured evidence against versioned security controls, tracks changes over time, and supports remediation and exception workflows. Optional Claude-assisted reviews provide advisory context without determining control outcomes.

[Interactive demo](https://jacotterill10.github.io/controlgraph/) · [Architecture](engineering/ARCHITECTURE.md) · [Security](engineering/SECURITY.md)

The public demo uses synthetic data and runs entirely in the browser. The local application has a separate REST API and persistent database.

## Features

- Resource inventory and evidence snapshots with provenance metadata and content digests.
- Deterministic, versioned PASS / FAIL / UNKNOWN assessments; missing or stale evidence is never treated as a pass.
- Current-state reporting, assessment history, audit events and CSV export.
- Read-only, opt-in GitHub and AWS collectors.
- Findings, remediation ownership and time-bounded exceptions with separate reviewer decisions.
- Illustrative mappings to ISO 27001, SOC 2 and NIST CSF.
- Offline advisory templates and optional, constrained Claude API integration.

## Quick start

Requires Python 3.11 or 3.12.

```bash
git clone https://github.com/jacotterill10/controlgraph.git
cd controlgraph
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python main.py
```

Open [http://127.0.0.1:8000](http://127.0.0.1:8000). The [API documentation](http://127.0.0.1:8000/api/docs) is also available locally.

The initial database contains synthetic inventory and evidence. No cloud credentials or model API key are required. Default mode has no authentication and is intended for local use only.

See [configuration](engineering/CONFIGURATION.md) for optional provider integrations, role keys, Docker and CLI collection.

## Architecture

```mermaid
flowchart LR
    I[Inventory and collectors] --> E[Evidence snapshots]
    E --> T[Deterministic evaluator]
    C[Versioned controls] --> T
    T --> A[Assessments and history]
    A --> F[Findings and exceptions]
    A --> R[Advisory review]
    R --> H[Human assessment]
```

The Python evaluation engine is independent of HTTP. FastAPI serves the local dashboard and API, while SQLite persists evidence, assessment and workflow records. The model integration receives only allowlisted synthetic assessment context and cannot modify results or approve exceptions.

| Directory | Purpose |
| --- | --- |
| `controlgraph/` | API, evaluator, collectors, storage and advisory integration |
| `web/` | Local application frontend |
| `docs/` | Independent static demo |
| `data/` | Synthetic fixtures |
| `tests/` | Unit and integration tests |
| `engineering/` | Technical documentation and design decisions |

## Testing

```bash
python -m unittest discover -s tests -p 'test_*.py' -v
# Frontend integration check (requires Node.js)
python scripts/check_ui.py
```

See [testing](engineering/TESTING.md) and [architecture decisions](engineering/ADR.md).

## Scope and limitations

ControlGraph is a local research prototype, not a production compliance platform or audit attestation. External provider integrations have been tested using mocks rather than live credentials; framework mappings are illustrative. SQLite history is append-only through ordinary application operations, not tamper-proof against privileged database access. Production deployment would require verified evidence provenance, stronger identity and tenant controls, operational monitoring and further security testing. Real-browser and Docker verification remain outstanding.

Developed by James Cotterill with AI-assisted prototyping.
