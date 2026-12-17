# Testing, bugs and limitations

## How the app is tested

| Level | Tool | Where | What it covers | Result |
| --- | --- | --- | --- | --- |
| API integration | Vitest + Supertest, real MongoDB 7 (separate `applytrack_test` DB) | `server/tests/applications.test.js` | Every endpoint: success paths, validation (400), malformed ids (400), missing records (404), duplicates (409), no-op status change (409), bad JSON (400), unknown route (404), pagination, search, sort, stats | 41 / 41 pass |
| UI unit | Vitest + Testing Library (jsdom) | `client/src/**/*.test.*` | Form validation rules, form shows server errors, edit form does not send `status`, error-detail mapping, status-note modal (note with spaces, Cancel restores status) | 12 / 12 pass |
| Browser smoke | Playwright driving Chrome | `e2e/smoke.mjs` | 14 steps: list, client validation, create, duplicate, status change Cancel, status change with note, history and note, edit, search, filter, dashboard, delete | 14 / 14 pass |
| CI | GitHub Actions + MongoDB service | `.github/workflows/ci.yml` | API tests, UI tests, production build on every push | |

The API tests check the database too, not only the response: e.g. after a failed create they assert the collection is still empty, and after a delete they assert `findById` returns `null`.

## Bugs found and fixed

| # | What happened | Cause | Fix | Guard |
| --- | --- | --- | --- | --- |
| 1 | The first API test run hung with no output. With a short timeout the MongoDB driver reported `Missing required sub-document 'driver' in the client metadata document`. The same connection worked in plain Node. | Jest runs tests inside a `vm` sandbox. The driver's handshake metadata did not survive it, so MongoDB rejected every connection and the driver kept retrying. | Switched the server tests from Jest to Vitest, which runs tests in normal Node processes. The client already used Vitest, so the repo now has one test runner. | Whole API suite runs against a real DB |
| 2 | `POST` with `"appliedOn": true` or `0` was accepted and saved as 1 Jan 1970. | `z.coerce.date()` passes any value to `new Date()`, and `new Date(true)` is a valid date. | Dates are now accepted only as ISO strings (`YYYY-MM-DD` or a full ISO timestamp); `""`/`null` clear the date. This also rejects impossible dates like `2026-02-30`. | 3 regression tests in the validation table |
| 3 | Changing status with a note wrote the document twice (save, then save again to add the note). If the second write failed, the note was lost. | The note was attached after the `pre('save')` hook had already added the history entry. | The controller puts the note in `doc.$locals`, which the hook reads, so it is one write. | Status-change test checks the note is in history |
| 4 | The smoke test's "create adds a row" step failed once although the row was created. | Test bug: it counted rows when the success toast appeared, before the list had re-fetched. | The step now waits for the new row to be visible. | |

| 5 | Code0-built status-note modal: spaces could not be typed in the note, and Cancel left the dropdown on the unsaved status. | `trimEnd()` on every keystroke; `statusValue` never reset on close. | Fixed with Code0 (see CODE0_LOG.md entries 2-3). | 3 tests in `ApplicationList.test.jsx`, 2 smoke steps |

## Manual API checks

Run with `curl` against the dev server:

| Request | Expected | Got |
| --- | --- | --- |
| `POST` with `"company": 123` | 400, field `company` | 400 |
| `POST` with a 200 KB body | 413 | 413 `request entity too large` |
| `PUT` an application to the same company + role as another | 409 | 409 |
| `GET /api/applications?q=.*` | 200 with 0 results (regex chars treated as text) | 200, 0 results |
| `GET /api/applications/abc` | 400 | 400 |

## Known limitations

- No authentication or per-user data.
- Overdue/upcoming follow-ups use the server's local "today".
- The status-note box is not cleared after Confirm, and a failed save leaves the dropdown on the unsaved status until the list reloads.
- Deletes are permanent.
- Search is an unindexed case-insensitive regex.
- The smoke test expects a freshly seeded database and is not part of CI.
