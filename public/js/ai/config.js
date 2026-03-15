/**
 * Frontend Companion Config
 * ─────────────────────────────────────────────────────────────────────────────
 * Mirrors the server-side companion config for use in the browser.
 * Update this when changing characters — all frontend modules read from here.
 *
 * Note: Keep in sync with server/config/companion.js
 */

const CompanionConfig = {
  name: 'Mizuki',
  id: 'mizuki',
  avatar: '🐰',
  modelPath: '/models/Mizuki/mizuki.model3.json',

  // UI text
  ui: {
    title: 'Mizuki — AI Companion',
    displayName: 'MIZUKI',
    subtitle: 'AI Companion',
    inputPlaceholder: 'Say something to Mizuki...',
    welcomeMessage: 'Mizuki is ready to chat~',
    welcomeSub: 'Say hello to begin your conversation!',
    memoryModalTitle: "🧠 Mizuki's Memory",
    memoryEmptyText: 'No memories yet~ Start chatting with Mizuki!',
    clearMemoryConfirm: "Clear all of Mizuki's memories? This cannot be undone.",
    clearMemorySuccess: 'Memory cleared! Mizuki has a fresh start~',
    memoryClearedMessage: 'Memory cleared~',
    memoryClearedSub: 'Mizuki is ready for a fresh start!',
    errorMessage: 'Gomen ne~ Something went wrong.',
  },

  // Live2D expression keyword mappings — legacy fallback only
  // Primary emotion control is now handled by server-sent emotion data via RigController
  expressions: [],
};

// Freeze to prevent accidental mutation
Object.freeze(CompanionConfig);
Object.freeze(CompanionConfig.ui);
