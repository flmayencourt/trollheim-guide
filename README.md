# Trollheim Guide (v5)

Webapp PWA / WebAPK **local-first** servant de compagnon IA pour le jeu **Trollheim Gnomes** (collecte de ressources, craft, exploration sur carte aléatoire).

## Fonctionnalités
- **Guide IA auto-apprenant** : chaque question posée à Gemini alimente automatiquement la base locale `IndexedDB` (`knowledge_base`) avec des catégories fixes (`ressource`, `recette`, `biome`, `mecanique`).
- **Suivi des mises à jour (Patch Watch)** : colle les notes de patch dans l'onglet **Mises à jour** (sans outil `googleSearch`, 100 % compatible avec le niveau gratuit). Gemini résume l'impact (Recettes / Ressources / Monde) et met à jour ta base locale.
- **Journal des logs API** : historique local des 50 dernières requêtes Gemini (statut HTTP, durée, modèle, erreurs avec clé API masquée) dans **Base & Paramètres**, avec boutons *Copier* et *Vider*.
- **Détection dynamique des modèles Gemini** : bouton 🔄 dans **Base & Paramètres** pour lister les modèles compatibles avec ta clé API.
- **Analyse visuelle de carte (seed)** : importe une capture d'écran de ta carte découverte pour obtenir des recommandations d'exploration.
- **Calculateur de craft** : liste de collecte générée à partir des recettes apprises par Gemini.
- **Mode sombre** activé par défaut avec bascule clair/sombre.
- **Sauvegarde locale** : export/import complet en JSON.
