/**
 * Memory Service
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles reading, writing, and formatting persistent user memory.
 * Memory is stored as a flat array of fact strings in memory.json.
 */

const fs = require('fs');
const path = require('path');

const MEMORY_FILE = path.join(__dirname, '../../memory.json');

/**
 * Loads memory from disk.
 * @returns {{ facts: string[], lastUpdated: string|null }}
 */
function loadMemory() {
  try {
    const data = fs.readFileSync(MEMORY_FILE, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { facts: [], lastUpdated: null };
  }
}

/**
 * Saves memory to disk with a timestamp.
 * @param {{ facts: string[], lastUpdated: string|null }} memory
 */
function saveMemory(memory) {
  memory.lastUpdated = new Date().toISOString();
  fs.writeFileSync(MEMORY_FILE, JSON.stringify(memory, null, 2));
}

/**
 * Clears all memory facts.
 */
function clearMemory() {
  saveMemory({ facts: [], lastUpdated: null });
}

/**
 * Formats memory facts as a string to inject into the system prompt.
 * @param {{ facts: string[] }} memory
 * @returns {string}
 */
function formatMemoryForPrompt(memory) {
  if (!memory.facts || memory.facts.length === 0) return '';
  return `\n\nWhat you remember about the user:\n${memory.facts.map(f => `- ${f}`).join('\n')}`;
}

/**
 * Appends new facts to memory and saves.
 * @param {string[]} newFacts
 */
function appendFacts(newFacts) {
  if (!newFacts || newFacts.length === 0) return;
  const memory = loadMemory();
  memory.facts = [...memory.facts, ...newFacts];
  saveMemory(memory);
}

module.exports = {
  loadMemory,
  saveMemory,
  clearMemory,
  formatMemoryForPrompt,
  appendFacts,
};
