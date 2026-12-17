// Onglet Exploration & Carte (analyse multimodale de capture d'écran de carte aléatoire)

import { getMapSnapshots, saveMapSnapshot, deleteMapSnapshot, getKnowledgeBase } from '../db.js';
import { analyzeMapImage } from '../gemini.js';
import { compressImage, simpleMarkdown, formatDate, escapeHtml, showToast } from '../utils.js';

export async function renderMap(container) {
  const snapshots = await getMapSnapshots();

  container.innerHTML = `
    <div class="max-w-4xl mx-auto flex flex-col gap-5 fade-in pb-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <h2 class="text-base font-semibold mb-1">Analyser ma carte actuelle (seed)</h2>
        <p class="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Importe une capture d'écran de la zone découverte. L'image est compressée en local puis analysée par Gemini pour te guider vers les biomes et ressources clés.
        </p>

        <form id="map-form" class="flex flex-col gap-3">
          <input id="map-file" type="file" accept="image/*" required
            class="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-500/15 file:text-emerald-600 dark:file:text-emerald-400 hover:file:bg-emerald-500/25 cursor-pointer" />
          <input id="map-note" type="text"
            placeholder="Objectif ou seed (optionnel, ex: Cherche du bois dur ou un biome rocheux)..."
            class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500" />
          <div class="flex justify-end">
            <button id="map-submit" type="submit"
              class="bg-sky-600 hover:bg-sky-500 disabled:opacity-50 text-white text-sm font-medium px-4 py-2 rounded-lg transition">
              Analyser la carte
            </button>
          </div>
        </form>
      </div>

      <div class="flex flex-col gap-4">
        ${snapshots.length === 0
          ? `<div class="text-center py-10 text-slate-500 dark:text-slate-400 text-sm">
               Aucune capture d'écran enregistrée pour cette partie.
             </div>`
          : snapshots.map((s) => `
            <article class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm">
              <div class="grid md:grid-cols-2 gap-0">
                <div class="bg-slate-950 flex items-center justify-center p-2">
                  <img src="${s.dataUrl}" alt="Carte Trollheim Gnomes" class="max-h-72 object-contain rounded" />
                </div>
                <div class="p-4 flex flex-col justify-between gap-3">
                  <div>
                    <div class="flex items-start justify-between gap-2 mb-2">
                      <span class="text-xs font-medium text-sky-600 dark:text-sky-400">${escapeHtml(s.note || 'Analyse d’exploration')}</span>
                      <button data-del-map="${s.id}" class="text-xs text-slate-400 hover:text-rose-500">✕</button>
                    </div>
                    <div class="md-content text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      ${simpleMarkdown(s.analysis)}
                    </div>
                  </div>
                  <div class="text-[11px] text-slate-400 text-right">${formatDate(s.timestamp)}</div>
                </div>
              </div>
            </article>
          `).join('')}
      </div>
    </div>
  `;

  container.querySelector('#map-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const fileInput = container.querySelector('#map-file');
    const noteInput = container.querySelector('#map-note');
    const btn = container.querySelector('#map-submit');
    const file = fileInput.files[0];
    if (!file) return;

    btn.disabled = true;
    btn.textContent = 'Compression & analyse...';

    try {
      const { dataUrl, base64, mimeType } = await compressImage(file);
      const kb = await getKnowledgeBase();
      const analysis = await analyzeMapImage({
        base64,
        mimeType,
        note: noteInput.value.trim(),
        knowledgeBase: kb
      });

      await saveMapSnapshot({
        dataUrl,
        note: noteInput.value.trim(),
        analysis
      });

      showToast('Carte analysée et ajoutée au contexte du guide !', 'success');
      renderMap(container);
    } catch (err) {
      showToast(err.message, 'error');
      btn.disabled = false;
      btn.textContent = 'Analyser la carte';
    }
  });

  container.querySelectorAll('[data-del-map]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      await deleteMapSnapshot(Number(btn.dataset.delMap));
      renderMap(container);
    });
  });
}
