# Verification

Commands:
```bash
python3 -m unittest discover -s tests -p 'test_*.py' -v
python3 scripts/check_ui.py
node --check web/app.js
```

The frontend test requires Node.js and starts a loopback temporary API with a temporary database; it never modifies your ordinary database. Its DOM stubs test page-generation and interaction logic, not a browser's visual layout, accessibility tree or CSS behavior.

## Verification matrix

| Category | Coverage |
|---|---|
| Engine | strict Boolean pass/fail/unknown, missing, stale |
| API | initial fixture metrics, static assets, new evidence, history, older snapshots and deduplication |
| Inventory | absent evidence yields unknown, validation, future time rejection |
| Workflows | exception decisions do not alter assessment; changed evidence invalidates effective approval; later regression reopens |
| Persistence | reopen database; append-only SQL trigger |
| Security | three distinct role keys, operator/reviewer enforcement, cross-origin rejection, CSV sanitisation |
| Collectors | mocked GitHub success/denial, AWS S3 policy/public block and IAM pages |
| Claude | mocked response success and invalid JSON; synthetic-only and no raw untrusted evidence text |
| Frontend | all eight real dashboard views, live API evidence retest, advisory generation in an isolated server with DOM stubs |

## Manual verification checklist

- Preview UI on desktop and mobile; keyboard navigate; test API key modal.
- Open static docs/index.html and ensure sibling files loaded.
- Confirm Pages URL after deployment; verify all files are in docs/ on main.
- Test external integrations only in an authorised sandbox with scoped credentials; capture the errors, redacted evidence and expected outcomes.
- Verify Docker build/run in your own development environment.

No live provider API verification, full browser visual review, security penetration test or formal compliance audit has been performed.
