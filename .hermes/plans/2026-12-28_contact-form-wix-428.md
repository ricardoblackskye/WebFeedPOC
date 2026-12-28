# Contact form → Wix Forms (#428) implementation plan

**Issue:** [#428 Contact Form](https://github.com/ricardoblackskye/WebFeedPOC/issues/428)
**Branch:** `feat/contact-form-428`, cut from `origin/main` at `b01821f`
**Date:** 2026-12-28

**Goal:** Make the `/contact` form post each enquiry to the Wix Forms form on the content site, so the website manager receives it in Wix and gets the form-submission alert email.

**Architecture:** The React form posts JSON to a new serverless handler `api/wix-contact.js`, served by the Cloudflare Worker (`worker/index.js`) exactly as the other `/api/wix-*` handlers are. The handler validates the six fields, creates an anonymous visitor token for the content site with `@wix/sdk`, and calls the Wix Form Submissions API (`POST form-submission-service/v4/submissions`). Wix records the submission and the form's existing notification automation sends the alert.

**Tech stack:** React 18 + Vite, `@wix/sdk` (`OAuthStrategy`), Wix Forms Form Submissions REST v4, Cloudflare Worker + `worker/vercelAdapter.js`, Vitest, Playwright.

## Why we are doing this

The `/contact` page already renders a validated, accessible form, but its submit handler (`submitContactForm` in `src/services/contactService.js`) is a client-side stub: it validates and resolves `{ ok: true }` without sending anything. Every enquiry a visitor sends today is silently discarded while the page shows the "Message Received" confirmation. Issue #428 asks that the form post to Wix so the website manager gets the message and an alert that they have one. The owner has set the Wix Forms form up with the six fields the site should now collect; this change makes the website collect those six fields and deliver them to Wix.

## Recon — verified live on 28 Dec 2026

### The website today

- `/contact` is `src/pages/ContactPage.jsx`. It renders four inputs with ids `#contact-name`, `#contact-email`, `#contact-subject`, `#contact-message`, validates with `validateContactForm`, calls the injected `onSubmit` prop (default `submitContactForm`), shows a confirmation addressed to the submitted name, and a `mailto:` fallback from `AboutUs.contactEmail`.
- `submitContactForm(payload)` only runs `validateContactForm(payload)` and resolves `{ ok: true, submittedAt: new Date().toISOString() }`. No network call.
- API shape: the Cloudflare Worker `worker/index.js` is a Module Worker with `assets.run_worker_first: ["/api/*"]`. It matches an explicit route table (`/api/wix-auth`, `/api/wix-cart(/*)`, `/api/wix-checkout(/*)`, `/api/testapi`) onto the Vercel-style handlers in `api/*.js` through `worker/vercelAdapter.js`; any other `/api/*` path answers `404 {"error":"Not found"}`. Handlers read env as `env?.X ?? process.env.X` where `env` is `req.env` (the Worker's `env`).
- `wrangler.jsonc` `vars` today: `WIX_SITE_URL` only. `WIX_CLIENT_ID` is a Cloudflare secret and deliberately absent from the file (asserted by `tests/worker.test.js`).
- Test layers: Vitest with `environment: 'jsdom'`; `tests/worker.test.js` covers the Worker, the adapter and the wrangler config; Playwright e2e in `e2e/footer-pages.spec.ts` (the contact test fills the four current ids and expects "Thank you, Jane Doe"). Husky pre-commit runs `npm run lint` and `npm run typecheck`; CI runs lint, typecheck, `npx vitest run`, `npx vitest run --coverage`, and `npm run test:e2e`.

### Wix Forms API facts (verified, not inferred)

Probed with an anonymous visitor token generated from the content-site client id (`VITE_WIX_CONTENT_CLIENT_ID`, `99689b25-…` — the site that holds the CMS collections):

| What                                                                                                                                             | Result                                                                           |
|--------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------|
| `POST https://www.wixapis.com/form-schema-service/v4/forms/query` with `{"namespace":"wix.form_app.form","query":{"cursorPaging":{"limit":50}}}` | 200 — 1 form                                                                     |
| `GET https://www.wixapis.com/form-schema-service/v4/forms/{formId}`                                                                              | 200 — full schema                                                                |
| `POST https://www.wixapis.com/form-submission-service/v4/submissions` with an invalid body                                                       | 400 validation error (not 401/403) — an anonymous visitor may create submissions |

The form found: id `a5525783-de5c-4f36-9e11-f6083bf02f8c`, name "Headless Form", namespace `wix.form_app.form`, enabled, `spamFilterProtectionLevel: ADVANCED`, notification automation `ab180f49-15a2-45e8-a7b8-807408dc8c39` (`extendedFields.namespaces["@forms/form-app"].automationId`).

**Live schema re-read after the owner saved the form — 28 Dec 2026, 11:56Z (form `updatedDate` `2026-12-28T11:56:00.415Z`): six input fields, all required:**

| Identifier            | Label      | Target             | Required | Component / format            |
|-----------------------|------------|--------------------|----------|-------------------------------|
| `CONTACTS_FIRST_NAME` | First name | `first_name_59c9`  | yes      | `TEXT_INPUT`                  |
| `CONTACTS_LAST_NAME`  | Last name  | `last_name_4fa3`   | yes      | `TEXT_INPUT`                  |
| `CONTACTS_PHONE`      | Phone      | `phone_b23a`       | yes      | `PHONE_INPUT`, format `PHONE` |
| `CONTACTS_EMAIL`      | Email      | `email_e5f9`       | yes      | `TEXT_INPUT`, format `EMAIL`  |
| `TEXT_INPUT`          | Subject    | `subject`          | yes      | `TEXT_INPUT`                  |
| `TEXT_AREA`           | Message    | `long_answer_4fa2` | yes      | `TEXT_INPUT`                  |

Two details worth keeping in view:

- The Message field's label is now "Message" but its **target is still `long_answer_4fa2`**, and the Subject field's target is the bare word `subject` — targets do not follow labels.
- The earlier reads (11:42Z and 11:45Z) returned the pre-save four-field schema (First name, Last name, Phone, "Long answer"). The owner pressed Save at 11:56Z; the six-field schema above is the current state, so Task 1 is satisfied and its targets are recorded in the mapping table.

### Create Submission contract (from the Wix API reference)

- Endpoint: `POST https://www.wixapis.com/form-submission-service/v4/submissions`
- Body: `{"submission": {"formId": "<id>", "submissions": {"<field target>": "<value>", ...}}}`
- The `submissions` keys are the fields' **`target`** values, not the `id` and not the label. An unknown key fails the whole submission.
- The `Authorization` header carries the visitor access token (bare token, as the probe used; no `Bearer` prefix).
- Validation failure shape (observed): `details.validationError.fieldViolations[0].data.errors[]`, each `{errorPath, errorType, errorMessage, params}`. The docs say not to display `errorMessage` (unlocalised debug wording), so `errorPath` is mapped to our own field message.
- Wix Forms submissions created with a visitor token come back `status: "PENDING"` (verified live 28 Dec 2026) and are still stored and visible. The handler accepts `CONFIRMED` and `PENDING` as success; only a missing submission or an explicit rejection (e.g. `REJECTED`) is a 502.

## Decisions

| #  | Decision                                                                                                                      | Reason                                                                                                                                                                        | Trade-off                                                                                             |
|----|-------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|
| D1 | Submit through a new `api/wix-contact.js` handler routed by `worker/index.js`, not browser to Wix directly                    | All Wix writes in this repo go through `/api/wix-*`; keeps the field-target map and the Wix error translation server-side; the Worker route pattern already exists with tests | Adds one route and one env var (versus reusing the browser SDK client the CMS reads use)              |
| D2 | The handler creates its own anonymous visitor token (`OAuthStrategy` with `WIX_CONTENT_CLIENT_ID`)                            | A contact submission has no session state; no cookies or token headers from the browser are needed                                                                            | One token request per submission                                                                      |
| D3 | Form id and the six field targets live in one exported constant in `api/wix-contact.js`                                       | Targets are opaque (`first_name_59c9`, `email_e5f9`, `subject`); recreating a field changes the target, so drift must be a code change and never a silent mismatch            | A Wix field change needs a code edit (documented in the handler comment and `WIX-API-INTEGRATION.md`) |
| D4 | Wix validation errors are mapped `errorPath` to site field and returned as `422 {error, fieldErrors}` with messages we author | Docs forbid showing Wix's `errorMessage`; the page can show a per-field message                                                                                               | The mapping table must reverse the target map                                                         |
| D5 | `WIX_CONTENT_CLIENT_ID` goes in `wrangler.jsonc` `vars`                                                                       | Client ids are public (already inlined in the bundle as `VITE_WIX_CONTENT_CLIENT_ID`); `WIX_CLIENT_ID` stays a secret                                                         | None                                                                                                  |
| D6 | Spam protection is configured in Wix (Advanced + re-Captcha, owner-set); no app-side captcha code                                               | Issue #428 asks for delivery and the alert; the Wix form's spam filter handles bot submissions (verified end-to-end)                                                                                            | A public endpoint can be scripted; follow-up issue, see Risks                                         |

## Field mapping (website field → Wix field)

| Website field | Input id             | Wix label  | Wix target         | Required |
|---------------|----------------------|------------|--------------------|----------|
| `firstName`   | `contact-first-name` | First name | `first_name_59c9`  | yes      |
| `lastName`    | `contact-last-name`  | Last name  | `last_name_4fa3`   | yes      |
| `phone`       | `contact-phone`      | Phone      | `phone_b23a`       | yes      |
| `email`       | `contact-email`      | Email      | `email_e5f9`       | yes      |
| `subject`     | `contact-subject`    | Subject    | `subject`          | yes      |
| `message`     | `contact-message`    | Message    | `long_answer_4fa2` | yes      |

The website labels follow the Wix labels exactly: First name, Last name, Phone, Email, Subject, Message.

## Tasks (strict RED → GREEN per step)

### Task 1: Re-read the live Wix form schema and record the form id and six targets — done (28 Dec 2026, 11:56Z)

**Result:** six required INPUT fields — First name (`first_name_59c9`), Last name (`last_name_4fa3`), Phone (`phone_b23a`), Email (`email_e5f9`), Subject (`subject`), Message (`long_answer_4fa2`) — on form id `a5525783-de5c-4f36-9e11-f6083bf02f8c` ("Headless Form", namespace `wix.form_app.form`, enabled, automation `ab180f49-…`). The mapping table above is the output.

**Re-read recipe** (also documented in `WIX-API-INTEGRATION.md` in Task 7; run from the repo root, whose `node_modules` holds `@wix/sdk`): generate an anonymous visitor token with `createClient({ auth: OAuthStrategy({ clientId: '99689b25-…' }) })` then `client.auth.generateVisitorTokens()`; `POST https://www.wixapis.com/form-schema-service/v4/forms/query` with `{"namespace": "wix.form_app.form", "query": {"cursorPaging": {"limit": 50}}}`; `GET https://www.wixapis.com/form-schema-service/v4/forms/{formId}`; read each INPUT field's label, `target`, `required` and format. A field recreated in Wix gets a new `target`, so re-read before changing the constant.

### Task 2: Contact page collects the six fields the Wix form expects

**Objective:** the `/contact` form has First name, Last name, Phone, Email, Subject and Message inputs, validation and confirmation matching the Wix schema.

**Files:**

- Modify: `src/services/contactService.js` (validation only; submission stays the stub until Task 5)
- Modify: `src/pages/ContactPage.jsx`
- Test: `src/services/contactService.test.js`, `src/pages/ContactPage.test.jsx`

#### Step 1: RED — update the contact service tests to the six-field contract

```js
const VALID_FORM = {
  firstName: 'Jane',
  lastName: 'Doe',
  phone: '+44 7700 900123',
  email: 'jane@antiques.co.uk',
  subject: 'Antique mirror enquiry',
  message: 'Could you provide dimensions and delivery details?'
}

describe('validateContactForm', () => {
  it('returns an error for each missing required field', () => {
    const errors = validateContactForm({})
    expect(Object.keys(errors).sort()).toEqual([
      'email', 'firstName', 'lastName', 'message', 'phone', 'subject'
    ])
  })

  it('accepts a complete six-field enquiry', () => {
    expect(validateContactForm(VALID_FORM)).toEqual({})
  })
})
```

In `src/pages/ContactPage.test.jsx`: assert the six labelled inputs (`#contact-first-name`, `#contact-last-name`, `#contact-phone`, `#contact-email`, `#contact-subject`, `#contact-message`), that an empty submit sets `aria-invalid="true"` on `#contact-first-name` and focuses it, and that a valid submit shows "Thank you, Jane".

**Step 2: run** `npx vitest run src/services/contactService.test.js src/pages/ContactPage.test.jsx` → fails (validation still checks name/email/subject/message; the new ids do not exist).

#### Step 3: GREEN — implement

`src/services/contactService.js`:

```js
export function validateContactForm (values) {
  const errors = {}
  const read = (key) => (typeof values?.[key] === 'string' ? values[key].trim() : '')
  const firstName = read('firstName')
  const lastName = read('lastName')
  const phone = read('phone')
  const email = read('email')
  const subject = read('subject')
  const message = read('message')

  if (!firstName) errors.firstName = 'Please enter your first name.'
  if (!lastName) errors.lastName = 'Please enter your last name.'
  if (!phone) errors.phone = 'Please enter your phone number.'
  if (!email || !isValidEmail(email)) errors.email = 'Please enter a valid email address.'
  if (!subject) errors.subject = 'Please enter a subject.'
  if (message.length < MIN_MESSAGE_LENGTH) {
    errors.message = `Please enter a message of at least ${MIN_MESSAGE_LENGTH} characters.`
  }

  return errors
}
```

`src/pages/ContactPage.jsx`: `INITIAL_FORM` gains `firstName`, `lastName`, `phone` and drops `name`; `fieldRefs` keys follow; the Name input becomes First name (`id="contact-first-name"`, `autoComplete="given-name"`), plus Last name (`id="contact-last-name"`, `autoComplete="family-name"`) and Phone (`id="contact-phone"`, `type="tel"`, `autoComplete="tel"`) before Email; the focus order is `['firstName', 'lastName', 'phone', 'email', 'subject', 'message']`; `submittedName` becomes `submittedFirstName` and the confirmation reads "Thank you, {firstName}." No phone regex is added: Wix's Phone field is the format authority and its rejection comes back as a per-field 422 (Task 3).

**Step 4: run** the two files → pass; then `npx vitest run` → no other regressions.

**Step 5: commit** `test(428): RED — six-field contact validation and page tests`, then `feat(428): GREEN — contact page collects first name, last name, phone, email, subject, message`.

### Task 3: `api/wix-contact.js` handler (tests first)

**Objective:** `POST /api/wix-contact` validates the six fields, creates an anonymous visitor token, creates the Wix Forms submission, and translates Wix errors into the handler's own responses.

**Files:**

- Create: `api/wix-contact.js`
- Create: `tests/wixContact.test.js`

**Step 1: RED — new test file** `tests/wixContact.test.js`. Mock `@wix/sdk` the way `tests/worker.test.js` does (`vi.mock('@wix/sdk', ...)` with `createClient` returning `{ auth: { generateVisitorTokens } }`), stub `globalThis.fetch` with `vi.fn()`, and call the default-exported handler with small `req` / `res` doubles (`{ method, body, env }` and `{ status, json }`). Cases:

1. `GET` → `405 {"error":"Method not allowed"}`, no fetch.
2. Body with missing or blank fields → `400 {"error":"Invalid contact form submission","fieldErrors":{...}}`, no fetch.
3. No `WIX_CONTENT_CLIENT_ID` in `req.env` or `process.env` → `500 {"error":"Wix contact form not configured"}`, no fetch.
4. Valid body → fetch called once with `https://www.wixapis.com/form-submission-service/v4/submissions`, `method: POST`, `Authorization` equal to the mocked visitor access token, and JSON body `{"submission":{"formId": WIX_CONTACT_FORM.formId,"submissions":{…one key per target, values from the payload…}}}`; Wix answers `200 {"submission":{"id":"sub-1","status":"CONFIRMED"}}` → handler answers `200 {"ok":true,"submittedAt":"<ISO string>","submissionId":"sub-1"}`.
5. Wix answers `400` with `{"message":"Validation failed: …","details":{"validationError":{"fieldViolations":[{"ruleName":"SUBMISSION_VALIDATION","field":"submission","data":{"errors":[{"errorPath":"<phone target>","errorType":"INVALID_FORMAT_ERROR"}]}}]}}}` → `422 {"error":"Please check the highlighted fields.","fieldErrors":{"phone":"Please check this field."}}`.
6. Wix answers `500` or fetch rejects → `502 {"error":"Unable to send your message right now. Please try again."}`.
7. Wix answers `200` with `status: "PENDING"` → `200` (the submission is created and visible; PENDING is not a failure). `REJECTED` (or a missing submission) → `502`.

**Step 2: run** `npx vitest run tests/wixContact.test.js` → fails (module missing).

**Step 3: GREEN — implement `api/wix-contact.js`**

```js
/**
 * Wix Contact Form API
 * POST /api/wix-contact - create a Wix Forms submission on the content site.
 */

import { createClient, OAuthStrategy } from '@wix/sdk'

const SUBMISSIONS_URL = 'https://www.wixapis.com/form-submission-service/v4/submissions'

// Wix Forms form on the content site (schema read 28 Dec 2026, form updatedDate
// 2026-12-28T11:56:00.415Z). Targets are field `target`s from Get Form; see
// WIX-API-INTEGRATION.md to re-read them if a field is recreated.
export const WIX_CONTACT_FORM = {
  formId: 'a5525783-de5c-4f36-9e11-f6083bf02f8c',
  fields: {
    firstName: 'first_name_59c9',
    lastName: 'last_name_4fa3',
    phone: 'phone_b23a',
    email: 'email_e5f9',
    subject: 'subject',
    message: 'long_answer_4fa2'
  }
}
```

plus `validatePayload(body)` (trim each string; the same six required rules, email and 10-character message checks as `validateContactForm`), the visitor-token exchange (`createClient({ auth: OAuthStrategy({ clientId }) }).auth.generateVisitorTokens()`), the fetch, and `mapValidationErrors(data)` (reverse map from target to site field; `REQUIRED_VALUE_ERROR` → "Please fill in this field.", any other `errorType` → "Please check this field."; never use Wix's `errorMessage`). Resolve the client id as `req.env?.WIX_CONTENT_CLIENT_ID ?? process.env.WIX_CONTENT_CLIENT_ID`.

**Step 4: run** the new file and `tests/worker.test.js` → pass.

**Step 5: commit** `test(428): RED — api/wix-contact handler contract`, then `feat(428): GREEN — api/wix-contact creates the Wix Forms submission`.

### Task 4: Route the endpoint in the Cloudflare Worker and add the env var

**Files:**

- Modify: `worker/index.js` (import the handler; `if (path === '/api/wix-contact') return { handler: wixContactHandler, extraQuery: {} }`)
- Modify: `wrangler.jsonc` (`vars.WIX_CONTENT_CLIENT_ID: "99689b25-…"`)
- Test: `tests/worker.test.js`

**Step 1: RED — add cases to `tests/worker.test.js`:** `POST /api/wix-contact` through `worker.fetch` reaches the handler (with `@wix/sdk` mocked and `fetch` stubbed → 200), `GET /api/wix-contact` → 405 (the handler's method check, not the Worker's 404), and the wrangler config test asserts `config.vars.WIX_CONTENT_CLIENT_ID === '99689b25-…'` while `WIX_CLIENT_ID` stays `undefined`.

**Step 2: run** `npx vitest run tests/worker.test.js` → fails (404 for the path; the var is missing).

**Step 3: GREEN — add the route and the var.**

**Step 4: run** the file → pass.

**Step 5: commit** `test(428): RED — worker routes /api/wix-contact`, then `feat(428): GREEN — route /api/wix-contact and add WIX_CONTENT_CLIENT_ID var`.

### Task 5: The service calls the handler

**Files:**

- Modify: `src/services/contactService.js` (`submitContactForm` only)
- Test: `src/services/contactService.test.js`

**Step 1: RED — cases (with `vi.stubGlobal('fetch', vi.fn())`):**

1. Valid payload → `fetch` called once with `/api/wix-contact`, `method: 'POST'`, `content-type: application/json`, and the six fields as JSON; response `{"ok":true,"submittedAt":"…"}` → resolves `{ ok: true, submittedAt: "…" }`.
2. Response `422 {"error":"Please check the highlighted fields.","fieldErrors":{"phone":"Please check this field."}}` → throws an Error whose message is the response `error`.
3. Response not JSON (a proxy error page) → throws "Unable to send your message right now. Please try again."
4. Invalid payload → rejects with `/invalid contact form/i` and makes no fetch call.

**Step 2: run** → fails (the stub returns ok without fetching).

**Step 3: GREEN — replace the body:**

```js
export async function submitContactForm (payload) {
  const errors = validateContactForm(payload)
  if (Object.keys(errors).length > 0) {
    throw new Error('Invalid contact form submission')
  }

  const response = await fetch('/api/wix-contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload)
  })
  const data = await response.json().catch(() => null)

  if (!response.ok) {
    throw new Error(data?.error || 'Unable to send your message right now. Please try again.')
  }

  return { ok: true, submittedAt: data?.submittedAt || new Date().toISOString() }
}
```

**Step 4: run** the file, then the full suite.

**Step 5: commit** `test(428): RED — submitContactForm posts to /api/wix-contact`, then `feat(428): GREEN — submitContactForm posts to the Wix contact handler`.

### Task 6: Update the Playwright e2e and never post from CI

**Files:**

- Modify: `e2e/footer-pages.spec.ts` (the contact test)

**Steps:**

1. Intercept the endpoint before navigating: `await page.route('**/api/wix-contact', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, submittedAt: '2026-12-28T12:00:00.000Z' }) }))`.
2. The empty submit asserts `#contact-first-name` is `aria-invalid="true"` (was `#contact-name`).
3. Fill `#contact-first-name` ("Jane"), `#contact-last-name` ("Doe"), `#contact-phone` ("+44 7700 900123"), `#contact-email`, `#contact-subject`, `#contact-message`; submit; expect the `role=status` text "Thank you, Jane".
4. In the route handler, capture the request's JSON body and assert all six keys are present (proves the page sends every field).
5. Run the spec: `npx playwright test e2e/footer-pages.spec.ts` against a local dev server (the spec must not hit the real Wix API).
6. Commit `test(428): e2e contact form stubs /api/wix-contact and fills six fields`.

### Task 7: Docs and configuration notes

**Files:**

- Modify: `WIX-API-INTEGRATION.md` — new "Contact form — `/api/wix-contact`" section: request and response, the `WIX_CONTENT_CLIENT_ID` env var, the form id and target map, the recipe to re-read the schema, and the note that the alert is the Wix Forms notification automation attached to the form
- Modify: `api/README.md` — add the endpoint and invariants (POST only, 400/422/500/502 shapes, no cookies or tokens needed)
- Modify: `README.md` Configuration block (`WIX_CONTENT_CLIENT_ID`), and `ARCHITECTURE.md` (list `/api/wix-contact` beside the other `/api/*` handlers)

Commit `docs(428): document the Wix contact form endpoint and env var`.

### Task 8: Gates and the live proof

1. `npm run lint` → 0 errors; `npm run typecheck` → 0 errors.
2. `npx vitest run` → all pass; `npx vitest run --coverage` → pass (CI runs it).
3. `npx playwright test e2e/footer-pages.spec.ts` with the local server → pass.
4. **Live proof (manual, owner-visible — the issue's real acceptance):** after deploy (the Cloudflare Worker build, since the Vercel team is paused), submit a test message on the live `/contact`. Then check:
   - the submission appears in the Wix dashboard → Forms → Submissions (form "Headless Form") with `PENDING` (or `CONFIRMED`) status and all six values;
   - the manager receives the alert email from the form's notification automation (`ab180f49-…`).
   If the email does not arrive, that is a Wix-side notification setting (owner action), not a code failure — record it on the issue.

## Files likely to change

| Path                                                                      | Change | Why                                                                             |
|---------------------------------------------------------------------------|--------|---------------------------------------------------------------------------------|
| `api/wix-contact.js`                                                      | Create | Handler: validate, visitor token, `POST form-submission-service/v4/submissions` |
| `tests/wixContact.test.js`                                                | Create | Handler contract tests                                                          |
| `worker/index.js`                                                         | Modify | Route `/api/wix-contact`                                                        |
| `tests/worker.test.js`                                                    | Modify | Route and wrangler var assertions                                               |
| `wrangler.jsonc`                                                          | Modify | `vars.WIX_CONTENT_CLIENT_ID`                                                    |
| `src/services/contactService.js`                                          | Modify | Six-field validation; `submitContactForm` posts to `/api/wix-contact`           |
| `src/services/contactService.test.js`                                     | Modify | Six-field validation and fetch tests                                            |
| `src/pages/ContactPage.jsx`                                               | Modify | Six inputs, focus order, confirmation                                           |
| `src/pages/ContactPage.test.jsx`                                          | Modify | Six-field rendering, validation and submit tests                                |
| `e2e/footer-pages.spec.ts`                                                | Modify | Intercept the endpoint; fill six fields                                         |
| `WIX-API-INTEGRATION.md`, `api/README.md`, `README.md`, `ARCHITECTURE.md` | Modify | Endpoint, env var, form and target recipe                                       |

## Validation

- Lint, typecheck, full Vitest run and coverage run (the same commands as `.github/workflows/ci.yml`).
- Playwright `e2e/footer-pages.spec.ts` with the endpoint intercepted.
- Live check after deploy: Wix Forms → Submissions shows the six-field submission as PENDING (or CONFIRMED), and the alert email arrives.
- Spam filter: Advanced + re-Captcha selected in Wix; a test submission passed the three checks (thank-you, submission in Wix, manager email).

## Risks, open questions, out of scope

- **Schema was resolved before code.** The first reads (11:42Z and 11:45Z) showed the pre-save four-field schema; after the owner saved the form at 11:56Z the six fields above are live. If a field is recreated in Wix its `target` changes — re-read before editing `WIX_CONTACT_FORM`.
- **Required flags** were read from the live schema: all six fields are required, so the website validation requires all six. If a field is made optional in Wix later, the client validation must be relaxed to match (the handler still enforces the schema through the 422 mapping).
- **Phone format** is Wix's `PHONE` format check; the website only requires a non-empty value and surfaces Wix's 422 under the Phone field. If the owner wants client-side phone validation, it is a small follow-up with the exact accepted format measured against the live endpoint.
- **Spam** is handled by the Wix form's Advanced + re-Captcha setting (owner-configured, 28 Dec); the end-to-end check passed (thank-you, submission stored, manager email). A public `/api/wix-contact` can still be scripted; a follow-up issue covers a honeypot and a rate limit if needed.
- **The alert** is a Wix setting, not code: the existing form carries an automation id; the live check confirms it emails the manager.
- **Deployment:** the site's API runs on the Cloudflare Worker (`worker/index.js`), so the new route must be in its table; the Vercel `/api/(.*)` rewrite covers the Vercel path if it is used again. The Vercel team is paused, so the live proof waits on the Cloudflare build.
- **Out of scope:** file uploads, CRM contact creation or dedupe beyond the form's own `contactMapping`, storing submissions in a CMS collection.
