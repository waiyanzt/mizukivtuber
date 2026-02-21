/**
 * UI Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Stateless UI helper functions.
 * No direct API calls — pure DOM manipulation utilities.
 */

const UI = (() => {
  // ─── DOM References ─────────────────────────────────────────────────────────
  const elements = {
    chatMessages:    () => document.getElementById('chat-messages'),
    typingIndicator: () => document.getElementById('typing-indicator'),
    statusText:      () => document.getElementById('companion-status-text'),
    messageInput:    () => document.getElementById('message-input'),
    btnSend:         () => document.getElementById('btn-send'),
  };

  // ─── Helpers ─────────────────────────────────────────────────────────────────

  function getTimeString() {
    return new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  }

  function escapeHtml(text) {
    const div = document.createElement('div');
    div.appendChild(document.createTextNode(text));
    return div.innerHTML;
  }

  function scrollToBottom() {
    const el = elements.chatMessages();
    if (el) el.scrollTop = el.scrollHeight;
  }

  function removeWelcomeMessage() {
    const el = elements.chatMessages();
    if (!el) return;
    const welcome = el.querySelector('.welcome-message');
    if (welcome) welcome.remove();
  }

  // ─── Status ──────────────────────────────────────────────────────────────────

  function setStatus(text) {
    const el = elements.statusText();
    if (el) el.textContent = text;
  }

  // ─── Typing Indicator ────────────────────────────────────────────────────────

  function showTyping() {
    const el = elements.typingIndicator();
    if (el) el.style.display = 'flex';
    scrollToBottom();
  }

  function hideTyping() {
    const el = elements.typingIndicator();
    if (el) el.style.display = 'none';
  }

  // ─── Input State ─────────────────────────────────────────────────────────────

  function setInputDisabled(disabled) {
    const input = elements.messageInput();
    const btn = elements.btnSend();
    if (input) input.disabled = disabled;
    if (btn) {
      btn.disabled = disabled;
      btn.style.opacity = disabled ? '0.5' : '1';
      btn.style.cursor = disabled ? 'not-allowed' : 'pointer';
    }
  }

  function autoResizeTextarea() {
    const input = elements.messageInput();
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  }

  // ─── Message Rendering ───────────────────────────────────────────────────────

  /**
   * Appends a chat message bubble to the messages container.
   * @param {'user'|'companion'} sender
   * @param {string} text
   * @param {string} avatarEmoji - Companion avatar emoji
   */
  function appendMessage(sender, text, avatarEmoji = '🐙') {
    removeWelcomeMessage();

    const el = elements.chatMessages();
    if (!el) return;

    const row = document.createElement('div');
    row.className = `message-row ${sender === 'user' ? 'user' : 'companion-row'}`;

    const timeStr = getTimeString();

    if (sender === 'companion') {
      row.innerHTML = `
        <div class="chat-avatar-mini small">${escapeHtml(avatarEmoji)}</div>
        <div>
          <div class="message-bubble companion">${escapeHtml(text)}</div>
          <div class="message-time">${timeStr}</div>
        </div>
      `;
    } else {
      row.innerHTML = `
        <div>
          <div class="message-bubble user">${escapeHtml(text)}</div>
          <div class="message-time">${timeStr}</div>
        </div>
      `;
    }

    el.appendChild(row);
    scrollToBottom();
  }

  /**
   * Resets the chat area to the welcome state.
   * @param {string} message - Welcome message text
   * @param {string} sub - Welcome sub-text
   * @param {string} avatarEmoji - Companion avatar emoji
   */
  function showWelcomeState(message, sub, avatarEmoji = '🐙') {
    const el = elements.chatMessages();
    if (!el) return;
    el.innerHTML = `
      <div class="welcome-message">
        <div class="welcome-icon">${escapeHtml(avatarEmoji)}</div>
        <p>${escapeHtml(message)}</p>
        <p class="welcome-sub">${escapeHtml(sub)}</p>
      </div>
    `;
  }

  // ─── Public API ──────────────────────────────────────────────────────────────
  return {
    escapeHtml,
    scrollToBottom,
    setStatus,
    showTyping,
    hideTyping,
    setInputDisabled,
    autoResizeTextarea,
    appendMessage,
    showWelcomeState,
  };
})();
