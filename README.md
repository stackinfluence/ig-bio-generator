# Instagram Bio Generator — Stack Influence

AI-powered Instagram bio generator. Deploys to Netlify; embeds into Webflow via iframe.

## How it works

- `index.html` — the tool UI (what the iframe displays)
- `netlify/functions/generate.js` — serverless function that holds the API key and calls Claude
- `netlify.toml` — tells Netlify where the function lives

The browser never sees the API key. It calls `/.netlify/functions/generate`, which adds the
secret key server-side and forwards the request to Anthropic.

## Deploy

1. Push these files to a GitHub repo.
2. In Netlify: **Add new site → Import an existing project →** pick the repo.
3. Leave build command empty. Publish directory: `.` (already set in netlify.toml).
4. **Site settings → Environment variables → Add a variable:**
   - Key: `ANTHROPIC_API_KEY`
   - Value: your Anthropic API key
5. Deploy. Netlify gives you a URL like `https://your-site.netlify.app`.

## Embed in Webflow

Paste the iframe snippet (see the chat message) into a Webflow Embed element,
swapping in your real Netlify URL. The tool auto-resizes so there are no scrollbars.

## Model

Uses `claude-sonnet-4-6`. Change the `model` string in `generate.js` to switch models.
