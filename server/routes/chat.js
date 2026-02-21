/**
 * Chat Route — POST /chat
 * ─────────────────────────────────────────────────────────────────────────────
 * Accepts a user message + conversation history.
 * Returns the companion's reply.
 * Triggers memory extraction in the background (non-blocking).
 */

const express = require('express');
const router = express.Router();
const companion = require('../config/companion');
const { sendChatMessage, extractMemoryFacts } = require('../services/ai');
const { loadMemory, appendFacts } = require('../services/memory');
const { buildSystemPrompt } = require('../prompts/system');

router.post('/', async (req, res) => {
  const { message, history = [] } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const memory = loadMemory();
  const systemPrompt = buildSystemPrompt(memory);

  // Build messages array: history + new user message
  const messages = [
    ...history.map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: message },
  ];

  try {
    const reply = await sendChatMessage(systemPrompt, messages);

    // Extract memory facts in background (non-blocking)
    extractMemoryFacts(message, reply, memory.facts).then(newFacts => {
      if (newFacts.length > 0) {
        appendFacts(newFacts);
        console.log(`[Memory] Added ${newFacts.length} new fact(s):`, newFacts);
      }
    });

    res.json({ reply, model: companion.chatModel });
  } catch (err) {
    console.error('[Chat] Error:', err.message);
    res.status(500).json({ error: `Failed to get response from ${companion.name}.` });
  }
});

module.exports = router;
