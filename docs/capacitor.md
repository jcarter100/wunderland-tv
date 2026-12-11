# Native wrapper (Capacitor)

WUNDERLAND TV 3.0 is an installable PWA. A store shell is optional. This folder is a scaffold, not a built iOS or Android project. Do not commit `node_modules`, `ios/`, or `android/`.

The site is static. Capacitor should load these files, not a bundler output.

## One-time setup

From the repository root:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "WUNDERLAND TV" gg.wunderland.tv --web-dir .
```

Or copy `capacitor/capacitor.config.json` to the root and point `webDir` at `.` if you keep the config here and run the CLI from `capacitor/` (`webDir` is already `..`).

`hostname` is `tv.wunderland.gg` so the installed app is treated as that origin. Account cookies on `.wunderland.gg` then behave as they do on the site. For a local API, temporarily set `server.url` to your machine and `cleartext` as Capacitor’s Android docs describe. Remove that before a release build.

## Build

```bash
npx cap add android
npx cap add ios
npx cap copy
npx cap open android   # or ios
```

`cap copy` after each web change. There is no native plugin in this release: picture-in-picture, Media Session, and downloads use the WebView.

Purchases stay on music.wunderland.gg. Do not add an in-app Sparks checkout. The preview in the web app already refuses to charge a card.

## iOS notes

- Allow arbitrary loads only if you point `server.url` at http localhost. Production should stay HTTPS.
- Background audio needs the Audio background mode if you want sound with the screen locked. The web app sets Media Session handlers; the native target still has to enable the mode.

## Android notes

- `androidScheme` is `https`.
- Picture-in-picture needs `android:supportsPictureInPicture="true"` on the activity. Add that in the generated manifest when you create the project.
