# ApplyTrack

A small MERN app for keeping track of job and internship applications.

When I apply to many places at once, the details end up spread across email, job boards and a spreadsheet. I lose track of where I applied, what stage each one is at, and when I said I would follow up. ApplyTrack keeps all of that in one list, records every status change, and shows which follow-ups are due or overdue.

![Applications list](docs/screenshots/01-applications.png)

## Features

- **Add, edit and delete applications** with company, role, location, job link, applied date, follow-up date and notes.
- **Status pipeline**: Wishlist → Applied → Interview → Offer, or Rejected / Withdrawn. Status can be changed straight from the list.
- **Status history**: every change is saved with a timestamp (and an optional note through the API), shown on the detail view.
- **Search, filter, sort and pagination**: search company, role or location (partial, case-insensitive), filter by status, sort by date or company.
- **Dashboard**: counts per status, interview rate, overdue follow-ups and follow-ups due in the next 7 days.
- **Validation on both sides**: the form checks input as you submit; the API validates every request again and returns field-level errors that the form shows under each input.
- **Duplicate protection**: one entry per company + role (case-insensitive), enforced by a unique MongoDB index. A duplicate returns `409 Conflict`.

### Main workflows

1. Add an application → it appears in the list with status Wishlist (or the status chosen).
2. Move it through the pipeline from the status dropdown → history grows, and moving to Applied fills in the applied date if it was empty.
3. Open it to see details and history; edit notes or dates.
4. Check the Dashboard for overdue and upcoming follow-ups.
5. Delete it when it is no longer relevant (with a confirm prompt).

## Tech stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 8, plain CSS |
| Backend | Node.js 22, Express 5 |
| Database | MongoDB 7 with Mongoose 9 |
| Validation | Zod 4 (API), matching checks in the React form |
| Testing | Vitest + Supertest (API, against a real MongoDB), Vitest + Testing Library (UI), Playwright smoke test in Chrome |
| Tooling | Docker Compose for MongoDB, GitHub Actions CI, Code0 VS Code extension |

## Architecture

```
React (Vite, :5173)  --/api-->  Express (:5000)  -->  MongoDB (:27017)
  components/          (Vite dev proxy)   routes -> middleware -> controllers -> Mongoose model
```

```
applytrack/
├── server/
│   ├── src/
│   │   ├── app.js                  # builds the Express app (no listen, so tests can import it)
│   │   ├── server.js               # connects to MongoDB, starts listening, graceful shutdown
│   │   ├── seed.js                 # sample data
│   │   ├── config/                 # env vars, DB connect
│   │   ├── models/Application.js   # schema, unique index, status-history hook
│   │   ├── validators/             # Zod schemas for body and query
│   │   ├── middleware/             # validate, validateObjectId, 404 + error handler
│   │   ├── controllers/            # request handlers
│   │   ├── routes/                 # URL -> middleware -> controller
│   │   └── utils/ApiError.js       # error type with an HTTP status
│   └── tests/                      # API integration tests
├── client/
│   └── src/
│       ├── api/client.js           # fetch wrapper, turns errors into ApiError
│       ├── hooks/                  # useApi (fetch + abort), useDebounce
│       ├── components/             # list, form, detail, dashboard, modal...
│       └── utils/                  # validation, dates, constants (+ tests)
├── e2e/smoke.mjs                   # browser run of the main workflows
├── docs/                           # TESTING.md, CODE0_LOG.md, screenshots
└── docker-compose.yml              # local MongoDB
```

**How a request flows** (e.g. `PATCH /api/applications/:id/status`):
`routes` → `validateObjectId` (400 for a malformed id) → `validate(changeStatus)` (400 with field details) → controller loads the document (404 if missing), refuses a no-op change (409), sets the status → the model's `pre('save')` hook appends to `statusHistory` → JSON response. Any thrown error ends in `errorHandler`, which maps it to a status code and a consistent body:

```json
{ "error": { "message": "Validation failed", "details": [{ "field": "company", "message": "Company is required" }] } }
```

### API

| Method | Path | What it does | Success | Errors |
| --- | --- | --- | --- | --- |
| GET | `/api/health` | API and DB status | 200 | 503 if DB is down |
| GET | `/api/applications` | List. Query: `q`, `status`, `sort`, `page`, `limit` (max 100) | 200 | 400 |
| POST | `/api/applications` | Create | 201 + `Location` | 400, 409 |
| GET | `/api/applications/stats` | Dashboard numbers | 200 | |
| GET | `/api/applications/:id` | One application | 200 | 400, 404 |
| PUT | `/api/applications/:id` | Partial update | 200 | 400, 404, 409 |
| PATCH | `/api/applications/:id/status` | Change status, body `{ status, note? }` | 200 | 400, 404, 409 |
| DELETE | `/api/applications/:id` | Delete | 204 | 400, 404 |

## Setup

Requirements: Node.js 18+ (I used 22), npm, and MongoDB 7 (local install, Docker, or an Atlas connection string).

```bash
git clone <this repo>
cd applytrack
npm install            # root: installs concurrently
npm run install:all    # installs server and client dependencies

# MongoDB: either use Docker...
docker compose up -d
# ...or point MONGO_URI at your own instance.

cp server/.env.example server/.env   # edit MONGO_URI if needed
```

`server/.env` values:

| Variable | Default | Meaning |
| --- | --- | --- |
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/applytrack` | Database |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Allowed CORS origin |

## Running

```bash
npm run seed   # optional: loads 5 sample applications (clears the collection first)
npm run dev    # starts the API on :5000 and the React app on :5173
```

Open http://localhost:5173.

Tests:

```bash
npm test       # API tests (needs MongoDB running) + UI tests
# Browser smoke test (API + client running, freshly seeded DB):
cd e2e && npm install && CHROME_PATH="<path to chrome>" node smoke.mjs
```

Production build of the frontend: `npm run build` (output in `client/dist`).

## Screenshots

| | |
| --- | --- |
| ![Validation](docs/screenshots/02-validation.png) Form validation | ![Duplicate](docs/screenshots/03-duplicate-error.png) Server 409 shown in the form |
| ![Detail](docs/screenshots/04-detail-history.png) Detail with status history | ![Dashboard](docs/screenshots/06-dashboard.png) Dashboard |

## Testing

Short version: 41 API tests, 9 UI tests and a 12-step browser smoke test, all passing. Details, the bugs I found and fixed, and known limitations are in [docs/TESTING.md](docs/TESTING.md).

## AI development experience: Code0

<!-- TODO (Akshay): fill this in from docs/CODE0_LOG.md after the real Code0 sessions. Only describe what actually happened. -->

_To be completed: a short paragraph on how Code0 fitted into my workflow, what it was good at, and where I had to correct it._

_Other AI tools: to be completed (name any other assistant used and for what)._

### Tasks where I used Code0

| # | Task | What I asked Code0 | How it helped | What I verified myself | Outcome |
| --- | --- | --- | --- | --- | --- |
| 1 | | | | | |
| 2 | | | | | |
| 3 | | | | | |

The full log with screenshots is in [docs/CODE0_LOG.md](docs/CODE0_LOG.md).

## Known limitations

- No login: everyone who can reach the API sees the same data. Adding auth (JWT + a `userId` on each application) is the next step.
- "Today" for overdue/upcoming follow-ups is worked out in the server's time zone; dates themselves are stored as UTC midnight.
- The status note can be sent through the API but the UI does not have a field for it yet.
- Delete is permanent (no undo or soft delete).
- Search is a case-insensitive substring match, which does not use an index. Fine for one person's list, not for very large data sets.

## Author

Bhaskara Akshay Sriram
