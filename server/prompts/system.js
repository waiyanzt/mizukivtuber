/**
 * System Prompt Builder
 * ─────────────────────────────────────────────────────────────────────────────
 * Builds the full system prompt by combining the companion persona
 * with the current memory context.
 */

const companion = require('../config/companion');
const { formatMemoryForPrompt } = require('../services/memory');

/**
 * Builds the complete system prompt for a chat request.
 * @param {{ facts: string[] }} memory - Current memory object
 * @returns {string} - Full system prompt string
 */
function buildSystemPrompt(memory) {
  const memoryContext = formatMemoryForPrompt(memory);
  return companion.persona + memoryContext;
}

module.exports = { buildSystemPrompt };
