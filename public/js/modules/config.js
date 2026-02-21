/**
 * Frontend Companion Config
 * ─────────────────────────────────────────────────────────────────────────────
 * Mirrors the server-side companion config for use in the browser.
 * Update this when changing characters — all frontend modules read from here.
 *
 * Note: Keep in sync with server/config/companion.js
 */

const CompanionConfig = {
  name: 'Takodachi',
  id: 'takodachi',
  avatar: '🐙',
  modelPath: '/models/Takodachi/takodachi.model3.json',

  // UI text
  ui: {
    title: 'Takodachi — AI Companion',
    displayName: 'TAKODACHI',
    subtitle: 'AI Companion',
    inputPlaceholder: 'Say something to Takodachi...',
    welcomeMessage: 'Takodachi is ready to chat~',
    welcomeSub: 'Say hello to begin your conversation!',
    memoryModalTitle: "🧠 Takodachi's Memory",
    memoryEmptyText: 'No memories yet~ Start chatting with Takodachi!',
    clearMemoryConfirm: "Clear all of Takodachi's memories? This cannot be undone.",
    clearMemorySuccess: 'Memory cleared! Takodachi has a fresh start~',
    memoryClearedMessage: 'Memory cleared~',
    memoryClearedSub: 'Takodachi is ready for a fresh start!',
    errorMessage: 'Gomen ne~ Something went wrong.',
  },

  // Live2D expression keyword mappings (must match server/config/companion.js)
  expressions: [
    {
      keywords: ['blush', 'love', 'cute', 'kawaii', 'sweet', 'thank', 'happy', 'glad', 'yay', '❤', '💕', '😊'],
      expression: 'Blush',
    },
    {
      keywords: ['plead', 'sorry', 'gomen', 'sad', 'miss', 'please', 'help', 'worried', '🥺', '😢', '😭'],
      expression: 'Plead',
    },
    {
      keywords: ['wow', 'amazing', 'surprise', 'really', 'whoa', 'oh!', 'wah', '😲', '👀', '✨'],
      expression: 'Eyes Open',
    },
    {
      keywords: ['cozy', 'relax', 'coffee', 'tea', 'drink', 'mug', 'warm', 'morning', '☕', '🍵'],
      expression: 'mug',
    },
    {
      keywords: ['sleep', 'tired', 'rest', 'blanket', 'comfy', 'snug', 'night', '😴', '🌙', '💤'],
      expression: 'blanket',
    },
    {
      keywords: ['strong', 'power', 'muscle', 'go', 'fight', 'you can', 'believe', 'cheer', '💪', '🔥'],
      expression: 'expression1',
    },
  ],
};

// Freeze to prevent accidental mutation
Object.freeze(CompanionConfig);
Object.freeze(CompanionConfig.ui);
