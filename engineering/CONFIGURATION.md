# Configuration

The local launcher binds to `127.0.0.1:8000`. The application reads environment variables from its process; it does not automatically load `.env.example` or `.env`.

## Storage and local execution

| Variable | Default | Purpose |
| --- | --- | --- |
| `CG_DATABASE` | `var/controlgraph-v1.sqlite3` | SQLite database path |
| `CG_SEED` | `1` | Seed synthetic inventory and evidence; set to `0` to disable |

The current database is independent of earlier prototype databases. There is no automatic migration.

To choose another local port:

```bash
python -m uvicorn controlgraph.api:app --host 127.0.0.1 --port 8001
```

## Access controls

With all three role keys unset, the application runs in unauthenticated local mode. For role separation, configure all three distinct values of at least 24 characters:

- `CG_READER_KEY`: read-only access.
- `CG_OPERATOR_KEY`: evidence, remediation, exception requests and advisory reviews.
- `CG_REVIEWER_KEY`: review decisions and operational access, but cannot request exceptions.

Partial, duplicate or short keys are rejected. Use the dashboard's API key dialog or the `X-ControlGraph-Key` request header. Keys are stored only in browser memory. This is not production identity management.

## Provider collectors

Collect only from explicitly authorised test environments. Do not use employer credentials or private security evidence.

### GitHub

```bash
python -m controlgraph.collectors github owner/repository
```

Use `GITHUB_TOKEN` in the process environment for authorised private repository metadata. Prefer a narrowly scoped read-only token. Branch protection evaluates the returned protected indicator, not detailed rules or bypasses. Unavailable observations remain unknown.

### AWS

```bash
python -m pip install -r requirements-aws.txt
python -m controlgraph.collectors aws --profile sandbox --bucket example-bucket --iam-user example-user
```

Use the standard AWS credential chain and least-privilege reads. The adapter reads STS account attribution, S3 bucket policy status and bucket-level public access blocks, and IAM MFA-device enrollment for explicitly named users. It does not enumerate unrelated accounts or make changes. See [security design](SECURITY.md).

### Periodic collection

```bash
python -m controlgraph.collectors --interval 300 github owner/repository
```

This is a foreground polling loop, not a production scheduler. Stop with Ctrl+C. Live credentials have not been used to validate either collector.

## Claude advisory review

Offline templates are the default. To enable the optional Messages API integration, configure an API key and a currently supported model ID:

```bash
read -r -s ANTHROPIC_API_KEY
export ANTHROPIC_API_KEY
export ANTHROPIC_MODEL="YOUR_AVAILABLE_MODEL_ID"
python main.py
```

Select Claude API in Advisory reviews and explicitly consent to the request. The application sends allowlisted synthetic assessment facts only (control intent, expected and observed Boolean or null, status, reason and severity). Raw evidence, resource identifiers and secrets are excluded. The API may incur charges.

Responses are schema-validated and recorded as advisory text. A failed API call or invalid response does not create a review record. Model output is not a control decision, remediation verification or risk approval.

## Docker

```bash
docker build -t controlgraph .
docker run --rm -p 127.0.0.1:8000:8000 -v controlgraph-data:/app/var controlgraph
```

The container runs as a non-root user and this command publishes only to loopback. Docker build/run has not been independently verified.

## Static demo

GitHub Pages serves `docs/` from the main branch. This browser-only demo does not connect to the Python backend, any cloud account or Claude.

## Secret handling

Never commit actual API keys, tokens, generated databases, private evidence, logs or certificates. See `.gitignore`, `.dockerignore` and [security design](SECURITY.md).
