/**
 * Mizuki AI Companion — Server Entry Point
 * ─────────────────────────────────────────────────────────────────────────────
 * Sets up Express app, middleware, static files, and routes.
 * All business logic lives in server/routes/, server/services/, etc.
 */

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const express = require('express');
const cors = require('cors');
const path = require('path');
const companion = require('./config/companion');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// ─── Routes ───────────────────────────────────────────────────────────────────
app.use('/chat', require('./routes/chat'));
app.use('/memory', require('./routes/memory'));

// ─── Live2D Debug Panel ───────────────────────────────────────────────────────
// Available at http://localhost:PORT/debug
// To rebuild the panel: cd live2d-debug-panel && npm run build
app.use('/debug', express.static(path.join(__dirname, '../live2d-debug-panel/dist')));
app.get('/debug/*', (_req, res) => {
  res.sendFile(path.join(__dirname, '../live2d-debug-panel/dist/index.html'));
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✨ ${companion.name} is awake! Server running at http://localhost:${PORT}\n`);
});
