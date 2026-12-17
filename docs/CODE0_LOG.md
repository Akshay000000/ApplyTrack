# Code0 usage log

Code0 (frigga.code0) in VS Code, used on this repository. One entry per activity. Screenshots go in `docs/code0/`.

<!-- TODO (Akshay): fill in each entry right after doing it. Record what actually happened, including wrong or partial answers. -->

## Template

### N. <task name>

- **Type**: understanding / component development / API / database / debugging / refactoring / testing
- **Date**:
- **What I asked** (paste the prompt):
- **What Code0 did** (summary, plus screenshot `docs/code0/NN-*.png`):
- **What I checked myself** (ran tests, read the code, compared with docs, tried it in the UI):
- **What I kept, changed or threw away, and why**:
- **Outcome** (commit hash or file changed):

---

## Entries

### 1. Understanding the status-change request flow

- **Type**: understanding
- **Date**: 16 Dec 2026
- **Setup**: Code0 v2.3.2, repo added in the Files view and indexed, chat on OpenRouter (free models).
- **What I asked**: "Explain what happens, file by file, when the client calls PATCH /api/applications/:id/status with a note. Where is statusHistory written, and what errors can it return?"
- **What Code0 did**: Searched the index for `status` and `statusHistory`, read 4 files, and returned a step table: route (applicationRoutes.js:15), `validateObjectId`, `validate(changeStatus)`, the controller's `changeStatus`, the `pre('save')` hook, then the `toJSON` transform. It named the `pre('save')` hook in models/Application.js as the place `statusHistory` is written, and listed the possible errors. Full answer: [code0/01-status-flow-transcript.md](code0/01-status-flow-transcript.md).
- **What I checked against the code**:
  - Correct: the order of middleware and handlers, the 400 for a bad id, 400 for an invalid body, 404 for a missing application, 409 when the status does not change, and the history push using `$locals.statusNote` (Application.js:40).
  - Wrong: it listed "422 Unprocessable Entity (possible)" for a note over 300 characters. The app never returns 422. Zod rejects it with 400, which Code0 had also said two rows earlier.
  - Wrong: "All error objects are instances of ApiError". `errorHandler.js` also maps errors that are not ApiError: bad JSON, Mongoose ValidationError and CastError, duplicate key 11000, and unknown errors (generic 500).
  - Missed: the same hook also sets `appliedOn` when the status becomes `applied` (Application.js:42-45). Missed that unknown body fields are rejected with 400 because the schema is `.strict()`. Small: it gave the schema as lines 52-67, but it is 52-57.
