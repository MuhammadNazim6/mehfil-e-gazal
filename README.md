# Mehfil-e-Ghazal

An evening with Jagjit Singh, Gulzar and Ghalib: a concert in four sets (daur), opened by a guest song,
with a host's introductions, a spinning record, a diary page of couplets, a
song collection (Khazana), and a Baithak with a couplet game, a mood picker
a personal notebook (bayaaz), and an ambience of audience murmur, applause
and gramophone crackle, all synthesised in the browser.

## Run

    npm install
    npm run dev        # http://127.0.0.1:3456

npm's cache for this project is set to D: in `.npmrc` (the C: drive was full).

## Music

- **YouTube (default):** songs with a `youtubeId` in `src/data/mehfil.ts` play
  inside the page, driven by the page's own controls. Ids are official uploads
  (labels or YouTube "Topic" channels). If you're signed into YouTube Premium
  in the browser, they play without ads.
- **Your own files:** put `<song-id>.mp3` in `public/songs/`. These take
  priority over YouTube and are git-ignored.
- **YouTube search in the Khazana (optional):** add `YOUTUBE_API_KEY` to
  `.env.local` (see `.env.example`).
- **Spotify:** built but switched off; see `src/lib/features.ts`.

## Adding songs and couplets

- Songs: add an entry to `songs` in `src/data/mehfil.ts`; add its id to a
  daur's `pick([...])` to put it in the concert programme too.
- Couplets: `src/data/ashaar.ts`. Only quote public-domain poets; for modern
  poets (Gulzar, Kaifi Azmi, Nida Fazli, ...) use a short `note` instead.
