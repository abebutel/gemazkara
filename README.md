# Azkarapp (azkarapp.com)

Makes a personal study booklet for an azkara: mishnayot and tehillim by the letters of the name.

- `src/data.json`: all the texts. This is the only copy the site uses.
- `src/App.tsx`: the form and the booklet, including the print layout.
- `api/pdf.ts`: makes the PDF on the server from the same print layout.
- Publishing: a push to `main` goes live automatically (Vercel, abebutel team).
- `npm run dev` runs the site locally; `npm run build` checks and builds it.
- `android/`: the Android app. It carries its own copy of the site, so it needs a new version after changes:
  raise `versionCode` and `versionName` in `android/app/build.gradle`, run `npm run android`,
  then in Android Studio: Build > Generate Signed App Bundle.
