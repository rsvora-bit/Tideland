# Tideland development and release policy

## Active development

- Follow the branch and commit scope requested for the active checkpoint. The current v0.16.0 interface work belongs on `dev/v0.16.0-interface`.
- Keep `main`, published tags, GitHub Releases and public Pages deployments unchanged during checkpoint development.
- Keep release metadata at the most recently published version until the final release candidate is validated. The current baseline is v0.15.0 Foundation.
- Preserve existing save compatibility, localStorage keys, the five protected save slots, world generation and gameplay balance unless a scoped request explicitly changes them.
- Do not commit generated `site/`, `dist/`, `node_modules/`, screenshots or QA artifacts. Keep review screenshots and local test output under ignored `test-results/` or the task's designated outputs folder.

## Release protocol

Run release steps only when the user requests a release. A direct release instruction is authorization; do not add a separate confirmation step.

1. Validate the exact candidate commit with tests, a production build, browser QA and save-compatibility checks.
2. Integrate the validated commit into `main` without rewriting history.
3. Create and push a new annotated version tag normally. Never move or delete an existing tag; never force push.
4. Verify the GitHub Release, the latest Pages site at `https://rsvora-bit.github.io/Tideland/`, and its version archive at `https://rsvora-bit.github.io/Tideland/versions/vX.Y.Z/`.
5. Report the verified URLs and commit/tag SHAs. Development branches must not trigger Pages publishing.

The Pages workflow publishes `main` to the latest site and builds valid `vX.Y.Z` tags into immutable archive paths. Archive builds use an isolated localStorage namespace so historical saves cannot collide with latest or other releases.

## Validation and performance

- Preserve existing tests and selectors. Never weaken a test to make an implementation pass.
- Use actual screenshots from a running game for visual review. Mark software-rendered CI as a functional check, not as a hardware performance benchmark.
- Claim before/after performance only from comparable hardware, fixed seed, settings and viewpoint. Otherwise report that no matched hardware measurement was made.
- Keep development-dependency security updates separate from visual redesign checkpoints unless the user scopes them in.
