/**
 * Companion — Frontend streaming interface
 * ─────────────────────────────────────────────────────────────────────────────
 * Calls POST /chat/stream, processes Server-Sent Events, fires emotion changes
 * on the EmotionRig in real-time, and emits clean text chunks to the UI.
 *
 * Usage:
 *   await streamResponse(userMessage, emotionRig, (text) => appendToChat(text));
 *
 * Depends on: nothing (uses native fetch + ReadableStream)
 */

// Conversation history maintained module-locally so callers don't need to
// track it. Clear with companion.clearHistory().
let _history = [];

/**
 * Stream a response from the companion.
 *
 * @param {string}         userMessage  - The user's message text
 * @param {EmotionRig}     emotionRig   - Live2D EmotionRig instance (may be null)
 * @param {function(string): void} onTextChunk - Called with each clean text fragment
 * @returns {Promise<string>} - Full clean response text once stream is done
 */
async function streamResponse(userMessage, emotionRig, onTextChunk) {
  const response = await fetch('/chat/stream', {
    method:  'POST',
    headers: { 'Content-Type': 'application/json' },
    body:    JSON.stringify({ message: userMessage, history: _history }),
  });

  if (!response.ok) {
    const err = await response.json().catch(() => ({ error: 'Stream request failed' }));
    throw new Error(err.error || `HTTP ${response.status}`);
  }

  const reader  = response.body.getReader();
  const decoder = new TextDecoder();
  let   sseBuffer = '';   // raw SSE bytes — may receive partial lines
  let   fullText  = '';   // accumulates the clean reply

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    sseBuffer += decoder.decode(value, { stream: true });

    // SSE events are separated by double newlines
    const events = sseBuffer.split('\n\n');
    // Keep the last (potentially incomplete) chunk in the buffer
    sseBuffer = events.pop();

    for (const raw of events) {
      // Each event is one or more "data: ..." lines
      for (const line of raw.split('\n')) {
        if (!line.startsWith('data: ')) continue;

        let payload;
        try {
          payload = JSON.parse(line.slice(6));
        } catch {
          continue;
        }

        switch (payload.type) {
          case 'chunk':
            fullText += payload.text;
            onTextChunk(payload.text);
            break;

          case 'emotion':
            if (emotionRig && payload.tag) {
              emotionRig.setEmotion(payload.tag);
            }
            break;

          case 'error':
            throw new Error(payload.message || 'Stream error');

          case 'done':
            // Stream complete — update history for next turn
            _history.push({ role: 'user',      content: userMessage });
            _history.push({ role: 'assistant', content: fullText    });
            // Cap history to last 20 exchanges to avoid runaway token growth
            if (_history.length > 40) {
              _history = _history.slice(_history.length - 40);
            }
            return fullText;
        }
      }
    }
  }

  return fullText;
}

/**
 * Clear the stored conversation history (e.g. on memory clear or new session).
 */
function clearHistory() {
  _history = [];
}

/**
 * Return a read-only snapshot of current history (for debugging).
 */
function getHistory() {
  return [..._history];
}
