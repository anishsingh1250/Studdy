# Studdy: the cute study buddy that counts only real study time

Studdy has two parts:

- **Studdy, the buddy** (`apps/agent`, Mac and Windows) is a round little character with a sprout. It sits in the corner of the screen and in the menu bar or system tray. Every second it checks which app, window and website is in front and whether anyone is using the computer, and it clocks only the study sources a parent picked: Physics Wallah, TuteDude, PDF notes and so on.
  - **Fun, all built in (no AI needed):** sounds, eyes that follow your mouse, a giggle when clicked or petted, and check-ins every 5–10 minutes with fun facts, quiz questions and water or stretch reminders. It reacts when a new app opens, asks a question when the computer goes idle, welcomes the kid back, and nudges with a sound after 30 minutes without study.
- **The parent dashboard** (`apps/web`, Next.js) has live status, the day as a highlighter timeline, sessions, badges, screenshots and timelapses, a merit-list leaderboard, AI review, and an **admin** page for the platform owner.

## Try it

Run each command from this folder. `npm run setup` is only needed the first time.

```bash
npm run setup
```

```bash
npm run web
```

1. Open http://localhost:3000 and create an account. The **first account is the admin**; everyone after is a parent who only sees their own children.
2. Add a student, set a parent PIN in Settings, and make a pairing code on Computers.
3. Build and open the desktop app (prebuilt at `apps/agent/dist/mac-arm64/Studdy.app`):

   ```bash
   npm run agent:app
   ```

4. Enter `http://localhost:3000` and the code, then allow Screen Recording and Accessibility.

**Studdy is hiding?** Click its icon in the menu bar (Mac) or system tray (Windows), or wait 30 minutes.
**Too loud?** "Mute 1h" in Studdy's panel. Parents can turn sounds and check-ins off in Settings → Studdy's personality.

## AI (free options first)

AI is used only for three things: judging windows no source matches (each window once, then cached), Studdy's chat answers, and a parent's day note. Everything playful is local.

| Option | Cost | Setup |
| --- | --- | --- |
| Google Gemini | Free tier | Get a key at aistudio.google.com → Settings → AI. Default model `gemini-3.5-flash`; saving checks the key and lists your models. |
| Ollama | Free, offline | Install Ollama, run `ollama pull llama3.2:3b`, choose Ollama in Settings. |
| OpenAI-compatible | Free tiers exist | Groq or OpenRouter free models, OpenAI, LM Studio: base URL + key. |
| Anthropic Claude | Paid | Anthropic key. |

The **admin's AI setup is shared**: every parent without their own key uses it. Each family is capped at 150 AI calls a day.

## Windows

The agent detects windows on Windows through the system's own APIs (via `koffi`). Windows builds are made on a Windows machine. The included GitHub Actions workflow (`.github/workflows/desktop.yml`) builds the Mac `.dmg` and the Windows `.exe` installer when you push a tag such as `v0.2.0`, and attaches them to a GitHub Release. On Windows, browser addresses aren't read; sites are matched by tab title instead.

## Hosting

Deploy `apps/web` to Vercel (root directory `apps/web`) and add a Postgres database (Neon from the Vercel Marketplace sets `DATABASE_URL`). Set the variables in `apps/web/.env.example`: `AUTH_SECRET`, plus `CLOUDINARY_URL` if you want screenshots kept while hosted. Then pair computers with the hosted address.

## Tests

```bash
npm --prefix apps/agent test
```

## Beta limits

- The Windows build hasn't been run on a real Windows PC yet.
- The app isn't code-signed, so first launch needs right-click → Open (Mac) or "More info → Run anyway" (Windows).
- Google Drive and unlisted YouTube uploads appear in Settings but aren't implemented yet.
