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

module.exports = {
  sendChatMessage,
  extractMemoryFacts,
};
