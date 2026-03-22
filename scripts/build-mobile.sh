#!/usr/bin/env bash
# NeuralDash Studio — Mobile Build Script
# Builds the Next.js static export and syncs to Capacitor Android

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WEB_DIR="$ROOT_DIR/apps/web"
MOBILE_DIR="$ROOT_DIR/apps/mobile"

echo "⬡  NeuralDash Studio — Mobile Build"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ─── 1. Check dependencies ────────────────────────────────────────────────────
command -v node >/dev/null 2>&1 || { echo "❌  Node.js not found"; exit 1; }
command -v npx  >/dev/null 2>&1 || { echo "❌  npx not found"; exit 1; }

# ─── 2. Build web app for static export ──────────────────────────────────────
echo ""
echo "📦  Building Next.js (static export)…"
cd "$WEB_DIR"

# Ensure static export is enabled
if ! grep -q "output.*export" next.config.js 2>/dev/null; then
  echo "⚠️   Adding 'output: export' to next.config.js for mobile build…"
  # Temporarily patch next.config.js for static export
  sed -i.bak "s/const nextConfig = {/const nextConfig = {\n  output: 'export',\n  images: { unoptimized: true },/" next.config.js
fi

NEXT_PUBLIC_API_URL="${NEXT_PUBLIC_API_URL:-https://api.neuraldash.io/api/v1}" \
NEXT_PUBLIC_WS_URL="${NEXT_PUBLIC_WS_URL:-https://api.neuraldash.io}" \
npm run build

echo "✅  Next.js build complete → $WEB_DIR/out"

# ─── 3. Restore next.config.js if patched ────────────────────────────────────
if [ -f next.config.js.bak ]; then
  mv next.config.js.bak next.config.js
fi

# ─── 4. Sync to Capacitor ────────────────────────────────────────────────────
echo ""
echo "📱  Syncing to Capacitor Android…"
cd "$MOBILE_DIR"
npx cap copy android
npx cap sync android

echo "✅  Capacitor sync complete"

# ─── 5. Build APK (optional) ─────────────────────────────────────────────────
if [ "${BUILD_APK:-false}" = "true" ]; then
  echo ""
  echo "🔨  Building release APK…"
  cd "$MOBILE_DIR/android"
  ./gradlew assembleRelease

  APK_PATH="$MOBILE_DIR/android/app/build/outputs/apk/release/app-release.apk"
  if [ -f "$APK_PATH" ]; then
    echo "✅  APK built: $APK_PATH"
  else
    echo "❌  APK build failed"
    exit 1
  fi
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅  Mobile build complete!"
echo ""
echo "Next steps:"
echo "  Open in Android Studio:  npx cap open android"
echo "  Run on device:           npx cap run android"
echo "  Build release APK:       BUILD_APK=true $0"
