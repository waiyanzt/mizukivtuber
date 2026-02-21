/**
 * Input Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles all user input: text textarea, send button, keyboard shortcuts,
 * and the voice button placeholder.
 *
 * Future: Replace voice button handler with Web Audio API / SpeechRecognition
 */

const Input = (() => {
  // ─── DOM References ──────────────────────────────────────────────────────────
  const getInput  = () => document.getElementById('message-input');
  const getBtnSend  = () => document.getElementById('btn-send');
  const getBtnVoice = () => document.getElementById('btn-voice');

  // ─── Send Handler ────────────────────────────────────────────────────────────

  function handleSend() {
    const input = getInput();
    if (!input) return;

    const text = input.value.trim();
    if (!text) return;

    input.value = '';
    UI.autoResizeTextarea();
    Chat.sendMessage(text);
  }

  // ─── Voice Handler ───────────────────────────────────────────────────────────

  function handleVoice() {
    // Future: implement Web Speech API or WebRTC voice input here
    // Example:
    // const recognition = new webkitSpeechRecognition();
    // recognition.onresult = (e) => {
    //   getInput().value = e.results[0][0].transcript;
    //   handleSend();
    // };
    // recognition.start();
    console.log('[Voice] Voice input not yet implemented — coming soon!');
  }

  // ─── Event Binding ───────────────────────────────────────────────────────────

  function init() {
    const input = getInput();
    const btnSend = getBtnSend();
    const btnVoice = getBtnVoice();

    if (btnSend) btnSend.addEventListener('click', handleSend);

    if (input) {
      // Send on Enter (Shift+Enter = new line)
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
          e.preventDefault();
          handleSend();
        }
      });

      // Auto-resize as user types
      input.addEventListener('input', () => UI.autoResizeTextarea());

      // Focus on load
      input.focus();
    }

    if (btnVoice) btnVoice.addEventListener('click', handleVoice);
  }

  // ─── Public API ──────────────────────────────────────────────────────────────
  return { init };
})();
