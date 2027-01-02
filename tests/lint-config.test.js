import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { load as parseYaml } from 'js-yaml'
import path from 'node:path'

const ROOT = path.resolve(process.cwd())

function loadYaml (relPath) {
  return parseYaml(readFileSync(path.join(ROOT, relPath), 'utf8'))
}

function findStep (workflow, usesPrefix) {
  for (const job of Object.values(workflow.jobs)) {
    for (const step of job.steps || []) {
      if (step.uses && step.uses.startsWith(usesPrefix)) return step
    }
  }
  return undefined
}

// ---------------------------------------------------------------------------
// Task 1: zizmor `artipacked` — checkout must set persist-credentials: false
// ---------------------------------------------------------------------------
describe('Task 1: pr-reviewer.yml zizmor artipacked fix', () => {
  it('actions/checkout sets persist-credentials: false', () => {
    const wf = loadYaml('.github/workflows/pr-reviewer.yml')
    const checkout = findStep(wf, 'actions/checkout')
    expect(checkout, 'checkout step present').toBeDefined()
    expect(checkout.with['persist-credentials']).toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Task 3: devskim noise — REPOSITORY_DEVSKIM must be in DISABLE_LINTERS
// ---------------------------------------------------------------------------
describe('Task 3: .mega-linter.yml disables REPOSITORY_DEVSKIM', () => {
  it('DISABLE_LINTERS contains REPOSITORY_DEVSKIM (appended, TYPESCRIPT_STANDARD kept)', () => {
    const cfg = loadYaml('.mega-linter.yml')
    expect(Array.isArray(cfg.DISABLE_LINTERS), 'DISABLE_LINTERS is a list').toBe(true)
    expect(cfg.DISABLE_LINTERS).toContain('TYPESCRIPT_STANDARD')
    expect(cfg.DISABLE_LINTERS).toContain('REPOSITORY_DEVSKIM')
  })
})

// ---------------------------------------------------------------------------
// Task 4: javascript_standard — exclude scripts/pr-reviewer.js via merged regex
// ---------------------------------------------------------------------------
describe('Task 4: .mega-linter.yml excludes pr-reviewer.js from Standard Style', () => {
  it('JAVASCRIPT_STANDARD_FILTER_REGEX_EXCLUDE matches pr-reviewer.js AND existing wix/stripe files', () => {
    const cfg = loadYaml('.mega-linter.yml')
    // MegaLinter (Python) honours the inline (?i) flag; JS RegExp does not, so
    // emulate case-insensitivity with the `i` flag and strip the leading (?i).
    const pattern = cfg.JAVASCRIPT_STANDARD_FILTER_REGEX_EXCLUDE.replace(/^\(\?i\)/, '')
    const rx = new RegExp(pattern, 'i')
    expect(rx.test('scripts/pr-reviewer.js'), 'matches pr-reviewer.js').toBe(true)
    expect(rx.test('src/services/wixService.js'), 'keeps existing wix exclusion').toBe(true)
    expect(rx.test('src/services/stripeService.js'), 'keeps existing stripe exclusion').toBe(true)
    // sanity: a normal source file is NOT excluded (would still be linted)
    expect(rx.test('src/main.js'), 'does not over-exclude normal src files').toBe(false)
  })
})

// ---------------------------------------------------------------------------
// Task 2: cspell — the words MegaLinter flags must be in .cspell.json words[]
// (Current flagged unknowns from `npx cspell` against the repo: openrouter,
//  OPENROUTER, webfeed, pousr, deepseek — all in scripts/pr-reviewer.js)
// ---------------------------------------------------------------------------
describe('Task 2: .cspell.json covers flagged unknown words', () => {
  it('all currently-flagged cspell words are present in the dictionary', () => {
    const cfg = JSON.parse(readFileSync(path.join(ROOT, '.cspell.json'), 'utf8'))
    expect(Array.isArray(cfg.words), 'words is an array').toBe(true)
    const dict = new Set(cfg.words.map((w) => w.toLowerCase()))
    // Words that appear in the plan doc and this test file and are spell-checked
    // by MegaLinter (it lints .hermes/plans/*.md and test files too).
    const flagged = [
      'openrouter', 'OPENROUTER', 'webfeed', 'pousr', 'deepseek',
      'sdlc', 'prio', 'tweetsodium', 'issuecomment', 'isinstance'
    ]
    for (const w of flagged) {
      expect(dict.has(w.toLowerCase()), `dictionary contains "${w}"`).toBe(true)
    }
  })
})

// ---------------------------------------------------------------------------
// #215: the dictionary spell check is disabled; the LINK checker is not.
// cspell rejects this project's own domain vocabulary (it rejected a word
// derived from the build:prerender script), so it cannot be satisfied by the
// model-authored plan artifacts the factory writes into this repository.
// lychee is a link checker, not a dictionary, and stays active.
// ---------------------------------------------------------------------------
describe('#215 .mega-linter.yml disables the dictionary spell check', () => {
  it('DISABLE_LINTERS contains SPELL_CSPELL, keeping the existing entries', () => {
    const cfg = loadYaml('.mega-linter.yml')
    expect(cfg.DISABLE_LINTERS).toContain('SPELL_CSPELL')
    // The two entries that were already there must survive this edit.
    expect(cfg.DISABLE_LINTERS).toContain('TYPESCRIPT_STANDARD')
    expect(cfg.DISABLE_LINTERS).toContain('REPOSITORY_DEVSKIM')
  })

  it('does NOT disable the link checker, which is a different concern', () => {
    const cfg = loadYaml('.mega-linter.yml')
    expect(cfg.DISABLE_LINTERS).not.toContain('SPELL_LYCHEE')
  })
})

// ---------------------------------------------------------------------------
// #442: CI pipeline optimisations
// ---------------------------------------------------------------------------
describe('#442 CI pipeline optimisations', () => {
  it('ci.yml defines PR-only concurrency cancellation', () => {
    const wf = loadYaml('.github/workflows/ci.yml')
    expect(wf.concurrency, 'concurrency block defined').toBeDefined()
    expect(wf.concurrency.group).toContain('github.workflow')
    expect(wf.concurrency.group).toContain('github.ref')
    expect(wf.concurrency['cancel-in-progress']).toContain("github.event_name == 'pull_request'")
  })

  it('ci.yml test job runs Vitest once per event (mutually exclusive coverage on PRs)', () => {
    const wf = loadYaml('.github/workflows/ci.yml')
    const steps = wf.jobs.test.steps || []
    const plainStep = steps.find((s) => s.run === 'npx vitest run')
    const coverageStep = steps.find((s) => s.run === 'npx vitest run --coverage')

    expect(plainStep, 'plain vitest step present').toBeDefined()
    expect(plainStep.if).toBe("github.event_name != 'pull_request'")

    expect(coverageStep, 'coverage vitest step present').toBeDefined()
    expect(coverageStep.if).toBe("github.event_name == 'pull_request'")
  })

  it('ci.yml e2e job shards Playwright across 4 parallel runners with unique artifact names', () => {
    const wf = loadYaml('.github/workflows/ci.yml')
    const e2e = wf.jobs.e2e
    expect(e2e.strategy, 'e2e strategy defined').toBeDefined()
    expect(e2e.strategy['fail-fast']).toBe(false)
    expect(e2e.strategy.matrix.shard).toEqual([1, 2, 3, 4])

    const steps = e2e.steps || []
    const e2eStep = steps.find((s) => s.run && s.run.includes('test:e2e'))
    expect(e2eStep, 'e2e run step present').toBeDefined()
    expect(e2eStep.run).toContain('--shard="' + '$' + '{SHARD}/4"')
    expect(e2eStep.env.SHARD).toBe('$' + '{{ matrix.shard }}')

    const uploadStep = steps.find((s) => s.uses && s.uses.startsWith('actions/upload-artifact'))
    expect(uploadStep, 'upload-artifact step present').toBeDefined()
    expect(uploadStep.with.name).toBe('playwright-report-shard-' + '$' + '{{ matrix.shard }}')
  })

  it('mega-linter.yml restricts push trigger to main while keeping pull_request on main', () => {
    const wf = loadYaml('.github/workflows/mega-linter.yml')
    expect(wf.on.push).toBeDefined()
    expect(wf.on.push.branches).toEqual(['main'])
    expect(wf.on.pull_request.branches).toEqual(['main'])
  })
})
