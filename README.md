# Qadam

Personal social stories that prepare a child with autism (and other special needs) for a new situation. The MVP covers two situations: the first day at school and a visit to the doctor.

The parent fills in a short profile: name, how the child speaks, what is hard for them, what calms them, what they like. From this the app builds three stories for each situation:

- an ordinary day;
- if it gets noisy or scary;
- if something goes wrong.

The child watches a story like a video, or plays through it like a game. They tap the star and the hero walks there; then they choose an answer. There is no way to lose.

- **Scenes** are drawn in SVG. The hero looks like the child, and photos of the real school or clinic can appear inside the scenes.
- **Voice** is the mother's own recording. If none is recorded, the browser's speech synthesis is used.
- **AI** (Gemini) rewrites the story text to fit the child's age, speech and difficulties. It only edits the text of steps that already exist; it cannot add new events. Every AI answer goes through a validator, so any promise like "it won't hurt", any shaming, any new placeholder or any length violation means the original text is kept. Without AI the app works fully on its own generator.
- **Privacy:** the profile, photos and recordings stay on the device (IndexedDB). The child's name and photos are never sent to the AI; names are filled in locally.