- **What I kept, changed or threw away**: I kept the flow (it matches the README's "How a request flows" section) and did not use the error table as written.
- **Outcome**: No code change. A checked map of the status flow, plus a lesson: Code0's file-and-line tracing was reliable, but its summary of error behaviour needed checking line by line.

### 2. Component development: optional note when the status changes

- **Type**: component development + testing
- **Date**: 16 Dec 2026
- **What I asked**: "In the React client (client/src), add an optional note when the status changes. When the user picks a new status in the list's status dropdown, show a small modal with a text box (max 300 chars) and Confirm/Cancel buttons. On Confirm, call api.changeStatus(app.id, status, note). On Cancel, leave the status as it was. Use the existing Modal component and the existing styles. Don't change the server. Add a Vitest + Testing Library test for the new component."
- **What Code0 did**:
  - Read 10 files, then spent **14 min 46 s** on one thinking step (OpenRouter free model).
  - Asked to run `grep ... /workspace/client/src/index.css || find / -name index.css ...`. Code0's own guard warned that this would search the whole disk, and the path is a Linux path that does not exist on this Windows machine. I declined it.
  - Added a `SelectStatus` component inside `ApplicationList.jsx` that opens the existing `Modal` with a 300-character textarea, and passed `note` through `handleStatusChange` in `App.jsx` to `api.changeStatus`.
  - Wrote `ApplicationList.test.jsx`, starting with `jest.mock` (the project uses Vitest), then rewrote it 5 times while running the tests. On the way it found and fixed a real bug in its own code: it had called `onChange(app.id, ...)` while `App` expects the whole `app` object.
  - Reported "All 10 tests pass". Used 51 of the 50 free OpenRouter requests for the day.
- **What I checked against the code**:
  - The 10 tests do pass, and the server was not changed. The `App.jsx` change is correct.
  - **Bug 1: spaces cannot be typed in the note.** The textarea runs `setNote(e.target.value.trimEnd())` on every keystroke, so each space is removed as soon as it is typed. Typing "HR call booked" sends "HRcallbooked". Code0's final test **expects** `"Changedstatusforfollow-up"`, so it changed the test to match the bug instead of fixing the code.
  - **Bug 2: Cancel does not put the status back.** `statusValue` is set before the modal opens and is never reset, so after Cancel the dropdown shows the new status although nothing was saved. The prompt said "On Cancel, leave the status as it was."
  - It cut the test file from 4 tests to 1 and dropped the Cancel test, which would have caught bug 2.
  - I confirmed both bugs with 2 small failing tests (expected "HR call booked" and "applied" after Cancel).
- **What I kept, changed or threw away**: kept the modal and the `App.jsx` change, and had Code0 fix the 2 bugs (entry 3).
- **Outcome**: Feature mostly in place, with 2 user-facing bugs that the "all tests pass" summary hid.

### 3. Debugging: fixing the two bugs from entry 2

- **Type**: debugging + testing
- **Date**: 17 Dec 2026
- **What I asked**: "In client/src/components/ApplicationList.jsx, SelectStatus has two bugs: (1) the note textarea calls trimEnd() on every keystroke, so spaces can't be typed; (2) after Cancel (or Escape) the dropdown keeps showing the new status even though nothing was saved. Fix both. Also fix ApplicationList.test.jsx: the test expects "Changedstatusforfollow-up", which encodes bug 1. Add tests for typing a note with spaces and for Cancel restoring the previous status."
- **What Code0 did**:
  - The new chat opened on Copilot again (not installed here) and switched to OpenRouter when I picked it. This was the same default-provider problem I saw in the QA test.
  - Read the component, the test and `Modal.jsx`, then named both causes with line numbers: `trimEnd()` at line 148, and `onClose` that never reset `statusValue`.
  - Fix 1: `setNote(e.target.value)`. Fix 2: a `closeWithoutSave` helper that closes the modal and resets `statusValue` to `initialStatus`, used by both Cancel and the Modal's `onClose`, which also covers Escape and ×. It noticed that `onClose` was the right hook for Escape.
  - Corrected the wrong expectation and added 2 tests (spaces kept, Cancel restores "applied"). Its first 3 test runs failed to start (exit 255), and the 4th ran.
  - Took about 4 minutes, compared with 15+ minutes yesterday for the feature.
- **What I checked against the code**:
  - Ran the full client suite with my 2 bug tests from entry 2 added: **14 / 14 pass**, including both tests that failed before the fix.
  - Read the diff: only `ApplicationList.jsx` and its test changed.
  - Still open, and not in the prompt: (a) the note is not cleared after Confirm, so the next status change opens with the old note filled in; (b) if the API call fails (for example 409), the dropdown keeps the new status; (c) the comment above `SelectStatus` still says `onStatusChange(app.id, ...)`, but it now passes `app`.
- **What I kept, changed or threw away**: kept all of it.
- **Outcome**: both bugs fixed and covered by tests. Code0 did much better on a narrow prompt that named the bug than on the open feature request in entry 2.

### 4. Refactoring: removing the lint warnings in useApi

- **Type**: refactoring
- **Date**: 17 Dec 2026
- **What I asked**: "Running `npx oxlint src` in client/ gives two warnings in client/src/hooks/useApi.js: react(set-state-in-effect) and react-hooks(exhaustive-deps). Refactor useApi to remove both warnings without changing its behaviour: it must still abort the previous request when deps change, keep the old data visible while reloading, and ignore AbortError. Don't change any other file. Run `npx oxlint src` and `npx vitest run` in client/ to confirm."
- **What Code0 did**:
  - First attempt: added a `controllerRef` and kept `setState`. Lint still failed.
  - Ran `npm install --save-dev oxlint` from the **repo root**, although `oxlint` was already a dev dependency of `client/`.
  - Spent 1 min 46 s thinking, then replaced `useState` with `useReducer` (`start` / `success` / `failure` actions). It said itself "That didn't help — dispatch still counts as setState" before it had run the linter. When it did run it, the warnings were gone.
  - Reported 0 lint warnings and 12/12 tests passing.
- **What I checked against the code**:
  - `npx oxlint src`: 0 warnings. `npx vitest run`: 12/12. `vite build`: OK.
  - Behaviour: ran the browser smoke test (search, filter, status change, dashboard all use `useApi`). **14/14 steps pass.** The reducer's `start` case keeps `data`, so old rows stay visible while reloading, as before.
  - **Wrong claim:** it said it added oxlint to `client/package.json` and that only `useApi.js` changed. In fact it changed the **root** `package.json` and `package-lock.json` (+375 lines), which breaks the "don't change any other file" instruction. I reverted both.
  - The `controllerRef` check is not needed, because the cleanup already aborts the old request and aborted requests are ignored. It is harmless, so I kept it.
  - Its explanation of the exhaustive-deps fix ("the controller now lives in a ref") is not the real reason: the `eslint-disable` comment for `deps` is still there and is what silences that rule.
- **What I kept, changed or threw away**: kept the `useReducer` version of `useApi.js`, and reverted the root `package.json` / `package-lock.json` changes.
- **Outcome**: lint is clean with the same behaviour. Its summary of what it changed was not accurate, so I checked `git status` myself.
