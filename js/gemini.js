// Client API Gemini : Chat auto-apprenant, Vérification de MAJ (Google Search Grounding), Analyse visuelle de carte, Détection dynamique des modèles

const DEFAULT_MODEL = 'gemini-2.0-flash';

export function getApiKey() {
  return localStorage.getItem('tg_gemini_api_key') || '';
}

export function setApiKey(key) {
  localStorage.setItem('tg_gemini_api_key', key.trim());
}

export function getModel() {
  return localStorage.getItem('tg_gemini_model') || DEFAULT_MODEL;
}

export function setModel(model) {
  localStorage.setItem('tg_gemini_model', model || DEFAULT_MODEL);
}

/**
 * Récupère dynamiquement la liste des modèles compatibles generateContent pour la clé API renseignée
 */
export async function listAvailableModels(apiKeyOverride = null) {
  const apiKey = (apiKeyOverride ?? getApiKey()).trim();
  if (!apiKey) {
    throw new Error('Clé API Gemini manquante.');
  }
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Impossible de lister les modèles (${res.status}) : ${errText.slice(0, 160)}`);
  }
  const data = await res.json();
  return (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''))
    .sort((a, b) => a.localeCompare(b));
}

async function callGemini({ contents, systemInstruction, generationConfig = {}, tools = null }) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error('Clé API Gemini manquante. Ajoute-la dans l’onglet Paramètres.');
  }
  const model = getModel();
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const body = { contents, generationConfig };
  if (systemInstruction) {
    body.systemInstruction = { parts: [{ text: systemInstruction }] };
  }
  if (tools) {
    body.tools = tools;
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erreur API Gemini (${res.status}) : ${errText.slice(0, 200)}`);
  }

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { text, raw: data };
}

function parseJsonSafe(text) {
  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/);
    if (match) return JSON.parse(match[0]);
    throw new Error('Réponse IA non lisible en JSON.');
  }
}

/**
 * Pose une question au guide IA et extrait automatiquement les nouvelles fiches pour knowledge_base
 */
export async function askGuide({ question, knowledgeBase, latestMap }) {
  const kbSummary = knowledgeBase.slice(0, 40).map((k) =>
    `- [${k.category}] ${k.topic} (${k.version_tag}): ${k.content}`
  ).join('\n') || '(Base encore vide)';

  const mapContext = latestMap
    ? `\nDernière carte analysée (seed/partie en cours) :\n${latestMap.analysis}`
    : '';

  const systemInstruction = `Tu es l'assistant expert du jeu vidéo "Trollheim Gnomes" (en phase de test), axé collecte de ressources, craft et exploration sur carte générée aléatoirement (seed).
Réponds en français de façon claire, pratique et concise.
Tu DOIS répondre STRICTEMENT au format JSON valide (sans texte hors du JSON) avec cette structure :
{
  "answer": "Ta réponse complète en Markdown léger (gras, listes à puces).",
  "tags": ["ressource", "craft"],
  "knowledge_updates": [
    {
      "topic": "Nom court et unique de la fiche",
      "category": "ressource" | "recette" | "biome" | "mecanique",
      "content": "Informations précises et vérifiées à retenir dans la base locale.",
      "version_tag": "test",
      "status": "decouvert" | "a_explorer" | "maitrise",
      "ingredients": [{ "name": "Nom ingrédient", "qty": 2 }]
    }
  ]
}
Note : "ingredients" est optionnel et ne sert que si category === "recette".`;

  const prompt = `Base de connaissances locale actuelle :
${kbSummary}
${mapContext}

Question du joueur :
${question}`;

  const { text } = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    systemInstruction,
    generationConfig: {
      temperature: 0.4,
      responseMimeType: 'application/json'
    }
  });

  return parseJsonSafe(text);
}

/**
 * Vérifie sur le web si une mise à jour de Trollheim Gnomes est sortie (avec Google Search Grounding)
 * et retourne un résumé ciblé sur les intérêts du joueur + mises à jour pour knowledge_base.
 */
export async function checkForUpdates({ lastKnownVersion, questionsHistory, knowledgeBase }) {
  const recentTags = [...new Set(questionsHistory.flatMap((q) => q.tags || []))].slice(0, 15).join(', ') || 'collecte, craft, exploration';
  const recentQuestions = questionsHistory.slice(0, 10).map((q) => `- ${q.question}`).join('\n') || '(Aucune question récente)';
  const kbTopics = knowledgeBase.slice(0, 25).map((k) => k.topic).join(', ') || '(Aucune fiche)';

  const prompt = `Recherche les dernières mises à jour, notes de patch ou annonces récentes pour le jeu "Trollheim Gnomes" (en phase de test / playtest / early access).
Dernière version connue localement : ${lastKnownVersion || 'Aucune'}.

Centres d'intérêt et historique récent du joueur :
Tags suivis : ${recentTags}
Questions récentes :
${recentQuestions}
Fiches en base locale : ${kbTopics}

Réponds STRICTEMENT en JSON valide (sans markdown autour) avec cette structure :
{
  "has_update": true ou false,
  "version": "Numéro ou date de version détectée (ex: 0.4.2 ou Dec 2026)",
  "summary_recipes": "Points importants sur les recettes et l'équilibrage de craft (ou 'Rien de notable')",
  "summary_resources": "Points importants sur la collecte et les ressources (ou 'Rien de notable')",
  "summary_world": "Points importants sur l'exploration, les biomes et la génération de carte (ou 'Rien de notable')",
  "raw_notes": "Résumé factuel des notes de patch trouvées",
  "knowledge_updates": [
    {
      "topic": "Nom unique de la fiche à créer/mettre à jour",
      "category": "ressource" | "recette" | "biome" | "mecanique",
      "content": "Description à jour suite au patch",
      "version_tag": "version détectée"
    }
  ]
}`;

  const { text } = await callGemini({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    tools: [{ googleSearch: {} }],
    generationConfig: {
      temperature: 0.2
    }
  });

  return parseJsonSafe(text);
}

/**
 * Analyse multimodale d'une capture d'écran de la carte aléatoire (seed) de la partie en cours
 */
export async function analyzeMapImage({ base64, mimeType, note, knowledgeBase }) {
  const kbSummary = knowledgeBase.slice(0, 25).map((k) => `- [${k.category}] ${k.topic}: ${k.content}`).join('\n') || '(Base vide)';

  const prompt = `Tu es le copilote d'exploration pour "Trollheim Gnomes" (carte générée aléatoirement / seed).
Analyse cette capture d'écran de la carte actuelle découverte par le joueur.

Note du joueur / objectif actuel : ${note || 'Explorer efficacement et trouver des ressources utiles.'}
Connaissances locales du jeu :
${kbSummary}

Fournis une analyse structurée en français (Markdown léger) avec :
1. **Biomes et zones visibles** (ce qui est déjà découvert vs le brouillard de guerre).
2. **Points d'intérêt repérés** (reliefs, eau, ruines, camps, filons ou repères visuels).
3. **Recommandations de route** (dans quelle direction explorer en priorité pour les ressources/objectifs).`;

  const { text } = await callGemini({
    contents: [
      {
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: base64 } }
        ]
      }
    ],
    generationConfig: { temperature: 0.3 }
  });

  return text;
}
