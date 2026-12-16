const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const mongoose = require('mongoose');
const applicationRoutes = require('./routes/applicationRoutes');
const { notFound, errorHandler } = require('./middleware/errorHandler');
const { clientOrigin, nodeEnv } = require('./config/env');

// Built separately from server.js so tests can import the app without
// opening a port.
function createApp() {
  const app = express();
  app.use(cors({ origin: clientOrigin }));
  app.use(express.json({ limit: '100kb' }));
  if (nodeEnv !== 'test') app.use(morgan('dev'));

  app.get('/api/health', (_req, res) => {
    const dbUp = mongoose.connection.readyState === 1;
    res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', db: dbUp ? 'connected' : 'disconnected' });
  });

  app.use('/api/applications', applicationRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = createApp;
