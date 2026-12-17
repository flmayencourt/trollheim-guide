// Utilitaires globaux : thème, markdown léger, compression image, dates, toasts

export function initTheme() {
  const saved = localStorage.getItem('tg_theme');
  const isDark = saved ? saved === 'dark' : true; // Sombre par défaut
  document.documentElement.classList.toggle('dark', isDark);
  return isDark;
}

export function toggleTheme() {
  const isDark = !document.documentElement.classList.contains('dark');
  document.documentElement.classList.toggle('dark', isDark);
  localStorage.setItem('tg_theme', isDark ? 'dark' : 'light');
  return isDark;
}

export function formatDate(iso) {
  if (!iso) return 'Jamais';
  return new Date(iso).toLocaleString('fr-CH', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function simpleMarkdown(text) {
  if (!text) return '';
  let html = escapeHtml(text);
  // Gras & italique
  html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
  // Code inline
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');
  // Listes à puces
  const lines = html.split('\n');
  let inList = false;
  const out = [];
  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      if (!inList) { out.push('<ul>'); inList = true; }
      out.push(`<li>${trimmed.slice(2)}</li>`);
    } else {
      if (inList) { out.push('</ul>'); inList = false; }
      if (trimmed) out.push(`<p>${trimmed}</p>`);
    }
  }
  if (inList) out.push('</ul>');
  return out.join('');
}

export function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  const colors = {
    info: 'bg-slate-800 text-white border-slate-700',
    success: 'bg-emerald-600 text-white border-emerald-500',
    error: 'bg-rose-600 text-white border-rose-500'
  };
  el.className = `fade-in px-4 py-2.5 rounded-lg shadow-lg border text-sm font-medium ${colors[type] || colors.info}`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

/**
 * Compresse une image importée via <canvas> avant stockage dans IndexedDB
 * @param {File} file
 * @param {number} maxWidth
 * @param {number} quality
 * @returns {Promise<{dataUrl: string, base64: string, mimeType: string}>}
 */
export function compressImage(file, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const mimeType = 'image/jpeg';
        const dataUrl = canvas.toDataURL(mimeType, quality);
        const base64 = dataUrl.split(',')[1];
        resolve({ dataUrl, base64, mimeType });
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export const CATEGORY_LABELS = {
  ressource: { label: 'Ressource', color: 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border-amber-500/30' },
  recette: { label: 'Recette', color: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border-emerald-500/30' },
  biome: { label: 'Biome / Zone', color: 'bg-sky-500/15 text-sky-600 dark:text-sky-400 border-sky-500/30' },
  mecanique: { label: 'Mécanique', color: 'bg-purple-500/15 text-purple-600 dark:text-purple-400 border-purple-500/30' }
};
