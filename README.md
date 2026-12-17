# Trollheim Guide

Webapp PWA / WebAPK **local-first** servant de compagnon IA pour le jeu **Trollheim Gnomes** (collecte de ressources, craft, exploration sur carte aléatoire).

## Fonctionnalités
- **Guide IA auto-apprenant** : chaque question posée à Gemini alimente automatiquement la base locale `IndexedDB` (`knowledge_base`) avec des catégories fixes (`ressource`, `recette`, `biome`, `mecanique`).
- **Vérification des mises à jour (Patch Watch)** : bouton dédié utilisant le *grounding* Google Search de l'API Gemini pour détecter les nouveaux patchs, résumer ce qui impacte ton jeu (Recettes / Ressources / Monde) et mettre à jour ta base locale.
- **Analyse visuelle de carte (seed)** : importe une capture d'écran de ta carte découverte pour obtenir des recommandations d'exploration.
- **Calculateur de craft** : liste de collecte générée à partir des recettes apprises par Gemini.
- **Mode sombre** activé par défaut avec bascule clair/sombre.
- **Sauvegarde locale** : export/import complet en JSON.

## Déploiement sur GitHub Pages
1. Crée un nouveau dépôt GitHub.
2. Dépose l'ensemble des fichiers de cette archive à la racine du dépôt.
3. Va dans **Settings → Pages → Build and deployment** et choisis la branche `main` (`/root`).
4. Ouvre l'URL générée, va dans **Base & Paramètres**, et renseigne ta clé API Gemini.
