# Ananya Games (web)

The web version of **Ananya Games**, so it can be played in any browser (iPhone, laptop, any phone) without installing the Android app.

Play it at **https://srinichellappa.github.io/ananya-games-web/**

The games are copied from the Android app's `app/src/main/assets` folder (private repo `srinichellappa/ananya-games`). Every push to `main` publishes the site through GitHub Pages (`.github/workflows/pages.yml`).

Games with friends work online: one player gets a 6-letter code and the others type it in, on the website or in the Android app (choose Online). Moves pass through the family Firebase Realtime Database (`js/online.js`).

Third-party fonts, chess pieces, flags and photos are credited in `licenses/`.
