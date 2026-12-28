# Contributing to TravelAnnotation

Bug reports and feature ideas are welcome in English or Chinese. For bugs, include your browser, steps to reproduce, expected result and actual result. Remove private location data.

## Local checks

Use Python 3.9+ and Node.js 24. Only the code quality tools need npm packages.

```sh
npm ci --ignore-scripts
npm run lint
npm test
python -m unittest discover -s tests
python scripts/build.py
```

Open `dist/TravelAnnotation.html` in desktop Chrome or Edge. For visual changes, compare a Beijing → Qingdao → Shanghai route in preview and in an exported MP4. Check both fixed and following cameras. Report any untested cases. Do not commit generated output.

## Pull requests

Fork if needed. Branch from `main` and target `main`. Use a lowercase prefix and kebab-case name such as `fix/map-labels`. Allowed prefixes are `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `ci` and `chore`.

Write commits in English following Conventional Commits. CI checks the PR title and description only for format, alongside the branch names.

Use an English title such as `fix(map): keep labels steady during camera movement`. Use the same supported types as branch prefixes. A scope is optional. Describe the change in English under all three headings.

```markdown
## Summary
Explain the problem and the intended result.

## Changes
Describe the implementation and relevant tradeoffs.

## Testing
List commands, outcomes and any manual checks.
```

Resolve review threads and wait for all required checks. Maintainers squash changes using the PR title.

## Releases

Maintainers run **Actions → Release → Run workflow** on a green main commit. Choose patch for fixes, minor for compatible features or major for breaking changes. The first release is v1.0.0. The workflow publishes one build to Releases and Pages. If Pages fails after publication, retry only the failed job.
