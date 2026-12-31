# Architecture decision records

## ADR-001 — deterministic assurance before AI
**Decision:** explicit canonical tests establish configuration outcomes; advisory reviews are stored separately.  
**Trade-off:** Boolean tests cannot cover qualitative assurance. Keeping AI outside control status allows repeatability and human review.

## ADR-002 — separate current state from historical observations
**Decision:** append snapshots and assessments; compute latest state from newest collection time and freshness.  
**Trade-off:** current reads cost evaluation work, but repeated assessments cannot inflate denominator and stale observations are not treated as current passes.

## ADR-003 — explicit inventory independent of collection
**Decision:** resource inventory can exist without evidence; no evidence becomes UNKNOWN.  
**Trade-off:** cannot claim full asset discovery. Future authoritative inventory integration is necessary.

## ADR-004 — SQLite and standard-library persistence
**Decision:** use sqlite3, SQL constraints, foreign keys, WAL, explicit atomic write transactions and append-only triggers. Maintain a new database path rather than silently migrating v0.2.0.  
**Trade-off:** simpler local installation and traceable SQL; less scale, migration automation and access isolation than a production PostgreSQL deployment.

## ADR-005 — public static demo separate from real app
**Decision:** retain earlier docs/ portfolio page while serving the real UI from FastAPI.  
**Trade-off:** two visualizations need coordinated documentation. Demo has its own sample estate and does not claim backend connectivity.

## ADR-006 — narrowly scoped collection
**Decision:** named GitHub repositories and AWS resources, credential chain, read-only calls and explicit unknowns.  
**Trade-off:** not full discovery or effective-access modelling. Prevents overclaiming narrower provider observations.

## ADR-007 — role keys optional for local demo, not production
**Decision:** shared role keys with explicit operator/reviewer permissions; default launch is loopback-only with synthetic data.  
**Trade-off:** low-friction demonstration, no per-user identity. Production should use SSO, granular authorisation, TLS and external audit.

## ADR-008 — conceptual framework associations
**Decision:** group broad control topics with partial/proposed mappings instead of copying standard text or asserting clause coverage.  
**Trade-off:** demonstrates control rationalisation without claiming audit readiness. Verify full clause mappings with qualified reviewers.
