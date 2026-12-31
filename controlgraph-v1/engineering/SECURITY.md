# Security design and threat model

## Scope and limitations

The intended deployment is a developer's own machine, bound to loopback and populated with synthetic or authorised non-sensitive test data. The static Pages app is public. No employer evidence, credentials, policies or internal documents should be copied into either repository or demo. Do not expose the unauthenticated prototype to a network.

## Threats and mitigations

| Threat | Implemented mitigation | Residual risk / production need |
|---|---|---|
| Spoofed evidence source | namespace, source, actor, digest and immutable snapshot ID | Manual or collector evidence is not cryptographically signed; need workload identity and verified provenance |
| False pass on failed collection | explicit declared inventory, strict type / missing / stale UNKNOWN | Inventory is only declared scope; provider permission and semantic gaps require validation |
| Tampering or rewriting records | transactional SQLite writes, append-only evidence/assessment/audit triggers | Direct DB administrator can bypass triggers; off-host tamper-evident log and backup required |
| Duplicate or reordered input | digest-based idempotency, current state selects newest collected timestamp | Timestamps supplied by client; clock integrity, replay policy and external verification needed |
| Unauthorised API calls | local-only launcher; optional distinct roles, constant-time key comparison, same-origin restriction, trusted host | Local mode has no auth; no individual identity, key rotation, TLS or SSO; CLI bypasses API as local file owner |
| Browser script injection | data escaped before rendering; local JS, no inline scripts; CSP, no CORS | CSP permits inline styles; real browser penetration/accessibility testing required |
| Secret leakage | environment-only provider keys, ignored files, fixed provider endpoints, no raw prompt evidence | OS/process environment and local file access need protection; manual operators must not paste secrets |
| Model prompt injection | only predefined intent, status, reason and Boolean/null go to Claude; no evidence text or resource identifiers; strict JSON validation | model could still produce incorrect recommendations; results advisory, human validation mandatory |
| Model-driven state change | no model tool calls or mutating actions; separate persisted reviews | Human reviewers must validate accuracy and policy compliance |
| Risk exception abuse | role split when enabled, explicit expiry, evidence-reference binding, outcome unchanged | Local demo bypasses role split; no approval chain, named individual identity or formal compensating-control validation |
| CSV formula injection | prefixes potentially formula-starting values with a quote | Export still includes resource metadata; protect document handling |
| Input/resource exhaustion | request content-length guard and per-field size checks, local-only design | Chunked bodies and deep payloads need stronger limits; no production rate limiting |
| Data loss | one local SQLite file, WAL, foreign keys | No automatic backup, retention, encryption-at-rest configuration or disaster recovery |

## Provider collection

GitHub collector calls the repository metadata endpoint and its explicitly named default branch metadata. Use a fine-grained credential scoped to only named repositories (read access to metadata/contents as applicable; permissions to see security settings depend on the repository). No clone, writes, administrative changes or credential scanning. A missing secret-scanning field is not a disabled setting. The branch protected indicator does not verify all rules, review counts or bypass settings.

AWS collector uses a standard local AWS credential chain. Example permission intent (review with owner):

- sts:GetCallerIdentity for account context.
- s3:GetBucketPolicyStatus and s3:GetBucketPublicAccessBlock on explicitly named bucket ARNs.
- iam:ListMFADevices on explicitly named user ARNs.
- No create/update/delete actions and no object data reads.

This is intentionally not an effective-access analysis. Bucket policy visibility, bucket-level Public Access Block, organisation/account settings, ACLs and access points interact. MFA enrollment does not imply policy enforcement. Separate narrow control IDs preserve the distinction from manually attested exposure/enforcement tests.

Provider failures leave fields absent. An empty failed snapshot is retained and results in UNKNOWN rather than preserving an apparent current pass. Network warnings print locally; granular provider error details are not persisted. If an entire collection process fails before a snapshot is recorded, prior evidence eventually expires.

## Claude data boundary

Live review is optional and only accepts the synthetic namespace. The model receives a minimal fixed JSON context (control identifier/intent, expected Boolean, observed Boolean or null, deterministic status, fixed reason, severity). It never receives arbitrary evidence attributes or the resource ID. A user must consent for each live review. API requests are server-side to the fixed Messages endpoint. No model tools or autonomous actions are exposed. The response must parse as a bounded JSON object; the application appends the evidence ID and control version after validation. The resulting suggestion is not a new test, finding closure or risk acceptance.

## Role matrix

| Action | Reader | Operator | Reviewer | Local demo |
|---|---|---|---|---|
| Read data / export | yes | yes | yes | yes |
| Ingest / register / workflow / advisory | no | yes | yes | yes |
| Request exception | no | yes | no | yes |
| Decide exception | no | no | yes | yes |

Role keys represent shared demo roles, not individual enterprise identities. Access to local files bypasses those role controls; OS ownership is the ultimate trust boundary. Do not treat local audit events as non-repudiation.

## Reference documentation

- GitHub REST branch protection: https://docs.github.com/en/rest/branches/branch-protection
- AWS S3 policy status: https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetBucketPolicyStatus.html
- AWS S3 public access block: https://docs.aws.amazon.com/AmazonS3/latest/API/API_GetPublicAccessBlock.html
- Claude Messages API: https://platform.claude.com/docs/en/build-with-claude/working-with-messages
