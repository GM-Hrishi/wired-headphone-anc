# Private sample inbox

This optional server adds **Send** to the Live Lab recorder. Each owner gets a separate deployment and storage bucket. The public GitHub Pages site only serves the static files in `docs/`.

## Host your own copy

1. Create an owner-only ChatGPT Site with a server-side Worker. The server relies on the hosting platform to authenticate every request. Keep the entire deployment, including `/api/clips`, owner-only.
2. Place `build.mjs` and `worker.mjs` in the Site source root. Copy the contents of the repository's `docs/` directory into `web/` there.
3. Keep the Site's assigned `project_id` in `.openai/hosting.json`. Set `r2` to `"BUCKET"` and `d1` to `null`. The host provisions the private R2 binding.
4. In the Site source root, check the working folder and build with Node.js.

```sh
pwd
ls
node build.mjs
node --check dist/server/index.js
```

The folder should contain both scripts and `web/`. A successful build creates `dist/server/index.js` and `dist/.openai/hosting.json`. The syntax check exits silently on success.

5. Publish the generated `dist/` through the private Site workflow. Verify that signed-out access to `/api/clips` requires sign-in. Sign in, record a test clip, send it, reload and verify playback and deletion.

## Storage and access

The browser sends audio only when **Send** is pressed. Each upload uses a unique ID so retries of the same sample use the same object. The server checks the WAV header, duration and embedded note before saving. Sent recordings stay in the inbox until the owner deletes them. Unsent samples are temporary and disappear on reload.

Authorized clients can list notes and sample IDs with `GET /api/clips` and retrieve a WAV with `GET /api/clips/{id}`. The inbox stores samples for later review. It does not initiate a chat message or automatically run an analysis.
