# Code0 transcript: task 1 (16 Dec 2026)

Prompt:

> Explain what happens, file by file, when the client calls PATCH /api/applications/:id/status with a note. Where is statusHistory written, and what errors can it return?

Tool steps shown by Code0: Searched CodeZero for `status`. Searched for `statusHistory`. Searched for `PATCH|applications/:id/status|/api/applications`. Found files matching `**/*status*`. Listed files in `.`. Read 3 files. Searched for `changeStatus|ApiError`. Read `validateObjectId.js`. (Thinking time shown: 4s, 2s, 1s, 11s, 23s.)

Answer (copied from the chat panel; table cells were tab-separated):

```
File‑by‑file flow for a PATCH /api/applications/:id/status request that includes a note

Step	File (line)	What happens
1️⃣	server/src/routes/applicationRoutes.js (15)	The Express router registers router.patch('/:id/status', …). The request URL :id/status matches this route.
2️⃣	server/src/middleware/validateObjectId.js (6‑9)	validateObjectId checks that :id is a valid MongoDB ObjectId. If not, it calls next(new ApiError(400, "… is not a valid id")) → 400 Bad Request.
3️⃣	server/src/validators/applicationSchemas.js (52‑67) – changeStatus schema	The request body is validated. Required fields: status (must be one of the enum values). Optional note must be a string ≤ 300 chars. Validation failures cause 400 Bad Request with field‑level error details.
4️⃣	server/src/controllers/applicationController.js (66‑77) – changeStatus function	Extracts status and note from req.valid.body. <br> Loads the application with findOr404 (calls Application.findById). If the document is missing, 404 Not Found (ApiError(404, "Application not found")). <br> Checks if (app.status === status) → 409 Conflict (ApiError(409, "Application is already \"X\"")). <br> Assigns app.status = status and stores the note in per‑document scratch space: app.$locals.statusNote = note. <br> Calls await app.save() – this triggers Mongoose's document‑level hooks.
5️⃣	server/src/models/Application.js (36‑41) – pre('save') hook	The hook runs because status changed (or the document is new). It executes: <br> this.statusHistory.push({ status: this.status, changedAt: new Date(), note: this.$locals.statusNote });. <br> Thus statusHistory is written here – it is a sub‑document array defined in the schema (line 24).
6️⃣	server/src/models/Application.js (48‑55) – toJSON transform	After the save, the document is serialized for the response. The statusHistory array (now containing the new entry) is included in the JSON payload returned to the client.
---

Where statusHistory is written
File: server/src/models/Application.js
Location: the pre('save') middleware function (lines 36‑41).
Mechanism: Mongoose automatically invokes this hook before the document is persisted. It reads this.$locals.statusNote (the note supplied by the controller) and appends a new object {status, changedAt, note} to the statusHistory array.
---

Errors that can be returned
Error	Source	HTTP status	When it occurs
400 Bad Request	validateObjectId middleware	400	:id is not a valid ObjectId.
400 Bad Request	validate(changeStatus) schema	400	status missing, status not in enum, or note longer than 300 chars.
404 Not Found	findOr404 in controller	404	No application exists with the given :id.
409 Conflict	changeStatus controller (line 71)	409	The supplied status is already the current value (app.status === status).
500 Internal Server Error	errorHandler middleware (catch‑all)	500	Unexpected exception during app.save() (e.g., DB write failure) or any uncaught error.
422 Unprocessable Entity (possible)	Schema validator for note length	422	If the 300‑character limit were exceeded (the schema would reject it before reaching the controller).
All error objects are instances of the project's ApiError class, which the global errorHandler middleware converts into a consistent JSON response ({ error: { message, details? } }).

---

Summary

When the client PATCHs /api/applications/:id/status with a note, the request passes through route registration → Object‑ID validation → body schema validation → the changeStatus controller. The controller updates the application, stores the note in app.$locals, and triggers the model's pre('save') hook, which appends a new entry to statusHistory. Errors range from 400 (validation/invalid ID) through 404, 409, and possible 500, depending on the failure point.
```
