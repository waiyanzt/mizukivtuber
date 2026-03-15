/**
 * Memory Module
 * ─────────────────────────────────────────────────────────────────────────────
 * Handles the memory modal UI: fetching, displaying, and clearing memory.
 */

const Memory = (() => {
  // ─── DOM References ──────────────────────────────────────────────────────────
  const getModal   = () => document.getElementById('memory-modal');
  const getContent = () => document.getElementById('memory-content');
  const getTitle   = () => document.getElementById('memory-modal-title');

  // ─── Open Modal ──────────────────────────────────────────────────────────────

  async function openModal() {
    const modal = getModal();
    const content = getContent();
    if (!modal || !content) return;

    modal.style.display = 'flex';
    content.innerHTML = '<p class="loading-text">Loading memory...</p>';

    try {
      const res = await fetch('/memory');
      const data = await res.json();

      if (!data.facts || data.facts.length === 0) {
        content.innerHTML = `<p class="memory-empty">${CompanionConfig.ui.memoryEmptyText}</p>`;
        return;
      }

      const lastUpdated = data.lastUpdated
        ? `<p style="font-size:0.65rem; color:rgba(168,85,247,0.35); margin-bottom:0.75rem;">Last updated: ${new Date(data.lastUpdated).toLocaleString()}</p>`
        : '';

      const factsHtml = data.facts
        .map(fact => `<div class="memory-fact">${UI.escapeHtml(fact)}</div>`)
        .join('');

      content.innerHTML = lastUpdated + factsHtml;
    } catch (err) {
      content.innerHTML = '<p class="memory-empty">Failed to load memory.</p>';
      console.error('[Memory] Fetch error:', err);
    }
  }

  // ─── Close Modal ─────────────────────────────────────────────────────────────

  function closeModal() {
    const modal = getModal();
    if (modal) modal.style.display = 'none';
  }

  // ─── Clear Memory ────────────────────────────────────────────────────────────

  async function clearMemory() {
    const cfg = CompanionConfig;
    if (!confirm(cfg.ui.clearMemoryConfirm)) return;

    try {
      const res = await fetch('/memory', { method: 'DELETE' });
      if (res.ok) {
        Chat.clearHistory();
        UI.showWelcomeState(
          cfg.ui.memoryClearedMessage,
          cfg.ui.memoryClearedSub,
          cfg.avatar
        );
        alert(cfg.ui.clearMemorySuccess);
      }
    } catch (err) {
      console.error('[Memory] Clear error:', err);
      alert('Failed to clear memory.');
    }
  }

  // ─── Public API ──────────────────────────────────────────────────────────────
  return {
    openModal,
    closeModal,
    clearMemory,
  };
})();
