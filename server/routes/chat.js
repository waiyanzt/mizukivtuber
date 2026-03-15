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
const { sendChatMessage, streamChatMessage, extractMemoryFacts, parseEmotionTag } = require('../services/ai');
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
    const rawReply = await sendChatMessage(systemPrompt, messages);
    const { cleanReply, emotion } = parseEmotionTag(rawReply);

    // Extract memory facts in background (non-blocking)
    extractMemoryFacts(message, cleanReply, memory.facts).then(newFacts => {
      if (newFacts.length > 0) {
        appendFacts(newFacts);
        console.log(`[Memory] Added ${newFacts.length} new fact(s):`, newFacts);
      }
    });

    res.json({ reply: cleanReply, emotion, model: companion.chatModel });
  } catch (err) {
    console.error('[Chat] Error:', err.message);
    console.error('[Chat] Full error:', err);
    // Return the actual error message to help with debugging
    const errorMsg = err.message || `Failed to get response from ${companion.name}.`;
    res.status(500).json({ error: errorMsg });
  }
});

// ─── POST /chat/stream — Server-Sent Events streaming endpoint ───────────────
// The client reads this with fetch() + ReadableStream.
// Events emitted:
//   data: {"type":"chunk","text":"..."}   — clean text fragment
//   data: {"type":"emotion","tag":"joy"}  — emotion marker found
//   data: {"type":"done"}                 — stream complete
//   data: {"type":"error","message":"…"}  — fatal error

router.post('/stream', async (req, res) => {
  const { message, history = [] } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required.' });
  }

  // SSE headers
  res.setHeader('Content-Type',  'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection',    'keep-alive');
  res.flushHeaders();

  const send = (obj) => res.write(`data: ${JSON.stringify(obj)}\n\n`);

  const memory       = loadMemory();
  const systemPrompt = buildSystemPrompt(memory);
  const messages     = [
    ...history.map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: message },
  ];

  // ── Inline emotion marker buffer ─────────────────────────────────────────
  // [EMOTION:tag] markers may be split across chunks. We hold back the tail
  // of the buffer when it looks like it might be the start of a marker.
  const MARKER_RE  = /\[EMOTION:(\w+)\]/g;
  const MAX_MARKER = 18; // max length of "[EMOTION:xxxxxxxx]"
  let   buffer     = '';
  let   fullReply  = ''; // accumulates clean text for memory extraction

  function flushBuffer(isFinal) {
    let out       = '';
    let lastSafe  = 0;
    MARKER_RE.lastIndex = 0;

    let match;
    while ((match = MARKER_RE.exec(buffer)) !== null) {
      out      += buffer.slice(lastSafe, match.index);
      lastSafe  = match.index + match[0].length;
      send({ type: 'emotion', tag: match[1].toLowerCase() });
    }

    const tail = buffer.slice(lastSafe);

    if (isFinal) {
      out    += tail;
      buffer  = '';
    } else {
      // Keep the tail if it could be the start of a partial marker
      const bracketIdx = tail.lastIndexOf('[');
      if (bracketIdx >= 0 && bracketIdx >= tail.length - MAX_MARKER) {
        out    += tail.slice(0, bracketIdx);
        buffer  = tail.slice(bracketIdx);
      } else {
        out    += tail;
        buffer  = '';
      }
    }

    if (out) {
      fullReply += out;
      send({ type: 'chunk', text: out });
    }
  }

  try {
    await streamChatMessage(systemPrompt, messages, (chunk) => {
      buffer += chunk;
      flushBuffer(false);
    });

    flushBuffer(true); // flush anything held back
    send({ type: 'done' });
    res.end();

    // Memory extraction (non-blocking, fires after stream closes)
    extractMemoryFacts(message, fullReply, memory.facts).then(newFacts => {
      if (newFacts.length > 0) {
        appendFacts(newFacts);
        console.log(`[Memory] Added ${newFacts.length} new fact(s):`, newFacts);
      }
    });

  } catch (err) {
    console.error('[Chat/stream] Error:', err.message);
    send({ type: 'error', message: err.message });
    res.end();
  }
});

module.exports = router;
