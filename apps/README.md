# Roxel apps

Small apps that open Roxel full screen, so people can play without a browser. They show the live site, so new
games and pages appear without updating the app. The address is `https://roxel-ashy.vercel.app`; to change it,
search this folder for that address and rebuild.

- `android/`: `bash apps/android/build.sh` makes `Roxel.apk`. Needs Java, the Android SDK and a signing key.
- `windows/`: `bash apps/windows/build.sh` makes `Roxel.exe` and `Roxel-Studio.exe` in `public/downloads` (Go; works from any system). Uses WebView2, which Windows 10 and 11 include.
- `ios/`: built on GitHub by `.github/workflows/ios-app.yml`. It makes an **unsigned** `.ipa`. An iPhone only installs it after it is signed with an Apple ID or developer account.
