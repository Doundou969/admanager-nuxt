AdManager — programmation des playlists (v1)

Ajoute une plage de début/fin par média et par écran. Sans début/fin, le contenu reste diffusé. Les horaires sont saisis dans le fuseau local du téléphone et stockés en timestamptz. La RPC filtre la playlist cloud selon l'heure actuelle; le lecteur rafraîchit son manifeste environ toutes les 15 secondes. Cette première version ne gère pas encore la répétition par jour de la semaine. Le lecteur affichera aussi un message clair lorsqu’aucun média n’est actif à l’heure courante.

Étapes : extraire à la racine du projet; exécuter d’abord le SQL supabase/migrations/0003_playlist_scheduling.sql dans Supabase après les migrations existantes; lancer `node apply-scheduling-patch.mjs`; puis `npm run build`. Après un build réussi, commit/push les trois fichiers modifiés et la nouvelle migration.

Le script vérifie les blocs attendus avant d’écrire et s’arrête sans modifier les fichiers si la version diffère. Ne partagez pas .env.
