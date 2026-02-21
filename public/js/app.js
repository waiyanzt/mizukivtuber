/**
 * Hana AI Companion — Frontend Chat Logic
 * ─────────────────────────────────────────
 * Handles:
 *  - Sending messages to POST /chat
 *  - Rendering chat bubbles (user + Hana)
 *  - Maintaining conversation history
 *  - Typing indicator
 *  - Auto-resizing textarea
 *  - Memory modal (GET /memory, DELETE /memory)
 *  - Live2D integration via window.HanaLive2D
 *
 * Future extensibility:
 *  - Voice input: hook into btn-voice with Web Audio API / SpeechRecognition
 *  - Hologram display: Live2D model reacts to Hana's replies via HanaLive2D API
 */

// ─── State ────────────────────────────────────────────────────────────────────
const conversationHistory = [];

// ─── DOM References ───────────────────────────────────────────────────────────
const chatMessages    = document.getElementById('chat-messages');
const messageInput    = document.getElementById('message-input');
const btnSend         = document.getElementById('btn-send');
const btnVoice        = document.getElementById('btn-voice');
const typingIndicator = document.getElementById('typing-indicator');
const btnMemory       = document.getElementById('btn-memory');
const btnClearMemory  = document.getElementById('btn-clear-memory');
const memoryModal     = document.getElementById('memory-modal');
const memoryContent   = document.getElementById('memory-content');
const btnCloseModal   = document.getElementById('btn-close-modal');
const hanaStatusText  = document.getElementById('hana-status-text');

// ─── Helpers ──────────────────────────────────────────────────────────────────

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
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function removeWelcomeMessage() {
  const welcome = chatMessages.querySelector('.welcome-message');
  if (welcome) welcome.remove();
}

function setStatusText(text) {
  if (hanaStatusText) hanaStatusText.textContent = text;
}

// ─── Render Messages ──────────────────────────────────────────────────────────

/**
 * Appends a message bubble to the chat
 * @param {'user'|'hana'} sender
 * @param {string} text
 */
