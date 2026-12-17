// Onglet Guide IA (Questions / Réponses + auto-mise à jour de knowledge_base)

import { getQuestionsHistory, saveQuestion, deleteQuestion, getKnowledgeBase, upsertKnowledge, getMapSnapshots } from '../db.js';
import { askGuide } from '../gemini.js';
import { simpleMarkdown, formatDate, escapeHtml, showToast } from '../utils.js';

export async function renderChat(container) {
  const [history, maps] = await Promise.all([getQuestionsHistory(), getMapSnapshots()]);
  const latestMap = maps[0] || null;

  container.innerHTML = `
    <div class="flex flex-col h-full max-w-4xl mx-auto gap-4 fade-in">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
        <form id="chat-form" class="flex flex-col gap-3">
          <textarea id="chat-input" rows="2"
            placeholder="Pose une question sur Trollheim Gnomes (ex: Où trouver du minerai rare ? Comment crafter la pioche renforcée ?)..."
            class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"></textarea>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <label class="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer">
              <input id="include-map-toggle" type="checkbox" ${latestMap ? 'checked' : 'disabled'}
                class="rounded border-slate-300 text-emerald-500 focus:ring-emerald-500">
              <span>${latestMap ? 'Inclure la dernière analyse de carte' : 'Aucune carte analysée'}</span>
            </label>
            <button id="chat-submit" type="submit"
              class="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition">
              <span>Envoyer à Gemini</span>
            </button>
          </div>
        </form>
      </div>

      <div id="chat-history" class="flex flex-col gap-3 pb-6">
        ${history.length === 0
          ? `<div class="text-center py-12 text-slate-500 dark:text-slate-400 text-sm">
               Aucune question enregistrée. Tes échanges alimenteront automatiquement ta base de connaissances locale.
             </div>`
          : history.map((item) => `
            <article class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-sm">
              <div class="flex items-start justify-between gap-3 mb-2">
                <p class="font-semibold text-slate-900 dark:text-slate-100 text-sm">${escapeHtml(item.question)}</p>
                <button data-del-q="${item.id}" title="Supprimer"
                  class="text-xs text-slate-400 hover:text-rose-500 shrink-0">✕</button>
              </div>
              <div class="md-content text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                ${simpleMarkdown(item.answer)}
              </div>
              <div class="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                <div class="flex flex-wrap gap-1.5">
                  ${(item.tags || []).map((t) => `<span class="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">#${escapeHtml(t)}</span>`).join('')}
                </div>
                <span>${formatDate(item.timestamp)}</span>
              </div>
            </article>
          `).join('')}
      </div>
    </div>
  `;

  container.querySelector('#chat-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const input = container.querySelector('#chat-input');
    const btn = container.querySelector('#chat-submit');
    const includeMap = container.querySelector('#include-map-toggle').checked;
    const question = input.value.trim();
    if (!question) return;

    btn.disabled = true;
    btn.innerHTML = '<span>Analyse en cours...</span>';

    try {
      const kb = await getKnowledgeBase();
      const result = await askGuide({
        question,
        knowledgeBase: kb,
        latestMap: includeMap ? latestMap : null
      });

      await saveQuestion(question, result.answer || 'Aucune réponse.', result.tags || []);

      const updates = result.knowledge_updates || [];
      for (const u of updates) {
        await upsertKnowledge(u);
      }

      if (updates.length > 0) {
        showToast(`${updates.length} fiche(s) ajoutée(s)/mise(s) à jour dans la base locale.`, 'success');
      }
      renderChat(container);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.innerHTML = '<span>Envoyer à Gemini</span>';
    }
  });

  container.querySelectorAll('[data-del-q]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteQuestion(Number(btn.dataset.delQ));
      renderChat(container);
    });
  });
}
