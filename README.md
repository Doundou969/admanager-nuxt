# AdManager — prototype Nuxt 3

Prototype front-end de signalétique numérique et de gestion de campagnes, en français.

## Lancer le projet

```bash
npm install
npm run dev
```

Puis ouvrir l’URL locale affichée par Nuxt.

## Parcours présent dans le prototype

- Tableau de bord opérateur.
- Liste et création locale d’écrans.
- Page de lecture navigateur `/player/:token` pour prévisualiser un écran associé.
- Studio avec modèles de démonstration et bibliothèque de contenus.
- Liste et création locale de campagnes.
- Données de démonstration enregistrées dans `localStorage`.

## Limites de cette première base

C’est un prototype front-end : il n’y a pas encore de serveur, de comptes réels, de base de données, d’upload média, de synchronisation cloud, de preuve de diffusion ou de lecteur TV natif. Les données de démonstration restent dans le navigateur. Les liens du lecteur ne sont pas encore des jetons de sécurité de production.

## Prochaines étapes techniques recommandées

1. Choisir et connecter une base de données/authentification multi-tenant.
2. Ajouter l’upload et le stockage des médias.
3. Construire un manifeste de playlist et la synchronisation temps réel / hors ligne.
4. Ajouter les événements de lecture et l’état de santé des lecteurs.
5. Tester le lecteur sur des appareils Smart TV réels avant de promettre la compatibilité Tizen/webOS.
