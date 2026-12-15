# AdManager — préparation de la synchronisation cloud

Le choix technique retenu pour le MVP est **Supabase** : PostgreSQL géré, Auth et politiques Row Level Security. La migration prépare les organisations multi-entreprises, écrans, créations, playlists et une fonction de lecture TV par jeton d’appareil.

## Mise en place

1. Crée un projet Supabase.
2. Dans **SQL Editor**, exécute intégralement `supabase/migrations/0001_admanager_core.sql`.
3. Copie `.env.example` en `.env`, puis renseigne `NUXT_PUBLIC_SUPABASE_URL` et `NUXT_PUBLIC_SUPABASE_ANON_KEY` depuis les paramètres API du projet.
4. Depuis le dossier du projet dans Termux, lance `npm install`, puis redémarre Nuxt.

Ne mets jamais la clé `service_role` dans `.env` côté client, dans le code ou dans une capture d’écran. La clé anon/publishable est conçue pour être exposée avec les règles RLS activées.

## État de cette étape

Cette livraison ajoute le schéma sécurisé et le client Supabase Nuxt. **Elle ne migre pas encore** les données de `localStorage` et ne remplace pas encore les opérations locales de l’interface par les opérations cloud. L’étape suivante sera l’authentification, puis le branchement des écrans/créations/playlists et enfin la lecture du manifeste TV via `get_screen_playlist`.

Le lecteur actuel reste un aperçu local ; ne le considère pas encore comme un player cloud prêt pour une TV distante.
