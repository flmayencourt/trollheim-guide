// Onglet Mises à jour (Patch Watch ciblé Recettes / Ressources / Monde)

import { getPatchNotes, savePatchNote, getQuestionsHistory, getKnowledgeBase, upsertKnowledge } from '../db.js';
import { checkForUpdates } from '../gemini.js';
import { formatDate, escapeHtml, simpleMarkdown, showToast } from '../utils.js';

export async function runUpdateCheck(onDone) {
  try {
    const [patches, history, kb] = await Promise.all([
      getPatchNotes(),
      getQuestionsHistory(),
      getKnowledgeBase()
    ]);
    const lastKnownVersion = patches[0]?.version || '';

    const result = await checkForUpdates({
      lastKnownVersion,
      questionsHistory: history,
      knowledgeBase: kb
    });

    localStorage.setItem('tg_last_update_check', new Date().toISOString());

    if (!result.has_update && patches.length > 0 && result.version === lastKnownVersion) {
      showToast('Déjà à jour (aucune nouvelle version détectée).', 'info');
      if (onDone) onDone();
      return;
    }

    await savePatchNote({
      version: result.version || 'Test',
      summary_recipes: result.summary_recipes || 'Rien de notable',
      summary_resources: result.summary_resources || 'Rien de notable',
      summary_world: result.summary_world || 'Rien de notable',
      raw_notes: result.raw_notes || ''
    });

    const updates = result.knowledge_updates || [];
    for (const u of updates) {
      await upsertKnowledge({ ...u, version_tag: result.version || 'Test' });
    }

    showToast(`Mise à jour analysée (${result.version || 'récente'}). ${updates.length} fiche(s) actualisée(s).`, 'success');
    if (onDone) onDone();
  } catch (err) {
    showToast(err.message, 'error');
    if (onDone) onDone();
  }
}

export async function renderPatches(container) {
  const patches = await getPatchNotes();
  const lastCheck = localStorage.getItem('tg_last_update_check');

  container.innerHTML = `
    <div class="max-w-4xl mx-auto flex flex-col gap-5 fade-in pb-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold">Suivi des mises à jour (Patch Watch)</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">
            Dernière vérification : <span class="font-medium">${formatDate(lastCheck)}</span>
          </p>
        </div>
        <button id="patches-check-btn"
          class="bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition">
          Vérifier les MAJ
        </button>
      </div>

      <div class="flex flex-col gap-4">
        ${patches.length === 0
          ? `<div class="text-center py-10 text-slate-500 dark:text-slate-400 text-sm">
               Aucune mise à jour enregistrée. Clique sur <strong>Vérifier les MAJ</strong> pour lancer la recherche Gemini.
             </div>`
          : patches.map((p) => `
            <article class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col gap-4">
              <div class="flex items-center justify-between">
                <span class="text-sm font-bold text-emerald-600 dark:text-emerald-400">Version ${escapeHtml(p.version)}</span>
                <span class="text-xs text-slate-400">${formatDate(p.date)}</span>
              </div>
              <div class="grid md:grid-cols-3 gap-3 text-xs">
                <div class="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                  <div class="font-semibold text-emerald-700 dark:text-emerald-400 mb-1">Recettes & Craft</div>
                  <div class="md-content text-slate-700 dark:text-slate-300">${simpleMarkdown(p.summary_recipes)}</div>
                </div>
                <div class="p-3 rounded-lg bg-amber-500/10 border border-amber-500/20">
                  <div class="font-semibold text-amber-700 dark:text-amber-400 mb-1">Collecte & Ressources</div>
                  <div class="md-content text-slate-700 dark:text-slate-300">${simpleMarkdown(p.summary_resources)}</div>
                </div>
                <div class="p-3 rounded-lg bg-sky-500/10 border border-sky-500/20">
                  <div class="font-semibold text-sky-700 dark:text-sky-400 mb-1">Exploration & Monde</div>
                  <div class="md-content text-slate-700 dark:text-slate-300">${simpleMarkdown(p.summary_world)}</div>
                </div>
              </div>
              ${p.raw_notes ? `<details class="text-xs text-slate-500 dark:text-slate-400"><summary class="cursor-pointer font-medium">Notes brutes</summary><div class="mt-2 md-content">${simpleMarkdown(p.raw_notes)}</div></details>` : ''}
            </article>
          `).join('')}
      </div>
    </div>
  `;

  container.querySelector('#patches-check-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    btn.textContent = 'Recherche en cours...';
    await runUpdateCheck(() => renderPatches(container));
  });
}
