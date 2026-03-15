/**
 * Mizuki AI Companion — App Entry Point
 * ─────────────────────────────────────────────────────────────────────────────
 * Thin orchestrator that initializes all modules and wires up global events.
 *
 * Module load order (defined in index.html):
 *  ── AI Assistant ──────────────────────────────────────────────────────────
 *  1. js/ai/config.js     — CompanionConfig (character settings)
 *  2. js/ai/ui.js         — UI (DOM helpers)
 *  3. js/ai/chat.js       — Chat (API + history)
 *  4. js/ai/memory.js     — Memory (modal)
 *  5. js/ai/input.js      — Input (textarea, send, voice)
 *  ── Live2D ────────────────────────────────────────────────────────────────
 *  6. js/live2d/companion-live2d.js — CompanionLive2D (model rendering)
 *  ── Orchestrator ──────────────────────────────────────────────────────────
 *  7. app.js              — This file (init + global event wiring)
 */

// ─── Global Event Wiring ──────────────────────────────────────────────────────

// Memory modal buttons
document.getElementById('btn-memory')?.addEventListener('click', () => Memory.openModal());
document.getElementById('btn-close-modal')?.addEventListener('click', () => Memory.closeModal());
document.getElementById('btn-clear-memory')?.addEventListener('click', () => Memory.clearMemory());

// Close memory modal on overlay click
document.getElementById('memory-modal')?.addEventListener('click', (e) => {
  if (e.target === document.getElementById('memory-modal')) Memory.closeModal();
});

// Close memory modal on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const modal = document.getElementById('memory-modal');
    if (modal && modal.style.display !== 'none') Memory.closeModal();
  }
});

// ─── App Initialization ───────────────────────────────────────────────────────

window.addEventListener('load', async () => {
  // Initialize input handlers
  Input.init();

  // Set initial status
  UI.setStatus('Loading...');

  // Initialize Live2D model
  try {
    await CompanionLive2D.init();
    UI.setStatus('Online');
  } catch {
    UI.setStatus('Online');
  }
});
