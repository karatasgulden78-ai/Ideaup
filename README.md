# IdeaUp starter — Turkish + English

This is a first server-backed IdeaUp prototype. The browser sends the idea to your own Node.js server; the server calls Gemini. The API key is never placed in the browser code.

## What is included
- Responsive web page for mobile and desktop
- Turkish and English interface language selector
- Four different user goals: evaluate, business plan, build product, first revenue
- Gemini-powered idea-specific response through a server endpoint
- Basic input validation and health endpoint

## Requirements
- Node.js 22 or newer
- A Gemini API key from Google AI Studio

## Run locally
1. Install Node.js 22+.
2. Extract this folder.
3. Open a terminal in this folder and run: `npm install`
4. Set the environment variable `GEMINI_API_KEY` in your terminal or hosting settings.
   - macOS/Linux: `export GEMINI_API_KEY="your-key"`
   - Windows PowerShell: `$env:GEMINI_API_KEY="your-key"`
5. Run: `npm start`
6. Open `http://localhost:3000`

Do not paste a real API key into `public/index.html`, GitHub source files, screenshots, or chat messages. Do not commit a `.env` file.

## Deploy
Deploy this folder to a Node.js host that supports environment variables and Node.js 22+. Add `GEMINI_API_KEY` in the host's private Environment Variables / Secrets settings, then deploy. The site will serve from the same host as its `/api/idea` endpoint.

## Important product limitations in this prototype
- The model generates a plan from the idea, but does not perform live web/competitor research yet. It is instructed to label unverified market claims as research tasks rather than invent facts.
- There is no user account, database, saved project history, payments, usage quotas, or abuse protection yet. Add these before a public launch.
- Free-tier model availability, quotas and terms can change. Check Google AI Studio usage before sharing the site publicly.
