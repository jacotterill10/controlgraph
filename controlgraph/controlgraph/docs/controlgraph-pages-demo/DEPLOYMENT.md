# ControlGraph — static GitHub Pages demonstration

The demo is standalone HTML/CSS/JavaScript. No build command, Python server, package installation, network requests, external fonts, API key or database are needed to use it.

## Preview locally

Open docs/index.html in a modern browser. Alternatively, from the extracted folder:

    python3 -m http.server 8080 --directory docs

Open http://localhost:8080

Optional development checks (requires Node.js):

    node test-demo.cjs

These dependency-free checks verify the JavaScript engine and view logic with lightweight DOM stubs, not the real browser layout.

## Merge into your existing repository

Copy the CONTENTS of this archive's docs/ folder into your existing ControlGraph repository's docs/ folder. Keep any existing architecture.md, security-design.md and other documentation. Do not upload the ZIP itself or nest a second docs directory.

Required files:
- docs/index.html
- docs/styles.css
- docs/demo-data.js
- docs/app.js

The empty docs/.nojekyll file is optional (bypasses Jekyll processing). The test-demo.cjs file can optionally go in the repository root; DEPLOYMENT.md can stay in your local project or be uploaded alongside README.md.

On GitHub, open the docs directory and choose Add file > Upload files. Select the four required files (and optional .nojekyll if visible). Commit to main with:

    feat: add interactive ControlGraph portfolio demo

Set the publishing source via Settings > Pages:
1. Under Build and deployment, select Deploy from a branch.
2. Under Branch, select main and /docs.
3. Save and wait for Pages deployment to finish.
4. Use the URL shown on the Pages settings page.

If the repository is named controlgraph under jacotterill10, the expected project URL is https://jacotterill10.github.io/controlgraph/. Verify the name and published URL on GitHub. The source link in index.html and app.js assumes the same repository; change both links if your repository uses another name.

GitHub Pages availability depends on plan and repository visibility. Free personal accounts support Pages for public repositories. Only make the repository public after checking every committed file AND prior commit history for sensitive material. The hosted site is generally public even if an eligible plan permits a private source repository.

Documentation: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Demo scope

- Three control definitions mirror Phase 1 Python tests; five browser-only controls illustrate future expansion.
- Initial synthetic estate: 16 applicable tests, 9 pass, 5 fail, 2 unknown (56% rounded pass rate).
- Edit resource attributes in the evidence lab and rerun all applicable tests for the selected resource.
- Dashboard and register reflect the latest evidence, not historical records. History is retained for this browser session only.
- Framework mappings are conceptual topic associations, not verified clause mappings.
- AI review is templated and explicitly simulated; no Claude calls.
- Findings workflow is illustrative, local and not an approval system.
- Python/FastAPI/SQLite remains separate. No live integration is claimed.

## Interview demo sequence

1. Show the implementation ledger (actual backend v0.2.0 vs browser-only prototypes).
2. Open Evidence lab and select aws-admin-002; run the test for IAM-001.
3. Set the pass value and retest; the latest-state dashboard and findings register update.
4. Remove the required key and retest to demonstrate UNKNOWN.
5. Open Framework coverage to discuss canonical controls, reusable evidence and partial mappings.
6. Generate a sample AI review; explain how a future Claude integration would cite evidence and require human validation.
7. Open Architecture and show the Python backend repository.

Never upload proprietary security evidence, credentials, local databases, or real employer material. This is an independent portfolio project.
