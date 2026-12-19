# School Planner

A private planner for school mail. It sorts homework, projects, events, deadlines, and the things a parent has to do for a 7th grader, a 4th grader, and a kindergartener. Other grades are filtered out.

Check mail reads a Gmail label, then OpenRouter in the browser sorts grade 7, grade 4, and kindergarten. Paste the OpenRouter key in Settings. It stays in that browser. The default model is `openrouter/free`. `npm run test:openrouter` checks the key in `openrouter_api.txt`. The planner list stays in that browser. Download a backup from Settings to open the same list on a phone.

## Run it on this Mac

```bash
npm install
npm run dev
```

Open http://127.0.0.1:3000 and choose a passphrase. It is stored only in this browser.

## Publish it for free

GitHub Pages: the repository is `school_planner`. The workflow in `.github/workflows/pages.yml` builds with `BASE_PATH=/school_planner` and publishes the site from `main`. The site URL is `https://ifihadastick.github.io/school_planner/`. Add that URL, with the trailing slash, as an authorized JavaScript origin and redirect URI on the Google OAuth client.

Vercel hobby: import the repository and leave the framework as Next.js. Do not set `BASE_PATH`. The free tier is enough because the site is static.

## Read labeled mail

In Gmail, make a label named School and a filter that applies it to school senders. In the app, Settings explains the one-time free Google client. Paste the Client ID and the OpenRouter API key. On that Google client, add the redirect URI shown in Settings, such as `http://127.0.0.1:3000/`. Check mail then reads that label and OpenRouter sorts grade 7, grade 4, and kindergarten. Other grades go to Filtered.
