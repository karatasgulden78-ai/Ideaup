# IdeaUp AI backend

This folder contains a Cloudflare Worker API. The Gemini key is read only from the Worker's secret environment and is never placed in browser code.

## One-time setup

1. Create/sign in to a Cloudflare account and open Workers & Pages.
2. Create a Worker named `ideaup-ai`.
3. Deploy the contents of `worker.js` as the Worker code (or deploy this folder with Wrangler).
4. In the Worker settings, add the secret `GEMINI_API_KEY` using a key created in Google AI Studio. Never paste the key into GitHub or the website.
5. Add the variable `ALLOWED_ORIGIN` with the exact public IdeaUp website origin (no trailing slash). This limits browser calls to the IdeaUp site.
6. Copy the Worker URL. The website will use it as its AI API address in the next integration step.

## API

- `POST /api/idea`
- JSON body: `{"idea":"...","mode":"evaluate"}`
- Modes: `evaluate`, `plan`, `build`, `earn`
- The API validates input and returns a structured Turkish plan.

## Cost and privacy notes

Cloudflare Workers has a free tier with usage limits; check the current limits before launch. Gemini API has a free tier for eligible models, but limits and terms can change. Google states that content submitted on the free tier may be used to improve its products. Do not send confidential or sensitive business information through the free tier. Set usage controls and review provider terms before opening the service to the public.

The GitHub Pages site remains static; this Worker is a separate secure backend. Do not add API keys to `index.html`.
