// Integration tests: real Express app + real MongoDB (a separate test DB).
// Start MongoDB first, e.g. `docker run -d -p 27017:27017 mongo:7`.
const request = require('supertest');
const mongoose = require('mongoose');
const createApp = require('../src/app');
const { connectDB, disconnectDB } = require('../src/config/db');
const Application = require('../src/models/Application');

const TEST_URI = process.env.MONGO_URI_TEST || 'mongodb://127.0.0.1:27017/applytrack_test';
const app = createApp();
const api = () => request(app);

const valid = { company: 'Frigga Cloud', role: 'Software Developer Intern', location: 'Remote' };
const iso = (daysFromNow) => {
  const d = new Date();
  d.setDate(d.getDate() + daysFromNow);
  return d.toISOString().slice(0, 10);
};

beforeAll(async () => { await connectDB(TEST_URI); });
afterEach(async () => { await Application.deleteMany({}); });
afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await disconnectDB();
});

describe('health', () => {
  it('reports the database as connected', async () => {
    const res = await api().get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'connected' });
  });
});

describe('POST /api/applications', () => {
  it('creates an application, stores it, and records the first status', async () => {
    const res = await api().post('/api/applications').send(valid);
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/api/applications/${res.body.id}`);
    expect(res.body).toMatchObject({ ...valid, status: 'wishlist', appliedOn: null });
    expect(res.body.statusHistory).toHaveLength(1);
    expect(res.body._id).toBeUndefined();

    const inDb = await Application.findById(res.body.id).lean();
    expect(inDb.company).toBe('Frigga Cloud');
  });

  it('trims input and sets appliedOn when created as "applied"', async () => {
    const res = await api().post('/api/applications').send({ company: '  Acme  ', role: ' Dev ', status: 'applied' });
    expect(res.status).toBe(201);
    expect(res.body.company).toBe('Acme');
    expect(res.body.role).toBe('Dev');
    expect(res.body.appliedOn).not.toBeNull();
  });

  it.each([
    [{ role: 'Dev' }, 'company'],
    [{ company: '   ', role: 'Dev' }, 'company'],
    [{ ...valid, status: 'ghosted' }, 'status'],
    [{ ...valid, jobUrl: 'not a url' }, 'jobUrl'],
    [{ ...valid, jobUrl: 'javascript:alert(1)' }, 'jobUrl'],
    [{ ...valid, appliedOn: iso(10) }, 'appliedOn'],
    [{ ...valid, appliedOn: 'yesterday' }, 'appliedOn'],
    // Regression: these used to be coerced to 1 Jan 1970 and saved.
    [{ ...valid, appliedOn: true }, 'appliedOn'],
    [{ ...valid, appliedOn: 0 }, 'appliedOn'],
    [{ ...valid, appliedOn: '2026-02-30' }, 'appliedOn'],
    [{ ...valid, appliedOn: iso(-1), followUpOn: iso(-5) }, 'followUpOn'],
    [{ ...valid, company: 'x'.repeat(101) }, 'company'],
  ])('rejects %j with a 400 on %s', async (body, field) => {
    const res = await api().post('/api/applications').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Validation failed');
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
    expect(await Application.countDocuments()).toBe(0);
  });

  it('rejects unknown fields instead of silently storing them', async () => {
    const res = await api().post('/api/applications').send({ ...valid, statusHistory: [] });
    expect(res.status).toBe(400);
  });

  it('returns 409 for a duplicate company + role, ignoring case', async () => {
    await api().post('/api/applications').send(valid).expect(201);
    const res = await api().post('/api/applications').send({ company: 'FRIGGA CLOUD', role: 'software developer intern' });
    expect(res.status).toBe(409);
    expect(await Application.countDocuments()).toBe(1);
  });

  it('returns 400 for a malformed JSON body', async () => {
    const res = await api().post('/api/applications').set('Content-Type', 'application/json').send('{"company":');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/not valid JSON/);
  });
});

describe('GET /api/applications', () => {
  beforeEach(async () => {
    for (const a of [
      { company: 'Acme', role: 'Backend Intern', status: 'applied' },
      { company: 'Globex', role: 'Frontend Intern', status: 'interview' },
      { company: 'Initech', role: 'QA Intern', status: 'rejected' },
      { company: 'acme', role: 'Data Intern', status: 'wishlist' },
    ]) await new Application(a).save();
  });

  it('lists with pagination metadata', async () => {
    const res = await api().get('/api/applications?limit=3&page=2');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 4, page: 2, limit: 3, pages: 2 });
    expect(res.body.items).toHaveLength(1);
  });

  it('filters by status', async () => {
    const res = await api().get('/api/applications?status=interview');
    expect(res.body.items.map((a) => a.company)).toEqual(['Globex']);
  });

  it('searches company/role case-insensitively, including partial words', async () => {
    const res = await api().get('/api/applications?q=ACM');
    expect(res.body.total).toBe(2);
    const byRole = await api().get('/api/applications?q=front');
    expect(byRole.body.items[0].company).toBe('Globex');
  });

  it('treats regex characters in the search as plain text', async () => {
    const res = await api().get('/api/applications?q=.*');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
  });

  it('sorts by company A-Z without case mattering', async () => {
    const res = await api().get('/api/applications?sort=company');
    expect(res.body.items.map((a) => a.company.toLowerCase())).toEqual(['acme', 'acme', 'globex', 'initech']);
  });

  it.each(['status=nope', 'limit=0', 'limit=500', 'page=-1', 'sort=password'])('rejects ?%s with 400', async (qs) => {
    const res = await api().get(`/api/applications?${qs}`);
    expect(res.status).toBe(400);
  });
});

describe('GET/PUT/DELETE /api/applications/:id', () => {
  let id;
  beforeEach(async () => {
    id = (await api().post('/api/applications').send(valid)).body.id;
  });

  it('gets one application', async () => {
    const res = await api().get(`/api/applications/${id}`);
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(id);
  });

  it('returns 400 for a malformed id and 404 for a missing one', async () => {
    expect((await api().get('/api/applications/abc')).status).toBe(400);
    const missing = new mongoose.Types.ObjectId().toString();
    expect((await api().get(`/api/applications/${missing}`)).status).toBe(404);
    expect((await api().put(`/api/applications/${missing}`).send({ notes: 'x' })).status).toBe(404);
    expect((await api().delete(`/api/applications/${missing}`)).status).toBe(404);
  });

  it('updates only the fields sent', async () => {
    const res = await api().put(`/api/applications/${id}`).send({ notes: 'Referred by a friend' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ...valid, notes: 'Referred by a friend' });
  });

  it('rejects an empty update', async () => {
    expect((await api().put(`/api/applications/${id}`).send({})).status).toBe(400);
  });

  it('checks the follow-up rule against the stored applied date', async () => {
    await api().put(`/api/applications/${id}`).send({ appliedOn: iso(-2) }).expect(200);
    const res = await api().put(`/api/applications/${id}`).send({ followUpOn: iso(-5) });
    expect(res.status).toBe(400);
    expect(res.body.error.details[0].field).toBe('followUpOn');
  });

  it('clears a date when sent an empty string', async () => {
    await api().put(`/api/applications/${id}`).send({ followUpOn: iso(3) }).expect(200);
    const res = await api().put(`/api/applications/${id}`).send({ followUpOn: '' });
    expect(res.body.followUpOn).toBeNull();
  });

  it('deletes and then 404s', async () => {
    expect((await api().delete(`/api/applications/${id}`)).status).toBe(204);
    expect(await Application.findById(id)).toBeNull();
    expect((await api().get(`/api/applications/${id}`)).status).toBe(404);
  });
});

describe('PATCH /api/applications/:id/status', () => {
  let id;
  beforeEach(async () => {
    id = (await api().post('/api/applications').send(valid)).body.id;
  });

  it('changes status, appends history with a note, and sets appliedOn', async () => {
    const res = await api().patch(`/api/applications/${id}/status`).send({ status: 'applied', note: 'Sent via careers page' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('applied');
    expect(res.body.appliedOn).not.toBeNull();
    expect(res.body.statusHistory.map((h) => h.status)).toEqual(['wishlist', 'applied']);
    expect(res.body.statusHistory[1].note).toBe('Sent via careers page');
  });

  it('returns 409 when the status does not change', async () => {
    const res = await api().patch(`/api/applications/${id}/status`).send({ status: 'wishlist' });
    expect(res.status).toBe(409);
  });

  it('rejects an invalid status', async () => {
    expect((await api().patch(`/api/applications/${id}/status`).send({ status: 'hired' })).status).toBe(400);
  });
});

describe('GET /api/applications/stats', () => {
  it('counts by status, works out the interview rate from history, and lists follow-ups', async () => {
    const a = await new Application({ company: 'A', role: 'r', status: 'applied', followUpOn: new Date(Date.now() + 2 * 864e5) }).save();
    await new Application({ company: 'B', role: 'r', status: 'applied', followUpOn: new Date(Date.now() - 3 * 864e5) }).save();
    await new Application({ company: 'C', role: 'r', status: 'wishlist' }).save();
    // A goes to interview then gets rejected: still counts toward the rate.
    await api().patch(`/api/applications/${a.id}/status`).send({ status: 'interview' });
    await api().patch(`/api/applications/${a.id}/status`).send({ status: 'rejected' });

    const res = await api().get('/api/applications/stats');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(3);
    expect(res.body.byStatus).toMatchObject({ applied: 1, rejected: 1, wishlist: 1, offer: 0 });
    expect(res.body.interviewRate).toBe(50); // 1 of 2 applied reached interview
    // A is rejected now, so its follow-up no longer shows as upcoming.
    expect(res.body.upcomingFollowUps).toHaveLength(0);
    expect(res.body.overdueFollowUps.map((x) => x.company)).toEqual(['B']);
  });

  it('returns zeros on an empty database', async () => {
    const res = await api().get('/api/applications/stats');
    expect(res.body).toMatchObject({ total: 0, interviewRate: 0, upcomingFollowUps: [], overdueFollowUps: [] });
  });
});

describe('unknown routes', () => {
  it('returns a JSON 404', async () => {
    const res = await api().get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.message).toMatch(/Route not found/);
  });
});
