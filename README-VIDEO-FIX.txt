AdManager — correct video playlist timing

This small patch updates only the cloud/player page:
- image slides keep their configured display duration;
- videos play to completion before the next playlist item;
- a playlist containing a single video restarts it when it ends.

Apply from the project root after extracting this ZIP:
  node apply-video-playback-fix.mjs
  npm run build

If the build succeeds, commit and push the changed player file to trigger Vercel deployment.
The patch expects the media-upload patch version of pages/player/[token].vue.
