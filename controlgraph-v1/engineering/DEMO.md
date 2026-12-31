# Interview walkthrough

## 5-minute demonstration

**Opening:** "ControlGraph is my AI-assisted portfolio prototype for continuous security assurance. It separates control intent, evidence, deterministic evaluation and human-reviewed advisory analysis."

1. **Dashboard:** explain why the denominator is applicable tests across declared inventory, and why unknowns count separately from failures. Show a model endpoint with no snapshot.
2. **Evidence:** choose aws-admin-002. Initial result is FAIL. Set mfa_enabled to true, submit and retest. Main dashboard updates while historical assessments persist. Remove the key and observe UNKNOWN. Explain why missing evidence is not evidence of compliance.
3. **Frameworks:** explain a common control ontology and partial topic associations. One technical test can contribute evidence to multiple obligations without duplicating tests, but does not satisfy every clause.
4. **Findings:** assign a responsible owner, request a time-bounded exception and review it. Show that status is independent of governance workflow.
5. **Advisory:** choose a failure and generate an offline template. Explain the optional real Claude path: minimal synthetic facts, structured output validation, no tools or auto-risk-acceptance.
6. **Engineering:** show assessment history, digest, collection time and audit. Explain SQLite transactions, the API boundaries and explicit provider collectors.

## Technical questions to study before interview

- Why does the evaluator reject the string "true" and integer 1 rather than making them truthy?
- How do current results differ from history? Why does a stale pass become UNKNOWN?
- What is inventory completeness and why is it not established by the denominator?
- How does the content digest prevent accidental duplicates? Why is it not proof of authenticity?
- What AWS IAM and S3 facts does the collector actually establish? What is outside its scope?
- What is the difference between control failure, risk exception, and remediation verification?
- How does the Claude integration minimise prompt injection and data exposure? What residual risks remain?
- What is an actor role versus an individual identity?
- How would a production system use queues, PostgreSQL, IAM, audit integrity and evidence signing?

## Accurate portfolio description

"An independent, AI-assisted continuous security assurance prototype using Python, FastAPI, SQLite and a browser dashboard. It implements versioned deterministic tests, evidence provenance metadata, immutable snapshot history, role-separated exception workflows and bounded advisory review. Optional AWS, GitHub and Claude adapters have mock verification but require authorised live configuration."

Use the public Pages link only after verifying deployment. Do not claim the public static demo is your running cloud backend or that any feature is deployed in a real employer environment. Understand and rehearse the implementation before making individual engineering claims.
