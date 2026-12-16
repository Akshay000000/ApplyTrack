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
- **What I kept, changed or threw away**: see entry 3 (the fix).
- **Outcome**: Feature mostly in place, with 2 user-facing bugs that the "all tests pass" summary hid.

### 3.
