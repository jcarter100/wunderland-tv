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

## Store readiness (3.1.0)

Icons and a splash are placeholders in `capacitor/resources/` (1024 and 512 app icons, 2732 splash). They are solid frames so the project has the sizes stores ask for. Replace them with the finished glyph artwork before submission. Do not commit signing keys.

The owner fills these in locally. They are not in the repo:

| Placeholder | Used for |
| --- | --- |
| `APPLE_TEAM_ID` | Apple Developer team, 10 characters |
| `APPLE_ID` | Apple ID email for App Store Connect |
| `ASC_KEY_ID` and `ASC_ISSUER_ID` | App Store Connect API key |
| `GOOGLE_PLAY_SERVICE_ACCOUNT` | Path to the Play Console JSON key, kept outside git |

### iOS signing

1. Create the App ID `gg.wunderland.tv` in the Apple Developer account (`APPLE_TEAM_ID`).
2. In Xcode, set the team to `APPLE_TEAM_ID` and enable Automatically manage signing.
3. Archive with the distribution certificate for `APPLE_ID`. Upload with Transporter or `xcrun altool` using the App Store Connect API key (`ASC_KEY_ID`, `ASC_ISSUER_ID`). The `.p8` file stays on the owner’s machine.

### Android signing

1. `keytool -genkeypair` a release keystore. Store the passwords in the owner’s password manager, not in git.
2. In `android/app/build.gradle`, point `signingConfigs.release` at that keystore.
3. `./gradlew bundleRelease`.
4. Play Console upload uses `GOOGLE_PLAY_SERVICE_ACCOUNT`. The JSON key is not committed.

Purchases stay on music.wunderland.gg. The shell must not add an in-app Sparks checkout.
