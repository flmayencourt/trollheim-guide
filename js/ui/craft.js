// Onglet Calculateur de Craft & Liste de collecte rapide

import { getKnowledgeBase } from '../db.js';
import { escapeHtml } from '../utils.js';

function getCheckedState() {
  try { return JSON.parse(localStorage.getItem('tg_craft_checked') || '{}'); }
  catch { return {}; }
}

function setCheckedState(state) {
  localStorage.setItem('tg_craft_checked', JSON.stringify(state));
}

export async function renderCraft(container) {
  const kb = await getKnowledgeBase();
  const recipes = kb.filter((k) => k.category === 'recette' && Array.isArray(k.ingredients) && k.ingredients.length > 0);
  const checked = getCheckedState();

  container.innerHTML = `
    <div class="max-w-4xl mx-auto flex flex-col gap-5 fade-in pb-6">
      <div class="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm">
        <div class="flex flex-wrap items-center justify-between gap-2 mb-3">
          <div>
            <h2 class="text-base font-semibold">Calculateur de craft</h2>
            <p class="text-xs text-slate-500 dark:text-slate-400">
              Alimenté automatiquement par les recettes que Gemini enregistre dans ta base locale.
            </p>
          </div>
          <button id="craft-reset" class="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
            Tout décocher
          </button>
        </div>

        ${recipes.length === 0
          ? `<div class="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
               Aucune recette structurée pour l'instant.<br/>
               Demande une recette à Gemini dans l'onglet <strong>Guide</strong> pour qu'elle apparaisse ici automatiquement.
             </div>`
          : `
            <div class="flex flex-wrap items-end gap-3 mb-5">
              <div class="flex-1 min-w-[200px]">
                <label class="block text-xs text-slate-500 mb-1">Recette</label>
                <select id="craft-select" class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm">
                  ${recipes.map((r, i) => `<option value="${i}">${escapeHtml(r.topic)}</option>`).join('')}
                </select>
              </div>
              <div class="w-24">
                <label class="block text-xs text-slate-500 mb-1">Quantité</label>
                <input id="craft-qty" type="number" min="1" value="1"
                  class="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm" />
              </div>
            </div>
            <div id="craft-list" class="flex flex-col gap-2"></div>
          `}
      </div>
    </div>
  `;

  if (recipes.length === 0) return;

  const select = container.querySelector('#craft-select');
  const qtyInput = container.querySelector('#craft-qty');
  const listEl = container.querySelector('#craft-list');

  function updateList() {
    const recipe = recipes[Number(select.value)];
    const qty = Math.max(1, Number(qtyInput.value) || 1);
    const currentChecked = getCheckedState();

    listEl.innerHTML = `
      <p class="text-xs text-slate-500 dark:text-slate-400 mb-2">${escapeHtml(recipe.content)}</p>
      ${recipe.ingredients.map((ing) => {
        const key = `${recipe.topic}::${ing.name}`;
        const total = (Number(ing.qty) || 1) * qty;
        const isDone = !!currentChecked[key];
        return `
          <label class="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 cursor-pointer hover:border-emerald-500/50 transition">
            <span class="flex items-center gap-3">
              <input type="checkbox" data-ing-key="${escapeHtml(key)}" ${isDone ? 'checked' : ''}
                class="rounded border-slate-300 text-emerald-500 focus:ring-emerald-500" />
              <span class="text-sm ${isDone ? 'line-through text-slate-400' : 'font-medium'}">${escapeHtml(ing.name)}</span>
            </span>
            <span class="text-sm font-semibold text-emerald-600 dark:text-emerald-400">×${total}</span>
          </label>
        `;
      }).join('')}
    `;

    listEl.querySelectorAll('[data-ing-key]').forEach((cb) => {
      cb.addEventListener('change', () => {
        const state = getCheckedState();
        state[cb.dataset.ingKey] = cb.checked;
        setCheckedState(state);
        updateList();
      });
    });
  }

  select.addEventListener('change', updateList);
  qtyInput.addEventListener('input', updateList);
  container.querySelector('#craft-reset').addEventListener('click', () => {
    setCheckedState({});
    updateList();
  });

  updateList();
}
