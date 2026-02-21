/**
 * Chat Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles sending messages to the backend and managing conversation history.
 * Coordinates with UI module for rendering and Live2D for reactions.
 */

const Chat = (() => {
  // ─── State ───────────────────────────────────────────────────────────────────
  const history = [];

  // ─── API Call ────────────────────────────────────────────────────────────────

  /**
   * Sends a message to POST /chat and returns the reply.
   * @param {string} message
   * @returns {Promise<string>} - Companion reply text
   */
  async function sendToAPI(message) {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        // Send history minus the last user message (server adds it)
        history: history.slice(0, -1),
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${response.status}`);
    }

    const data = await response.json();
    return data.reply;
  }

  // ─── Send Message ────────────────────────────────────────────────────────────

  /**
   * Processes a user message: renders it, calls API, renders reply.
   * Coordinates UI state and Live2D reactions.
   * @param {string} text - User's message text
   */
  async function sendMessage(text) {
    if (!text || !text.trim()) return;

    const cfg = CompanionConfig;

    // Render user message
    UI.appendMessage('user', text, cfg.avatar);

    // Add to history
    history.push({ role: 'user', content: text });

    // Update UI state
    UI.setInputDisabled(true);
    UI.showTyping();
    UI.setStatus('Thinking...');

    // Live2D: thinking animation
    if (window.CompanionLive2D) window.CompanionLive2D.startThinking();

    try {
      const reply = await sendToAPI(text);

      // Add reply to history
      history.push({ role: 'assistant', content: reply });

      UI.hideTyping();
      UI.appendMessage('companion', reply, cfg.avatar);
      UI.setStatus('Online');

      // Live2D: stop thinking, lip sync, react
      if (window.CompanionLive2D) {
        window.CompanionLive2D.stopThinking();
        window.CompanionLive2D.startLipSync();
        window.CompanionLive2D.reactToReply(reply);

        // Stop lip sync after estimated speaking time
        const wordCount = reply.split(/\s+/).length;
        const duration = Math.max(1500, wordCount * 100);
        setTimeout(() => window.CompanionLive2D.stopLipSync(), duration);
      }

    } catch (err) {
      UI.hideTyping();
      UI.appendMessage('companion', `${cfg.ui.errorMessage} (${err.message})`, cfg.avatar);
      UI.setStatus('Online');
      console.error('[Chat] Error:', err);

      if (window.CompanionLive2D) window.CompanionLive2D.stopThinking();
    } finally {
      UI.setInputDisabled(false);
      document.getElementById('message-input')?.focus();
    }
  }

  // ─── History Management ──────────────────────────────────────────────────────

  function clearHistory() {
    history.length = 0;
  }

  function getHistory() {
    return [...history];
  }

  // ─── Public API ──────────────────────────────────────────────────────────────
  return {
    sendMessage,
    clearHistory,
    getHistory,
  };
})();
