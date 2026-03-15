/**
 * Takodachi AI Companion — Server Entry Point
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

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✨ ${companion.name} is awake! Server running at http://localhost:${PORT}\n`);
});
