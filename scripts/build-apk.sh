#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

echo "==> [1/4] Building web assets..."
if command -v bun >/dev/null 2>&1; then
  bun run build
else
  npm run build
fi

echo "==> [2/4] Syncing dist/ to android/app/src/main/assets/www/..."
rm -rf android/app/src/main/assets/www
mkdir -p android/app/src/main/assets/www
cp -r dist/* android/app/src/main/assets/www/

echo "==> [3/4] Building Android debug APK with Gradle..."
(cd android && gradle assembleDebug --no-daemon)

echo "==> [4/4] Exporting APK to releases/lumina-live2d-wallpaper.apk..."
mkdir -p releases
cp android/app/build/outputs/apk/debug/app-debug.apk releases/lumina-live2d-wallpaper.apk
ls -lh releases/lumina-live2d-wallpaper.apk
echo "Done! APK ready at: $ROOT_DIR/releases/lumina-live2d-wallpaper.apk"
