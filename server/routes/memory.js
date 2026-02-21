/**
 * Memory Routes — GET /memory, DELETE /memory
 * ─────────────────────────────────────────────────────────────────────────────
 * GET    /memory  — Returns current memory facts
 * DELETE /memory  — Clears all memory facts
 */

const express = require('express');
const router = express.Router();
const { loadMemory, clearMemory } = require('../services/memory');

// GET /memory — return current memory
router.get('/', (req, res) => {
  const memory = loadMemory();
  res.json(memory);
});

// DELETE /memory — clear all memory
router.delete('/', (req, res) => {
  clearMemory();
  res.json({ success: true, message: 'Memory cleared.' });
});

module.exports = router;
