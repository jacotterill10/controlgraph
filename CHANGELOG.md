# Changelog

## v1.0.0 — current development version

- Modular Python application with FastAPI and a local web dashboard.
- Eleven versioned controls, declared inventory and evidence freshness checks.
- Append-only evidence snapshots, assessment history, audit records and current-state reporting.
- Read-only GitHub and optional AWS collectors, with foreground periodic collection.
- Findings, remediation ownership, exception requests and reviewer decisions.
- Illustrative common-control framework mappings.
- Offline advisory templates and optional Claude integration with structured output validation.
- Optional reader, operator and reviewer API keys.
- CSV export, API documentation, automated tests and Docker configuration.
- Independent static browser demo retained.

External integrations are mock-tested; live-provider, Docker and full-browser verification remain outstanding.

## v0.2.0 — development milestone

- FastAPI interface and SQLAlchemy/SQLite evidence and assessment storage.
- Evidence ingestion, evaluation endpoint and historical reporting.

## v0.1.0 — development milestone

- Python models, three canonical controls and deterministic evaluation.
- Synthetic fixtures, CLI reporting and evaluation tests.
