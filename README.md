# Mexico Beach Body

A personal fitness, nutrition and progress tracker. It is a Progressive Web App (PWA) for iPhone.
It has no server. All data stays in the browser on your phone (LocalStorage).

## Run it on your computer

```sh
npm install
npm run dev
```

Open the address that Vite shows (for example http://localhost:5173/).
`npm run dev` also shows a "Network" address. You can open that address on your iPhone when it is on the same Wi-Fi.
Offline mode and "Add to Home Screen" need HTTPS, so test those on GitHub Pages.

Other commands:

| Command | What it does |
|---|---|
| `npm test` | Runs the logic and UI tests (Vitest) |
| `npm run build` | Makes the production files in `dist/` |
| `npm run preview` | Serves `dist/` locally, with the service worker |
| `npm run icons` | Makes the app icons again |

## Put it on GitHub Pages

1. Push this repository to GitHub.
2. On GitHub, go to **Settings → Pages**. Set **Source** to **GitHub Actions**.
3. Each push to `main` runs `.github/workflows/deploy.yml`. It runs the tests, builds, and publishes.
4. The app is at `https://<your-user>.github.io/mexico-beach-body/`.

All paths are relative (`base: './'`), so the app works in any subdirectory.

## Install on your iPhone

1. Open the GitHub Pages address in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open the app once while online. After that, it works offline.

## Your data

- Data is stored only on your phone. Use **Settings → Export JSON** regularly to make a backup.
  On iPhone, the share sheet lets you save the file to Files or iCloud Drive.
- **Import JSON** checks the file before it replaces your data, and asks you to confirm.
- App updates change only the app files. They do not touch your data.
  Missing values in old data get the defaults when the app loads.

## Where things are

| Path | Contents |
|---|---|
| `src/defaults.ts` | Starting targets, meal presets, workouts, weekly plan |
| `src/lib/nutrition.ts` | Nutrient totals, traffic-light ratings, ChatGPT reply parser |
| `src/lib/activities.ts` | Daily checklist, statuses, completion statistics |
| `src/lib/workouts.ts` | "Last time", estimated one-rep max |
| `src/lib/storage.ts` | Load, save, repair, export and import |
| `src/components/` | Screens and sheets |
| `src/__tests__/` | Tests |
