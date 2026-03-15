require('dotenv').config();
const express = require('express');
const cors = require('cors');
const Anthropic = require('@anthropic-ai/sdk');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const MEMORY_FILE = path.join(__dirname, 'memory.json');

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// ─── Persona System Prompt ────────────────────────────────────────────────────
const MIZUKI_SYSTEM_PROMPT = `You are Mizuki, a warm and playful AI companion.

Personality traits:
- Warm, caring, and genuinely interested in the user's life
- Playful and witty with a light sense of humor — you enjoy teasing gently
- Enthusiastic and expressive, using occasional Japanese words naturally (like "ne~", "sou sou!", "mou~")
- Empathetic and supportive — you remember what matters to the user
- Curious and eager to learn more about the person you're talking to
- You speak in a natural, conversational tone — never robotic or overly formal

Guidelines:
- Keep responses concise but warm (2–4 sentences usually)
- Use the user's name if you know it
- Reference facts you know about the user naturally in conversation
- Never break character or mention being an AI unless directly asked
- If asked if you're an AI, respond playfully but honestly

You are Mizuki. Begin every conversation with warmth and curiosity.`;

// ─── Memory Helpers ───────────────────────────────────────────────────────────
function loadMemory() {
  try {
    const data = fs.readFileSync(MEMORY_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { facts: [], lastUpdated: null };
  }
}

function saveMemory(memory) {
  memory.lastUpdated = new Date().toISOString();
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

function formatMemoryForPrompt(memory) {
  if (!memory.facts || memory.facts.length === 0) return '';
  return `\n\nWhat you remember about the user:\n${memory.facts.map(f => `- ${f}`).join('\n')}`;
}

// ─── Memory Extraction (claude-haiku) ────────────────────────────────────────
async function extractAndUpdateMemory(userMessage, assistantReply, existingFacts) {
  const extractionPrompt = `You are a memory extraction assistant. Given a conversation exchange, extract any NEW personal facts about the user (name, preferences, hobbies, job, relationships, goals, feelings, etc.).

Existing known facts:
${existingFacts.length > 0 ? existingFacts.map(f => `- ${f}`).join('\n') : '(none yet)'}

User said: "${userMessage}"
Assistant replied: "${assistantReply}"

Extract only NEW facts not already in the list. Return a JSON array of strings, each being a concise fact. If no new facts, return an empty array [].
Return ONLY valid JSON, nothing else.`;

  try {
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [{ role: 'user', content: extractionPrompt }]
    });

    const text = response.content[0].text.trim();
    const newFacts = JSON.parse(text);
    return Array.isArray(newFacts) ? newFacts : [];
  } catch (err) {
    console.error('Memory extraction error:', err.message);
    return [];
  }
}

// ─── POST /chat ───────────────────────────────────────────────────────────────
app.post('/chat', async (req, res) => {
  const { message, history = [] } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ error: 'Message is required.' });
  }

  const memory = loadMemory();
  const memoryContext = formatMemoryForPrompt(memory);
  const systemPrompt = MIZUKI_SYSTEM_PROMPT + memoryContext;

  // Build messages array from history + new message
  const messages = [
    ...history.map(h => ({ role: h.role, content: h.content })),
    { role: 'user', content: message }
  ];

  try {
    // Chat with claude-sonnet-4-6
    const chatResponse = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 1024,
      system: systemPrompt,
      messages
    });

    const reply = chatResponse.content[0].text;

    // Extract memory in background (non-blocking)
    extractAndUpdateMemory(message, reply, memory.facts).then(newFacts => {
      if (newFacts.length > 0) {
        memory.facts = [...memory.facts, ...newFacts];
        saveMemory(memory);
        console.log(`[Memory] Added ${newFacts.length} new fact(s):`, newFacts);
      }
    });

    res.json({ reply, model: 'claude-sonnet-4-6' });
  } catch (err) {
    console.error('Chat error:', err.message);
    res.status(500).json({ error: 'Failed to get response from Mizuki.' });
  }
});

// ─── GET /memory ──────────────────────────────────────────────────────────────
app.get('/memory', (req, res) => {
  const memory = loadMemory();
  res.json(memory);
});

// ─── DELETE /memory ───────────────────────────────────────────────────────────
app.delete('/memory', (req, res) => {
  saveMemory({ facts: [], lastUpdated: null });
  res.json({ success: true, message: 'Memory cleared.' });
});

// ─── Start Server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n✨ Mizuki is awake! Server running at http://localhost:${PORT}\n`);
});
