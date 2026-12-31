# Manual GitHub upload

1. Extract the full release ZIP into a separate folder (e.g. ~/controlgraph-v1). Do not merge blindly into the old local database or venv.
2. Run the quick start in README.md and verify the local UI at http://127.0.0.1:8000.
3. Open https://github.com/jacotterill10/controlgraph and verify you are on main.
4. Use Add file > Upload files. Upload the **contents** of the extracted controlgraph-v1 directory to the repository root, keeping the directory hierarchy. If your browser will not upload nested folders, upload folders individually using their corresponding GitHub paths. Do not nest everything under an extra controlgraph-v1 directory.
5. Upload hidden .gitignore, .env.example and .github/workflows/ci.yml too, if visible via Cmd+Shift+. in Finder. These contain no secrets.
6. If GitHub already has old Phase 1/2 root modules, preserve them in their existing tags/releases and remove obsolete root database.py, engine.py, controls.py, models.py and schemas.py from the new main only after confirming you have backups. The new implementation is in the controlgraph/ Python package.
7. Commit message: feat: release ControlGraph continuous assurance prototype v1.0.0
8. For the static demo, ensure docs/index.html, docs/styles.css, docs/app.js and docs/demo-data.js are present on main. The original demo source is included unchanged. Settings > Pages > Deploy from a branch > main /docs > Save.
9. After Pages finishes, check your published URL. Never send interviewers a broken link. A local FastAPI service is not hosted by GitHub Pages.
10. Create a v1.0.0 release only after you verify the uploaded files and tests. Suggested title: ControlGraph — Continuous Assurance Prototype.
11. Check Actions for CI, then share the repo plus working static demo. Prior to public upload, inspect all files for secrets. Do not upload local databases, logs, credentials or venv.
