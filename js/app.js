// Point d'entrée de Trollheim Guide

import { openDB } from './db.js';
import { initTheme, toggleTheme } from './utils.js';
import { renderChat } from './ui/chat.js';
import { renderMap } from './ui/map.js';
import { renderCraft } from './ui/craft.js';
import { renderPatches, runUpdateCheck } from './ui/patches.js';
import { renderSettings } from './ui/settings.js';

const VIEWS = {
  chat: renderChat,
  map: renderMap,
  craft: renderCraft,
  patches: renderPatches,
  settings: renderSettings
};

let currentTab = 'chat';

async function switchTab(tab) {
  currentTab = tab;
  document.querySelectorAll('[data-tab]').forEach((btn) => {
    const active = btn.dataset.tab === tab;
    btn.classList.toggle('bg-emerald-600', active);
    btn.classList.toggle('text-white', active);
    btn.classList.toggle('text-slate-600', !active);
    btn.classList.toggle('dark:text-slate-300', !active);
    btn.classList.toggle('hover:bg-slate-200/70', !active);
    btn.classList.toggle('dark:hover:bg-slate-800', !active);
  });
  const main = document.getElementById('app-content');
  if (VIEWS[tab]) await VIEWS[tab](main);
}

function updateThemeButton() {
  const isDark = document.documentElement.classList.contains('dark');
  const btn = document.getElementById('header-theme-btn');
  if (btn) btn.textContent = isDark ? '☀️' : '🌙';
}

document.addEventListener('DOMContentLoaded', async () => {
  initTheme();
  updateThemeButton();
  await openDB();

  document.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('header-theme-btn').addEventListener('click', () => {
    toggleTheme();
    updateThemeButton();
  });

  document.getElementById('header-update-btn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = 'Vérification...';
    await runUpdateCheck(() => {
      btn.disabled = false;
      btn.textContent = oldText;
      if (currentTab === 'patches') switchTab('patches');
    });
  });

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  switchTab('chat');
});
