const Application = require('../models/Application');
const ApiError = require('../utils/ApiError');

const ACTIVE = ['wishlist', 'applied', 'interview'];

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function findOr404(id) {
  const app = await Application.findById(id);
  if (!app) throw new ApiError(404, 'Application not found');
  return app;
}

// GET /api/applications
async function list(req, res) {
  const { q, status, sort, page, limit } = req.valid.query;
  const filter = {};
  if (status) filter.status = status;
  if (q) {
    // A case-insensitive substring match is friendlier than $text for short
    // inputs like "fri", which a text index would not match.
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ company: rx }, { role: rx }, { location: rx }];
  }

  const [items, total] = await Promise.all([
    Application.find(filter)
      .sort(sort)
      .collation({ locale: 'en', strength: 2 })
      .skip((page - 1) * limit)
      .limit(limit),
    Application.countDocuments(filter),
  ]);

  res.json({ items, page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) });
}

// GET /api/applications/:id
async function getOne(req, res) {
  res.json(await findOr404(req.params.id));
}

// POST /api/applications
async function create(req, res) {
  const app = await Application.create(req.valid.body);
  res.status(201).location(`/api/applications/${app.id}`).json(app);
}

// PUT /api/applications/:id  (partial update)
async function update(req, res) {
  const app = await findOr404(req.params.id);
  app.set(req.valid.body);
  // Re-check the date rule against the merged document, since the client
  // may send only one of the two dates.
  if (app.appliedOn && app.followUpOn && app.followUpOn < app.appliedOn) {
    throw new ApiError(400, 'Validation failed', [
      { field: 'followUpOn', message: 'Follow-up date must be on or after the applied date' },
    ]);
  }
  await app.save();
  res.json(app);
}

// PATCH /api/applications/:id/status
async function changeStatus(req, res) {
  const { status, note } = req.valid.body;
  const app = await findOr404(req.params.id);
  if (app.status === status) {
    throw new ApiError(409, `Application is already "${status}"`);
  }
  app.status = status;
  app.$locals.statusNote = note;
  await app.save(); // one write: status + history entry (with note)
  res.json(app);
}

// DELETE /api/applications/:id
async function remove(req, res) {
  const deleted = await Application.findByIdAndDelete(req.params.id);
  if (!deleted) throw new ApiError(404, 'Application not found');
  res.status(204).end();
}

// GET /api/applications/stats
async function stats(_req, res) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const in7Days = new Date(startOfToday);
  in7Days.setDate(in7Days.getDate() + 8); // end of the 7th day

  const [byStatusRaw, total, applied, reachedInterview, upcoming, overdue] = await Promise.all([
    Application.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Application.countDocuments(),
    Application.countDocuments({ appliedOn: { $ne: null } }),
    // Uses history, so an application rejected after an interview still counts.
    Application.countDocuments({ 'statusHistory.status': { $in: ['interview', 'offer'] } }),
    Application.find({ status: { $in: ACTIVE }, followUpOn: { $gte: startOfToday, $lt: in7Days } })
      .sort('followUpOn')
      .limit(10),
    Application.find({ status: { $in: ACTIVE }, followUpOn: { $lt: startOfToday } })
      .sort('followUpOn')
      .limit(10),
  ]);

  const byStatus = Object.fromEntries(Application.STATUSES.map((s) => [s, 0]));
  byStatusRaw.forEach((r) => { byStatus[r._id] = r.count; });

  res.json({
    total,
    byStatus,
    interviewRate: applied ? Math.round((reachedInterview / applied) * 100) : 0,
    upcomingFollowUps: upcoming,
    overdueFollowUps: overdue,
  });
}

module.exports = { list, getOne, create, update, changeStatus, remove, stats };
