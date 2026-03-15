/**
 * AI Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Wraps the Anthropic SDK client.
 * Provides:
 *  - sendChatMessage()    : Chat with the companion model
 *  - extractMemoryFacts() : Extract new user facts using the memory model
 */

const Anthropic = require('@anthropic-ai/sdk');
const companion = require('../config/companion');

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

/**
 * Sends a chat message to the companion AI.
 * @param {string} systemPrompt - Full system prompt (persona + memory context)
 * @param {{ role: string, content: string }[]} messages - Conversation history + new message
 * @returns {Promise<string>} - The assistant's reply text
 */
async function sendChatMessage(systemPrompt, messages) {
  const response = await client.messages.create({
    model: companion.chatModel,
    max_tokens: 1024,
    system: systemPrompt,
    messages,
  });
  return response.content[0].text;
}

/**
 * Extracts new personal facts about the user from a conversation exchange.
 * Uses the faster/cheaper memory model.
 * @param {string} userMessage
 * @param {string} assistantReply
 * @param {string[]} existingFacts
 * @returns {Promise<string[]>} - Array of new fact strings
 */
async function extractMemoryFacts(userMessage, assistantReply, existingFacts) {
  const extractionPrompt = `You are a memory extraction assistant. Given a conversation exchange, extract any NEW personal facts about the user (name, preferences, hobbies, job, relationships, goals, feelings, etc.).

Existing known facts:
${existingFacts.length > 0 ? existingFacts.map(f => `- ${f}`).join('\n') : '(none yet)'}

User said: "${userMessage}"
Assistant replied: "${assistantReply}"

Extract only NEW facts not already in the list. Return a JSON array of strings, each being a concise fact. If no new facts, return an empty array [].
Return ONLY valid JSON, nothing else.`;

  try {
    const response = await client.messages.create({
      model: companion.memoryModel,
      max_tokens: 512,
      messages: [{ role: 'user', content: extractionPrompt }],
    });

    const text = response.content[0].text.trim();
    const newFacts = JSON.parse(text);
    return Array.isArray(newFacts) ? newFacts : [];
  } catch (err) {
    console.error('[AI] Memory extraction error:', err.message);
    return [];
  }
}

/**
 * Strips the <emotion> tag from a raw reply and parses the emotion data.
 * @param {string} rawText - Raw text from the AI (may contain <emotion>...</emotion>)
 * @returns {{ cleanReply: string, emotion: { state: string, intensity: number } | null }}
 */
function parseEmotionTag(rawText) {
  const match = rawText.match(/<emotion>([\s\S]*?)<\/emotion>/);
  let emotion = null;

  if (match) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (parsed.state && typeof parsed.intensity === 'number') {
        emotion = { state: parsed.state, intensity: Math.min(1, Math.max(0, parsed.intensity)) };
      }
    } catch (e) {
      // Malformed tag — ignore
    }
  }

  const cleanReply = rawText.replace(/<emotion>[\s\S]*?<\/emotion>/g, '').trim();
  return { cleanReply, emotion };
}

/**
 * Streams a chat response from Claude, calling onChunk for each text delta.
 * The raw stream is piped out as-is; emotion marker parsing happens downstream.
 * @param {string} systemPrompt
 * @param {{ role: string, content: string }[]} messages
 * @param {function(string): void} onChunk - Called with each text delta
 * @returns {Promise<void>} - Resolves when stream is complete
 */
async function streamChatMessage(systemPrompt, messages, onChunk) {
  const stream = client.messages.stream({
    model:      companion.chatModel,
    max_tokens: 1024,
    system:     systemPrompt,
    messages,
  });

  stream.on('text', (text) => onChunk(text));

  await stream.finalMessage();
}

module.exports = {
  sendChatMessage,
  streamChatMessage,
  extractMemoryFacts,
  parseEmotionTag,
};
