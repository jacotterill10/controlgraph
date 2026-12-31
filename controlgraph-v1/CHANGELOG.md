# Changelog

This repository records development milestones. The v1.0.0 package consolidates earlier prototype functionality; intermediate versions are not represented as separate releases unless actually tagged.

## v1.0.0 — local portfolio prototype

- Reorganised the application into a Python package and local web dashboard.
- Versioned 11 controls; declared inventory; missing evidence and freshness thresholds.
- Append-only SQLite snapshots, digests, assessments and audit events; latest-state calculation.
- Evidence submission and retesting, history, CSV and API documentation.
- Read-only, opt-in GitHub and AWS adapters plus a periodic foreground collection option.
- Illustrative common-control framework matrix.
- Remediation ownership, workflow, time-bounded exception requests and reviewer decisions.
- Offline advisory templates and optional, consented Claude API integration for synthetic data.
- Optional reader/operator/reviewer API keys, same-origin guard and local launch restrictions.
- Tests, CI configuration, Dockerfile and engineering documentation.
- Preserved independent earlier GitHub Pages demo under docs/.

Known limitations: external provider integrations were tested with mocks, not live credentials; real-browser rendering and Docker build need local verification. Prototype only.

## v0.2.0 — local development milestone

- FastAPI interface and SQLAlchemy/SQLite evidence and assessment records.
- Initial evidence ingestion, evaluation endpoint and historical assessment summary.

## v0.1.0 — local development milestone

- Python data models, three canonical controls and deterministic evaluator.
- Synthetic fixtures, CLI reporting and evaluation tests.
