# Optimise CI Pipelines Implementation Plan (#442)

**Goal:** Run Vitest once per PR (with coverage), add PR concurrency cancellation and 4-way Playwright sharding to `.github/workflows/ci.yml`, and restrict MegaLinter `push` triggers to `main` in `.github/workflows/mega-linter.yml`.

**Design Spec:** `docs/superpowers/specs/2027-01-02-optimise-ci-design.md`

---

### Task 1: Workflow Config Tests (TDD RED)
- [ ] Add `#442` describe block to `tests/lint-config.test.js` (StandardJS) asserting:
  - `ci.yml` has `concurrency` with `cancel-in-progress` gated on `pull_request`
  - `ci.yml` `test` job runs plain `npx vitest run` only when `github.event_name != 'pull_request'` and `npx vitest run --coverage` only when `github.event_name == 'pull_request'`
  - `ci.yml` `e2e` job shards across `[1, 2, 3, 4]` with `fail-fast: false` and unique per-shard artifact names
  - `mega-linter.yml` restricts `on.push.branches` to `['main']`
- [ ] Run `npx vitest run tests/lint-config.test.js --silent` to verify RED.

### Task 2: Update `.github/workflows/ci.yml` & `.github/workflows/mega-linter.yml` (GREEN)
- [ ] Update `.github/workflows/ci.yml` (concurrency, mutually exclusive Vitest steps, 4-way Playwright shard matrix).
- [ ] Update `.github/workflows/mega-linter.yml` (`on.push.branches: [main]`).
- [ ] Run `npx vitest run tests/lint-config.test.js tests/yamlLinting.test.ts --silent`, `npm run lint`, and `npm run typecheck`.