function appendMessage(sender, text) {
  removeWelcomeMessage();

  const row = document.createElement('div');
  row.className = `message-row ${sender === 'user' ? 'user' : 'hana-row'}`;

  const timeStr = getTimeString();

  if (sender === 'hana') {
    row.innerHTML = `
      <div class="chat-avatar-mini small">花</div>
      <div>
        <div class="message-bubble hana">${escapeHtml(text)}</div>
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

  chatMessages.appendChild(row);
  scrollToBottom();
}

// ─── Typing Indicator ─────────────────────────────────────────────────────────

function showTyping() {
  typingIndicator.style.display = 'flex';
  scrollToBottom();
}

function hideTyping() {
  typingIndicator.style.display = 'none';
}

// ─── Input State ──────────────────────────────────────────────────────────────

function setInputDisabled(disabled) {
  messageInput.disabled = disabled;
  btnSend.disabled = disabled;
  btnSend.style.opacity = disabled ? '0.5' : '1';
  btnSend.style.cursor = disabled ? 'not-allowed' : 'pointer';
}

// ─── Auto-resize Textarea ─────────────────────────────────────────────────────

function autoResizeTextarea() {
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
}

// ─── Send Message ─────────────────────────────────────────────────────────────

async function sendMessage() {
  const text = messageInput.value.trim();
  if (!text) return;

  // Clear input
  messageInput.value = '';
  autoResizeTextarea();

  // Render user message
  appendMessage('user', text);

  // Add to history
  conversationHistory.push({ role: 'user', content: text });

  // Disable input while waiting
  setInputDisabled(true);
  showTyping();
  setStatusText('Thinking...');

  // Live2D: start thinking animation
  if (window.HanaLive2D) {
    window.HanaLive2D.startThinking();
  }

  try {
    const response = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: text,
        // Send history minus the last user message (server adds it)
        history: conversationHistory.slice(0, -1),
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `Server error ${response.status}`);
    }

    const data = await response.json();
    const reply = data.reply;

    // Add Hana's reply to history
    conversationHistory.push({ role: 'assistant', content: reply });

    hideTyping();
    appendMessage('hana', reply);
    setStatusText('Online');

    // Live2D: stop thinking, start lip sync, react to reply
    if (window.HanaLive2D) {
      window.HanaLive2D.stopThinking();
      window.HanaLive2D.startLipSync();
      window.HanaLive2D.reactToReply(reply);

      // Stop lip sync after estimated reading time (100ms per word)
      const wordCount = reply.split(/\s+/).length;
      const lipSyncDuration = Math.max(1500, wordCount * 100);
      setTimeout(() => {
        window.HanaLive2D.stopLipSync();
      }, lipSyncDuration);
    }

  } catch (err) {
    hideTyping();
    appendMessage('hana', `Gomen ne~ Something went wrong. (${err.message})`);
    setStatusText('Online');
    console.error('Chat error:', err);

    // Live2D: stop thinking on error
    if (window.HanaLive2D) {
      window.HanaLive2D.stopThinking();
    }
  } finally {
    setInputDisabled(false);
    messageInput.focus();
  }
}

// ─── Memory Modal ─────────────────────────────────────────────────────────────

async function openMemoryModal() {
  memoryModal.style.display = 'flex';
  memoryContent.innerHTML = '<p class="loading-text">Loading memory...</p>';

  try {
    const res = await fetch('/memory');
    const data = await res.json();

    if (!data.facts || data.facts.length === 0) {
      memoryContent.innerHTML = '<p class="memory-empty">No memories yet~ Start chatting with Hana!</p>';
      return;
    }

    const lastUpdated = data.lastUpdated
      ? `<p style="font-size:0.65rem; color:rgba(168,85,247,0.35); margin-bottom:0.75rem;">Last updated: ${new Date(data.lastUpdated).toLocaleString()}</p>`
      : '';

    const factsHtml = data.facts
      .map(fact => `<div class="memory-fact">${escapeHtml(fact)}</div>`)
      .join('');

    memoryContent.innerHTML = lastUpdated + factsHtml;
  } catch (err) {
    memoryContent.innerHTML = '<p class="memory-empty">Failed to load memory.</p>';
    console.error('Memory fetch error:', err);
  }
}

function closeMemoryModal() {
  memoryModal.style.display = 'none';
}

async function clearMemory() {
  if (!confirm('Clear all of Hana\'s memories? This cannot be undone.')) return;

  try {
    const res = await fetch('/memory', { method: 'DELETE' });
    if (res.ok) {
      conversationHistory.length = 0;
      chatMessages.innerHTML = `
        <div class="welcome-message">
          <div class="welcome-icon">花</div>
          <p>Memory cleared~</p>
          <p class="welcome-sub">Hana is ready for a fresh start!</p>
        </div>
      `;
      alert('Memory cleared! Hana has a fresh start~');
    }
  } catch (err) {
    console.error('Clear memory error:', err);
    alert('Failed to clear memory.');
  }
}

// ─── Event Listeners ──────────────────────────────────────────────────────────

btnSend.addEventListener('click', sendMessage);

messageInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

messageInput.addEventListener('input', autoResizeTextarea);

btnMemory.addEventListener('click', openMemoryModal);
btnCloseModal.addEventListener('click', closeMemoryModal);
btnClearMemory.addEventListener('click', clearMemory);

memoryModal.addEventListener('click', (e) => {
  if (e.target === memoryModal) closeMemoryModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && memoryModal.style.display !== 'none') {
    closeMemoryModal();
  }
});

// Voice button — placeholder for future Web Audio API / SpeechRecognition
btnVoice.addEventListener('click', () => {
  // Future: implement Web Speech API or WebRTC voice input here
  // Example:
  // const recognition = new webkitSpeechRecognition();
  // recognition.onresult = (e) => { messageInput.value = e.results[0][0].transcript; sendMessage(); };
  // recognition.start();
  console.log('[Voice] Voice input not yet implemented — coming soon!');
});

// ─── Init ─────────────────────────────────────────────────────────────────────

window.addEventListener('load', () => {
  messageInput.focus();
  setStatusText('Loading...');

  // Initialize Live2D model
  if (window.HanaLive2D) {
    window.HanaLive2D.init().then(() => {
      if (window.HanaLive2D.isLoaded()) {
        setStatusText('Online');
      } else {
        setStatusText('Online');
      }
    }).catch(() => {
      setStatusText('Online');
    });
  } else {
    setStatusText('Online');
  }
});
