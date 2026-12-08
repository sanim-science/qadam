# Qadam

Personal social stories that prepare a child with autism (and other special needs) for a new situation. The MVP covers two situations: the first day at school and a visit to the doctor.

The parent fills in a short profile: name, how the child speaks, what is hard for them, what calms them, what they like. From this the app builds three stories for each situation:

- an ordinary day;
- if it gets noisy or scary;
- if something goes wrong.

The child watches a story like a video, or plays through it like a game. They tap the star and the hero walks there; then they choose an answer. There is no way to lose.

- **Scenes** are drawn in SVG. The hero looks like the child, and photos of the real school or clinic can appear inside the scenes.
- **Voice** is the mother's own recording first. If a line has no recording, it is read by a natural ElevenLabs voice (Kazakh and Russian; each line is generated once and stored on the phone), and only after that by the browser's speech synthesis. The ElevenLabs voice can be turned off in the profile.
- **AI** (Claude via the Anthropic API; Gemini as a backup option) rewrites the story text to fit the child's age, speech and difficulties. It only edits the text of steps that already exist; it cannot add new events. Every AI answer goes through a validator, so any promise like "it won't hurt", any shaming, any new placeholder or any length violation means the original text is kept. Without AI the app works fully on its own generator.
- **Privacy:** the profile, photos and recordings stay on the device (IndexedDB). The child's name and photos are never sent to the AI; names are filled in locally.

## Structure

```
index.html, css/app.css, sw.js, manifest.webmanifest, icons/
js/app.js            routes (#/, #/profile, #/stories/:s, #/play/:s/:v, #/voice/:s/:v)
js/scenes.js         SVG scenes, icons
js/avatar.js         the child-hero and the adults (SVG builder)
js/people.js         generated characters: 8 ready heroes and 6 adults
img/scenes, img/people  generated backgrounds and characters (WebP)
js/library.js        library of story steps (kk/ru)
js/generator.js      builds stories from the profile, fills in placeholders
js/validate.js       checks stories and AI answers
js/ai.js             client: sends a template without the name to /api/story
js/player.js         player: watch/play modes, plan strip, calm mode
js/screens/*.js      screens
netlify/edge-functions/story.js   server side: request to Claude (or Gemini); the key lives only in env
netlify/functions/story.mjs       the same code as a regular function (backup path)
tests/               node --test
```

## Deploy on Netlify with AI

The AI key is stored **only** in Netlify's environment variables. Don't put it in the code, and don't send it in chats or screenshots.

1. Get a key at https://platform.claude.com: API Keys → Create Key. The account needs credits (Billing).
2. Recommended path, through GitHub:
   - upload the contents of this folder to a new GitHub repository;
   - in Netlify, go to Add new project → Import an existing project → GitHub → pick the repository;
   - the build settings are taken from `netlify.toml`, so leave everything as it is.
3. Go to Netlify → Project configuration → Environment variables → Add a variable:
   - `ANTHROPIC_API_KEY` = your key;
   - optionally, `ANTHROPIC_MODEL` (the default is `claude-sonnet-5-5`; if it is busy, `claude-haiku-5-5` is used).
   - If there is only `GEMINI_API_KEY` and no Claude key, the app uses Gemini.
   - For a natural voice in Kazakh and Russian: `ELEVENLABS_API_KEY` (from elevenlabs.io → Developers → API keys).
     You can also set a voice: `ELEVENLABS_VOICE_ID`, or separately `ELEVENLABS_VOICE_ID_KK` and `ELEVENLABS_VOICE_ID_RU`.
     The model is set with `ELEVENLABS_MODEL` (the default is `eleven_v4_turbo`, which supports Kazakh).
4. Run Deploys → Trigger deploy, so the variable takes effect.
5. Check it: open `https://<your-site>.netlify.app/api/story`. It should show `{"ok":true,...}`.

A quicker way is Netlify Drop (dragging the folder in). The app will work, but AI may not deploy: check `/api/story`. If you get 404, use the GitHub path. Without AI, the app uses its own generator and shows the note "AI not connected".

## Run locally

```
python3 -m http.server 8000      # the app without AI
npx netlify dev                  # with AI, if Netlify CLI is installed and ANTHROPIC_API_KEY is set
node --test tests/*.test.mjs     # tests
```
