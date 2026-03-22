# NeuralDash Studio — Android Build Guide

Two approaches to ship NeuralDash as an Android app.

---

## Option A: Capacitor APK (fully bundled)

Best for: offline-capable builds, Play Store distribution without a public server.

### Prerequisites

| Tool | Version | Install |
|------|---------|---------|
| Node.js | 20+ | [nodejs.org](https://nodejs.org) |
| Java JDK | 17+ | `brew install openjdk@17` or [adoptium.net](https://adoptium.net) |
| Android Studio | Latest | [developer.android.com/studio](https://developer.android.com/studio) |
| Android SDK | API 34 | Via Android Studio SDK Manager |

### Development build (live-reload against local server)

```bash
# 1. Start the web and API servers
npm run dev   # from monorepo root

# 2. Find your machine's local IP
#    macOS/Linux:  ipconfig getifaddr en0
#    Windows:      ipconfig | grep IPv4

# 3. Sync Capacitor with your local server
cd apps/mobile
CAPACITOR_SERVER_URL=http://192.168.x.x:3000 npm run sync:android

# 4. Open in Android Studio and run on device/emulator
npm run open:android
# Or directly:
npm run run:android
```

For the Android emulator (instead of a physical device):
```bash
CAPACITOR_SERVER_URL=http://10.0.2.2:3000 npm run sync:android
```

### Production build (bundled web assets)

**Important:** Next.js App Router does not support full static export with dynamic routes
(`/dashboard/[id]`). For a bundled APK the recommended approach is to use the live-server
strategy (keep `server.url` in capacitor.config.ts pointing to your deployed URL).

To bundle static pages only:

```bash
# 1. Temporarily add output: 'export' to apps/web/next.config.js
#    WARNING: This disables dynamic routes. Pages like /dashboard/[id] won't work.

# 2. Build
cd apps/web && npm run build   # outputs to apps/web/out/

# 3. Remove the server block from apps/mobile/capacitor.config.ts

# 4. Sync and build the APK
cd apps/mobile
NODE_ENV=production npm run sync:android
npm run build:android
```

The unsigned APK will be at:
`apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk`

### Signing for Play Store

```bash
# Generate a release keystore (one-time)
keytool -genkey -v \
  -keystore apps/mobile/release.keystore \
  -alias neuraldash \
  -keyalg RSA -keysize 2048 -validity 10000

# Build signed release APK via Android Studio:
# Build → Generate Signed Bundle / APK → APK → select release.keystore
```

---

## Option B: Trusted Web Activity (TWA) — Recommended

Best for: apps that deploy to a public URL. No web bundling required.
The Android app is a thin wrapper that loads your deployed website in Chrome.

### Why TWA?

- Works perfectly with Next.js App Router (no static export limitations)
- Automatic updates (deploy to server → all users get the latest version)
- Smaller APK (~50 KB vs ~5 MB for bundled)
- Requires the web app to be deployed with HTTPS

### Setup with Bubblewrap (Google's official TWA CLI)

```bash
# Install Bubblewrap
npm install -g @bubblewrap/cli

# Initialize TWA project
mkdir neuraldash-twa && cd neuraldash-twa
bubblewrap init --manifest https://your-deployed-url.com/manifest.json

# Answer the prompts:
#   Application ID:        com.neuraldash.studio
#   Application name:      NeuralDash Studio
#   Short name:            NeuralDash
#   Host:                  your-deployed-url.com
#   Start URL:             /dashboard
#   Icon URL:              https://your-deployed-url.com/icons/icon-512x512.png

# Build the APK
bubblewrap build
```

### Digital Asset Links (required for TWA)

The TWA must verify ownership of your domain. Add this file to your web server:

**`apps/web/public/.well-known/assetlinks.json`**

```json
[{
  "relation": ["delegate_permission/common.handle_all_urls"],
  "target": {
    "namespace": "android_app",
    "package_name": "com.neuraldash.studio",
    "sha256_cert_fingerprints": [
      "YOUR_SIGNING_CERTIFICATE_SHA256_FINGERPRINT"
    ]
  }
}]
```

Get your fingerprint after signing:
```bash
keytool -list -v -keystore release.keystore -alias neuraldash | grep SHA256
```

---

## PWA Installation (no app store required)

Users can install NeuralDash directly from the browser:

1. Open the deployed URL in Chrome on Android
2. Tap the browser menu → "Add to Home Screen" or "Install app"
3. The app opens in standalone mode (no browser chrome)

This works immediately because:
- `manifest.json` is present with `display: "standalone"`
- All icon sizes are generated (`/icons/icon-*.png`)
- `apple-touch-icon.png` is set for iOS Safari

---

## Minimum requirements

| Platform | Minimum |
|----------|---------|
| Android (Capacitor) | Android 8.0 (API 26) |
| Android (TWA) | Android 5.0 + Chrome 72+ |
| iOS (PWA) | iOS 14+ (Safari) |
| iOS (Capacitor) | iOS 14+ (not configured by default) |

---

## File locations

```
neuraldash-studio/
├── apps/mobile/
│   ├── capacitor.config.ts     ← Capacitor settings
│   ├── android/                ← Android Studio project (after cap sync)
│   ├── release.keystore        ← Signing key (never commit this)
│   └── package.json
├── apps/web/public/
│   ├── manifest.json           ← PWA manifest
│   ├── favicon.ico             ← Browser tab icon (32×32)
│   ├── apple-touch-icon.png    ← iOS home screen icon (180×180)
│   └── icons/
│       ├── icon-72x72.png
│       ├── icon-96x96.png
│       ├── icon-128x128.png
│       ├── icon-144x144.png
│       ├── icon-152x152.png
│       ├── icon-192x192.png    ← maskable (used on Android home screen)
│       ├── icon-384x384.png
│       └── icon-512x512.png    ← maskable (used in Play Store)
└── ANDROID.md                  ← This file
```
