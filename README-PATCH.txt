AdManager media upload patch

The archive uses project-root-relative paths and contains only changed/new files. Extract it from the project root; all other files are preserved.

1. Copy `supabase/migrations/0002_admanager_media.sql` into the project and run it in Supabase SQL Editor after migration 0001.
2. Replace the matching `composables/useAdManager.ts`, `pages/studio.vue`, and `pages/player/[token].vue` with the included versions.
3. Rebuild and test while signed in to an account with an AdManager workspace.

Images supported: JPG, PNG, WebP. Video supported: MP4. Maximum file size: 50 MiB.
The bucket is public for playback on token-authenticated screens; uploads/deletes are restricted by organization membership. Do not upload confidential media. Never expose a service_role key.
