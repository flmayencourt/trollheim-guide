// Onglet Base & Paramètres (clé API Gemini, détection dynamique des modèles, thème, export/import JSON, lecture knowledge_base)

import { getKnowledgeBase, deleteKnowledge, exportDatabase, importDatabase, clearAllStores } from '../db.js';
import { getApiKey, setApiKey, getModel, setModel, listAvailableModels } from '../gemini.js';
import { toggleTheme, formatDate, escapeHtml, CATEGORY_LABELS, showToast } from '../utils.js';

export async function renderSettings(container) {
  const kb = await getKnowledgeBase();
  const isDark = document.documentElement.classList.contains('dark');
  const currentModel = getModel();

  container.innerHTML = `
    <div class="max-w-4xl mx-auto flex flex-col gap-5 fade-in pb-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col gap-4">
        <h2 class="text-base font-semibold">Configuration Gemini</h2>
        <form id="api-form" class="grid md:grid-cols-3 gap-3 items-end">
          <div class="md:col-span-2">
            <label class="block text-xs text-slate-500 mb-1">Clé API Gemini (stockée uniquement en local)</label>
            <input id="api-key-input" type="password" value="${escapeHtml(getApiKey())}" placeholder="AIza..."
              class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-xs text-slate-500 mb-1">Modèle actif</label>
            <div class="flex gap-1.5">
              <select id="model-select" class="flex-1 min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-sm">
                <option value="${escapeHtml(currentModel)}" selected>${escapeHtml(currentModel)}</option>
              </select>
              <button type="button" id="load-models-btn" title="Charger les modèles disponibles pour cette clé"
                class="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs whitespace-nowrap">
                🔄
              </button>
            </div>
          </div>
          <div class="md:col-span-3 flex flex-wrap items-center justify-between gap-2 pt-1">
            <button type="button" id="theme-toggle-settings"
              class="text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
              Thème actuel : ${isDark ? 'Sombre 🌙' : 'Clair ☀️'} (basculer)
            </button>
            <button type="submit" class="bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium px-4 py-2 rounded-lg">
              Enregistrer
            </button>
          </div>
        </form>
        <p class="text-[11px] text-slate-500 dark:text-slate-400">
          Astuce : clique sur <strong>🔄</strong> après avoir saisi ta clé API pour charger automatiquement les modèles compatibles avec ton compte.
        </p>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="text-base font-semibold">Sauvegarde locale (IndexedDB)</h2>
          <p class="text-xs text-slate-500 dark:text-slate-400">Exporte ou importe toute ta base en JSON.</p>
        </div>
        <div class="flex flex-wrap gap-2">
          <button id="export-btn" class="text-xs px-3 py-2 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-medium">Exporter JSON</button>
          <label class="text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            Importer JSON
            <input id="import-input" type="file" accept="application/json" class="hidden" />
          </label>
          <button id="clear-db-btn" class="text-xs px-3 py-2 rounded-lg border border-rose-500/40 text-rose-500 hover:bg-rose-500/10">Réinitialiser</button>
        </div>
      </div>

      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 class="text-base font-semibold mb-1">Base de connaissances apprise (${kb.length} fiches)</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4">Lecture seule — alimentée automatiquement par Gemini. Tu peux supprimer une fiche erronée.</p>
        <div class="flex flex-col gap-2">
          ${kb.length === 0
            ? `<p class="text-sm text-slate-500 py-4 text-center">Aucune fiche pour le moment.</p>`
            : kb.map((k) => {
              const cat = CATEGORY_LABELS[k.category] || CATEGORY_LABELS.mecanique;
              return `
                <div class="p-3 rounded-lg border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3">
                  <div>
                    <div class="flex flex-wrap items-center gap-2 mb-1">
                      <span class="text-xs font-medium px-2 py-0.5 rounded-full border ${cat.color}">${cat.label}</span>
                      <span class="text-sm font-semibold">${escapeHtml(k.topic)}</span>
                      <span class="text-[11px] text-slate-400">v:${escapeHtml(k.version_tag)}</span>
                    </div>
                    <p class="text-xs text-slate-600 dark:text-slate-300">${escapeHtml(k.content)}</p>
                    <p class="text-[10px] text-slate-400 mt-1">Mis à jour : ${formatDate(k.updated_at)}</p>
                  </div>
                  <button data-del-kb="${k.id}" class="text-xs text-slate-400 hover:text-rose-500">✕</button>
                </div>
              `;
            }).join('')}
        </div>
      </div>
    </div>
  `;

  const loadBtn = container.querySelector('#load-models-btn');
  const modelSelect = container.querySelector('#model-select');
  const keyInput = container.querySelector('#api-key-input');

  loadBtn.addEventListener('click', async () => {
    const key = keyInput.value.trim();
    if (!key) {
      showToast('Saisis d’abord ta clé API Gemini.', 'error');
      return;
    }
    loadBtn.disabled = true;
    loadBtn.textContent = '...';
    try {
      const models = await listAvailableModels(key);
      if (models.length === 0) {
        showToast('Aucun modèle generateContent trouvé pour cette clé.', 'error');
      } else {
        const previous = modelSelect.value || currentModel;
        modelSelect.innerHTML = models
          .map((m) => `<option value="${escapeHtml(m)}" ${m === previous ? 'selected' : ''}>${escapeHtml(m)}</option>`)
          .join('');
        if (!models.includes(previous)) {
          modelSelect.value = models.find((m) => m.includes('flash')) || models[0];
        }
        showToast(`${models.length} modèles chargés !`, 'success');
      }
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      loadBtn.disabled = false;
      loadBtn.textContent = '🔄';
    }
  });

  container.querySelector('#api-form').addEventListener('submit', (e) => {
    e.preventDefault();
    setApiKey(keyInput.value);
    setModel(modelSelect.value);
    showToast('Paramètres Gemini enregistrés !', 'success');
  });

  container.querySelector('#theme-toggle-settings').addEventListener('click', () => {
    toggleTheme();
    renderSettings(container);
  });

  container.querySelector('#export-btn').addEventListener('click', async () => {
    const data = await exportDatabase();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `trollheim-guide-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Base exportée.', 'success');
  });

  container.querySelector('#import-input').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      await importDatabase(json);
      showToast('Base importée avec succès !', 'success');
      renderSettings(container);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  container.querySelector('#clear-db-btn').addEventListener('click', async () => {
    if (!confirm('Supprimer tout l’historique, les fiches, les cartes et les patch notes locaux ?')) return;
    await clearAllStores();
    showToast('Base locale vidée.', 'info');
    renderSettings(container);
  });

  container.querySelectorAll('[data-del-kb]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteKnowledge(Number(btn.dataset.delKb));
      renderSettings(container);
    });
  });
}
