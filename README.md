# Movie Journal

A personal journal web app: a **movie log** (poster wall + ticket view), a **diary**
(entries that can link to a movie, with photos) and, coming next, a **vision board**.
It installs to the phone's home screen and works offline. Everything is stored on the
device; Google Drive sync is planned next (see `docs/superpowers/`).

## Run it

```bash
npm install
```

```bash
cp .env.example .env    # then paste your TMDB read access token into .env
```

```bash
npm run dev
```

## Test and build

```bash
npm test
```

```bash
npm run build
```

## Movie posters (TMDB)

Poster search uses [TMDB](https://www.themoviedb.org/), free for non-commercial use with
attribution. Create a free account, go to Settings › API, and copy the
**API Read Access Token** into `VITE_TMDB_TOKEN` in `.env` (local) or as the repository
secret `VITE_TMDB_TOKEN` (deploys). Without a token the app still works: movies get a
coloured title card instead of a poster. The token ends up in the public JavaScript, as
with any browser-only app; it only grants read access to TMDB's public catalogue.

## Deploy

`.github/workflows/deploy.yml` tests, builds and publishes to GitHub Pages on every push
to `main`. Turn it on once in the repository: Settings › Pages › Source: **GitHub Actions**.
GitHub Pages on a **private** repository needs a paid GitHub plan; on a free plan, make
the repository public (her data is never in the repository) or host `dist/` elsewhere.

## Install on her phone

- **iPhone / iPad:** open the link in Safari › Share › **Add to Home Screen**. Use it from
  the home-screen icon: that is what keeps Safari from clearing its storage.
- **Android:** open the link in Chrome › menu › **Install app**.
- **Laptop:** Chrome or Edge › install icon in the address bar.

Back up from Settings › Backup now and then until Drive sync arrives.

## Icons

`public/icons/` holds placeholder ticket icons drawn by `scripts/make-icons.py`.
