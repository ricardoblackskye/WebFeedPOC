# Optimise CI Pipelines — Design Spec (#442)

**Date:** 2027-01-02
**Issue:** #442 — Optimise the CI pipelines
**Branch:** `chore/optimise-ci-442`

## 1. Goal

Eliminate duplicate CI work, cancel superseded PR runs automatically, and dramatically reduce Playwright E2E wall-clock duration without dropping a single test or reducing coverage.

## 2. Changes

### 2.1 Single Vitest Run on PRs (`.github/workflows/ci.yml`)
- Currently `test` runs `npx vitest run` unconditionally and then runs `npx vitest run --coverage` on `pull_request` — executing the full unit/component suite twice on every PR.
- Update to mutually exclusive steps:
  - `Run tests`: `if: github.event_name != 'pull_request'` → `npx vitest run`
  - `Run tests with coverage`: `if: github.event_name == 'pull_request'` → `npx vitest run --coverage`

### 2.2 PR-Only Concurrency Cancellation (`.github/workflows/ci.yml`)
- Add a workflow-level `concurrency:` block:
  ```yaml
  concurrency:
    group: ${{ github.workflow }}-${{ github.ref }}
    cancel-in-progress: ${{ github.event_name == 'pull_request' }}
  ```
- Superseded PR runs (including long-running E2E jobs) are cancelled immediately when a new commit is pushed to the PR, while `main` branch runs are never cancelled.

### 2.3 4-Way Playwright Sharding (`.github/workflows/ci.yml`)
- Keep all **936** E2E tests across all 9 browser viewports, but shard the `e2e` job across 4 parallel runners:
  ```yaml
  strategy:
    fail-fast: false
    matrix:
      shard: [1, 2, 3, 4]
  ```
- Run `npm run test:e2e -- --shard=${{ matrix.shard }}/4` and upload per-shard failure artifacts as `playwright-report-shard-${{ matrix.shard }}`.
- Expected wall-clock reduction: **~30 minutes → ~7–8 minutes**.

### 2.4 Eliminate Duplicate MegaLinter Runs on PR Pushes (`.github/workflows/mega-linter.yml`)
- Currently `on.push:` has no `branches:` filter, so every push to a feature branch with an open PR triggers two MegaLinter runs (`push` + `pull_request`).
- Restrict `on.push:` to `branches: [main]`, keeping `on.pull_request: branches: [main]` unchanged.
- `VALIDATE_ALL_CODEBASE` continues to evaluate to `true` on `main` pushes and `false` (diff-only) on PRs.

## 3. Verification
- Add workflow assertions in `tests/lint-config.test.js` (StandardJS) verifying all 4 invariants directly against the parsed YAML of `.github/workflows/ci.yml` and `.github/workflows/mega-linter.yml`.
- Run `tests/lint-config.test.js`, `tests/yamlLinting.test.ts`, `npm run lint`, and `npm run typecheck`.
